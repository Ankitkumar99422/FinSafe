from app.finance.affordability import check_affordability
from app.finance.payment_options import compare_payment_options
from app.finance.goal_impact import calculate_goal_impact
from app.finance.decision_config import EMI_CHOICE_RULE
from app.validator.safety_validator import validate


def make_decision(forecast, purchase_amount, emi_offers, goals, today):
    comparison = compare_payment_options(forecast, purchase_amount, emi_offers)
    options = comparison["options"]
    buy_now = options[0]

    if EMI_CHOICE_RULE == "lowest_cost":
        pick_key = lambda o: o["extra_cost"]
    else:
        pick_key = lambda o: (-o["balance_after_bad_case"], o["extra_cost"])

    affordable_emis = sorted(
        [
            option for option in options
            if option["option"] == "emi" and option["verdict"] == "affordable"
        ],
        key=pick_key,
    )

    if buy_now["verdict"] == "affordable":
        recommendation = "Buy Now"
        chosen = buy_now
    elif affordable_emis:
        recommendation = "EMI"
        chosen = affordable_emis[0]
    elif any(option["verdict"] == "risky" for option in options):
        recommendation = "Wait"
        chosen = None
    else:
        recommendation = "Not Recommended"
        chosen = None

    goal_impacts = [
        calculate_goal_impact(goal, forecast, purchase_amount, today)
        for goal in goals
    ]

    goal_warnings = [
        goal for goal in goal_impacts
        if goal["status"] in ("delayed_by_purchase", "already_off_track")
    ]

    affordability = check_affordability(forecast, purchase_amount)

    chosen_option = None
    if chosen is not None:
        chosen_option = chosen.copy()
        if "monthly_installment" in chosen_option:
            chosen_option["monthly_payment"] = chosen_option["monthly_installment"]

    candidate = {
        "purchase_amount": float(purchase_amount),
        "forecast": forecast,
        "recommendation": recommendation,
        "chosen_option": chosen_option,
        "options": options,
        "goal_warnings": goal_warnings,
        "affordability": affordability,
        "max_safe_purchase": affordability["max_safe_purchase"],
        "forecast_status": forecast["forecast_status"],
        "uncertain_items": forecast["uncertain_items"],
    }

    validation = validate(candidate)

    return {
        "candidate": candidate,
        "validation": validation,
        "final_recommendation": validation["recommendation"],
    }
