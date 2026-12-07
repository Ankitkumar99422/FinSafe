import pandas as pd

transactions = pd.read_csv(
    "data/processed/transactions_clean.csv"
)

transactions["transaction_date"] = pd.to_datetime(
    transactions["transaction_date"]
)

for category, amount_col in [
    ("Salary", "deposit"),
    ("Rent", "withdrawal")
]:
    print(f"\n--- {category} transactions ---")

    events = transactions[
        (transactions["category"] == category) &
        (transactions[amount_col] > 0)
    ].sort_values("transaction_date")

    print(
        events[["transaction_date", amount_col]]
        .tail(8)
        .to_string(index=False)
    )