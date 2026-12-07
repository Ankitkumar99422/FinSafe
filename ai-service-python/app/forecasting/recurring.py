import calendar
import pandas as pd

from app.forecasting.config import GRACE_DAYS, N_RECENT


def get_events(transactions, category, amount_col):
    """Extract historical events for a recurring transaction category."""

    ev = transactions[
        (transactions["category"] == category) &
        (transactions[amount_col] > 0)
    ].copy()

    ev["transaction_date"] = pd.to_datetime(
        ev["transaction_date"]
    ).dt.normalize()

    ev = ev.sort_values("transaction_date")

    return ev[["transaction_date", amount_col]].rename(
        columns={amount_col: "amount"}
    )


def _monthly_date(year, month, day):
    """Create a valid monthly date, handling shorter months."""

    last_day = calendar.monthrange(year, month)[1]

    return pd.Timestamp(
        year=year,
        month=month,
        day=min(day, last_day)
    )


def _next_month(date, usual_day):
    """Calculate the next monthly occurrence safely."""

    next_month = date.month + 1
    next_year = date.year

    if next_month > 12:
        next_month = 1
        next_year += 1

    return _monthly_date(next_year, next_month, usual_day)


def expected_next(events, today, amount_rule="min"):
    """Predict the next monthly occurrence and identify overdue events."""

    today = pd.Timestamp(today).normalize()

    if amount_rule not in ("min", "max"):
        raise ValueError("amount_rule must be either 'min' or 'max'.")

    if events.empty:
        raise ValueError("No historical recurring transactions available.")

    events = events.copy()

    events["transaction_date"] = pd.to_datetime(
        events["transaction_date"]
    ).dt.normalize()

    events = events[events["transaction_date"] <= today]
    events = events.sort_values("transaction_date")

    if events.empty:
        raise ValueError("No recurring transactions available before today.")

    usual_day = int(events["transaction_date"].dt.day.median())
    usual_day = min(usual_day, 28)

    last_date = events["transaction_date"].iloc[-1]

    recent = events["amount"].tail(N_RECENT)

    if amount_rule == "min":
        amount = float(recent.min())
    else:
        amount = float(recent.max())

    overdue_dates = []
    pending_dates = []

    # Check every expected monthly occurrence after the last event.
    due_date = _next_month(last_date, usual_day)

    while due_date <= today:

        if today > due_date + pd.Timedelta(days=GRACE_DAYS):
            overdue_dates.append(due_date.date())
        else:
            pending_dates.append(due_date.date())

        due_date = _next_month(due_date, usual_day)

    # Find the next future occurrence.
    next_date = today.replace(day=usual_day)

    if next_date <= today:
        next_date = _next_month(next_date, usual_day)

    status = "overdue" if overdue_dates else "expected"

    return {
        "expected_date": next_date.date(),
        "expected_amount": amount,
        "status": status,
        "overdue_date": overdue_dates[-1] if overdue_dates else None,
        "overdue_dates": overdue_dates,
        "overdue_count": len(overdue_dates),
        "pending_dates": pending_dates
    }
