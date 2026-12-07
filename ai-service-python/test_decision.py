from app.finance.decision import make_decision

goal = {"goal_name": "Laptop", "target_amount": 30000, "current_amount": 10000,
        "deadline": "2023-12-31", "priority": "High"}
offers = [{"tenure_months": 6, "annual_rate_percent": 12},
          {"tenure_months": 12, "annual_rate_percent": 12}]

def fc(typical, bad, status="normal", items=None):
    return {
        "current_balance": 10000.0,
        "expected_income": 34800.0,
        "expected_fixed_expenses": 7459.0,
        "projected_balance_typical": typical,
        "projected_balance_bad_case": bad,
        "forecast_status": status,
        "uncertain_items": items or []
    }
cases = [
    ("1 healthy",          fc(18000, 11000)),
    ("2 uncertain",        fc(18000, 11000, "uncertain", [{"item": "Salary"}])),
    ("3 tight",            fc(12000, 4000)),
    ("4 cannot afford",    fc(3000, 1000)),
]
for label, forecast in cases:
    r = make_decision(forecast, 80000, offers, [goal], "2023-10-15")
    print(label, "| candidate:", r["candidate"]["recommendation"],
          "| validator:", r["validation"]["status"],
          "| final:", r["final_recommendation"],
          "| goal warnings:", len(r["candidate"]["goal_warnings"]),
          "| max safe:", r["candidate"]["max_safe_purchase"])