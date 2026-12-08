package com.finsafe.dto;

import java.math.BigDecimal;
import java.util.List;

public class PurchaseDtos {

    public static class AnalyzeRequest {
        private String query;
        private String item;
        private BigDecimal price;
        private String paymentMethod; // 'AUTO', 'UPFRONT', or 'EMI'

        public AnalyzeRequest() {}

        public AnalyzeRequest(String item, BigDecimal price, String paymentMethod) {
            this.item = item;
            this.price = price;
            this.paymentMethod = paymentMethod;
        }

        public String getQuery() { return query; }
        public void setQuery(String query) { this.query = query; }

        public String getItem() { return item; }
        public void setItem(String item) { this.item = item; }

        public BigDecimal getPrice() { return price; }
        public void setPrice(BigDecimal price) { this.price = price; }

        public String getPaymentMethod() { return paymentMethod; }
        public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }
    }

    public static class PaymentOptionDto {
        private String option;
        private String verdict;
        private Integer tenureMonths;
        private Double annualRatePercent;
        private BigDecimal monthlyPayment;
        private BigDecimal totalCost;
        private BigDecimal extraCost;
        private BigDecimal balanceAfterBadCase;

        public PaymentOptionDto() {}

        public String getOption() { return option; }
        public void setOption(String option) { this.option = option; }

        public String getVerdict() { return verdict; }
        public void setVerdict(String verdict) { this.verdict = verdict; }

        public Integer getTenureMonths() { return tenureMonths; }
        public void setTenureMonths(Integer tenureMonths) { this.tenureMonths = tenureMonths; }

        public Double getAnnualRatePercent() { return annualRatePercent; }
        public void setAnnualRatePercent(Double annualRatePercent) { this.annualRatePercent = annualRatePercent; }

        public BigDecimal getMonthlyPayment() { return monthlyPayment; }
        public void setMonthlyPayment(BigDecimal monthlyPayment) { this.monthlyPayment = monthlyPayment; }

        public BigDecimal getTotalCost() { return totalCost; }
        public void setTotalCost(BigDecimal totalCost) { this.totalCost = totalCost; }

        public BigDecimal getExtraCost() { return extraCost; }
        public void setExtraCost(BigDecimal extraCost) { this.extraCost = extraCost; }

        public BigDecimal getBalanceAfterBadCase() { return balanceAfterBadCase; }
        public void setBalanceAfterBadCase(BigDecimal balanceAfterBadCase) { this.balanceAfterBadCase = balanceAfterBadCase; }
    }

    public static class GoalImpactDto {
        private String goalName;
        private String priority;
        private String status;
        private BigDecimal remainingNeed;
        private BigDecimal extraMonthlyNeeded;
        private Integer extensionDaysNeeded;

        public GoalImpactDto() {}

        public String getGoalName() { return goalName; }
        public void setGoalName(String goalName) { this.goalName = goalName; }

        public String getPriority() { return priority; }
        public void setPriority(String priority) { this.priority = priority; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }

        public BigDecimal getRemainingNeed() { return remainingNeed; }
        public void setRemainingNeed(BigDecimal remainingNeed) { this.remainingNeed = remainingNeed; }

        public BigDecimal getExtraMonthlyNeeded() { return extraMonthlyNeeded; }
        public void setExtraMonthlyNeeded(BigDecimal extraMonthlyNeeded) { this.extraMonthlyNeeded = extraMonthlyNeeded; }

        public Integer getExtensionDaysNeeded() { return extensionDaysNeeded; }
        public void setExtensionDaysNeeded(Integer extensionDaysNeeded) { this.extensionDaysNeeded = extensionDaysNeeded; }
    }

    public static class ChatRequest {
        private String query;

        public ChatRequest() {}
        public ChatRequest(String query) { this.query = query; }

        public String getQuery() { return query; }
        public void setQuery(String query) { this.query = query; }
    }

    public static class ChatResponse {
        private String intent;
        private Double confidence;
        private BigDecimal amount;
        private String answer;
        private String engine;
        private AnalyzeResponse decision;

        public ChatResponse() {}

        public String getIntent() { return intent; }
        public void setIntent(String intent) { this.intent = intent; }

        public Double getConfidence() { return confidence; }
        public void setConfidence(Double confidence) { this.confidence = confidence; }

        public BigDecimal getAmount() { return amount; }
        public void setAmount(BigDecimal amount) { this.amount = amount; }

        public String getAnswer() { return answer; }
        public void setAnswer(String answer) { this.answer = answer; }

        public String getEngine() { return engine; }
        public void setEngine(String engine) { this.engine = engine; }

        public AnalyzeResponse getDecision() { return decision; }
        public void setDecision(AnalyzeResponse decision) { this.decision = decision; }
    }

    public static class AnalyzeResponse {
        private Long decisionId;
        private String item;
        private BigDecimal price;
        private String intent;
        private Double confidence;
        private String finalRecommendation; // 'Buy Now', 'EMI', 'Wait', 'Not Recommended'
        private String candidateRecommendation;
        private String validatorStatus; // 'PASS', 'MODIFY', 'REJECT'
        private BigDecimal balanceBeforePurchase;
        private BigDecimal projectedBalanceTypical;
        private BigDecimal projectedBalanceBadCase;
        private BigDecimal maxSafePurchase;
        private String forecastMethod;
        private String analysisSource; // 'PYTHON_AI_ENGINE' or 'JAVA_SAFETY_FALLBACK'
        private List<String> triggeredRules;
        private List<String> reasons;
        private List<PaymentOptionDto> paymentOptions;
        private List<GoalImpactDto> goalImpacts;
        private String explanation;

        public AnalyzeResponse() {}

        public Long getDecisionId() { return decisionId; }
        public void setDecisionId(Long decisionId) { this.decisionId = decisionId; }

        public String getItem() { return item; }
        public void setItem(String item) { this.item = item; }

        public BigDecimal getPrice() { return price; }
        public void setPrice(BigDecimal price) { this.price = price; }

        public String getIntent() { return intent; }
        public void setIntent(String intent) { this.intent = intent; }

        public Double getConfidence() { return confidence; }
        public void setConfidence(Double confidence) { this.confidence = confidence; }

        public String getFinalRecommendation() { return finalRecommendation; }
        public void setFinalRecommendation(String finalRecommendation) { this.finalRecommendation = finalRecommendation; }

        public String getCandidateRecommendation() { return candidateRecommendation; }
        public void setCandidateRecommendation(String candidateRecommendation) { this.candidateRecommendation = candidateRecommendation; }

        public String getValidatorStatus() { return validatorStatus; }
        public void setValidatorStatus(String validatorStatus) { this.validatorStatus = validatorStatus; }

        public BigDecimal getBalanceBeforePurchase() { return balanceBeforePurchase; }
        public void setBalanceBeforePurchase(BigDecimal balanceBeforePurchase) { this.balanceBeforePurchase = balanceBeforePurchase; }

        public BigDecimal getProjectedBalanceTypical() { return projectedBalanceTypical; }
        public void setProjectedBalanceTypical(BigDecimal projectedBalanceTypical) { this.projectedBalanceTypical = projectedBalanceTypical; }

        public BigDecimal getProjectedBalanceBadCase() { return projectedBalanceBadCase; }
        public void setProjectedBalanceBadCase(BigDecimal projectedBalanceBadCase) { this.projectedBalanceBadCase = projectedBalanceBadCase; }

        public BigDecimal getMaxSafePurchase() { return maxSafePurchase; }
        public void setMaxSafePurchase(BigDecimal maxSafePurchase) { this.maxSafePurchase = maxSafePurchase; }

        public String getForecastMethod() { return forecastMethod; }
        public void setForecastMethod(String forecastMethod) { this.forecastMethod = forecastMethod; }

        public String getAnalysisSource() { return analysisSource; }
        public void setAnalysisSource(String analysisSource) { this.analysisSource = analysisSource; }

        public List<String> getTriggeredRules() { return triggeredRules; }
        public void setTriggeredRules(List<String> triggeredRules) { this.triggeredRules = triggeredRules; }

        public List<String> getReasons() { return reasons; }
        public void setReasons(List<String> reasons) { this.reasons = reasons; }

        public List<PaymentOptionDto> getPaymentOptions() { return paymentOptions; }
        public void setPaymentOptions(List<PaymentOptionDto> paymentOptions) { this.paymentOptions = paymentOptions; }

        public List<GoalImpactDto> getGoalImpacts() { return goalImpacts; }
        public void setGoalImpacts(List<GoalImpactDto> goalImpacts) { this.goalImpacts = goalImpacts; }

        public String getExplanation() { return explanation; }
        public void setExplanation(String explanation) { this.explanation = explanation; }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private Long decisionId;
            private String item;
            private BigDecimal price;
            private String intent;
            private Double confidence;
            private String finalRecommendation;
            private String candidateRecommendation;
            private String validatorStatus;
            private BigDecimal balanceBeforePurchase;
            private BigDecimal projectedBalanceTypical;
            private BigDecimal projectedBalanceBadCase;
            private BigDecimal maxSafePurchase;
            private String forecastMethod;
            private String analysisSource;
            private List<String> triggeredRules;
            private List<String> reasons;
            private List<PaymentOptionDto> paymentOptions;
            private List<GoalImpactDto> goalImpacts;
            private String explanation;

            public Builder decisionId(Long decisionId) { this.decisionId = decisionId; return this; }
            public Builder item(String item) { this.item = item; return this; }
            public Builder price(BigDecimal price) { this.price = price; return this; }
            public Builder intent(String intent) { this.intent = intent; return this; }
            public Builder confidence(Double confidence) { this.confidence = confidence; return this; }
            public Builder finalRecommendation(String finalRecommendation) { this.finalRecommendation = finalRecommendation; return this; }
            public Builder candidateRecommendation(String candidateRecommendation) { this.candidateRecommendation = candidateRecommendation; return this; }
            public Builder validatorStatus(String validatorStatus) { this.validatorStatus = validatorStatus; return this; }
            public Builder balanceBeforePurchase(BigDecimal balanceBeforePurchase) { this.balanceBeforePurchase = balanceBeforePurchase; return this; }
            public Builder projectedBalanceTypical(BigDecimal projectedBalanceTypical) { this.projectedBalanceTypical = projectedBalanceTypical; return this; }
            public Builder projectedBalanceBadCase(BigDecimal projectedBalanceBadCase) { this.projectedBalanceBadCase = projectedBalanceBadCase; return this; }
            public Builder maxSafePurchase(BigDecimal maxSafePurchase) { this.maxSafePurchase = maxSafePurchase; return this; }
            public Builder forecastMethod(String forecastMethod) { this.forecastMethod = forecastMethod; return this; }
            public Builder analysisSource(String analysisSource) { this.analysisSource = analysisSource; return this; }
            public Builder triggeredRules(List<String> triggeredRules) { this.triggeredRules = triggeredRules; return this; }
            public Builder reasons(List<String> reasons) { this.reasons = reasons; return this; }
            public Builder paymentOptions(List<PaymentOptionDto> paymentOptions) { this.paymentOptions = paymentOptions; return this; }
            public Builder goalImpacts(List<GoalImpactDto> goalImpacts) { this.goalImpacts = goalImpacts; return this; }
            public Builder explanation(String explanation) { this.explanation = explanation; return this; }

            public AnalyzeResponse build() {
                AnalyzeResponse res = new AnalyzeResponse();
                res.setDecisionId(this.decisionId);
                res.setItem(this.item);
                res.setPrice(this.price);
                res.setIntent(this.intent);
                res.setConfidence(this.confidence);
                res.setFinalRecommendation(this.finalRecommendation);
                res.setCandidateRecommendation(this.candidateRecommendation);
                res.setValidatorStatus(this.validatorStatus);
                res.setBalanceBeforePurchase(this.balanceBeforePurchase);
                res.setProjectedBalanceTypical(this.projectedBalanceTypical);
                res.setProjectedBalanceBadCase(this.projectedBalanceBadCase);
                res.setMaxSafePurchase(this.maxSafePurchase);
                res.setForecastMethod(this.forecastMethod);
                res.setAnalysisSource(this.analysisSource);
                res.setTriggeredRules(this.triggeredRules);
                res.setReasons(this.reasons);
                res.setPaymentOptions(this.paymentOptions);
                res.setGoalImpacts(this.goalImpacts);
                res.setExplanation(this.explanation);
                return res;
            }
        }
    }
}
