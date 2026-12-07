import pandas as pd

df = pd.read_csv("data/processed/transactions_clean.csv")

print("\nTRANSACTION COLUMNS")
print("=" * 70)
print(df.columns.tolist())

print("\nFIRST 5 TRANSACTIONS")
print("=" * 70)
print(df.head().to_string())

print("\nMONTHLY TRANSACTION COUNTS")
print("=" * 70)

df["transaction_date"] = pd.to_datetime(df["transaction_date"])
df["month"] = df["transaction_date"].dt.to_period("M")

print(df.groupby("month").size().to_string())

print("\nMONTHLY CATEGORY COUNTS")
print("=" * 70)

print(
    df.groupby(["month", "category"])
      .size()
      .unstack(fill_value=0)
      .to_string()
)