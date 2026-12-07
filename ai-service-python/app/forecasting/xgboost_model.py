"""XGBoost model for daily irregular net cash-flow forecasting.

The target excludes recurring Salary and Rent transactions because those are
handled separately by app.forecasting.recurring. Features use past values only.
"""
from pathlib import Path
import json

import numpy as np
import pandas as pd

try:
    from xgboost import XGBRegressor
except ImportError:
    XGBRegressor = None

BASE_DIR = Path(__file__).resolve().parents[2]

FEATURE_COLUMNS = [
    "irregular_lag_1",
    "irregular_lag_7",
    "irregular_mean_7",
    "irregular_std_7",
    "irregular_mean_30",
    "day_of_month",
    "day_of_week",
    "is_month_start",
]
MODEL_PATH = BASE_DIR / "models" / "xgboost_cashflow.json"
METRICS_PATH = BASE_DIR / "models" / "xgboost_metrics.json"


def build_daily_target(transactions: pd.DataFrame) -> pd.DataFrame:
    """Create one row per calendar day with non-Salary/non-Rent net cash flow."""
    tx = transactions.copy()
    tx["transaction_date"] = pd.to_datetime(
        tx["transaction_date"]
    ).dt.normalize()
    tx = tx[~tx["category"].isin(["Salary", "Rent"])].copy()
    tx["irregular_net"] = tx["deposit"].fillna(0) - tx["withdrawal"].fillna(0)

    dates = pd.to_datetime(transactions["transaction_date"]).dt.normalize()
    start = dates.min()
    end = dates.max()
    dates = pd.date_range(start, end, freq="D")
    daily = tx.groupby("transaction_date")["irregular_net"].sum().reindex(dates, fill_value=0.0)
    result = daily.rename_axis("transaction_date").reset_index()
    return result


def make_features(daily: pd.DataFrame) -> pd.DataFrame:
    """Build strictly lagged features; no same-day target enters its features."""
    data = daily.copy()
    data["transaction_date"] = pd.to_datetime(data["transaction_date"])
    y_past = data["irregular_net"].shift(1)

    data["irregular_lag_1"] = data["irregular_net"].shift(1)
    data["irregular_lag_7"] = data["irregular_net"].shift(7)
    data["irregular_mean_7"] = y_past.rolling(7, min_periods=7).mean()
    data["irregular_std_7"] = y_past.rolling(7, min_periods=7).std().fillna(0.0)
    data["irregular_mean_30"] = y_past.rolling(30, min_periods=7).mean()
    data["day_of_month"] = data["transaction_date"].dt.day
    data["day_of_week"] = data["transaction_date"].dt.dayofweek
    data["is_month_start"] = data["transaction_date"].dt.is_month_start.astype(int)
    return data


def create_model():
    """A deliberately small, regularised model for this small dataset."""
    if XGBRegressor is None:
        raise ImportError("xgboost is required. Install with: pip install xgboost>=2.0")
    return XGBRegressor(
        objective="reg:squarederror",
        n_estimators=150,
        max_depth=2,
        learning_rate=0.03,
        min_child_weight=5,
        subsample=0.8,
        colsample_bytree=0.8,
        reg_lambda=5.0,
        reg_alpha=0.1,
        random_state=42,
        n_jobs=1,
    )


def _metrics(actual, predicted):
    actual = np.asarray(actual, dtype=float)
    predicted = np.asarray(predicted, dtype=float)
    error = predicted - actual
    return {
        "mae": float(np.mean(np.abs(error))),
        "rmse": float(np.sqrt(np.mean(error ** 2))),
    }


def train_evaluate_save(transactions: pd.DataFrame, cutoff="2023-10-01"):
    """Chronologically evaluate, then fit on all available history and save model."""
    daily = build_daily_target(transactions)
    featured = make_features(daily).dropna(subset=FEATURE_COLUMNS).reset_index(drop=True)
    cutoff = pd.Timestamp(cutoff)
    train = featured[featured["transaction_date"] < cutoff]
    test = featured[featured["transaction_date"] >= cutoff]
    if len(train) < 60 or len(test) < 14:
        raise ValueError("Need at least 60 training days and 14 chronological test days.")

    model = create_model()
    model.fit(train[FEATURE_COLUMNS], train["irregular_net"])
    xgb_pred = model.predict(test[FEATURE_COLUMNS])

    # Baselines are evaluated on the same held-out dates.
    zero_pred = np.zeros(len(test), dtype=float)
    rolling_pred = test["irregular_mean_7"].to_numpy(dtype=float)
    scored = {
        "xgboost": _metrics(test["irregular_net"], xgb_pred),
        "zero_baseline": _metrics(test["irregular_net"], zero_pred),
        "past_7_day_mean_baseline": _metrics(test["irregular_net"], rolling_pred),
    }
    selected_forecaster = min(scored, key=lambda name: scored[name]["mae"])
    results = {
        "target": "daily irregular net cash flow (Salary and Rent excluded)",
        "cutoff": cutoff.date().isoformat(),
        "train_rows": int(len(train)),
        "test_rows": int(len(test)),
        "model_training_end_date": featured["transaction_date"].max().date().isoformat(),
        **scored,
        "selected_forecaster": selected_forecaster,
        "feature_columns": FEATURE_COLUMNS,
        "note": "Chronological holdout; metrics are for this dataset and are not a guarantee of future performance.",
    }

    # Refit on all available rows for deployment after the holdout evaluation.
    final_model = create_model()
    final_model.fit(featured[FEATURE_COLUMNS], featured["irregular_net"])
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    final_model.save_model(str(MODEL_PATH))
    METRICS_PATH.write_text(json.dumps(results, indent=2))
    return results


def predict_daily_horizon(transactions: pd.DataFrame, today, horizon_days: int) -> list[float]:
    """Recursively forecast irregular net cash flow for the requested future days."""
    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Trained model not found: {MODEL_PATH}. Run train_xgboost.py first.")

    daily = build_daily_target(transactions)
    daily["transaction_date"] = pd.to_datetime(daily["transaction_date"])
    today = pd.Timestamp(today).normalize()
    daily = daily[daily["transaction_date"] <= today].copy()
    if daily.empty or daily["transaction_date"].max() > today:
        raise ValueError("The transaction dataset has no usable history for the requested forecast date.")
    complete_dates = pd.date_range(daily["transaction_date"].min(), today, freq="D")
    daily = daily.set_index("transaction_date").reindex(complete_dates, fill_value=0.0)
    daily.index.name = "transaction_date"
    daily = daily.reset_index()
    if len(daily) < 31:
        raise ValueError("At least 31 days of transaction history are required for XGBoost forecasting.")

    metrics = json.loads(METRICS_PATH.read_text()) if METRICS_PATH.exists() else {}
    trained_through = metrics.get("model_training_end_date")
    if trained_through and today < pd.Timestamp(trained_through):
        raise ValueError(
            "This model was trained using data through " + trained_through +
            "; forecasting an earlier date would leak future information."
        )
    selected = metrics.get("selected_forecaster", "xgboost")
    model = None
    if selected == "xgboost":
        if XGBRegressor is None:
            raise ImportError("xgboost is required when selected_forecaster is 'xgboost'.")
        model = XGBRegressor()
        model.load_model(str(MODEL_PATH))
    values = daily["irregular_net"].astype(float).tolist()
    predictions = []
    for step in range(1, horizon_days + 1):
        date = today + pd.Timedelta(days=step)
        past = pd.Series(values, dtype=float)
        row = pd.DataFrame([{
            "irregular_lag_1": values[-1],
            "irregular_lag_7": values[-7],
            "irregular_mean_7": past.tail(7).mean(),
            "irregular_std_7": past.tail(7).std(ddof=1) if len(past.tail(7)) > 1 else 0.0,
            "irregular_mean_30": past.tail(30).mean(),
            "day_of_month": date.day,
            "day_of_week": date.dayofweek,
            "is_month_start": int(date.is_month_start),
        }], columns=FEATURE_COLUMNS)
        if selected == "xgboost":
            prediction = float(model.predict(row)[0])
        elif selected == "past_7_day_mean_baseline":
            prediction = float(past.tail(7).mean())
        else:
            prediction = 0.0
        predictions.append(prediction)
        values.append(prediction)
    return predictions
