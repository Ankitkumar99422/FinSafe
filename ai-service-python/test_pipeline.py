import pandas as pd

from app.finance.cashflow import forecast_cashflow
from app.finance.decision import make_decision


transactions = pd.read_csv(
    "data/processed/transactions_clean.csv",
    parse_dates=["transaction_date"]
)


def balance_on(day):
    records = transactions[
        transactions["transaction_date"] <= pd.Timestamp(day)
    ]

    if records.empty:
        raise ValueError(f"No balance available for {day}")

    return float(records["balance"].iloc[-1])


goals = [
    {
        "goal_name": "Laptop",
        "target_amount": 30000,
        "current_amount": 10000,
        "deadline": "2023-12-31",
        "priority": "High"
    }
]

emi_offers = [
    {"tenure_months": 6, "annual_rate_percent": 12},
    {"tenure_months": 12, "annual_rate_percent": 12}
]

purchase_amount = 80000

test_dates = [
    ("2023-09-30", 30),
    ("2023-10-30", 30)
]


for today, horizon in test_dates:

    print("\n" + "=" * 55)
    print("FINSafe END-TO-END TEST")
    print("=" * 55)

    current_balance = balance_on(today)

    # Step 1: Cash-flow forecasting
    forecast = forecast_cashflow(
        transactions,
        current_balance,
        today,
        horizon
    )

    print("\n1. CASH-FLOW FORECAST")
    for key, value in forecast.items():
        print(f"{key:28s}: {value}")

    # Step 2: Decision engine and safety validator
    decision = make_decision(
        forecast,
        purchase_amount,
        emi_offers,
        goals,
        today
    )

    print("\n2. DECISION ENGINE")
    print("Candidate recommendation:",
          decision["candidate"]["recommendation"])

    print("Chosen option:",
          decision["candidate"]["chosen_option"])

    print("\n3. SAFETY VALIDATOR")
    print("Validation status:",
          decision["validation"]["status"])

    print("Final recommendation:",
          decision["final_recommendation"])

    print("\n4. AUDIT TRAIL")

    for entry in decision["validation"]["audit_trail"]:
        print(
            entry["rule_id"],
            "->",
            entry["reason"]
        )

    print("\n" + "=" * 55)