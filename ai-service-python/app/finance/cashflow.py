from pathlib import Path
import json
import pandas as pd

from app.forecasting.recurring import get_events, expected_next
from app.forecasting.config import BAD_CASE_QUANTILE, MIN_HISTORY_DAYS
from app.forecasting.xgboost_model import predict_daily_horizon, MODEL_PATH, METRICS_PATH


def _upcoming(events, today, horizon_days, amount_rule):
    nxt = expected_next(events, today, amount_rule)

    end = pd.Timestamp(today) + pd.Timedelta(days=horizon_days)
    d = pd.Timestamp(nxt["expected_date"])

    count = 0

    while d <= end:
        count += 1
        d = d + pd.DateOffset(months=1)

    return nxt, count


def _irregular_net(transactions, today, horizon_days):
    rest = transactions[
        ~transactions["category"].isin(["Salary", "Rent"])
    ].copy()

    rest["transaction_date"] = pd.to_datetime(
        rest["transaction_date"]
    ).dt.normalize()

    rest["net"] = rest["deposit"] - rest["withdrawal"]

    start_date = rest["transaction_date"].min()

    if pd.isna(start_date):
        return 0.0, 0.0

    days = pd.date_range(start_date, today, freq="D")

    daily = (
        rest.groupby("transaction_date")["net"]
        .sum()
        .reindex(days)
        .fillna(0)
    )

    sums = daily.rolling(horizon_days).sum().dropna()

    if sums.empty:
        return 0.0, 0.0

    typical = float(sums.median())
    bad_case = float(sums.quantile(BAD_CASE_QUANTILE))

    return typical, bad_case


def forecast_cashflow(
    transactions,
    current_balance,
    today,
    horizon_days=30
):
    today = pd.Timestamp(today).normalize()

    tx = transactions.copy()

    tx["transaction_date"] = pd.to_datetime(
        tx["transaction_date"]
    ).dt.normalize()

    tx = tx[tx["transaction_date"] <= today].copy()

    if tx.empty:
        raise ValueError("No transaction history available.")

    if (today - tx["transaction_date"].min()).days < MIN_HISTORY_DAYS:
        raise ValueError("Not enough history to forecast.")

    income = 0.0
    fixed = 0.0
    uncertain = []

    # Salary prediction
    salary_events = get_events(tx, "Salary", "deposit")

    sal_nxt, sal_n = _upcoming(
        salary_events,
        today,
        horizon_days,
        "min"
    )

    # Include only future expected salary occurrences.
    # Do not count overdue or pending salary as received income.
    income = sal_nxt["expected_amount"] * sal_n

    salary_overdue = sal_nxt["overdue_dates"]
    salary_pending = sal_nxt["pending_dates"]

    if salary_overdue or salary_pending:
        uncertain.append({
            "item": "Salary",
            "reason": "previous salary occurrence not recorded",
            "treatment": "overdue and pending salary excluded from expected income",
            "amount": sal_nxt["expected_amount"],
            "overdue_dates": salary_overdue,
            "pending_dates": salary_pending,
            "overdue_count": len(salary_overdue)
        })

    # Rent prediction
    rent_events = get_events(tx, "Rent", "withdrawal")

    rent_nxt, rent_n = _upcoming(
        rent_events,
        today,
        horizon_days,
        "max"
    )

    rent_amount = rent_nxt["expected_amount"]

    rent_overdue = rent_nxt["overdue_dates"]
    rent_pending = rent_nxt["pending_dates"]

    # Include future rent, overdue rent and pending rent.
    overdue_rent_count = len(rent_overdue)
    pending_rent_count = len(rent_pending)

    fixed = (
        rent_amount * rent_n
        + rent_amount * overdue_rent_count
        + rent_amount * pending_rent_count
    )

    if rent_overdue or rent_pending:
        uncertain.append({
            "item": "Rent",
            "reason": "previous rent occurrence not recorded",
            "treatment": "overdue and pending rent included as obligations",
            "amount": rent_amount,
            "overdue_dates": rent_overdue,
            "pending_dates": rent_pending,
            "overdue_count": overdue_rent_count,
            "pending_count": pending_rent_count
        })

    # Historical typical and adverse-case estimates
    historical_typical, bad = _irregular_net(
        tx,
        today,
        horizon_days
    )

    # Model availability (resolved relative to ai-service-python/models/)
    if MODEL_PATH.exists() and METRICS_PATH.exists():

        metrics = json.loads(METRICS_PATH.read_text())

        trained_through = pd.Timestamp(
            metrics["model_training_end_date"]
        ).normalize()

        selected = metrics["selected_forecaster"]

        if today >= trained_through:

            irregular_predictions = predict_daily_horizon(
                tx,
                today,
                horizon_days
            )

            typical = float(sum(irregular_predictions))

            forecast_method = (
                f"{selected}_with_historical_stress_case"
            )

        else:
            typical = historical_typical

            forecast_method = (
                "historical_baseline_fallback_no_future_leakage"
            )

    else:
        typical = historical_typical

        forecast_method = (
            "historical_baseline_model_not_trained"
        )

    # Final cash-flow projections
    projected_typical = (
        current_balance
        + income
        - fixed
        + typical
    )

    projected_bad = (
        current_balance
        + income
        - fixed
        + bad
    )

    return {
        "horizon_days": horizon_days,
        "current_balance": float(current_balance),
        "expected_income": float(income),
        "expected_fixed_expenses": float(fixed),
        "irregular_net_typical": round(typical, 2),
        "irregular_net_bad_case": round(bad, 2),
        "projected_balance_typical": round(
            projected_typical, 2
        ),
        "projected_balance_bad_case": round(
            projected_bad, 2
        ),
        "forecast_status": (
            "uncertain" if uncertain else "normal"
        ),
        "forecast_method": forecast_method,
        "uncertain_items": uncertain
    }
