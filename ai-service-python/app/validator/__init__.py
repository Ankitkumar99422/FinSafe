import math

VALIDATOR_CONFIG = {

    "min_safety_balance": 0.0,

    "max_emi_to_income_ratio": None,

    "max_total_emi_to_income_ratio": None,

    "protected_goal_priorities": [],

    "require_cash_on_hand_for_buy_now": True,

    "uncertain_forecast_action": "Wait",

    "block_protected_goals": False
}

ALLOWED_RECOMMENDATIONS = {
    "Buy Now",
    "EMI",
    "Wait",
    "Not Recommended"
}

VALID_FORECAST_STATUSES = {
    "normal",
    "uncertain"
}

VALID_GOAL_PRIORITIES = {
    "High",
    "Medium",
    "Low"
}

VALID_GOAL_STATUSES = {
    "delayed_by_purchase",
    "off_track"
}

def is_number(value):
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )

def is_non_negative_number(value):
    return is_number(value) and value >= 0

def is_positive_number(value):
    return is_number(value) and value > 0

def valid_ratio(value):
    return (
        value is None
        or (
            is_number(value)
            and 0 <= value <= 1
        )
    )

def result(status, recommendation, reasons):
    return {
        "status": status,
        "recommendation": recommendation,
        "reasons": reasons
    }

def validate_config(config):
    if not isinstance(config, dict):
        return False, "Configuration must be a dictionary."

    required_config = {
        "min_safety_balance",
        "max_emi_to_income_ratio",
        "max_total_emi_to_income_ratio",
        "protected_goal_priorities",
        "require_cash_on_hand_for_buy_now",
        "uncertain_forecast_action",
        "block_protected_goals"
    }

    missing = required_config - config.keys()

    if missing:
        return False, "Missing configuration fields: " + ", ".join(sorted(missing))

    if not is_non_negative_number(config["min_safety_balance"]):
        return False, "min_safety_balance must be a non-negative finite number."

    if not valid_ratio(config["max_emi_to_income_ratio"]):
        return False, "max_emi_to_income_ratio must be between 0 and 1, or None."

    if not valid_ratio(config["max_total_emi_to_income_ratio"]):
        return False, "max_total_emi_to_income_ratio must be between 0 and 1, or None."

    priorities = config["protected_goal_priorities"]

    if not isinstance(priorities, list):
        return False, "protected_goal_priorities must be a list."

    for priority in priorities:
        if priority not in VALID_GOAL_PRIORITIES:
            return False, f"Invalid protected goal priority: {priority}"

    if not isinstance(config["require_cash_on_hand_for_buy_now"], bool):
        return False, "require_cash_on_hand_for_buy_now must be True or False."

    if not isinstance(config["block_protected_goals"], bool):
        return False, "block_protected_goals must be True or False."

    if config["uncertain_forecast_action"] != "Wait":
        return False, "uncertain_forecast_action currently supports only 'Wait'."

    return True, None

def validate(candidate, config=None):

    if config is None:
        config = VALIDATOR_CONFIG

    config_ok, config_error = validate_config(config)

    if not config_ok:
        return result(
            "REJECT",
            None,
            ["CONFIG_INVALID: " + config_error]
        )

    if not isinstance(candidate, dict):
        return result(
            "REJECT",
            None,
            ["V1_INPUT_INVALID: Candidate must be a dictionary."]
        )

    reasons = []

    status = "PASS"
    recommendation = candidate.get("recommendation")

    def modify(message):
        nonlocal status, recommendation

        if status != "REJECT":
            status = "MODIFY"
            recommendation = "Wait"

        reasons.append(message)

    def reject(message):
        nonlocal status, recommendation

        status = "REJECT"
        recommendation = None

        reasons.append(message)

    required_fields = [
        "purchase_amount",
        "forecast",
        "recommendation"
    ]

    missing_fields = [
        field for field in required_fields
        if field not in candidate
    ]

    if missing_fields:
        reject(
            "V1_INPUT_INVALID: Missing fields: "
            + ", ".join(missing_fields)
        )

    purchase_amount = candidate.get("purchase_amount")
    forecast = candidate.get("forecast")

    if not is_positive_number(purchase_amount):
        reject(
            "V1_INPUT_INVALID: purchase_amount must be a positive finite number."
        )

    if not isinstance(forecast, dict):
        reject(
            "V1_INPUT_INVALID: forecast must be a dictionary."
        )

    if recommendation not in ALLOWED_RECOMMENDATIONS:
        reject(
            "V1_INPUT_INVALID: Unknown recommendation label."
        )

    if isinstance(forecast, dict):

        if "current_balance" not in forecast:
            reject(
                "V1_INPUT_INVALID: forecast.current_balance is missing."
            )

        elif not is_non_negative_number(forecast["current_balance"]):
            reject(
                "V1_INPUT_INVALID: current_balance must be non-negative."
            )

        if "expected_income" not in forecast:
            reject(
                "V1_INPUT_INVALID: forecast.expected_income is missing."
            )

        elif not is_non_negative_number(forecast["expected_income"]):
            reject(
                "V1_INPUT_INVALID: expected_income must be non-negative."
            )

    forecast_status = candidate.get("forecast_status", "normal")

    if forecast_status not in VALID_FORECAST_STATUSES:
        reject(
            "V1_INPUT_INVALID: forecast_status must be normal or uncertain."
        )

    uncertain_items = candidate.get("uncertain_items", [])

    if not isinstance(uncertain_items, list):
        reject(
            "V1_INPUT_INVALID: uncertain_items must be a list."
        )

    if status == "REJECT":
        return result(status, recommendation, reasons)

    current_balance = forecast["current_balance"]
    expected_income = forecast["expected_income"]

    chosen_option = candidate.get("chosen_option")

    if recommendation in {"Buy Now", "EMI"}:

        if not isinstance(chosen_option, dict):
            reject(
                "V1_INPUT_INVALID: chosen_option must be a dictionary "
                "for Buy Now or EMI."
            )

        else:
            verdict = chosen_option.get("verdict")

            if not isinstance(verdict, str):
                reject(
                    "V1_INPUT_INVALID: chosen_option.verdict is missing "
                    "or invalid."
                )

            if recommendation == "EMI":
                if "monthly_payment" not in chosen_option:
                    reject(
                        "V1_INPUT_INVALID: monthly_payment is required for EMI."
                    )

                elif not is_non_negative_number(
                    chosen_option["monthly_payment"]
                ):
                    reject(
                        "V1_INPUT_INVALID: monthly_payment must be "
                        "non-negative."
                    )

    if status == "REJECT":
        return result(status, recommendation, reasons)

    if recommendation in {"Buy Now", "EMI"}:

        if chosen_option["verdict"] != "affordable":
            modify(
                "V2_AFFORDABILITY: Model's chosen option is not marked "
                "affordable. Recommendation downgraded to Wait."
            )

    if recommendation == "Buy Now":

        if "max_safe_purchase" not in candidate:
            reject(
                "V2_AFFORDABILITY: max_safe_purchase is missing."
            )

        elif not is_non_negative_number(candidate["max_safe_purchase"]):
            reject(
                "V2_AFFORDABILITY: max_safe_purchase must be "
                "a non-negative finite number."
            )

        elif purchase_amount > candidate["max_safe_purchase"]:
            modify(
                "V2_AFFORDABILITY: Purchase amount exceeds max_safe_purchase."
            )

    if (
        forecast_status == "uncertain"
        and recommendation in {"Buy Now", "EMI"}
    ):
        modify(
            "V3_UNCERTAIN_FORECAST: Forecast is uncertain. "
            "Buy Now or EMI cannot be approved."
        )

    if "post_purchase_bad_case_balance" in candidate:

        bad_case_balance = candidate["post_purchase_bad_case_balance"]

        if not is_number(bad_case_balance):
            reject(
                "V4_SAFETY_BUFFER: post_purchase_bad_case_balance "
                "must be a finite number."
            )

        elif bad_case_balance < config["min_safety_balance"]:
            modify(
                "V4_SAFETY_BUFFER: Bad-case balance falls below "
                "the configured minimum safety balance."
            )

    if (
        recommendation == "Buy Now"
        and config["require_cash_on_hand_for_buy_now"]
    ):

        if current_balance < purchase_amount:
            modify(
                "V5_CASH_ON_HAND: Current balance is insufficient "
                "to pay the full purchase amount today."
            )

    max_emi_ratio = config["max_emi_to_income_ratio"]

    if recommendation == "EMI" and max_emi_ratio is not None:

        monthly_payment = chosen_option["monthly_payment"]

        if expected_income <= 0:
            reject(
                "V6_EMI_RATIO: Expected income is zero. "
                "EMI affordability cannot be calculated."
            )

        else:
            emi_ratio = monthly_payment / expected_income

            if emi_ratio > max_emi_ratio:
                modify(
                    "V6_EMI_RATIO: New EMI exceeds the configured "
                    "EMI-to-income ratio."
                )

    max_total_ratio = config["max_total_emi_to_income_ratio"]

    if recommendation == "EMI" and max_total_ratio is not None:

        if "existing_monthly_emi" not in candidate:
            reject(
                "V7_EXISTING_EMI: existing_monthly_emi is missing."
            )

        elif not is_non_negative_number(
            candidate["existing_monthly_emi"]
        ):
            reject(
                "V7_EXISTING_EMI: existing_monthly_emi must be "
                "a non-negative finite number."
            )

        elif expected_income <= 0:
            reject(
                "V7_EXISTING_EMI: Expected income is zero. "
                "Total EMI affordability cannot be calculated."
            )

        else:
            total_emi = (
                candidate["existing_monthly_emi"]
                + chosen_option["monthly_payment"]
            )

            total_emi_ratio = total_emi / expected_income

            if total_emi_ratio > max_total_ratio:
                modify(
                    "V7_EXISTING_EMI: Existing EMIs plus the new EMI "
                    "exceed the configured total EMI-to-income ratio."
                )

    goal_warnings = candidate.get("goal_warnings", [])

    if not isinstance(goal_warnings, list):
        reject(
            "V8_GOAL_PROTECTION: goal_warnings must be a list."
        )

    else:
        for index, goal in enumerate(goal_warnings):

            if not isinstance(goal, dict):
                reject(
                    f"V8_GOAL_PROTECTION: Goal warning at index {index} "
                    "must be a dictionary."
                )
                continue

            priority = goal.get("priority")
            goal_status = goal.get("status")

            if priority not in VALID_GOAL_PRIORITIES:
                reject(
                    f"V8_GOAL_PROTECTION: Invalid priority in goal "
                    f"warning at index {index}."
                )
                continue

            if not isinstance(goal_status, str):
                reject(
                    f"V8_GOAL_PROTECTION: Missing or invalid status "
                    f"in goal warning at index {index}."
                )
                continue

            if (
                priority in config["protected_goal_priorities"]
                and goal_status in VALID_GOAL_STATUSES
            ):

                goal_name = goal.get("goal_name", f"Goal {index + 1}")

                message = (
                    f"V8_GOAL_PROTECTION: Purchase affects protected "
                    f"goal '{goal_name}' ({priority} priority)."
                )

                if config["block_protected_goals"]:
                    modify(message)
                else:
                    reasons.append("WARNING: " + message)

    return result(status, recommendation, reasons)

if __name__ == "__main__":

    sample_candidate = {
        "purchase_amount": 80000.0,

        "forecast": {
            "current_balance": 10000.0,
            "expected_income": 34800.0,
            "expected_fixed_expenses": 7459.0,
            "projected_balance_typical": 18000.0,
            "projected_balance_bad_case": 11000.0
        },

        "recommendation": "EMI",

        "chosen_option": {
            "option": "emi",
            "tenure_months": 12,
            "annual_rate_percent": 12,
            "monthly_payment": 7107.9,
            "total_cost": 85294.84,
            "extra_cost": 5294.84,
            "verdict": "affordable",
            "months_checked": 1
        },

        "existing_monthly_emi": 0.0,

        "post_purchase_bad_case_balance": 11000.0,

        "goal_warnings": [
            {
                "goal_name": "Laptop",
                "priority": "High",
                "status": "delayed_by_purchase",
                "extension_days_needed": 298
            }
        ],

        "max_safe_purchase": 11000.0,
        "forecast_status": "normal",
        "uncertain_items": []
    }

    print(validate(sample_candidate))
