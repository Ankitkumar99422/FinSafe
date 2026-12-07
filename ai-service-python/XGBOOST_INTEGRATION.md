# FinSafe XGBoost Cash-Flow Forecasting

## 1. Overview

FinSafe implements an XGBoost regression model to forecast daily irregular net cash flow.

Salary and Rent are excluded from the ML target because recurring income and expenses are estimated separately.

## 2. Feature Engineering

The model uses:

- Previous day's irregular net cash flow
- Seven-day lagged cash flow
- Seven-day rolling mean
- Seven-day rolling standard deviation
- Thirty-day rolling mean
- Day of the month
- Day of the week
- Month-start indicator

All rolling features use historical information to avoid future-data leakage.

## 3. Model Training and Evaluation

The XGBoost model is evaluated using chronological validation against:

- Zero baseline
- Trailing seven-day mean baseline

The model is trained using historical transaction features and evaluated on a later chronological holdout.

### Daily Holdout Results

| Method | MAE | RMSE |
|---|---:|---:|
| XGBoost | 2928.70 | 5622.28 |
| Zero baseline | 811.93 | 3190.38 |
| Trailing 7-day mean | 1286.82 | 3479.72 |

The zero baseline achieved the lowest MAE and was selected as the daily forecasting method.

XGBoost remains implemented and available for further evaluation.

### Monthly Walk-Forward Evaluation

A separate monthly evaluation was conducted from April through November 2023.

| Method | MAE (INR) | RMSE (INR) |
|---|---:|---:|
| Monthly Median | 8461.83 | 11623.63 |
| Monthly Mean (Last 3) | 9329.34 | 12191.44 |
| Daily XGBoost | 9887.62 | 14421.65 |
| Daily Zero | 27265.00 | 29574.31 |
| Daily 7-Day Mean | 33789.48 | 43492.00 |

The monthly median achieved the lowest MAE and RMSE in this evaluation.

Daily XGBoost recorded one optimistic miss across the eight evaluated months.

These results are preliminary because the available transaction dataset is limited.

## 4. Integration

The forecasting module is integrated with:

`financial_engine/cashflow.py`

The integrated system:

- Uses the selected daily forecasting method when model-date eligibility is satisfied.
- Uses historical fallback for earlier dates to prevent future-data leakage.
- Estimates recurring Salary and Rent separately.
- Generates typical and adverse cash-flow scenarios.
- Returns the forecasting method and uncertainty information.

## 5. Model Artifacts

Training creates:

- `models/xgboost_cashflow.json`
- `models/xgboost_metrics.json`

## 6. Training

Install dependencies:

```bash
pip install -r requirements.txt
```

Train the model:

```bash
python train_xgboost.py
```

## 7. Limitations

- The dataset contains approximately one year of transactions.
- Limited historical data restricts model generalization.
- Some recurring transactions are missing or uncertain.
- Monthly evaluation contains only eight test months.
- More representative transaction history is required before making production-level forecasting claims.

The forecasting model should be retrained with recent transaction history before real-world deployment.