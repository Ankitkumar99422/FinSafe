package com.finsafe.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finsafe.dto.PurchaseDtos.*;
import com.finsafe.entity.*;
import com.finsafe.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class PurchaseService {

    private static final Logger log = LoggerFactory.getLogger(PurchaseService.class);
    private static final BigDecimal MIN_SAFETY_BUFFER = new BigDecimal("10000.00");
    private static final Pattern AMOUNT_PATTERN =
            Pattern.compile("(?:₹|rs\\.?|inr)?\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k|lakhs?|lacs?)?\\b", Pattern.CASE_INSENSITIVE);

    private final AccountRepository accountRepository;
    private final IncomeRepository incomeRepository;
    private final ExpenseRepository expenseRepository;
    private final EmiRepository emiRepository;
    private final GoalRepository goalRepository;
    private final DecisionRepository decisionRepository;

    @Value("${ai.service.url:http://localhost:8000}")
    private String aiServiceUrl;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public PurchaseService(AccountRepository accountRepository,
                           IncomeRepository incomeRepository,
                           ExpenseRepository expenseRepository,
                           EmiRepository emiRepository,
                           GoalRepository goalRepository,
                           DecisionRepository decisionRepository) {
        this.accountRepository = accountRepository;
        this.incomeRepository = incomeRepository;
        this.expenseRepository = expenseRepository;
        this.emiRepository = emiRepository;
        this.goalRepository = goalRepository;
        this.decisionRepository = decisionRepository;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000);
        factory.setReadTimeout(8000);
        this.restTemplate = new RestTemplate(factory);
    }

    private String toJsonArray(List<String> items) {
        try {
            return objectMapper.writeValueAsString(items != null ? items : Collections.emptyList());
        } catch (JsonProcessingException e) {
            return "[]";
        }
    }

    private record FinancialContext(
            BigDecimal balance,
            BigDecimal totalIncome,
            BigDecimal totalExpenses,
            BigDecimal totalEmi,
            List<Expense> allExpenses,
            List<Emi> emis,
            List<Goal> goals
    ) {}

    private FinancialContext loadFinancialContext(Long userId) {
        Account account = accountRepository.findByUserId(userId)
                .orElse(Account.builder().currentBalance(BigDecimal.ZERO).build());
        BigDecimal balance = account.getCurrentBalance() != null ? account.getCurrentBalance() : BigDecimal.ZERO;

        List<Income> incomes = incomeRepository.findByUserIdAndIsActiveTrue(userId);
        BigDecimal totalIncome = incomes.stream().map(Income::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);

        List<Expense> recentExpenses = expenseRepository.findByUserIdAndExpenseDateAfterOrderByExpenseDateDesc(
                userId, LocalDate.now().minusDays(30));
        BigDecimal totalExpenses = recentExpenses.stream().map(Expense::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);

        List<Expense> allExpenses = expenseRepository.findByUserIdOrderByExpenseDateDesc(userId);
        List<Emi> emis = emiRepository.findByUserIdAndIsActiveTrue(userId);
        BigDecimal totalEmi = emis.stream().map(Emi::getMonthlyInstallment).reduce(BigDecimal.ZERO, BigDecimal::add);
        List<Goal> goals = goalRepository.findByUserIdOrderByPriorityAsc(userId);

        return new FinancialContext(balance, totalIncome, totalExpenses, totalEmi, allExpenses, emis, goals);
    }

    private Map<String, Object> buildAiPayload(FinancialContext ctx, String query, String item, BigDecimal price, String paymentMethod) {
        Map<String, Object> payload = new LinkedHashMap<>();
        if (query != null && !query.isBlank()) {
            payload.put("query", query);
        }
        if (item != null && !item.isBlank()) {
            payload.put("item", item);
        }
        if (price != null) {
            payload.put("price", price);
        }
        BigDecimal availableBalance = ctx.balance().add(ctx.totalIncome());
        payload.put("paymentMethod", paymentMethod != null ? paymentMethod : "AUTO");
        payload.put("currentBalance", availableBalance);
        payload.put("monthlyIncome", ctx.totalIncome());
        payload.put("monthlyExpenses", ctx.totalExpenses());
        payload.put("monthlyEmi", ctx.totalEmi());
        payload.put("balanceIncludesIncome", true);
        payload.put("horizonDays", 30);
        payload.put("safetyReserve", MIN_SAFETY_BUFFER);
        payload.put("today", LocalDate.now().toString());

        List<Map<String, Object>> txList = new ArrayList<>();
        for (Expense e : ctx.allExpenses()) {
            Map<String, Object> tx = new LinkedHashMap<>();
            tx.put("transactionDate", e.getExpenseDate() != null ? e.getExpenseDate().toString() : LocalDate.now().toString());
            tx.put("deposit", 0.0);
            tx.put("withdrawal", e.getAmount());
            tx.put("category", e.getCategory() != null ? e.getCategory() : "Other");
            tx.put("balance", ctx.balance());
            txList.add(tx);
        }
        payload.put("transactions", txList);

        List<Map<String, Object>> emiList = new ArrayList<>();
        for (Emi emi : ctx.emis()) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("loanName", emi.getLoanName());
            row.put("monthlyInstallment", emi.getMonthlyInstallment());
            row.put("remainingMonths", emi.getRemainingMonths());
            emiList.add(row);
        }
        payload.put("emis", emiList);

        List<Map<String, Object>> goalList = new ArrayList<>();
        for (Goal g : ctx.goals()) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("goalName", g.getGoalName());
            row.put("targetAmount", g.getTargetAmount());
            row.put("savedAmount", g.getSavedAmount());
            row.put("targetDate", g.getTargetDate() != null ? g.getTargetDate().toString() : LocalDate.now().plusMonths(12).toString());
            row.put("priority", g.getPriority() != null ? g.getPriority() : "HIGH");
            goalList.add(row);
        }
        payload.put("goals", goalList);

        return payload;
    }

    public AnalyzeResponse analyzePurchase(Long userId, AnalyzeRequest request) {
        FinancialContext ctx = loadFinancialContext(userId);
        String queryText = (request.getQuery() != null && !request.getQuery().isBlank())
                ? request.getQuery().trim()
                : (request.getItem() != null ? request.getItem().trim() : "Planned Purchase");
        String paymentMethod = request.getPaymentMethod() != null ? request.getPaymentMethod() : "UPFRONT";

        AnalyzeResponse result = null;
        if (aiServiceUrl != null && !aiServiceUrl.isBlank()) {
            try {
                String url = aiServiceUrl.replaceAll("/+$", "") + "/api/v1/analyze";
                HttpHeaders headers = new HttpHeaders();
                headers.setContentType(MediaType.APPLICATION_JSON);
                Map<String, Object> aiPayload = buildAiPayload(
                        ctx,
                        queryText,
                        request.getItem(),
                        request.getPrice(),
                        paymentMethod
                );
                ResponseEntity<AnalyzeResponse> aiResp = restTemplate.postForEntity(
                        url,
                        new HttpEntity<>(aiPayload, headers),
                        AnalyzeResponse.class
                );
                if (aiResp.getStatusCode().is2xxSuccessful() && aiResp.getBody() != null) {
                    result = aiResp.getBody();
                    result.setAnalysisSource("PYTHON_AI_ENGINE");
                }
            } catch (Exception ex) {
                log.warn("Python AI service unavailable at {}: {}. Falling back to Java Safety Engine.", aiServiceUrl, ex.getMessage());
            }
        }

        if (result == null) {
            result = runJavaFallbackAnalysis(ctx, request, queryText, paymentMethod);
        }

        // Persist audit record only for positive purchase amounts (DB constraint: purchase_amount > 0)
        BigDecimal persistedPrice = result.getPrice() != null ? result.getPrice() : request.getPrice();
        if (persistedPrice != null && persistedPrice.compareTo(BigDecimal.ZERO) > 0) {
            Decision decision = Decision.builder()
                    .userId(userId)
                    .itemName(result.getItem() != null ? result.getItem() : "Planned Purchase")
                    .purchaseAmount(persistedPrice)
                    .paymentMethod(paymentMethod)
                    .candidateRecommendation(result.getCandidateRecommendation() != null
                            ? result.getCandidateRecommendation() : result.getFinalRecommendation())
                    .finalRecommendation(result.getFinalRecommendation())
                    .validatorStatus(result.getValidatorStatus())
                    .balanceBeforePurchase(result.getBalanceBeforePurchase() != null
                            ? result.getBalanceBeforePurchase() : ctx.balance())
                    .projectedBalanceTypical(result.getProjectedBalanceTypical())
                    .projectedBalanceBadCase(result.getProjectedBalanceBadCase())
                    .maxSafePurchase(result.getMaxSafePurchase())
                    .triggeredRules(toJsonArray(result.getTriggeredRules()))
                    .decisionReasons(toJsonArray(result.getReasons()))
                    .explanationText(result.getExplanation())
                    .build();

            decision = decisionRepository.save(decision);
            result.setDecisionId(decision.getId());
        }

        return result;
    }

    public ChatResponse askAssistant(Long userId, String query) {
        FinancialContext ctx = loadFinancialContext(userId);
        if (query == null || query.isBlank()) {
            ChatResponse emptyResp = new ChatResponse();
            emptyResp.setIntent("unknown");
            emptyResp.setConfidence(0.0);
            emptyResp.setEngine("JAVA_FALLBACK");
            emptyResp.setAnswer("Please ask a question, e.g. 'Can I buy a laptop for 80,000?' or 'What is my balance?'.");
            return emptyResp;
        }

        if (aiServiceUrl != null && !aiServiceUrl.isBlank()) {
            try {
                String url = aiServiceUrl.replaceAll("/+$", "") + "/api/v1/chat";
                HttpHeaders headers = new HttpHeaders();
                headers.setContentType(MediaType.APPLICATION_JSON);
                Map<String, Object> aiPayload = buildAiPayload(ctx, query, null, null, "AUTO");
                ResponseEntity<ChatResponse> aiResp = restTemplate.postForEntity(
                        url,
                        new HttpEntity<>(aiPayload, headers),
                        ChatResponse.class
                );
                if (aiResp.getStatusCode().is2xxSuccessful() && aiResp.getBody() != null) {
                    ChatResponse chatBody = aiResp.getBody();
                    // Persist audit if chat evaluated a purchase decision
                    if (chatBody.getDecision() != null && chatBody.getDecision().getPrice() != null
                            && chatBody.getDecision().getPrice().compareTo(BigDecimal.ZERO) > 0) {
                        AnalyzeResponse d = chatBody.getDecision();
                        d.setAnalysisSource("PYTHON_AI_ENGINE");
                        Decision saved = decisionRepository.save(Decision.builder()
                                .userId(userId)
                                .itemName(d.getItem() != null ? d.getItem() : "Planned Purchase")
                                .purchaseAmount(d.getPrice())
                                .paymentMethod("AUTO")
                                .candidateRecommendation(d.getCandidateRecommendation() != null
                                        ? d.getCandidateRecommendation() : d.getFinalRecommendation())
                                .finalRecommendation(d.getFinalRecommendation())
                                .validatorStatus(d.getValidatorStatus())
                                .balanceBeforePurchase(ctx.balance())
                                .projectedBalanceTypical(d.getProjectedBalanceTypical())
                                .projectedBalanceBadCase(d.getProjectedBalanceBadCase())
                                .maxSafePurchase(d.getMaxSafePurchase())
                                .triggeredRules(toJsonArray(d.getTriggeredRules()))
                                .decisionReasons(toJsonArray(d.getReasons()))
                                .explanationText(d.getExplanation())
                                .build());
                        d.setDecisionId(saved.getId());
                    }
                    return chatBody;
                }
            } catch (Exception ex) {
                log.warn("Python AI chat endpoint unavailable: {}. Using Java assistant fallback.", ex.getMessage());
            }
        }

        // Java fallback assistant
        String lower = query.toLowerCase();
        ChatResponse fallback = new ChatResponse();
        fallback.setEngine("JAVA_ASSISTANT_FALLBACK");

        BigDecimal extracted = extractAmountFromText(query);
        if (extracted != null && extracted.compareTo(BigDecimal.ZERO) > 0) {
            AnalyzeRequest req = new AnalyzeRequest();
            req.setQuery(query);
            req.setItem(extractItemFromText(query));
            req.setPrice(extracted);
            req.setPaymentMethod("AUTO");
            AnalyzeResponse decision = analyzePurchase(userId, req);
            fallback.setIntent("check_purchase");
            fallback.setConfidence(0.85);
            fallback.setAmount(extracted);
            fallback.setAnswer(decision.getExplanation());
            fallback.setDecision(decision);
            return fallback;
        }

        if (lower.contains("balance") || lower.contains("how much money")) {
            BigDecimal availableBalance = ctx.balance().add(ctx.totalIncome());
            fallback.setIntent("balance_query");
            fallback.setConfidence(0.90);
            fallback.setAnswer("Your current available balance is ₹" + availableBalance.setScale(0, RoundingMode.HALF_UP) + ".");
        } else if (lower.contains("upcoming") || lower.contains("bill") || lower.contains("emi") || lower.contains("expense")) {
            fallback.setIntent("upcoming_expenses");
            fallback.setConfidence(0.85);
            fallback.setAnswer("Your last 30-day recorded expenses total ₹" + ctx.totalExpenses().setScale(0, RoundingMode.HALF_UP)
                    + " and active monthly EMIs total ₹" + ctx.totalEmi().setScale(0, RoundingMode.HALF_UP) + ".");
        } else if (lower.contains("goal")) {
            fallback.setIntent("goal_impact");
            fallback.setConfidence(0.85);
            if (ctx.goals().isEmpty()) {
                fallback.setAnswer("You have no savings goals configured yet.");
            } else {
                String summary = ctx.goals().stream()
                        .map(g -> g.getGoalName() + " (" + g.getPriority() + ": ₹" + g.getSavedAmount() + " / ₹" + g.getTargetAmount() + ")")
                        .reduce((a, b) -> a + "; " + b)
                        .orElse("");
                fallback.setAnswer("Your active savings goals: " + summary);
            }
        } else {
            fallback.setIntent("unknown");
            fallback.setConfidence(0.40);
            fallback.setAnswer("Include an item and price (e.g., 'Can I buy a laptop for 80,000?') or ask about your balance, EMIs, or goals.");
        }
        return fallback;
    }

    private AnalyzeResponse runJavaFallbackAnalysis(FinancialContext ctx, AnalyzeRequest request, String queryText, String paymentMethod) {
        // Unified Available Balance = Bank Balance + Monthly Income; predictions run on Available Balance only
        BigDecimal balance = ctx.balance().add(ctx.totalIncome());
        BigDecimal totalIncome = ctx.totalIncome();
        BigDecimal totalExpenses = ctx.totalExpenses();
        BigDecimal totalEmi = ctx.totalEmi();

        BigDecimal price = request.getPrice() != null ? request.getPrice() : extractAmountFromText(queryText);
        if (price == null) price = BigDecimal.ZERO;

        String item = (request.getItem() != null && !request.getItem().isBlank())
                ? request.getItem().trim()
                : extractItemFromText(queryText);

        String candidateRec;
        String finalRec;
        String validatorStatus = "PASS";
        List<String> triggeredRules = new ArrayList<>();
        List<String> reasons = new ArrayList<>();

        BigDecimal badCaseExpenses = totalExpenses.multiply(new BigDecimal("1.25"));
        BigDecimal projectedTypical = balance.subtract(totalExpenses).subtract(totalEmi);
        BigDecimal projectedBadCase = balance.subtract(badCaseExpenses).subtract(totalEmi);
        BigDecimal maxSafePurchase = projectedBadCase.subtract(MIN_SAFETY_BUFFER).max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal monthlySurplus = totalIncome.subtract(totalExpenses).subtract(totalEmi);

        List<PaymentOptionDto> paymentOptions = new ArrayList<>();
        List<GoalImpactDto> goalImpacts = new ArrayList<>();

        if (price.compareTo(BigDecimal.ZERO) <= 0) {
            candidateRec = "Not Recommended";
            finalRec = "Not Recommended";
            validatorStatus = "REJECT";
            triggeredRules.add("V1_INPUT_SANITY");
            reasons.add("Purchase price must be positive.");
        } else {
            paymentOptions = computePaymentOptions(price, balance, totalIncome, totalEmi, projectedTypical, projectedBadCase);
            goalImpacts = computeGoalImpacts(ctx.goals(), price, monthlySurplus);

            boolean hasCash = balance.compareTo(price) >= 0;
            BigDecimal afterBadCase = projectedBadCase.subtract(price);
            boolean bufferPreserved = afterBadCase.compareTo(MIN_SAFETY_BUFFER) >= 0;

            PaymentOptionDto bestEmi = paymentOptions.stream()
                    .filter(o -> "emi".equals(o.getOption()) && "affordable".equals(o.getVerdict()))
                    .findFirst()
                    .orElse(null);

            if (!"EMI".equalsIgnoreCase(paymentMethod) && hasCash && bufferPreserved) {
                candidateRec = "Buy Now";
            } else if (!"UPFRONT".equalsIgnoreCase(paymentMethod) && bestEmi != null) {
                candidateRec = "EMI";
            } else if (projectedTypical.subtract(price).compareTo(MIN_SAFETY_BUFFER) >= 0) {
                candidateRec = "Wait";
                if (!hasCash) {
                    BigDecimal shortfall = price.subtract(balance).setScale(0, RoundingMode.HALF_UP);
                    reasons.add("Available balance (₹" + balance.setScale(0, RoundingMode.HALF_UP)
                            + ") is ₹" + shortfall + " short for paying upfront.");
                    triggeredRules.add("V5_CASH_ON_HAND");
                    validatorStatus = "MODIFY";
                }
            } else {
                candidateRec = "Not Recommended";
            }

            finalRec = candidateRec;
            if ("Buy Now".equals(candidateRec)) {
                if (!hasCash) {
                    finalRec = "Wait";
                    validatorStatus = "MODIFY";
                    triggeredRules.add("V5_CASH_ON_HAND");
                    reasons.add("Available balance (₹" + balance.setScale(0, RoundingMode.HALF_UP) + ") is insufficient for upfront cash purchase.");
                } else if (!bufferPreserved) {
                    finalRec = "Wait";
                    validatorStatus = "MODIFY";
                    triggeredRules.add("V4_SAFETY_BUFFER");
                    reasons.add("Post-purchase balance in an adverse month falls below your ₹10,000 minimum safety buffer.");
                }
            }

            if ("EMI".equals(finalRec)) {
                BigDecimal chosenEmi = bestEmi != null ? bestEmi.getMonthlyPayment() : computeEmi(price, 14.0, 6);
                if (totalIncome.compareTo(BigDecimal.ZERO) <= 0
                        || chosenEmi.divide(totalIncome, 2, RoundingMode.HALF_UP).compareTo(new BigDecimal("0.40")) > 0) {
                    finalRec = "Wait";
                    validatorStatus = "MODIFY";
                    triggeredRules.add("V6_NEW_EMI_BURDEN");
                    reasons.add("Monthly EMI exceeds 40% of your monthly income.");
                } else if (totalEmi.add(chosenEmi).divide(totalIncome, 2, RoundingMode.HALF_UP).compareTo(new BigDecimal("0.45")) > 0) {
                    finalRec = "Wait";
                    validatorStatus = "MODIFY";
                    triggeredRules.add("V7_EXISTING_OBLIGATIONS");
                    reasons.add("New EMI will cause your total debt obligations to exceed 45% of monthly income.");
                }
            }

            // V8: Goal Protection Check
            if ("Buy Now".equals(finalRec) || "EMI".equals(finalRec)) {
                for (GoalImpactDto gi : goalImpacts) {
                    if ("HIGH".equalsIgnoreCase(gi.getPriority())
                            && ("delayed_by_purchase".equals(gi.getStatus()) || "already_off_track".equals(gi.getStatus()))) {
                        finalRec = "Wait";
                        validatorStatus = "MODIFY";
                        if (!triggeredRules.contains("V8_GOAL_PROTECTION")) {
                            triggeredRules.add("V8_GOAL_PROTECTION");
                        }
                        reasons.add("Purchase may delay your protected HIGH-priority goal: " + gi.getGoalName() + ".");
                    }
                }
            }
        }

        PaymentOptionDto chosenEmiOpt = paymentOptions.stream()
                .filter(o -> "emi".equals(o.getOption()) && "affordable".equals(o.getVerdict()))
                .findFirst()
                .orElse(null);

        String explanation;
        if ("Buy Now".equals(finalRec)) {
            explanation = "Recommendation: BUY NOW. After paying ₹" + price.setScale(0, RoundingMode.HALF_UP)
                    + ", your projected bad-case balance remains ₹"
                    + projectedBadCase.subtract(price).setScale(0, RoundingMode.HALF_UP)
                    + ", comfortably exceeding your ₹10,000 safety threshold.";
        } else if ("EMI".equals(finalRec)) {
            int tenure = chosenEmiOpt != null && chosenEmiOpt.getTenureMonths() != null ? chosenEmiOpt.getTenureMonths() : 6;
            BigDecimal emiAmt = chosenEmiOpt != null ? chosenEmiOpt.getMonthlyPayment() : computeEmi(price, 14.0, 6);
            explanation = "Recommendation: EMI. Paying upfront exceeds your current cash or liquidity cushion, but a "
                    + tenure + "-month EMI of ~₹" + emiAmt.setScale(0, RoundingMode.HALF_UP)
                    + "/mo fits safely within your monthly income.";
        } else if ("Wait".equals(finalRec)) {
            explanation = "Recommendation: WAIT. " + (reasons.isEmpty()
                    ? "We recommend saving more before purchasing." : String.join(" ", reasons));
        } else {
            explanation = "Recommendation: NOT RECOMMENDED. This purchase exceeds your safe financial capacity and risks a deficit.";
        }

        return AnalyzeResponse.builder()
                .item(item)
                .price(price)
                .intent("check_purchase")
                .confidence(0.90)
                .finalRecommendation(finalRec)
                .candidateRecommendation(candidateRec)
                .validatorStatus(validatorStatus)
                .balanceBeforePurchase(balance)
                .projectedBalanceTypical(projectedTypical)
                .projectedBalanceBadCase(projectedBadCase)
                .maxSafePurchase(maxSafePurchase)
                .forecastMethod("java_profile_stress_25pct")
                .analysisSource("JAVA_SAFETY_FALLBACK")
                .triggeredRules(triggeredRules)
                .reasons(reasons)
                .paymentOptions(paymentOptions)
                .goalImpacts(goalImpacts)
                .explanation(explanation)
                .build();
    }

    private List<PaymentOptionDto> computePaymentOptions(
            BigDecimal price,
            BigDecimal balance,
            BigDecimal totalIncome,
            BigDecimal totalEmi,
            BigDecimal typical,
            BigDecimal badCase) {
        List<PaymentOptionDto> options = new ArrayList<>();

        PaymentOptionDto buyNow = new PaymentOptionDto();
        buyNow.setOption("buy_now");
        BigDecimal buyAfterBad = badCase.subtract(price);
        if (balance.compareTo(price) < 0) {
            buyNow.setVerdict("insufficient_cash");
        } else if (buyAfterBad.compareTo(MIN_SAFETY_BUFFER) >= 0) {
            buyNow.setVerdict("affordable");
        } else if (typical.subtract(price).compareTo(MIN_SAFETY_BUFFER) >= 0) {
            buyNow.setVerdict("risky");
        } else {
            buyNow.setVerdict("not_affordable");
        }
        buyNow.setMonthlyPayment(BigDecimal.ZERO);
        buyNow.setTotalCost(price.setScale(2, RoundingMode.HALF_UP));
        buyNow.setExtraCost(BigDecimal.ZERO);
        buyNow.setBalanceAfterBadCase(buyAfterBad.setScale(2, RoundingMode.HALF_UP));
        options.add(buyNow);

        int[] tenures = {3, 6, 12};
        double[] rates = {12.0, 14.0, 15.0};
        for (int i = 0; i < tenures.length; i++) {
            int m = tenures[i];
            double r = rates[i];
            BigDecimal emi = computeEmi(price, r, m);
            BigDecimal totalCost = emi.multiply(BigDecimal.valueOf(m)).setScale(2, RoundingMode.HALF_UP);
            BigDecimal extraCost = totalCost.subtract(price).setScale(2, RoundingMode.HALF_UP);
            BigDecimal afterBad = badCase.subtract(emi).setScale(2, RoundingMode.HALF_UP);

            boolean dtiOk = totalIncome.compareTo(BigDecimal.ZERO) > 0
                    && emi.divide(totalIncome, 4, RoundingMode.HALF_UP).compareTo(new BigDecimal("0.40")) <= 0
                    && totalEmi.add(emi).divide(totalIncome, 4, RoundingMode.HALF_UP).compareTo(new BigDecimal("0.45")) <= 0;

            PaymentOptionDto opt = new PaymentOptionDto();
            opt.setOption("emi");
            opt.setTenureMonths(m);
            opt.setAnnualRatePercent(r);
            opt.setMonthlyPayment(emi.setScale(2, RoundingMode.HALF_UP));
            opt.setTotalCost(totalCost);
            opt.setExtraCost(extraCost);
            opt.setBalanceAfterBadCase(afterBad);
            if (!dtiOk) {
                opt.setVerdict("high_dti");
            } else if (afterBad.compareTo(MIN_SAFETY_BUFFER) >= 0) {
                opt.setVerdict("affordable");
            } else if (typical.subtract(emi).compareTo(MIN_SAFETY_BUFFER) >= 0) {
                opt.setVerdict("risky");
            } else {
                opt.setVerdict("not_affordable");
            }
            options.add(opt);
        }
        return options;
    }

    private BigDecimal computeEmi(BigDecimal principal, double annualRatePercent, int months) {
        double p = principal.doubleValue();
        double r = annualRatePercent / (12.0 * 100.0);
        if (r == 0.0) {
            return BigDecimal.valueOf(p / months).setScale(2, RoundingMode.HALF_UP);
        }
        double emi = p * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
        return BigDecimal.valueOf(emi).round(MathContext.DECIMAL64).setScale(2, RoundingMode.HALF_UP);
    }

    private List<GoalImpactDto> computeGoalImpacts(List<Goal> goals, BigDecimal price, BigDecimal monthlySurplus) {
        List<GoalImpactDto> list = new ArrayList<>();
        double capacity = Math.max(0.0, monthlySurplus.doubleValue());
        LocalDate today = LocalDate.now();
        for (Goal g : goals) {
            double remaining = Math.max(0.0, g.getTargetAmount().subtract(g.getSavedAmount()).doubleValue());
            long daysLeft = g.getTargetDate() != null ? ChronoUnit.DAYS.between(today, g.getTargetDate()) : 365;
            GoalImpactDto dto = new GoalImpactDto();
            dto.setGoalName(g.getGoalName());
            dto.setPriority(g.getPriority());
            dto.setRemainingNeed(BigDecimal.valueOf(remaining).setScale(2, RoundingMode.HALF_UP));

            if (remaining <= 0) {
                dto.setStatus("goal_reached");
                dto.setExtraMonthlyNeeded(BigDecimal.ZERO);
                dto.setExtensionDaysNeeded(0);
            } else if (daysLeft <= 0) {
                dto.setStatus("deadline_passed");
                dto.setExtraMonthlyNeeded(BigDecimal.ZERO);
            } else {
                double monthsLeft = daysLeft / 30.0;
                double reqBefore = remaining / monthsLeft;
                double reqAfter = (remaining + price.doubleValue()) / monthsLeft;
                String status;
                if (reqBefore > capacity) status = "already_off_track";
                else if (reqAfter > capacity) status = "delayed_by_purchase";
                else status = "on_track_after_purchase";
                dto.setStatus(status);
                dto.setExtraMonthlyNeeded(BigDecimal.valueOf(reqAfter - reqBefore).setScale(2, RoundingMode.HALF_UP));
                if ("on_track_after_purchase".equals(status)) {
                    dto.setExtensionDaysNeeded(0);
                } else if (capacity > 0) {
                    int ext = Math.max(0, (int) Math.ceil(((remaining + price.doubleValue()) / capacity) * 30.0) - (int) daysLeft);
                    dto.setExtensionDaysNeeded(ext);
                }
            }
            list.add(dto);
        }
        return list;
    }

    private BigDecimal extractAmountFromText(String text) {
        if (text == null) return null;
        Matcher m = AMOUNT_PATTERN.matcher(text);
        if (!m.find()) return null;
        try {
            double val = Double.parseDouble(m.group(1).replace(",", ""));
            String unit = m.group(2);
            if (unit != null) {
                String u = unit.toLowerCase();
                if ("k".equals(u)) val *= 1000;
                else val *= 100000;
            }
            return BigDecimal.valueOf(val).setScale(2, RoundingMode.HALF_UP);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private String extractItemFromText(String text) {
        if (text == null || text.isBlank()) return "Planned Purchase";
        String cleaned = AMOUNT_PATTERN.matcher(text).replaceFirst(" ")
                .replaceAll("(?i)\\b(can|i|buy|purchase|worth|for|of|costing|around|about|rs\\.?|inr|should|afford|with|emi|get|new|a|an|the)\\b", " ")
                .replaceAll("[₹?!.,]+", " ")
                .replaceAll("\\s+", " ")
                .trim();
        return cleaned.isEmpty() ? "Planned Purchase" : cleaned;
    }
}
