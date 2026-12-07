import pandas as pd

df = pd.read_csv("data/processed/transactions_clean.csv")

df["transaction_date"] = pd.to_datetime(df["transaction_date"])
df["month"] = df["transaction_date"].dt.to_period("M")

monthly = df.groupby(["month", "category"]).agg(
    transactions=("category", "count"),
    withdrawals=("withdrawal", "sum"),
    deposits=("deposit", "sum")
).reset_index()

monthly["net_cash_flow"] = (
    monthly["deposits"] - monthly["withdrawals"]
)

print("\nMONTHLY CATEGORY-WISE AMOUNTS")
print("=" * 100)

print(monthly.to_string(index=False))

print("\nMONTHLY TOTALS")
print("=" * 100)

totals = df.groupby("month").agg(
    transaction_count=("category", "count"),
    total_withdrawal=("withdrawal", "sum"),
    total_deposit=("deposit", "sum")
)

totals["net_cash_flow"] = (
    totals["total_deposit"] - totals["total_withdrawal"]
)

print(totals.to_string())