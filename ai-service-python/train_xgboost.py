"""Train and chronologically evaluate FinSafe's integrated cash-flow model.
Run from the repository root: python train_xgboost.py
"""
import json
import pandas as pd
from app.forecasting.xgboost_model import train_evaluate_save

transactions = pd.read_csv(
    "data/processed/transactions_clean.csv",
    parse_dates=["transaction_date"],
)
results = train_evaluate_save(transactions)
print(json.dumps(results, indent=2))
print("\nSaved model: models/xgboost_cashflow.json")
