from app.finance.goal_impact import calculate_goal_impact

goal = {
    "goal_name": "Laptop",
    "target_amount": 30000,
    "current_amount": 10000,
    "deadline": "2023-12-31",
    "priority": "High"
}

forecast = {
    "current_balance": 10000.0,
    "projected_balance_typical": 18000.0
}

poor_forecast = {
    "current_balance": 10000.0,
    "projected_balance_typical": 9000.0
}

cases = [
    ("Small purchase", forecast, 400),
    ("Big purchase", forecast, 5000),
    ("No savings room", poor_forecast, 400)
]

for label, fc, amount in cases:
    result = calculate_goal_impact(
        goal,
        fc,
        amount,
        "2023-10-15"
    )

    print(
        label,
        "->", result["status"],
        "| Before:", result.get("required_monthly_before"),
        "| After:", result.get("required_monthly_after"),
        "| Capacity:", result.get("monthly_capacity"),
        "| Extension:", result.get("extension_days_needed")
    )