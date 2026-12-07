import pandas as pd

df = pd.read_csv("data/processed/transactions_clean.csv")

df["transaction_date"] = pd.to_datetime(df["transaction_date"])

df["month"] = df["transaction_date"].dt.to_period("M")

late = df[df["month"].astype(str).isin(
    ["2023-10", "2023-11", "2023-12"]
)].copy()

print("\nOCTOBER, NOVEMBER AND DECEMBER TRANSACTIONS")
print("=" * 100)

print(
    late.sort_values("transaction_date")[
        ["transaction_date", "category", "withdrawal", "deposit", "balance"]
    ].to_string(index=False)
)

print("\nTOP 10 WITHDRAWALS")
print("=" * 100)

print(
    late.nlargest(10, "withdrawal")[
        ["transaction_date", "category", "withdrawal", "deposit", "balance"]
    ].to_string(index=False)
)

print("\nTOP 10 DEPOSITS")
print("=" * 100)

print(
    late.nlargest(10, "deposit")[
        ["transaction_date", "category", "withdrawal", "deposit", "balance"]
    ].to_string(index=False)
)