from app.finance.decision_config import MIN_SAFETY_BALANCE
from app.finance.affordability import check_affordability


def calculate_emi(principal, annual_rate, tenure_months):
    if principal <= 0:
        raise ValueError("Principal must be positive.")

    if annual_rate < 0:
        raise ValueError("Interest rate cannot be negative.")

    if tenure_months <= 0:
        raise ValueError("Tenure must be positive.")

    monthly_rate = annual_rate / (12 * 100)

    if monthly_rate == 0:
        return principal / tenure_months

    emi = (
        principal
        * monthly_rate
        * (1 + monthly_rate) ** tenure_months
        / ((1 + monthly_rate) ** tenure_months - 1)
    )

    return emi


def compare_payment_options(forecast, purchase_amount, emi_offers, safety_reserve=MIN_SAFETY_BALANCE):
    if purchase_amount <= 0:
        raise ValueError("Purchase amount must be positive.")

    horizon_days = int(forecast.get("horizon_days", 30))

    if horizon_days <= 0:
        raise ValueError("Forecast horizon must be positive.")

    # Approximate number of monthly instalments in the forecast.
    installments_in_horizon = (horizon_days + 29) // 30

    options = []

    # Buy now option
    buy_result = check_affordability(forecast, purchase_amount, safety_reserve=safety_reserve)

    options.append({
        "option": "buy_now",
        "verdict": buy_result["verdict"],
        "amount": float(purchase_amount),
        "extra_cost": 0.0,
        "monthly_installment": 0.0,
        "monthly_payment": 0.0,
        "total_payment": float(purchase_amount),
        "total_cost": float(purchase_amount),
        "balance_after_bad_case": buy_result["balance_after_bad_case"],
    })

    # EMI options
    for offer in emi_offers:

        tenure = int(offer["tenure_months"])
        annual_rate = float(offer["annual_rate_percent"])

        emi = calculate_emi(purchase_amount, annual_rate, tenure)

        total_payment = emi * tenure
        extra_cost = total_payment - purchase_amount

        # Calculate the total EMI obligation during the forecast.
        emi_outflow_in_horizon = emi * min(installments_in_horizon, tenure)

        emi_result = check_affordability(forecast, emi_outflow_in_horizon, safety_reserve=safety_reserve)

        options.append({
            "option": "emi",
            "verdict": emi_result["verdict"],
            "tenure_months": tenure,
            "annual_rate_percent": annual_rate,
            "monthly_installment": round(emi, 2),
            "monthly_payment": round(emi, 2),
            "installments_in_horizon": min(installments_in_horizon, tenure),
            "forecast_period_emi_total": round(emi_outflow_in_horizon, 2),
            "total_payment": round(total_payment, 2),
            "total_cost": round(total_payment, 2),
            "extra_cost": round(extra_cost, 2),
            "balance_after_bad_case": emi_result["balance_after_bad_case"],
        })

    return {
        "purchase_amount": float(purchase_amount),
        "options": options,
        "forecast_status": forecast.get("forecast_status", "normal"),
        "uncertain_items": forecast.get("uncertain_items", []),
    }
