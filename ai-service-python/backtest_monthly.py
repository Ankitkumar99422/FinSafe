import pandas as pd
import numpy as np

# Load transactions
t = pd.read_csv(
    "data/processed/transactions_clean.csv",
    parse_dates=["transaction_date"]
)

# Exclude recurring salary and rent
rest = t[
    ~t["category"].isin(["Salary", "Rent"])
].copy()

rest["net"] = rest["deposit"] - rest["withdrawal"]

# Aggregate daily irregular cash flow
days = pd.date_range(
    t["transaction_date"].min(),
    t["transaction_date"].max(),
    freq="D"
)

daily_rest = (
    rest.groupby("transaction_date")["net"]
    .sum()
    .reindex(days)
    .fillna(0)
)

# Aggregate monthly
monthly = daily_rest.resample("MS").sum()

# Remove incomplete January 2024
monthly = monthly[monthly.index < "2024-01-01"]

rows = []

# Walk-forward evaluation
for i in range(3, len(monthly)):

    past = monthly.iloc[:i]
    actual = float(monthly.iloc[i])

    predictions = {
    "zero_baseline": 0.0,
    "last_month": float(past.iloc[-1]),
    "median_all": float(past.median()),
    "mean_last3": float(past.tail(3).mean()),
    "percentile_10": float(past.quantile(0.10))
}
    for model, prediction in predictions.items():
        rows.append({
            "month": monthly.index[i].strftime("%Y-%m"),
            "model": model,
            "actual": actual,
            "predicted": prediction,
            "error": prediction - actual
        })

# Results
res = pd.DataFrame(rows)

print("\nMONTHLY WALK-FORWARD BACKTEST")
print("=" * 65)

print(
    res.pivot(
        index="month",
        columns="model",
        values="predicted"
    ).round(2)
)

# Evaluation metrics
metrics = []

for model, group in res.groupby("model"):

    errors = group["error"]

    metrics.append({
        "model": model,
        "MAE": errors.abs().mean(),
        "RMSE": np.sqrt((errors ** 2).mean()),
        "Optimistic_Misses": (errors > 0).sum(),
        "Worst_Optimistic_Miss": errors.max()
    })

metrics = pd.DataFrame(metrics).sort_values("MAE")

print("\nMODEL COMPARISON")
print("=" * 65)
print(metrics.round(2).to_string(index=False))

print("\nINTERPRETATION")
print("Positive error = predicted net cash flow exceeded actual.")
print("Negative error = predicted net cash flow was below actual.")