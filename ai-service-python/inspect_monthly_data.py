import pandas as pd
from app.forecasting.xgboost_model import build_daily_target

transactions = pd.read_csv("data/processed/transactions_clean.csv")

daily = build_daily_target(transactions)

print("\nDAILY DATA COLUMNS")
print("=" * 70)
print(daily.columns.tolist())

print("\nFIRST 10 ROWS")
print("=" * 70)
print(daily.head(10).to_string(index=False))

print("\nDATA SUMMARY")
print("=" * 70)
print(daily["irregular_net"].describe().to_string())

print("\nMONTHLY ACTUAL CASH FLOW")
print("=" * 70)

daily["transaction_date"] = pd.to_datetime(daily["transaction_date"])

daily["month"] = daily["transaction_date"].dt.to_period("M")

monthly = daily.groupby("month").agg(
    total=("irregular_net", "sum"),
    average_daily=("irregular_net", "mean"),
    minimum_daily=("irregular_net", "min"),
    maximum_daily=("irregular_net", "max"),
    active_days=("irregular_net", lambda x: (x != 0).sum()),
    total_days=("irregular_net", "count")
)

print(monthly.to_string())