# FinSafe — AI Financial Decision Engine

[![Live Frontend](https://img.shields.io/badge/Frontend-Vercel-black?logo=vercel)](https://fin-safe-table09.vercel.app)
[![Live Backend](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render)](https://finsafe-2p04.onrender.com/api/health)
[![Swagger UI](https://img.shields.io/badge/API%20Docs-Swagger%20UI-85EA2D?logo=swagger)](https://finsafe-2p04.onrender.com/swagger-ui/index.html)
[![Database](https://img.shields.io/badge/Database-Supabase%20PostgreSQL-3ECF8E?logo=supabase)](#technology-stack)

> **FinSafe** is a full-stack personal finance decision-support system built with **Next.js**, **Java Spring Boot**, **Python FastAPI ML/LangGraph**, and **Supabase PostgreSQL**. It evaluates whether a planned purchase is financially sustainable *before* you commit to it — combining live financial profiling, NLP intent detection, stress-tested cash-flow forecasting, deterministic V1–V9 safety validation, and clear purchase verdicts.

---

## 🌐 Live Deployments

| Service | Platform | Live URL |
| :--- | :--- | :--- |
| **Web Application (Frontend)** | Vercel | [https://fin-safe-table09.vercel.app](https://fin-safe-table09.vercel.app) |
| **Core REST API (Backend)** | Render (Docker) | [https://finsafe-2p04.onrender.com](https://finsafe-2p04.onrender.com) |
| **Interactive API Docs** | Swagger UI / OpenAPI 3 | [https://finsafe-2p04.onrender.com/swagger-ui/index.html](https://finsafe-2p04.onrender.com/swagger-ui/index.html) |
| **Backend Health Check** | Render + Supabase | [https://finsafe-2p04.onrender.com/api/health](https://finsafe-2p04.onrender.com/api/health) |

---

## 📌 Problem Statement & Core Promise

Most people evaluate purchase affordability looking only at their current bank balance. This overlooks upcoming bills, existing EMIs, emergency reserves, and protected savings goals — turning seemingly safe purchases into financial strain.

**Core Promise:** FinSafe helps users make informed purchasing decisions by delivering transparent verdicts (**Buy Now**, **EMI**, **Wait**, or **Not Recommended**) backed by adverse-month stress testing, minimum safety buffers, goal-delay checks, and persisted audit trails.

---

## ✨ Implemented Features

- **🔐 Authentication & Onboarding (`/register`, `/login`, `/onboarding`)**:
  - Live user registration and login backed by Spring Security + JWT (`jjwt`) and persisted in Supabase PostgreSQL.
  - 1-click demo persona logins on `/login` (`Aarav Sharma`, `Priya Patel`, `Rahul Verma`) synced with seeded Supabase profiles.
  - Onboarding flow to capture age, occupation, employment status, monthly income, bank balance, expenses, EMIs, and savings goals via `/api/financial-profile`.
- **📊 Interactive Financial Dashboard (`/dashboard`)**:
  - Live sync from `/api/dashboard`, `/api/decisions`, `/api/expenses`, and `/api/goals`.
  - Dynamic **Recharts** spending allocation donut chart and financial health score gauge.
  - Interactive topbar search, live safety alerts popover, profile dropdown menu, and V1–V9 Help guide modal.
- **🔍 Purchase Analyzer & AI Advisor (`POST /api/purchases/analyze`, `POST /api/purchases/ask`)**:
  - Evaluates purchases through Java Spring Boot -> Python FastAPI ML engine (with resilient Java V1–V9 safety fallback when Python AI service is offline).
  - Compares Buy Now vs 3/6/12-month EMIs, checks impact on savings goals, runs V1–V9 Safety Validator rules, and persists every decision audit to Supabase `decisions`.
- **🎯 Goals CRUD & Expense Tracking (`/api/goals`, `/api/expenses`, `/api/decisions`)**:
  - Full goal creation, savings progress updates (`PUT /api/goals/{goalId}`), and deletion (`DELETE /api/goals/{goalId}`).
  - Log daily expenses (`POST /api/expenses`), view tracked expenses, delete expenses (`DELETE /api/expenses/{expenseId}`), and inspect Decision Audit History (`#history`).
- **📘 API Documentation (`/swagger-ui/index.html` & FastAPI `/docs`)**:
  - Interactive Swagger UI on Spring Boot (`OpenApiConfig.java`) and automatic FastAPI OpenAPI docs (`/docs` on port `8000`).
- **🤖 Python FastAPI AI & ML Microservice (`ai-service-python/`)**:
  - Scikit-learn TF-IDF + LogisticRegression NLP intent classifier (`intent_model.joblib`), XGBoost / baseline daily cash-flow forecasting pipeline, LangGraph conversational agent (`workflow.py`), and deterministic V1–V9 validator (`safety_validator.py`) served via FastAPI (`app/main.py`).

---

## 🏗️ System Architecture & Data Flow

```
[ Next.js Frontend (Vercel) ]
        │  NEXT_PUBLIC_API_URL (REST + JWT Bearer Token)
        ▼
[ Java Spring Boot Core Backend (Render / Port 8080) ]
   ├── Spring Security 6 + Stateless JWT Auth
   ├── Spring Data JPA / Hibernate (8 Entities -> Supabase)
   ├── CRUD Controllers (Goals, Expenses, Decisions, Profile, Dashboard)
   └── PurchaseService ──► (with resilient Java V1-V9 fallback)
        │                          │
        ▼ (JDBC SSL Pooler)        ▼ HTTP JSON (AI_SERVICE_URL, default :8000)
[ Supabase Cloud PostgreSQL ]   [ Python FastAPI AI Engine (Port 8000) ]
                                   ├── Scikit-learn NLP Intent Classifier
                                   ├── XGBoost + Recurring Cash-Flow Forecaster
                                   ├── LangGraph Agent & Payment/Goal Calculators
                                   └── Deterministic V1–V9 Safety Validator
```

---

## 🛠️ Technology Stack

| Layer | Technology | Details |
| :--- | :--- | :--- |
| **Frontend** | **Next.js `16.4.6` (React `19.3.0`, TypeScript `^5`)** | App Router (`/`, `/login`, `/register`, `/onboarding`, `/dashboard`), Webpack production build |
| **Styling & Charts** | **Tailwind CSS `4.3.3` + Lucide React + Recharts `^3.10.1`** | Responsive FinTech UI and dynamic Recharts donut & health gauge |
| **Core Backend** | **Java 17+ (JDK 24 compatible) + Spring Boot `3.3.4`** | Pure POJO/builder entities, Spring Security, JWT (`jjwt 0.12.6`), REST APIs |
| **AI Microservice** | **Python + FastAPI + Uvicorn + Pydantic** | Serves NLP intent (`/api/v1/intent`), analysis (`/api/v1/analyze`), and chat (`/api/v1/chat`) |
| **ML & Agents** | **Scikit-learn + XGBoost + LangGraph + Pandas + NumPy** | Open-source intent classifier, daily cash-flow forecasting, goal impact, and templates |
| **API Documentation** | **SpringDoc OpenAPI `2.6.0` + FastAPI OpenAPI** | Swagger UI at `/swagger-ui/index.html` and `/docs` |
| **Database** | **Supabase (PostgreSQL)** | `NUMERIC(14, 2)` financial precision, `JSONB` rule audit fields |
| **Hosting** | **Vercel + Render (Docker) + Supabase** | Continuous deployment from `main` branch |

---

## 📡 Backend REST API Endpoints

### Java Spring Boot Core API (`:8080`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/` & `/api/health` | Backend status & Supabase connectivity health check | Public |
| `POST` | `/api/auth/register` & `/api/auth/login` | Register or authenticate user and return JWT | Public |
| `GET` | `/api/dashboard` | Current authenticated user's financial summary | JWT Bearer |
| `GET` | `/api/dashboard/user/{userId}` | Fetch dashboard summary by user ID (demo inspection) | Public |
| `GET` / `POST` | `/api/financial-profile` | Retrieve or update complete financial profile & baseline figures | JWT Bearer |
| `POST` | `/api/purchases/analyze` | Evaluate purchase via Python AI Engine / Java V1–V9 fallback & save audit | JWT Bearer |
| `POST` | `/api/purchases/ask` | Ask natural-language questions (balance, EMIs, goals, purchases) | JWT Bearer |
| `GET` / `GET /{id}` | `/api/decisions` | List decision history or inspect a single owned decision audit | JWT Bearer |
| `GET` / `POST` / `PUT /{id}` / `DELETE /{id}` | `/api/goals` | Full CRUD for savings goals and saved progress | JWT Bearer |
| `GET` / `POST` / `DELETE /{id}` | `/api/expenses` | Track, list, and delete individual expenses | JWT Bearer |

### Python FastAPI AI Engine (`:8000`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | AI engine status, loaded models (`intent_model.joblib`, XGBoost), V1–V9 rules |
| `POST` | `/api/v1/intent` | Classify query intent + extract item and INR amount |
| `POST` | `/api/v1/analyze` | Run cash-flow forecast, payment comparison, goal impact, and V1–V9 validator |
| `POST` | `/api/v1/chat` | Conversational LangGraph & profile assistant routing |

---

## 🛡️ Safety Validator Rules (`V1–V9`)

**Status Precedence:** `REJECT` > `MODIFY` > `PASS`

| Rule | Description |
| :--- | :--- |
| **V1 — Input Sanity** | Rejects missing/invalid inputs or non-positive purchase prices (`<= 0`) |
| **V2 — Payment Affordability** | Compares purchase cost against computed maximum safe purchase & chosen option verdict |
| **V3 — Forecast Uncertainty** | Flags overdue/pending recurring events (`uncertain` forecast) before approving spend |
| **V4 — Safety Buffer** | Ensures post-purchase bad-case balance stays $\ge$ ₹10,000 minimum safety reserve |
| **V5 — Cash on Hand** | Verifies current liquid balance covers upfront `Buy Now` purchase |
| **V6 — New EMI Burden** | Ensures single new EMI stays $\le$ 40% of monthly income |
| **V7 — Existing Obligations** | Blocks EMI recommendations if total EMIs + new EMI exceed 45% of monthly income |
| **V8 — Goal Protection** | Prevents purchases that delay `HIGH`-priority protected savings goals |
| **V9 — Audit Log** | Persists candidate vs. final verdict, triggered rules, and explanations |

---

## 📂 Repository Structure

```
FinSafe/
├── frontend/                              # Next.js 16 Web Application (Vercel)
│   ├── app/
│   │   ├── page.tsx                       # Landing page
│   │   ├── login/page.tsx                 # Login + 1-click demo personas
│   │   ├── register/page.tsx              # Registration -> /api/auth/register
│   │   ├── onboarding/page.tsx            # Profile & goals -> /api/financial-profile
│   │   ├── dashboard/page.tsx             # Dashboard, Recharts, AI Analyzer, History & CRUD modals
│   │   └── globals.css                    # Tailwind CSS v4 design system
│   ├── lib/api.ts                         # Centralized API_BASE_URL (NEXT_PUBLIC_API_URL)
│   └── package.json                       # Webpack build script (next build --webpack)
│
├── backend-java/                          # Spring Boot 3.3.4 Core Backend (Render)
│   ├── src/main/java/com/finsafe/
│   │   ├── config/                        # SecurityConfig, JwtAuthenticationFilter, JwtTokenProvider, CorsConfig, OpenApiConfig
│   │   ├── controller/                    # Root, Health, Auth, Dashboard, FinancialProfile, Purchase, Decision, Goal, Expense
│   │   ├── dto/                           # AuthDtos, DashboardResponse, FinancialProfileDtos, PurchaseDtos
│   │   ├── entity/                        # User, Account, Income, Expense, RecurringBill, Emi, Goal, Decision
│   │   ├── repository/                    # Spring Data JPA repositories
│   │   └── service/                       # UserService, DashboardService, FinancialProfileService, PurchaseService
│   ├── Dockerfile                         # Multi-stage Maven + Eclipse Temurin 17 container build
│   ├── pom.xml
│   └── README.md
│
├── ai-service-python/                     # Python FastAPI & ML Microservice
│   ├── app/
│   │   ├── main.py                        # FastAPI HTTP service (/health, /api/v1/intent, /analyze, /chat)
│   │   ├── model/                         # intent_data.csv, train_intent.py, intent_model.py, intent_model.joblib, state.py, workflow.py
│   │   ├── forecasting/                   # config.py, recurring.py, xgboost_model.py
│   │   ├── finance/                       # affordability.py, cashflow.py, data_tools.py, decision.py, goal_impact.py, payment_options.py, recurring.py
│   │   ├── explanation/                   # templates.py
│   │   └── validator/                     # safety_validator.py, placeholder_validator.py
│   ├── models/xgboost_metrics.json
│   ├── Dockerfile
│   ├── test_api.py
│   └── requirements.txt
│
├── database/                              # Supabase PostgreSQL Assets
│   ├── schema/01_init_schema.sql          # Production DDL for all 8 tables & indexes
│   ├── seed/02_seed_demo_data.sql         # 3 synthetic personas (Aarav, Priya, Rahul)
│   ├── queries/03_sample_analytics.sql    # Demo analytical SQL queries
│   └── README.md
│
└── docs/
    └── api-contracts/
        └── FinSafe_Safety_Validator_Proposal.pdf
```

---

## 🚀 Local Setup & Running Instructions

### 1. Python AI Service (`ai-service-python`)
```bash
cd ai-service-python
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
AI Microservice runs at **`http://localhost:8000`** (FastAPI Docs at **`http://localhost:8000/docs`**).

### 2. Core Java Backend (`backend-java`)
Requires **Java 17+** and **Maven** (or IntelliJ IDEA).
```bash
cd backend-java
mvn spring-boot:run
```
Backend runs at **`http://localhost:8080`** (Swagger UI at **`http://localhost:8080/swagger-ui/index.html`**) and connects automatically to Python AI at `AI_SERVICE_URL` (`http://localhost:8000`).

### 3. Frontend (`frontend`)
Requires **Node.js 20+**.
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at **`http://localhost:3000`**. By default, `frontend/lib/api.ts` targets `http://localhost:8080` locally unless `NEXT_PUBLIC_API_URL` is set (configured to `https://finsafe-2p04.onrender.com` on Vercel).

---

## 🌿 Git & Branching Strategy

* Active team development targets the **`test`** branch (or dedicated feature branches off `test`).
* Tested changes from `test` are merged into **`main`**, which triggers automatic deployments on **Vercel** (frontend) and **Render** (backend).
