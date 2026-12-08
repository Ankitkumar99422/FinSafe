from __future__ import annotations

import json
import re
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional

import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field

from app.explanation import templates
from app.finance.cashflow import forecast_cashflow
from app.finance.decision import make_decision
from app.finance.goal_impact import calculate_goal_impact
from app.forecasting.xgboost_model import METRICS_PATH, MODEL_PATH
from app.model.intent_model import extract_amount, predict_intent
from app.model.workflow import ask as run_langgraph_agent, build_agent
from app.validator.safety_validator import validate

DEFAULT_SAFETY_RESERVE = 10000.0

PRODUCTION_VALIDATOR_CONFIG = {
    "min_safety_balance": DEFAULT_SAFETY_RESERVE,
    "max_emi_to_income_ratio": 0.40,
    "max_total_emi_to_income_ratio": 0.45,
    "protected_goal_priorities": ["HIGH"],
    "require_cash_on_hand_for_buy_now": True,
    "uncertain_forecast_action": "Wait",
}

DEFAULT_EMI_OFFERS = [
    {"tenure_months": 3, "annual_rate_percent": 12.0},
    {"tenure_months": 6, "annual_rate_percent": 14.0},
    {"tenure_months": 12, "annual_rate_percent": 15.0},
]

RULE_ID_MAP = {
    "V1": "V1_INPUT_SANITY",
    "V2": "V2_PAYMENT_AFFORDABILITY",
    "V3": "V3_FORECAST_UNCERTAINTY",
    "V4": "V4_SAFETY_BUFFER",
    "V5": "V5_CASH_ON_HAND",
    "V6": "V6_NEW_EMI_BURDEN",
    "V7": "V7_EXISTING_OBLIGATIONS",
    "V8": "V8_GOAL_PROTECTION",
    "V9": "V9_AUDIT_LOG",
}

app = FastAPI(
    title="FinSafe AI & Financial Decision Engine",
    description="Hybrid Scikit-learn NLP + XGBoost Cash-Flow + LangGraph + V1-V9 Deterministic Safety Validator",
    version="2.0.0",
)


class TransactionItem(BaseModel):
    transactionDate: str
    deposit: float = 0.0
    withdrawal: float = 0.0
    category: str = "Other"
    balance: Optional[float] = None


class EmiItem(BaseModel):
    loanName: str = "EMI"
    monthlyInstallment: float = 0.0
    remainingMonths: int = 0


class GoalInput(BaseModel):
    goalName: Optional[str] = None
    name: Optional[str] = None
    targetAmount: float = 0.0
    savedAmount: float = 0.0
    targetDate: Optional[str] = None
    priority: str = "HIGH"


class EmiOfferInput(BaseModel):
    tenureMonths: int = Field(alias="tenure_months", default=6)
    annualRatePercent: float = Field(alias="annual_rate_percent", default=14.0)

    model_config = {"populate_by_name": True}


class IntentRequest(BaseModel):
    query: str


class IntentResponse(BaseModel):
    intent: str
    confidence: float
    amount: Optional[float] = None
    item: str


class AnalyzeRequest(BaseModel):
    query: Optional[str] = None
    item: Optional[str] = None
    price: Optional[float] = None
    paymentMethod: str = "AUTO"
    currentBalance: float = 0.0
    monthlyIncome: float = 0.0
    monthlyExpenses: float = 0.0
    monthlyEmi: float = 0.0
    balanceIncludesIncome: bool = False
    horizonDays: int = 30
    safetyReserve: float = DEFAULT_SAFETY_RESERVE
    today: Optional[str] = None
    transactions: List[TransactionItem] = Field(default_factory=list)
    emis: List[EmiItem] = Field(default_factory=list)
    goals: List[GoalInput] = Field(default_factory=list)
    emiOffers: List[EmiOfferInput] = Field(default_factory=list)


class ChatRequest(BaseModel):
    query: str
    currentBalance: float = 0.0
    monthlyIncome: float = 0.0
    monthlyExpenses: float = 0.0
    monthlyEmi: float = 0.0
    balanceIncludesIncome: bool = False
    horizonDays: int = 30
    today: Optional[str] = None
    transactions: List[TransactionItem] = Field(default_factory=list)
    emis: List[EmiItem] = Field(default_factory=list)
    goals: List[GoalInput] = Field(default_factory=list)


def _extract_item_name(raw_query: Optional[str], explicit_item: Optional[str]) -> str:
    if explicit_item and explicit_item.strip():
        return explicit_item.strip()
    if not raw_query:
        return "Planned Purchase"
    cleaned = re.sub(
        r"(?:₹|rs\.?|inr)?\s*\d[\d,]*(?:\.\d+)?\s*(k|lakhs?|lacs?)?\b",
        " ",
        raw_query,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(
        r"\b(can|i|buy|purchase|worth|for|of|costing|around|about|rs\.?|inr|should|afford|with|emi|get|new|a|an|the|my|me|to|is|it|safe)\b",
        " ",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r"[₹?!.,]+", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned.title() if cleaned else "Planned Purchase"


def _normalize_goals(goals: List[GoalInput], default_deadline: str) -> List[Dict[str, Any]]:
    normalized = []
    for g in goals:
        name = (g.goalName or g.name or "Savings Goal").strip()
        normalized.append(
            {
                "goal_name": name,
                "target_amount": float(g.targetAmount),
                "current_amount": float(g.savedAmount),
                "deadline": g.targetDate or default_deadline,
                "priority": (g.priority or "HIGH").upper(),
            }
        )
    return normalized


def _transactions_to_df(transactions: List[TransactionItem], fallback_balance: float) -> pd.DataFrame:
    rows = []
    running = fallback_balance
    for tx in transactions:
        bal = tx.balance if tx.balance is not None else running
        rows.append(
            {
                "transaction_date": tx.transactionDate,
                "deposit": float(tx.deposit),
                "withdrawal": float(tx.withdrawal),
                "category": tx.category,
                "balance": float(bal),
            }
        )
    df = pd.DataFrame(rows)
    if not df.empty:
        df["transaction_date"] = pd.to_datetime(df["transaction_date"])
        df = df.sort_values("transaction_date").reset_index(drop=True)
    return df


def _build_forecast(req: AnalyzeRequest | ChatRequest, today_str: str) -> Dict[str, Any]:
    if req.transactions:
        df = _transactions_to_df(req.transactions, req.currentBalance)
        try:
            forecast = forecast_cashflow(
                df,
                req.currentBalance,
                today_str,
                horizon_days=req.horizonDays,
            )
            # Ensure existing EMIs not present in Rent category are accounted for when profile monthlyEmi > 0
            if req.monthlyEmi > 0 and forecast.get("expected_fixed_expenses", 0.0) == 0.0:
                forecast["expected_fixed_expenses"] = round(req.monthlyEmi, 2)
                forecast["projected_balance_typical"] = round(
                    forecast["projected_balance_typical"] - req.monthlyEmi, 2
                )
                forecast["projected_balance_bad_case"] = round(
                    forecast["projected_balance_bad_case"] - req.monthlyEmi, 2
                )
            return forecast
        except ValueError:
            pass

    income = float(req.monthlyIncome)
    expenses = float(req.monthlyExpenses)
    emi = float(req.monthlyEmi)
    balance = float(req.currentBalance)
    includes_income = bool(getattr(req, "balanceIncludesIncome", False))

    bad_case_expenses = expenses * 1.25
    if includes_income:
        # Available Balance already includes monthly income; predict from Available Balance only
        projected_typical = balance - expenses - emi
        projected_bad_case = balance - bad_case_expenses - emi
        method_name = "available_balance_stress_25pct"
    else:
        projected_typical = balance + income - expenses - emi
        projected_bad_case = balance + income - bad_case_expenses - emi
        method_name = "profile_stress_baseline_25pct"

    monthly_surplus = income - expenses - emi

    return {
        "horizon_days": int(req.horizonDays),
        "current_balance": round(balance, 2),
        "expected_income": round(income, 2),
        "expected_fixed_expenses": round(expenses + emi, 2),
        "irregular_net_typical": round(-expenses, 2),
        "irregular_net_bad_case": round(-bad_case_expenses, 2),
        "projected_balance_typical": round(projected_typical, 2),
        "projected_balance_bad_case": round(projected_bad_case, 2),
        "monthly_surplus": round(monthly_surplus, 2),
        "forecast_status": "normal",
        "forecast_method": method_name,
        "uncertain_items": [],
    }


def _map_rule_codes(audit_trail: List[Dict[str, str]], status: str) -> List[str]:
    codes: List[str] = []
    for entry in audit_trail:
        rid = entry.get("rule_id", "")
        if rid == "V9" and status == "PASS":
            continue
        mapped = RULE_ID_MAP.get(rid, rid)
        if mapped and mapped not in codes:
            codes.append(mapped)
    return codes


@app.get("/health")
def health() -> Dict[str, Any]:
    metrics = {}
    if METRICS_PATH.exists():
        try:
            metrics = json.loads(METRICS_PATH.read_text())
        except Exception:
            metrics = {}
    return {
        "status": "UP",
        "service": "FinSafe Python AI Engine",
        "intentModelLoaded": Path(__file__).with_name("model").joinpath("intent_model.joblib").exists(),
        "xgboostModelLoaded": MODEL_PATH.exists(),
        "selectedForecaster": metrics.get("selected_forecaster", "profile_stress_baseline_25pct"),
        "validatorRules": ["V1", "V2", "V3", "V4", "V5", "V6", "V7", "V8", "V9"],
    }


@app.post("/api/v1/intent", response_model=IntentResponse)
def detect_intent(req: IntentRequest) -> IntentResponse:
    intent, confidence = predict_intent(req.query)
    amount = extract_amount(req.query)
    item = _extract_item_name(req.query, None)
    return IntentResponse(
        intent=intent,
        confidence=confidence,
        amount=amount,
        item=item,
    )


@app.post("/api/v1/analyze")
def analyze_purchase(req: AnalyzeRequest) -> Dict[str, Any]:
    today_str = req.today or date.today().isoformat()
    default_goal_deadline = (date.today() + timedelta(days=365)).isoformat()

    raw_text = (req.query or req.item or "").strip()
    if raw_text:
        intent, confidence = predict_intent(raw_text)
        extracted_price = extract_amount(raw_text)
    else:
        intent, confidence = "check_purchase", 1.0
        extracted_price = None

    price = req.price if req.price is not None else (extracted_price if extracted_price is not None else 0.0)
    item_name = _extract_item_name(req.query, req.item)

    forecast = _build_forecast(req, today_str)
    safety_reserve = max(0.0, float(req.safetyReserve))
    max_safe_purchase = round(max(0.0, forecast["projected_balance_bad_case"] - safety_reserve), 2)

    validator_cfg = {
        **PRODUCTION_VALIDATOR_CONFIG,
        "min_safety_balance": safety_reserve,
    }

    # Handle V1 invalid price directly before running financial engine math
    if price <= 0:
        bad_candidate = {
            "purchase_amount": price,
            "forecast": forecast,
            "recommendation": "Not Recommended",
            "chosen_option": None,
            "options": [],
            "goal_warnings": [],
            "max_safe_purchase": max_safe_purchase,
            "forecast_status": forecast["forecast_status"],
            "uncertain_items": forecast["uncertain_items"],
            "existing_monthly_emi": float(req.monthlyEmi),
        }
        validation = validate(bad_candidate, config=validator_cfg)
        return {
            "item": item_name,
            "price": round(price, 2),
            "intent": intent,
            "confidence": confidence,
            "finalRecommendation": "Not Recommended",
            "candidateRecommendation": "Not Recommended",
            "validatorStatus": validation["status"],
            "balanceBeforePurchase": forecast["current_balance"],
            "projectedBalanceTypical": forecast["projected_balance_typical"],
            "projectedBalanceBadCase": forecast["projected_balance_bad_case"],
            "maxSafePurchase": max_safe_purchase,
            "forecastMethod": forecast["forecast_method"],
            "triggeredRules": _map_rule_codes(validation["audit_trail"], validation["status"]),
            "reasons": validation["reasons"],
            "paymentOptions": [],
            "goalImpacts": [],
            "explanation": "Recommendation: NOT RECOMMENDED. Purchase price must be positive.",
        }

    emi_offers = (
        [{"tenure_months": o.tenureMonths, "annual_rate_percent": o.annualRatePercent} for o in req.emiOffers]
        if req.emiOffers
        else DEFAULT_EMI_OFFERS
    )
    normalized_goals = _normalize_goals(req.goals, default_goal_deadline)

    decision_result = make_decision(
        forecast=forecast,
        purchase_amount=price,
        emi_offers=emi_offers,
        goals=normalized_goals,
        today=today_str,
        safety_reserve=safety_reserve,
        validator_config=validator_cfg,
        existing_monthly_emi=float(req.monthlyEmi),
    )

    candidate = decision_result["candidate"]
    validation = decision_result["validation"]
    final_rec = decision_result["final_recommendation"] or "Not Recommended"

    # Enforce Rule V5 (cash on hand) and V6/V7 (DTI ratio) on compared payment options
    income_for_dti = float(forecast.get("expected_income") or req.monthlyIncome or 0.0)
    existing_emi = float(req.monthlyEmi or 0.0)
    for opt in candidate.get("options", []):
        if opt.get("option") == "buy_now" and forecast["current_balance"] < float(price):
            opt["verdict"] = "insufficient_cash"
        elif opt.get("option") == "emi":
            m_pay = float(opt.get("monthly_payment", 0.0))
            if (
                income_for_dti <= 0
                or m_pay / income_for_dti > 0.40
                or (existing_emi + m_pay) / income_for_dti > 0.45
            ):
                opt["verdict"] = "high_dti"

    # Build clear explanation from ML templates
    explanation = templates.explain_decision(
        {
            **decision_result,
            "final_recommendation": final_rec,
        }
    )

    payment_options = [
        {
            "option": opt.get("option"),
            "verdict": opt.get("verdict"),
            "tenureMonths": opt.get("tenure_months"),
            "annualRatePercent": opt.get("annual_rate_percent"),
            "monthlyPayment": opt.get("monthly_payment", 0.0),
            "totalCost": opt.get("total_cost", 0.0),
            "extraCost": opt.get("extra_cost", 0.0),
            "balanceAfterBadCase": opt.get("balance_after_bad_case", 0.0),
        }
        for opt in candidate.get("options", [])
    ]

    goal_impacts = [
        {
            "goalName": g.get("goal_name"),
            "priority": g.get("priority"),
            "status": g.get("status"),
            "remainingNeed": g.get("remaining_need", 0.0),
            "extraMonthlyNeeded": g.get("extra_monthly_needed", 0.0),
            "extensionDaysNeeded": g.get("extension_days_needed"),
        }
        for g in candidate.get("goal_impacts", [])
    ]

    reasons = list(validation["reasons"])
    if validation["status"] == "PASS" and reasons == ["Recommendation passed all enabled safety checks."]:
        reasons = []

    return {
        "item": item_name,
        "price": round(float(price), 2),
        "intent": intent,
        "confidence": confidence,
        "finalRecommendation": final_rec,
        "candidateRecommendation": candidate["recommendation"],
        "validatorStatus": validation["status"],
        "balanceBeforePurchase": forecast["current_balance"],
        "projectedBalanceTypical": forecast["projected_balance_typical"],
        "projectedBalanceBadCase": forecast["projected_balance_bad_case"],
        "maxSafePurchase": max_safe_purchase,
        "forecastMethod": forecast["forecast_method"],
        "triggeredRules": _map_rule_codes(validation["audit_trail"], validation["status"]),
        "reasons": reasons,
        "paymentOptions": payment_options,
        "goalImpacts": goal_impacts,
        "explanation": explanation,
    }


@app.post("/api/v1/chat")
def chat_assistant(req: ChatRequest) -> Dict[str, Any]:
    today_str = req.today or date.today().isoformat()
    default_goal_deadline = (date.today() + timedelta(days=365)).isoformat()

    # If sufficient real transaction history is present, invoke the compiled LangGraph agent directly
    if req.transactions:
        df = _transactions_to_df(req.transactions, req.currentBalance)
        if not df.empty and (pd.Timestamp(today_str) - df["transaction_date"].min()).days >= 60:
            try:
                normalized_goals = _normalize_goals(req.goals, default_goal_deadline)
                graph = build_agent(df, normalized_goals, DEFAULT_EMI_OFFERS)
                out = run_langgraph_agent(graph, req.query, today_str)
                return {
                    "intent": out.get("intent", "unknown"),
                    "confidence": out.get("confidence", 0.0),
                    "amount": out.get("amount"),
                    "answer": out.get("answer", ""),
                    "decision": out.get("decision"),
                    "engine": "LANGGRAPH_FULL_HISTORY",
                }
            except Exception:
                pass

    # Profile-backed assistant routing using Scikit-learn intent model + financial tools
    intent, confidence = predict_intent(req.query)
    amount = extract_amount(req.query)

    if intent in ("other", "unknown"):
        return {
            "intent": intent,
            "confidence": confidence,
            "amount": amount,
            "answer": templates.OUT_OF_SCOPE,
            "decision": None,
            "engine": "SCIKIT_INTENT_PROFILE",
        }

    if intent == "balance_query":
        return {
            "intent": intent,
            "confidence": confidence,
            "amount": amount,
            "answer": templates.explain_balance(req.currentBalance, today_str),
            "decision": None,
            "engine": "SCIKIT_INTENT_PROFILE",
        }

    if intent == "upcoming_expenses":
        if req.emis:
            lines = [f"- {e.loanName}: Rs {e.monthlyInstallment:,.0f}/month ({e.remainingMonths} months left)" for e in req.emis]
            total = sum(e.monthlyInstallment for e in req.emis) + req.monthlyExpenses
            answer = (
                "Upcoming monthly obligations:\n"
                + "\n".join(lines)
                + f"\nBaseline living expenses: Rs {req.monthlyExpenses:,.0f}\nTotal monthly outflow: Rs {total:,.0f}"
            )
        else:
            total = req.monthlyExpenses + req.monthlyEmi
            answer = (
                f"Estimated monthly expenses: Rs {req.monthlyExpenses:,.0f}, "
                f"monthly EMI: Rs {req.monthlyEmi:,.0f}. Total monthly outflow: Rs {total:,.0f}."
            )
        return {
            "intent": intent,
            "confidence": confidence,
            "amount": amount,
            "answer": answer,
            "decision": None,
            "engine": "SCIKIT_INTENT_PROFILE",
        }

    forecast = _build_forecast(req, today_str)
    normalized_goals = _normalize_goals(req.goals, default_goal_deadline)

    if intent == "goal_impact":
        impact_amount = amount or 0.0
        results = [calculate_goal_impact(g, forecast, impact_amount, today_str) for g in normalized_goals]
        return {
            "intent": intent,
            "confidence": confidence,
            "amount": amount,
            "answer": templates.explain_goals(results),
            "decision": None,
            "engine": "SCIKIT_INTENT_PROFILE",
        }

    if amount is None or amount <= 0:
        return {
            "intent": intent,
            "confidence": confidence,
            "amount": None,
            "answer": templates.ASK_AMOUNT,
            "decision": None,
            "engine": "SCIKIT_INTENT_PROFILE",
        }

    analysis_req = AnalyzeRequest(
        query=req.query,
        price=amount,
        currentBalance=req.currentBalance,
        monthlyIncome=req.monthlyIncome,
        monthlyExpenses=req.monthlyExpenses,
        monthlyEmi=req.monthlyEmi,
        horizonDays=req.horizonDays,
        today=today_str,
        transactions=req.transactions,
        emis=req.emis,
        goals=req.goals,
    )
    analysis = analyze_purchase(analysis_req)
    return {
        "intent": analysis["intent"],
        "confidence": analysis["confidence"],
        "amount": analysis["price"],
        "answer": analysis["explanation"],
        "decision": analysis,
        "engine": "SCIKIT_INTENT_PROFILE",
    }
