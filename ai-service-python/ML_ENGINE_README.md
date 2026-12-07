# FinSafe – AI-Powered Personal Finance Assistant

## 1. Project Overview

FinSafe is an AI-powered personal finance assistant designed to help users make informed purchasing decisions based on their financial situation.

It analyzes transaction history, forecasts future cash flow, identifies recurring income and expenses, evaluates affordability, and recommends suitable payment options while protecting financial stability and savings goals.

## 2. Key Features

- **Transaction Processing:** Cleans and aggregates historical financial transactions.
- **Cash-Flow Forecasting:** Estimates future irregular cash flow using historical statistics and an evaluated XGBoost model.
- **Recurring Payment Detection:** Estimates recurring salary and rent payments.
- **Scenario Analysis:** Generates typical and adverse financial scenarios.
- **Affordability Assessment:** Evaluates whether a purchase is financially manageable.
- **Payment Comparison:** Compares Buy Now, EMI, Partial Payment and Wait options.
- **Savings-Goal Protection:** Estimates the impact of purchases on financial goals.
- **Decision Engine:** Generates a suitable financial recommendation.
- **Safety Validator:** Applies nine validation rules to prevent unsafe recommendations.
- **Audit Trail:** Records validation decisions and reasons.

## 3. System Architecture

The project follows this processing pipeline:

1. Transaction data ingestion
2. Data cleaning and preprocessing
3. Daily transaction aggregation
4. Feature engineering
5. Cash-flow forecasting
6. Recurring income and expense estimation
7. Typical and adverse scenario generation
8. Financial affordability assessment
9. Payment-option comparison
10. Savings-goal impact assessment
11. Decision engine
12. Safety validation and audit trail

## 4. Machine Learning Methodology

### Forecasting Model

FinSafe implements an XGBoost regression model to predict daily irregular net cash flow.

The prediction target is:

**Daily Irregular Net Cash Flow = Deposits − Withdrawals**

Recurring Salary and Rent transactions are excluded from the ML target because they are handled separately through recurring-payment estimation.

### Feature Engineering

The model uses:

- Previous day's irregular cash flow
- Seven-day lagged cash flow
- Seven-day rolling mean
- Seven-day rolling standard deviation
- Thirty-day rolling mean
- Day of the month
- Day of the week
- Month-start indicator

Historical-only features are used to avoid target leakage.

### Model Evaluation

The model is evaluated against simpler forecasting baselines using chronological validation.

The daily holdout evaluation selects the zero baseline because it achieves lower MAE than XGBoost on the available dataset.

A separate monthly walk-forward evaluation covering April–November 2023 produced:

| Forecasting Method | MAE (₹) | RMSE (₹) |
|---|---:|---:|
| Monthly Median | 8,461.83 | 11,623.63 |
| Monthly Mean (Last 3) | 9,329.34 | 12,191.44 |
| Daily XGBoost | 9,887.62 | 14,421.65 |
| Daily Zero | 27,265.00 | 29,574.31 |
| Daily 7-Day Mean | 33,789.48 | 43,492.00 |

The monthly median achieved the best overall accuracy in this evaluation.

XGBoost recorded one optimistic miss across eight evaluated months, making it an interesting candidate for further assessment.

These results are preliminary because the available transaction dataset is limited.

## 5. Safety Validation

FinSafe includes nine safety-validation rules:

| Rule | Purpose |
|---|---|
| V1 | Required input validation |
| V2 | Payment affordability |
| V3 | Forecast uncertainty |
| V4 | Minimum safety balance |
| V5 | Available cash validation |
| V6 | EMI-to-income ratio |
| V7 | Existing EMI obligations |
| V8 | Savings-goal protection |
| V9 | Audit trail |

The validator can PASS, MODIFY or REJECT a recommendation.

## 6. Technology Stack

- **Programming Language:** Python
- **Machine Learning:** XGBoost
- **Data Processing:** Pandas, NumPy
- **Financial Logic:** Python
- **Model Evaluation:** MAE, RMSE, chronological validation and walk-forward backtesting

## 7. Project Structure

```text
finsafe-ai/
│
├── data/
│   ├── raw/
│   └── processed/
│
├── forecasting/
│   ├── config.py
│   ├── recurring.py
│   └── xgboost_model.py
│
├── financial_engine/
│   ├── cashflow.py
│   ├── decision.py
│   ├── affordability.py
│   ├── payment_options.py
│   └── goal_impact.py
│
├── validator/
│   └── safety_validator.py
│
├── models/
│   ├── xgboost_cashflow.json
│   └── xgboost_metrics.json
│
├── clean_transactions.py
├── daily_aggregate.py
├── features.py
├── train_xgboost.py
├── backtest_unified.py
├── analyze_forecast_errors.py
├── test_cashflow.py
├── test_decision.py
├── test_goal_impact.py
├── test_recurring.py
├── test_validator.py
├── test_pipeline.py
│
├── requirements.txt
└── README.md
```

## 8. Installation and Execution

Clone the repository:

```bash
git clone <repository-url>
cd finsafe-ai
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Train and evaluate the forecasting model:

```bash
python train_xgboost.py
```

Run the end-to-end pipeline:

```bash
python test_pipeline.py
```

## 9. Testing

The project includes individual tests for:

- Recurring payment estimation
- Cash-flow forecasting
- Financial decision-making
- Savings-goal impact
- Safety validation
- End-to-end integration

All six test scripts have completed successfully in the current development environment.

## 10. Limitations and Future Improvements

- The available dataset covers approximately one year and has limited transaction history.
- Recurring payment estimates may be uncertain when expected transactions are missing.
- EMI calculations use an approximate payment schedule.
- Monthly forecasting results require validation on a larger dataset.
- The model should be retrained with more recent transaction history before real-world deployment.
- Future improvements can include better transaction categorization, more robust recurring-payment detection and longer-term forecasting validation.

## 11. Conclusion

FinSafe combines machine learning, financial forecasting, deterministic decision-making and rule-based safety validation to support responsible personal financial decisions.

Its primary objective is not simply to recommend purchases, but to evaluate their potential impact on financial stability and savings goals.