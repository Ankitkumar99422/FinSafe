import pandas as pd
import numpy as np

from app.forecasting.xgboost_model import (
    build_daily_target,
    make_features,
    create_model,
    FEATURE_COLUMNS
)


def predict_daily_recursive(model, history, month_start, month_end, method):
    values = history.astype(float).tolist()
    predictions = []

    for date in pd.date_range(month_start, month_end, freq="D"):

        past = pd.Series(values, dtype=float)

        row = pd.DataFrame([{
            "irregular_lag_1": values[-1],
            "irregular_lag_7": values[-7],
            "irregular_mean_7": past.tail(7).mean(),
            "irregular_std_7": past.tail(7).std(ddof=1),
            "irregular_mean_30": past.tail(30).mean(),
            "day_of_month": date.day,
            "day_of_week": date.dayofweek,
            "is_month_start": int(date.is_month_start)
        }], columns=FEATURE_COLUMNS)

        if method == "xgboost":
            prediction = float(model.predict(row)[0])

        elif method == "daily_zero":
            prediction = 0.0

        elif method == "daily_7day_mean":
            prediction = float(past.tail(7).mean())

        predictions.append(prediction)
        values.append(prediction)

    return predictions


# Load transactions
transactions = pd.read_csv(
    "data/processed/transactions_clean.csv",
    parse_dates=["transaction_date"]
)

# Build daily irregular cash-flow target
daily = build_daily_target(transactions)

# Build monthly actual values
monthly = (
    daily.set_index("transaction_date")["irregular_net"]
    .resample("MS")
    .sum()
)

# Remove incomplete January 2024
# Exclude December 2023 and January 2024 because
# complete-month transaction coverage cannot be confirmed.
monthly = monthly[monthly.index < "2023-12-01"]
# Build features for model training
featured = make_features(daily).dropna(
    subset=FEATURE_COLUMNS
).reset_index(drop=True)

rows = []

# Walk-forward monthly evaluation
for i in range(3, len(monthly)):

    month_start = monthly.index[i]
    month_end = month_start + pd.offsets.MonthEnd(0)

    actual = float(monthly.iloc[i])

    # Only use data before the test month
    train = featured[
        featured["transaction_date"] < month_start
    ].copy()

    if len(train) < 60:
        print("Skipping", month_start.strftime("%Y-%m"), "- insufficient history")
        continue

    model = create_model()

    model.fit(
        train[FEATURE_COLUMNS],
        train["irregular_net"]
    )

    # Historical daily values strictly before test month
    history = daily[
        daily["transaction_date"] < month_start
    ]["irregular_net"].astype(float)

    predictions = {}

    # Daily XGBoost
    xgb_daily = predict_daily_recursive(
        model,
        history,
        month_start,
        month_end,
        "xgboost"
    )

    predictions["daily_xgboost"] = sum(xgb_daily)

    # Daily zero baseline
    zero_daily = predict_daily_recursive(
        model,
        history,
        month_start,
        month_end,
        "daily_zero"
    )

    predictions["daily_zero"] = sum(zero_daily)

    # Daily recursive 7-day mean
    rolling_daily = predict_daily_recursive(
        model,
        history,
        month_start,
        month_end,
        "daily_7day_mean"
    )

    predictions["daily_7day_mean"] = sum(rolling_daily)

    # Monthly baselines
    past_months = monthly.iloc[:i]

    predictions["monthly_mean_last3"] = float(
        past_months.tail(3).mean()
    )

    predictions["monthly_median_all"] = float(
        past_months.median()
    )

    # Store results
    for name, prediction in predictions.items():

        rows.append({
            "month": month_start.strftime("%Y-%m"),
            "model": name,
            "actual": actual,
            "predicted": prediction,
            "error": prediction - actual
        })


# Results
results = pd.DataFrame(rows)

print("\nUNIFIED MONTHLY WALK-FORWARD BACKTEST")
print("=" * 75)

print("\nMONTHLY PREDICTIONS")

print(
    results.pivot(
        index="month",
        columns="model",
        values="predicted"
    ).round(2).to_string()
)

# Metrics
metrics = []

for name, group in results.groupby("model"):

    errors = group["error"]

    metrics.append({
        "model": name,
        "MAE": errors.abs().mean(),
        "RMSE": np.sqrt((errors ** 2).mean()),
        "Optimistic_Misses": (errors > 0).sum(),
        "Worst_Optimistic_Miss": errors.max()
    })

metrics = pd.DataFrame(metrics).sort_values("MAE")

print("\nMODEL COMPARISON")
print("=" * 75)

print(metrics.round(2).to_string(index=False))

print("\nINTERPRETATION")
print("Positive error = predicted net cash flow exceeded actual.")
print("Negative error = predicted net cash flow was below actual.")
print("\nNumber of evaluated months:", results["month"].nunique())