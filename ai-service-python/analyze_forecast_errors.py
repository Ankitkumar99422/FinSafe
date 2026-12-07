import pandas as pd
import numpy as np

# Load transactions
transactions = pd.read_csv(
    "data/processed/transactions_clean.csv",
    parse_dates=["transaction_date"]
)

# Build daily irregular cash-flow target
from app.forecasting.xgboost_model import (
    build_daily_target,
    make_features,
    create_model,
    FEATURE_COLUMNS
)

daily = build_daily_target(transactions)

# Monthly actual cash flow
monthly = (
    daily.set_index("transaction_date")["irregular_net"]
    .resample("MS")
    .sum()
)

monthly = monthly[monthly.index < "2023-12-01"]
featured = make_features(daily).dropna(
    subset=FEATURE_COLUMNS
).reset_index(drop=True)

rows = []

# Walk-forward XGBoost evaluation
for i in range(3, len(monthly)):

    month_start = monthly.index[i]
    month_end = month_start + pd.offsets.MonthEnd(0)

    actual = float(monthly.iloc[i])

    train = featured[
        featured["transaction_date"] < month_start
    ]

    if len(train) < 60:
        continue

    model = create_model()

    model.fit(
        train[FEATURE_COLUMNS],
        train["irregular_net"]
    )

    history = daily[
        daily["transaction_date"] < month_start
    ]["irregular_net"].astype(float).tolist()

    predictions = []

    for date in pd.date_range(month_start, month_end, freq="D"):

        past = pd.Series(history, dtype=float)

        row = pd.DataFrame([{
            "irregular_lag_1": history[-1],
            "irregular_lag_7": history[-7],
            "irregular_mean_7": past.tail(7).mean(),
            "irregular_std_7": past.tail(7).std(ddof=1),
            "irregular_mean_30": past.tail(30).mean(),
            "day_of_month": date.day,
            "day_of_week": date.dayofweek,
            "is_month_start": int(date.is_month_start)
        }], columns=FEATURE_COLUMNS)

        prediction = float(model.predict(row)[0])

        predictions.append(prediction)
        history.append(prediction)

    predicted = sum(predictions)

    error = predicted - actual

    rows.append({
        "month": month_start.strftime("%Y-%m"),
        "actual": actual,
        "predicted": predicted,
        "error": error,
        "absolute_error": abs(error),
        "optimistic": error > 0
    })


# Results
results = pd.DataFrame(rows)

print("\nXGBOOST MONTHLY ERROR ANALYSIS")
print("=" * 75)

print(
    results.round(2).to_string(index=False)
)

print("\nOVERALL METRICS")
print("=" * 75)

print("MAE:", round(results["absolute_error"].mean(), 2))

print(
    "RMSE:",
    round(np.sqrt((results["error"] ** 2).mean()), 2)
)

print(
    "Mean error:",
    round(results["error"].mean(), 2)
)

print(
    "Optimistic misses:",
    int(results["optimistic"].sum())
)

print(
    "Pessimistic misses:",
    int((results["error"] < 0).sum())
)

print(
    "Worst optimistic miss:",
    round(results["error"].max(), 2)
)

print(
    "Worst pessimistic miss:",
    round(results["error"].min(), 2)
)

print("\nBIAS CHECK")
print("=" * 75)

if results["error"].mean() > 0:
    print("Model tends to be optimistic.")
elif results["error"].mean() < 0:
    print("Model tends to be pessimistic.")
else:
    print("Model has no average directional bias.")