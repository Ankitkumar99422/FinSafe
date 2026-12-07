from app.finance.decision_config import MIN_SAFETY_BALANCE


def check_affordability(forecast, purchase_amount, safety_reserve=MIN_SAFETY_BALANCE):
    """
    Evaluate whether a purchase is affordable under typical
    and adverse cash-flow scenarios.
    """

    if purchase_amount < 0:
        raise ValueError("Purchase amount cannot be negative.")

    if safety_reserve < 0:
        raise ValueError("Safety reserve cannot be negative.")

    typical_balance = float(forecast["projected_balance_typical"])
    bad_case_balance = float(forecast["projected_balance_bad_case"])

    after_typical = typical_balance - purchase_amount
    after_bad = bad_case_balance - purchase_amount

    max_safe_purchase = max(0.0, bad_case_balance - safety_reserve)
    typical_capacity = max(0.0, typical_balance - safety_reserve)

    if purchase_amount <= max_safe_purchase:
        verdict = "affordable"
    elif purchase_amount <= typical_capacity:
        verdict = "risky"
    else:
        verdict = "not_affordable"

    return {
        "verdict": verdict,
        "purchase_amount": float(purchase_amount),
        "max_safe_purchase": round(max_safe_purchase, 2),
        "typical_capacity": round(typical_capacity, 2),
        "safety_reserve": float(safety_reserve),
        "min_safety_balance": float(safety_reserve),
        "balance_after_typical": round(after_typical, 2),
        "balance_after_bad_case": round(after_bad, 2),
        "shortfall_typical": round(max(0.0, safety_reserve - after_typical), 2),
        "shortfall_bad_case": round(max(0.0, safety_reserve - after_bad), 2),
        "forecast_status": forecast.get("forecast_status", "normal"),
        "uncertain_items": forecast.get("uncertain_items", []),
    }
