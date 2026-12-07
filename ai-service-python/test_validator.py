from app.validator.safety_validator import validate, VALIDATOR_CONFIG


def create_candidate():
    return {
        "purchase_amount": 8000.0,

        "forecast": {
            "current_balance": 20000.0,
            "expected_income": 30000.0,
            "expected_fixed_expenses": 5000.0,
            "projected_balance_typical": 25000.0,
            "projected_balance_bad_case": 15000.0
        },

        "recommendation": "EMI",

        "chosen_option": {
            "option": "emi",
            "verdict": "affordable",
            "monthly_payment": 1500.0,
            "extra_cost": 500.0
        },

        "options": [],

        "goal_warnings": [],

        "max_safe_purchase": 12000.0,

        "forecast_status": "normal",

        "uncertain_items": []
    }


def run_test(label, candidate):
    result = validate(candidate)

    print(
        label,
        "| Status:", result["status"],
        "| Recommendation:", result["recommendation"],
        "| Reasons:", result["reasons"],
        "| Audit Trail:", result["audit_trail"]
    )

# V1: Invalid input
candidate = create_candidate()
del candidate["purchase_amount"]
run_test("V1 - Invalid input", candidate)


# V2: Unaffordable selected option
candidate = create_candidate()
candidate["chosen_option"]["verdict"] = "risky"
run_test("V2 - Unaffordable option", candidate)


# V3: Uncertain forecast
candidate = create_candidate()
candidate["forecast_status"] = "uncertain"
candidate["uncertain_items"] = [{"item": "Salary"}]
run_test("V3 - Uncertain forecast", candidate)


# V4: Minimum safety balance
candidate = create_candidate()
VALIDATOR_CONFIG["min_safety_balance"] = 15000
run_test("V4 - Safety balance", candidate)
VALIDATOR_CONFIG["min_safety_balance"] = 0


# V5: Insufficient cash today
candidate = create_candidate()

candidate["recommendation"] = "Buy Now"

candidate["chosen_option"] = {
    "option": "buy_now",
    "verdict": "affordable"
}

candidate["forecast"]["current_balance"] = 5000
candidate["purchase_amount"] = 8000

run_test("V5 - Cash on hand", candidate)


# V6: EMI to income ratio
candidate = create_candidate()
VALIDATOR_CONFIG["max_emi_to_income_ratio"] = 0.04
run_test("V6 - EMI income ratio", candidate)
VALIDATOR_CONFIG["max_emi_to_income_ratio"] = None


# V7: Existing EMI obligations
candidate = create_candidate()
candidate["existing_monthly_emi"] = 2000
VALIDATOR_CONFIG["max_total_emi_to_income_ratio"] = 0.10
run_test("V7 - Existing EMI", candidate)
VALIDATOR_CONFIG["max_total_emi_to_income_ratio"] = None


# V8: Protected savings goal
candidate = create_candidate()
candidate["goal_warnings"] = [
    {
        "goal_name": "Laptop",
        "priority": "High",
        "status": "delayed_by_purchase"
    }
]
VALIDATOR_CONFIG["protected_goal_priorities"] = ["High"]
run_test("V8 - Goal protection", candidate)
VALIDATOR_CONFIG["protected_goal_priorities"] = []


# V9: Audit trail
candidate = create_candidate()
run_test("V9 - Audit trail", candidate)