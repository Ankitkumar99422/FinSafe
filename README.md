# FinSafe — AI Financial Decision Engine

[![Live Frontend](https://img.shields.io/badge/Frontend-Vercel-black?logo=vercel)](https://fin-safe-table09.vercel.app)
[![Live Backend](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render)](https://finsafe-2p04.onrender.com/api/health)
[![Swagger UI](https://img.shields.io/badge/API%20Docs-Swagger%20UI-85EA2D?logo=swagger)](https://finsafe-2p04.onrender.com/swagger-ui/index.html)
[![Database](https://img.shields.io/badge/Database-Supabase%20PostgreSQL-3ECF8E?logo=supabase)](#technology-stack)

> **FinSafe** is a personal finance decision-support system built with **Next.js**, **Java Spring Boot**, **Supabase PostgreSQL**, and **Python ML/LangGraph** modules. It evaluates whether a planned purchase is financially sustainable *before* you commit to it — combining live financial profiling, stress-tested cash-flow checks, deterministic safety rules, and clear purchase verdicts.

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

**Core Promise:** FinSafe helps users make informed purchasing decisions by delivering transparent verdicts (**Buy Now**, **EMI**, **Wait**, or **Not Recommended**) backed by adverse-month stress testing, minimum safety buffers, and persisted audit trails.

---

## ✨ Implemented Features

- **🔐 Authentication & Onboarding (`/register`, `/login`, `/onboarding`)**:
  - Live user registration and login backed by Spring Security + JWT (`jjwt`) and persisted in Supabase PostgreSQL.
  - 1-click demo persona logins on `/login` (`Aarav Sharma`, `Priya Patel`, `Rahul Verma`) synced with seeded Supabase profiles.
  - Onboarding flow to capture age, occupation, employment status, monthly income, bank balance, expenses, EMIs, and savings goals via `/api/financial-profile`.
- **📊 Interactive Financial Dashboard (`/dashboard`)**:
  - Syncs live financial summaries from `/api/dashboard` and visualizes cash flow, spending breakdown, and goal progress using **Recharts**.
- **🔍 Purchase Analyzer & Safety Validator (`POST /api/purchases/analyze`)**:
  - Evaluates purchases against liquid balance, 30-day expenses, 25% adverse-case expense stress buffer, ₹10,000 minimum safety reserve, and total Debt-to-Income (DTI) ratio.
  - Persists every decision, triggered rule, and explanation to the Supabase `decisions` audit table.
- **🎯 Goals & Decision History (`/api/goals`, `/api/decisions`)**:
  - Create and view user savings goals and retrieve historical purchase decision records.
- **📘 Swagger UI / OpenAPI 3 Docs**:
  - Full interactive API testing with JWT `BearerAuth` support configured in `OpenApiConfig.java`.
- **🤖 Python ML & LangGraph Prototype (`ai-service-python/`)**:
  - Offline/open-source Scikit-learn NLP intent classifier (`TfidfVectorizer` + `LogisticRegression` in `train_intent.py`), rupee amount parser (`intent_model.py`), financial calculators, and LangGraph agent workflow (`workflow.py`).

---

## 🏗️ System Architecture & Current Data Flow

```
[ Next.js Frontend (Vercel) ]
        │  NEXT_PUBLIC_API_URL (REST + JWT Bearer Token)
        ▼
[ Java Spring Boot Core Backend (Render / Docker) ]
   ├── Spring Security 6 + Stateless JWT Auth
   ├── Spring Data JPA / Hibernate (8 Entities)
   ├── Swagger UI / OpenAPI 3 (/swagger-ui/index.html)
   └── PurchaseService (Stress-Test Math & Safety Rules)
        │
        ▼ (JDBC SSL Pooler)
[ Supabase Cloud PostgreSQL (ap-northeast-1) ]

[ Python AI / Finance Modules (ai-service-python/) ]   ◄── Standalone ML & LangGraph
   ├── Scikit-learn Intent Classifier (train_intent.py)      modules (FastAPI integration
   ├── LangGraph State Machine (workflow.py)                 and Java wiring in progress)
   └── Cashflow, Affordability, Goal Impact & Templates
```

### Current End-to-End Flow:
1. **Register / Login**: Frontend sends credentials to `/api/auth/register` or `/api/auth/login`. Spring Boot hashes passwords with BCrypt, persists users & default accounts in Supabase, and issues a JWT.
2. **Profile & Dashboard**: Frontend fetches `/api/dashboard` (or saves onboarding via `POST /api/financial-profile`) using `API_BASE_URL` (`frontend/lib/api.ts`).
3. **Purchase Analysis**: `POST /api/purchases/analyze` loads the user's balance, active incomes, last 30 days of expenses, active EMIs, and goals from Supabase, computes typical vs. 25% bad-case projected balances and max safe purchase, runs safety checks, and saves the audit log to `decisions`.

---

## 🛠️ Technology Stack

| Layer | Technology | Details |
| :--- | :--- | :--- |
| **Frontend** | **Next.js `16.4.6` (React `19.3.0`, TypeScript `^5`)** | App Router (`/`, `/login`, `/register`, `/onboarding`, `/dashboard`), Webpack production build (`next build --webpack`) |
| **Styling & Charts** | **Tailwind CSS `4.3.3` + Lucide React + Recharts `^3.10.1`** | Responsive FinTech UI and interactive financial charts |
| **Core Backend** | **Java 17+ (JDK 24 compatible) + Spring Boot `3.3.4`** | Pure POJO/builder entities (Lombok-free), Spring Security, JWT (`jjwt 0.12.6`), REST APIs |
| **API Documentation** | **SpringDoc OpenAPI `2.6.0`** | Interactive Swagger UI at `/swagger-ui/index.html` |
| **Data Access** | **Spring Data JPA / Hibernate** | 8 relational entities mapped to PostgreSQL |
| **Database** | **Supabase (PostgreSQL)** | `NUMERIC(14, 2)` financial precision, `JSONB` rule audit fields |
| **AI / ML Modules** | **Python + Scikit-learn + Pandas + NumPy + LangGraph** | Open-source zero-cost NLP intent classifier & LangGraph workflow |
| **Hosting** | **Vercel + Render (Docker) + Supabase** | Continuous deployment from `main` branch |

---

## 📡 Backend REST API Endpoints

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Root backend status & documentation links | Public |
| `GET` | `/api/health` | Backend & Supabase connectivity health check | Public |
| `POST` | `/api/auth/register` | Register a new user, create default account, return JWT | Public |
| `POST` | `/api/auth/login` | Authenticate user and return JWT | Public |
| `GET` | `/api/dashboard` | Current authenticated user's financial summary | JWT Bearer |
| `GET` | `/api/dashboard/user/{userId}` | Fetch dashboard summary by user ID (demo inspection) | Public |
| `GET` / `POST` | `/api/financial-profile` | Retrieve or save onboarding financial profile & goals | JWT Bearer |
| `POST` | `/api/purchases/analyze` | Run purchase stress-test, safety checks, and persist decision | JWT Bearer |
| `GET` | `/api/decisions` | List user's purchase decision history | JWT Bearer |
| `GET` | `/api/decisions/{decisionId}` | Get details for a specific decision | JWT Bearer |
| `GET` / `POST` | `/api/goals` | List or create user savings goals | JWT Bearer |

---

## 🛡️ Safety Validator Rules (`V1–V9`)

**Status Precedence:** `REJECT` > `MODIFY` > `PASS`

| Rule | Description | Status in Current Codebase |
| :--- | :--- | :--- |
| **V1 — Input Sanity** | Rejects non-positive purchase prices (`<= 0`) | ✅ Enforced in `PurchaseService.java` (`REJECT`) |
| **V2 — Affordability** | Compares purchase amount against computed maximum safe purchase | 📋 Computed (`maxSafePurchase`) & planned in validator spec |
| **V3 — Forecast Uncertainty** | Checks volatility / history sufficiency in projected cash-flow | 📋 Handled in `ai-service-python` forecast checks |
| **V4 — Safety Buffer** | Ensures post-purchase bad-case balance (`expenses × 1.25`) stays $\ge$ ₹10,000 | ✅ Enforced in `PurchaseService.java` (`MODIFY` to `Wait`) |
| **V5 — Cash on Hand** | Verifies current liquid balance covers upfront cash purchase | ✅ Enforced in `PurchaseService.java` (`MODIFY` to `Wait`) |
| **V6 — New EMI Burden** | Evaluates proposed 6-month EMI affordability ($\le$ 40% DTI candidate check) | ✅ Checked in `PurchaseService.java` |
| **V7 — Existing Obligations** | Blocks EMI recommendations if total EMIs + new EMI exceed 45% of income | ✅ Enforced in `PurchaseService.java` (`MODIFY` to `Wait`) |
| **V8 — Goal Protection** | Evaluates delays to high-priority savings goals | 📋 Implemented in `ai-service-python/app/finance/goal_impact.py` |
| **V9 — Audit Log** | Persists candidate vs. final verdict, triggered rules, and reasons | ✅ Saved to Supabase `decisions` table |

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
│   │   ├── dashboard/page.tsx             # Dashboard, Recharts & purchase advisor
│   │   └── globals.css                    # Tailwind CSS v4 design system
│   ├── lib/api.ts                         # Centralized API_BASE_URL (NEXT_PUBLIC_API_URL)
│   └── package.json                       # Webpack build script (next build --webpack)
│
├── backend-java/                          # Spring Boot 3.3.4 Core Backend (Render)
│   ├── src/main/java/com/finsafe/
│   │   ├── config/                        # SecurityConfig, JwtAuthenticationFilter, JwtTokenProvider, CorsConfig, OpenApiConfig
│   │   ├── controller/                    # Root, Health, Auth, Dashboard, FinancialProfile, Purchase, Decision, Goal
│   │   ├── dto/                           # AuthDtos, DashboardResponse, FinancialProfileDtos, PurchaseDtos
│   │   ├── entity/                        # User, Account, Income, Expense, RecurringBill, Emi, Goal, Decision
│   │   ├── repository/                    # Spring Data JPA repositories
│   │   └── service/                       # UserService, DashboardService, FinancialProfileService, PurchaseService
│   ├── Dockerfile                         # Multi-stage Maven + Eclipse Temurin 17 container build
│   ├── pom.xml
│   └── README.md
│
├── ai-service-python/                     # Python ML & LangGraph Modules (Yashika)
│   ├── app/
│   │   ├── model/                         # intent_data.csv, train_intent.py, intent_model.py, state.py, workflow.py
│   │   ├── finance/                       # affordability.py, cashflow.py, data_tools.py, decision.py, goal_impact.py, payment_options.py, recurring.py
│   │   ├── explanation/                   # templates.py
│   │   └── validator/                     # placeholder_validator.py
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

### 1. Backend (`backend-java`)
Requires **Java 17+** and **Maven** (or IntelliJ IDEA).
```bash
cd backend-java
# Configure database password via env var or application.properties
mvn spring-boot:run
```
Backend runs at **`http://localhost:8080`** (Swagger UI at **`http://localhost:8080/swagger-ui/index.html`**).

### 2. Frontend (`frontend`)
Requires **Node.js 20+**.
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at **`http://localhost:3000`**. By default, `frontend/lib/api.ts` targets `http://localhost:8080` locally unless `NEXT_PUBLIC_API_URL` is set (configured to `https://finsafe-2p04.onrender.com` on Vercel).

### 3. Python AI Model Training (`ai-service-python`)
```bash
cd ai-service-python
pip install -r requirements.txt
python -m app.model.train_intent
```
Trains the TF-IDF + Logistic Regression intent classifier on `intent_data.csv`, prints evaluation metrics, and exports `app/model/intent_model.joblib`.

---

## 🌿 Git & Branching Strategy

* Active team development targets the **`test`** branch (or dedicated feature branches off `test`).
* Tested changes from `test` are merged into **`main`**, which triggers automatic deployments on **Vercel** (frontend) and **Render** (backend).
