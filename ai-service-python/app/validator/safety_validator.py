VALIDATOR_CONFIG = {
    "min_safety_balance": 0,
    "max_emi_to_income_ratio": None,
    "max_total_emi_to_income_ratio": None,
    "protected_goal_priorities": [],
    "require_cash_on_hand_for_buy_now": True,
    "uncertain_forecast_action": "Wait"
}


def validate(candidate):
    """
    Deterministic safety validator.

    Possible outcomes:
    PASS, MODIFY, REJECT
    """

    audit_trail = []
    reject = False
    modify = False

    def add_reason(rule_id, message):
        audit_trail.append({
            "rule_id": rule_id,
            "reason": message
        })

    def result(status, recommendation):
        return {
            "status": status,
            "recommendation": recommendation,
            "reasons": [
                entry["reason"] for entry in audit_trail
            ],
            "audit_trail": audit_trail
        }

    recommendation = candidate.get("recommendation")

    # V1: Input validation
    required_fields = [
        "purchase_amount",
        "forecast",
        "recommendation",
        "chosen_option",
        "max_safe_purchase",
        "forecast_status",
        "uncertain_items"
    ]

    if not all(field in candidate for field in required_fields):
        add_reason(
            "V1",
            "Required candidate fields are missing."
        )
        return result("REJECT", None)

    forecast = candidate["forecast"]

    if not isinstance(forecast, dict):
        add_reason(
            "V1",
            "Invalid forecast structure."
        )
        return result("REJECT", None)

    numeric_fields = [
        "current_balance",
        "expected_income",
        "projected_balance_bad_case"
    ]

    try:
        purchase_amount = float(candidate["purchase_amount"])
        max_safe_purchase = float(candidate["max_safe_purchase"])

        for field in numeric_fields:
            float(forecast[field])

        if purchase_amount <= 0 or max_safe_purchase < 0:
            raise ValueError

    except (KeyError, TypeError, ValueError):
        add_reason(
            "V1",
            "Invalid or missing financial values."
        )
        return result("REJECT", None)

    allowed_labels = [
        "Buy Now",
        "EMI",
        "Wait",
        "Not Recommended"
    ]

    if recommendation not in allowed_labels:
        add_reason(
            "V1",
            "Invalid recommendation label."
        )
        return result("REJECT", None)

    chosen = candidate["chosen_option"]

    if recommendation in ("Buy Now", "EMI") and chosen is None:
        add_reason(
            "V1",
            "Selected payment option is missing."
        )
        return result("REJECT", None)

    # V2: Payment affordability
    if recommendation in ("Buy Now", "EMI"):

        if not isinstance(chosen, dict):
            add_reason(
                "V1",
                "Invalid selected payment option."
            )
            return result("REJECT", None)

        if chosen.get("verdict") != "affordable":
            modify = True
            add_reason(
                "V2",
                "Selected payment option is not marked affordable."
            )

        if (
            recommendation == "Buy Now"
            and purchase_amount > max_safe_purchase
        ):
            modify = True
            add_reason(
                "V2",
                "Purchase exceeds the maximum safe purchase amount."
            )

    # V3: Forecast uncertainty
    if (
        candidate.get("forecast_status") == "uncertain"
        and recommendation in ("Buy Now", "EMI")
    ):
        modify = True
        add_reason(
            "V3",
            "Forecast contains uncertain financial events."
        )

    # V4: Minimum safety balance
    safety_reserve = VALIDATOR_CONFIG["min_safety_balance"]

    if recommendation in ("Buy Now", "EMI"):

        if recommendation == "Buy Now":
            payment = purchase_amount
        else:
            try:
                payment = float(chosen["monthly_payment"])
            except (KeyError, TypeError, ValueError):
                payment = None
                modify = True
                add_reason(
                    "V4",
                    "Monthly EMI payment is missing or invalid."
                )

        if payment is not None:
            balance_after_payment = (
                float(forecast["projected_balance_bad_case"])
                - payment
            )

            if balance_after_payment < safety_reserve:
                modify = True
                add_reason(
                    "V4",
                    "Payment would breach the minimum safety balance."
                )

    # V5: Cash available today
    if (
        recommendation == "Buy Now"
        and VALIDATOR_CONFIG["require_cash_on_hand_for_buy_now"]
    ):
        if float(forecast["current_balance"]) < purchase_amount:
            modify = True
            add_reason(
                "V5",
                "Current account balance is insufficient for buying now."
            )

    # V6: EMI-to-income ratio
    ratio_limit = VALIDATOR_CONFIG["max_emi_to_income_ratio"]

    if recommendation == "EMI" and ratio_limit is not None:

        monthly_payment = float(chosen["monthly_payment"])
        expected_income = float(forecast["expected_income"])

        if expected_income <= 0:
            modify = True
            add_reason(
                "V6",
                "EMI-to-income ratio cannot be calculated because expected income is zero."
            )

        elif monthly_payment / expected_income > ratio_limit:
            modify = True
            add_reason(
                "V6",
                "Monthly EMI exceeds the configured income ratio."
            )

    # V7: Existing EMI obligations
    total_ratio_limit = (
        VALIDATOR_CONFIG["max_total_emi_to_income_ratio"]
    )

    if recommendation == "EMI" and total_ratio_limit is not None:

        if "existing_monthly_emi" not in candidate:
            modify = True
            add_reason(
                "V7",
                "Existing EMI obligations are unavailable."
            )

        else:
            expected_income = float(forecast["expected_income"])
            existing_emi = float(candidate["existing_monthly_emi"])
            new_emi = float(chosen["monthly_payment"])

            if expected_income <= 0:
                modify = True
                add_reason(
                    "V7",
                    "Total EMI-to-income ratio cannot be calculated."
                )

            elif (
                (existing_emi + new_emi) / expected_income
                > total_ratio_limit
            ):
                modify = True
                add_reason(
                    "V7",
                    "Existing and new EMI obligations exceed the configured limit."
                )

    # V8: Protected savings goals
    protected_priorities = (
        VALIDATOR_CONFIG["protected_goal_priorities"]
    )

    for goal in candidate.get("goal_warnings", []):

        if (
            goal.get("priority") in protected_priorities
            and goal.get("status") in (
                "delayed_by_purchase",
                "already_off_track"
            )
        ):
            modify = True
            add_reason(
                "V8",
                f"Purchase may negatively affect protected goal: {goal.get('goal_name')}."
            )

    # V9: Audit trail and final validation
    if reject:
        return result("REJECT", None)

    if modify:
        return result("MODIFY", "Wait")

    if recommendation in ("Wait", "Not Recommended"):
        message = (
            f"No purchase action was approved. "
            f"Decision engine returned: {recommendation}."
        )
    else:
        message = (
            "Recommendation passed all enabled safety checks."
        )

    add_reason("V9", message)

    return result("PASS", recommendation)
