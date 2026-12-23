# Tax Saving Assistant – AI Powered Tax Planning and Optimisation System

**Final-Year Academic Project Report**

| Detail | Value |
| :--- | :--- |
| **Project Title** | Tax Saving Assistant – AI Powered Tax Planning and Optimisation System |
| **Tax Year Context** | Financial Year 2025–26 (Assessment Year 2026–27), with FY 2024–25 (AY 2025–26) support |
| **Submitted By** | `[Student Name(s)]` |
| **Roll Number / Register No.** | `[Roll Number / USN]` |
| **Program & Semester** | `[Degree / Branch, e.g., B.E. / B.Tech / MCA — Final Semester]` |
| **Project Guide** | `[Guide Name & Designation]` |
| **Department** | `[Department Name]` |
| **Institution** | `[College / University Name]` |
| **Academic Year** | `[Academic Year]` |

> **Institutional Placeholders Notice:** Cover details, certificates, acknowledgements, and sign-off pages are intentionally left as placeholders (`[...]`) to be filled in with official student, guide, and institutional details prior to binding or submission.

---

## Table of Contents

1. [Abstract](#1-abstract)
2. [Introduction](#2-introduction)
3. [Existing System and Proposed System](#3-existing-system-and-proposed-system)
4. [System Requirements](#4-system-requirements)
5. [System Architecture](#5-system-architecture)
6. [Module Description](#6-module-description)
7. [Database Design](#7-database-design)
8. [Implementation Details](#8-implementation-details)
9. [Testing and Results](#9-testing-and-results)
10. [Installation and User Guide](#10-installation-and-user-guide)
11. [Limitations and Future Enhancements](#11-limitations-and-future-enhancements)
12. [Conclusion](#12-conclusion)
13. [Related Submission Documents](#13-related-submission-documents)

---

## 1. Abstract

Individual Indian taxpayers face recurring difficulty in selecting between the **Old Tax Regime** and the **New Tax Regime (Section 115BAC)**, tracking eligible Chapter VI-A deductions and exemptions, accounting for special-rate incomes (capital gains, lottery winnings, and virtual digital assets), and understanding how statutory rebates, marginal relief, surcharge, and cess affect final tax liability. Manual spreadsheet calculations are error-prone, while generic chatbot tools can hallucinate arithmetic figures.

**Tax Saving Assistant – AI Powered Tax Planning and Optimisation System** is a full-stack web application designed primarily for **Financial Year 2025–26 (Assessment Year 2026–27)** (with backward support for FY 2024–25 / AY 2025–26). The application combines a **React 19 + TypeScript + Vite 8 + Tailwind CSS v4** frontend with a **Python Flask + SQLAlchemy + SQLite** REST backend secured via **JWT authentication** (`Flask-JWT-Extended`) and `scrypt` password hashing.

A key architectural principle of the system is **strict separation of deterministic computation from generative AI**: all tax slab calculations, deduction caps, Section 87A rebates, marginal relief, surcharge caps, special-rate income taxes, and Health & Education Cess are executed deterministically in Python (`backend/app/services/tax_engine.py`). Google Gemini (`google-genai`, invoked server-side only) serves strictly as an explanatory **AI Tax Advisor** grounded in verified calculation outputs produced by the backend engine.

The implemented system supports account registration and authentication, profile management, multi-head income and deduction entry (including Sections 111A, 112A, 112, 115BB, 115BBH, and 80CCD(2)), Old vs. New Regime comparison, saved calculations, structured tax-saving recommendations, persistent advisor conversation threads, and downloadable PDF tax summary reports generated via **ReportLab** (backend) and **jsPDF** (client preview). Automated unit, schema/migration, security, and deployment-configuration suites (`42/42` passing tests), TypeScript checking, and production frontend builds have passed in the development environment; live Flask HTTP runtime checks, live Gemini API tests, and automated browser E2E checks remain pending local execution after installing the Python dependencies listed in `backend/requirements.txt`.

---

## 2. Introduction

### 2.1 Background

Under the Indian Income-tax Act, 1961 (as amended through **Finance (No. 2) Act, 2024** and **Finance Act, 2025**), resident individual taxpayers may compute their tax liability under either the **New Tax Regime** (default under Section 115BAC(1A)) or the **Old Tax Regime**. For **FY 2025–26 (AY 2026–27)**, the New Regime introduces revised slab thresholds up to ₹24,00,000, a ₹75,000 standard deduction for salaried taxpayers, and an enhanced Section 87A rebate (up to ₹60,000 for resident normal taxable income up to ₹12,00,000, with marginal relief just above ₹12,00,000). Simultaneously, special-rate incomes—listed equity STCG (Section 111A at 20%), listed equity LTCG (Section 112A at 12.5% above ₹1,25,000), other LTCG (Section 112 at 12.5%), casual winnings (Section 115BB at 30%), and virtual digital asset gains (Section 115BBH at 30%)—follow separate statutory rules, surcharge caps, and rebate exclusions.

### 2.2 Motivation

Many salaried and self-employed individuals rely on static calculators that omit special-rate incomes, ignore employer NPS contributions (`Section 80CCD(2)`) under the New Regime, or fail to retain year-by-year records and clear explanations. Meanwhile, purely LLM-based assistants risk producing mathematically incorrect tax figures. Combining a deterministic Python calculation engine with a grounded conversational advisor addresses both accuracy and usability.

### 2.3 Problem Statement

To design and implement a secure, persistent, full-stack web application that enables Indian resident individual taxpayers to:
1. Record annual income across ordinary and special-rate heads and claim eligible deductions/exemptions.
2. Accurately compute and compare Old vs. New Tax Regime liabilities for FY 2025–26 (AY 2026–27) using deterministic code rather than generative AI.
3. Receive actionable, structured tax-saving recommendations and plain-language explanations grounded in verified calculations.
4. Persist user accounts, financial inputs, calculation snapshots, advisor history, and report logs securely in a relational database and export structured PDF reports.

### 2.4 Objectives

- Implement an accurate, deterministic Indian income tax engine in Python covering FY 2025–26 (AY 2026–27) and FY 2024–25 (AY 2025–26).
- Build a responsive, accessible React + TypeScript interface supporting dashboard summaries, data entry forms, regime comparisons, visualizations, advisor chat, profile/settings, and PDF reports.
- Develop a modular Flask REST API backed by SQLite with foreign-key enforcement, WAL journaling, input validation, and safe repeatable schema migrations.
- Secure user data with `scrypt` password hashing, JWT access/refresh tokens, refresh-token rotation, token blocklist revocation on logout, and strict user-ownership scoping.
- Integrate Google Gemini exclusively on the server side so API credentials never reach the browser bundle and explanations rely only on verified engine figures.
- Support dual PDF reporting (server-side ReportLab and client-side jsPDF fallback) with sanitized text rendering.

### 2.5 Scope

**Included (Implemented):**
- Resident individual taxpayer scenarios (under 60, senior citizen 60–79, super senior citizen 80+).
- FY 2025–26 (AY 2026–27) primary rules and FY 2024–25 (AY 2025–26) comparison support.
- 11 income fields (6 ordinary + 5 special-rate heads) and 9 deduction/exemption fields.
- Full user lifecycle: registration (with optional editable sample data), login, token refresh, logout, profile update, and password change.
- Saved calculations, structured recommendation CRUD, AI Advisor chat/threads (when `GEMINI_API_KEY` is configured), and PDF summary exports.
- Optional same-origin Express preview mode (`server.ts`) when `VITE_API_BASE_URL` is left blank.

**Out of Scope (Not Implemented):**
- Direct e-filing, ITR JSON/XML generation, or integration with the Income Tax Department e-Filing portal / AIS / Form 26AS / Form 16 OCR parsing.
- HUF, firm, LLP, corporate, or non-resident (NRI) taxation rules.
- Real-time multi-user collaboration, payment gateways, or automated bank/broker data synchronization.
- Formal Chartered Accountant (CA) certification or legal filing advice.

### 2.6 Significance

The project demonstrates practical software engineering integration of deterministic financial rule modeling, secure full-stack REST API design, relational schema evolution without data loss, and safe grounding of generative AI in verified backend outputs.

---

## 3. Existing System and Proposed System

### 3.1 Existing System (Manual & Disconnected Tools)

Traditional personal tax planning commonly relies on manual spreadsheets, static web calculators, PDF slab charts, or generic AI chat tools. Key limitations include:

- **Error-prone manual math:** Slab boundaries, Section 87A rebate eligibility, marginal relief, and surcharge caps are easy to miscalculate.
- **Incomplete special-rate handling:** Many simple calculators treat capital gains, lottery winnings, or crypto/VDA income as normal slab income or ignore the ₹1,25,000 Section 112A exemption and 15% capital-gains surcharge cap.
- **No persistence or history:** Users must re-enter figures each session and cannot compare saved scenarios over time.
- **Lack of personalized explanations:** Static outputs state a number without identifying unused deduction headroom (such as 80C, 80D, 80CCD(1B), or 80CCD(2)).
- **Risk of LLM hallucinations:** Asking a general-purpose chatbot to compute tax directly can produce inconsistent or outdated arithmetic.

### 3.2 Proposed System (Tax Saving Assistant)

The proposed system is a unified, authenticated web application consisting of:
- A **guided React UI** for structured entry, interactive visualization (`Recharts`), regime comparison, and report export.
- A **deterministic Python tax engine** enforcing statutory rules using `Decimal` half-up rounding and Sections 288A/288B rounding to the nearest ₹10.
- A **Flask + SQLite backend** providing 10 normalized relational tables, strict validation, JWT lifecycle security, and non-destructive schema migrations.
- A **grounded server-side Gemini Tax Advisor** that receives verified server-computed summaries and explains strategies without overriding numeric totals.

### 3.3 Comparison and Trade-Offs

| Dimension | Existing Manual / Static Tools | Proposed System |
| :--- | :--- | :--- |
| **Calculation Reliability** | Prone to manual formula mistakes | Deterministic Python engine tested by unit & parity suites |
| **Special-Rate Income** | Often omitted or lumped together | Separate handling for Sec 111A, 112A, 112, 115BB, 115BBH |
| **Regime Comparison** | Manual side-by-side work | Automatic Old vs. New Regime comparison with savings delta |
| **AI Guidance** | Generic or hallucination-prone | Server-side Gemini grounded strictly in verified JSON outputs |
| **Persistence & Security** | Stateless or local spreadsheets | SQLite persistence, `scrypt` hashing, JWT rotation & revocation |
| **Reporting** | Manual notes or browser screenshots | Structured downloadable PDF reports (ReportLab / jsPDF) |

**Advantages:** High arithmetic reproducibility, clear separation of concerns, strong secret hygiene (`GEMINI_API_KEY` stays server-side), clean UX, and repeatable non-destructive database migrations.

**Limitations:** Educational planning aid rather than official ITR filing software; SQLite is best suited for single-node local or low-concurrency deployments; AI explanations depend on an active external Gemini API key and network access.

---

## 4. System Requirements

### 4.1 Hardware Requirements

| Component | Minimum (Local Development) | Recommended |
| :--- | :--- | :--- |
| **Processor** | Dual-core x64 / ARM64 CPU | Quad-core CPU |
| **RAM** | 4 GB | 8 GB or higher |
| **Storage** | 1 GB free disk space (dependencies + SQLite DB) | 2+ GB SSD free space |
| **Network** | Localhost access (offline works for core tax engine) | Internet access (for package install & Gemini API) |

### 4.2 Software Requirements

| Layer | Technology / Tool | Version / Notes (from project manifests) |
| :--- | :--- | :--- |
| **Operating System** | Windows 10/11, Linux, or macOS | PowerShell & Bash commands documented |
| **Frontend Runtime & Build** | Node.js, npm, Vite | Node.js 18+ (20 LTS recommended); `vite ^8.3.0` |
| **Frontend Languages & UI** | React, TypeScript, Tailwind CSS | `react ^19.0.1`, `typescript ^7.0.2`, `tailwindcss ^4.3.3` |
| **Charts, Icons & Client PDF** | Recharts, Lucide React, jsPDF | `recharts ^3.11.3`, `lucide-react ^0.546.0`, `jspdf ^4.2.1`, `jspdf-autotable ^5.0.9` |
| **Preview Server (Optional)** | Express, tsx | `express ^4.21.2`, `tsx ^4.21.0` (`server.ts`) |
| **Backend Runtime** | Python | Python 3.10+ (3.11+ recommended) |
| **Backend Framework & ORM** | Flask, Flask-SQLAlchemy, SQLAlchemy | `Flask==3.1.0`, `Flask-SQLAlchemy==3.1.1`, `SQLAlchemy==2.0.38` |
| **Authentication & Security** | Flask-JWT-Extended, Werkzeug, Flask-CORS | `Flask-JWT-Extended==4.7.1`, `Werkzeug==3.1.3`, `Flask-CORS==5.0.1` |
| **Environment Loading** | python-dotenv | `python-dotenv==1.0.1` |
| **Server PDF Generation** | ReportLab | `reportlab==4.3.1` |
| **Generative AI SDK** | Google GenAI (`google-genai`) | `google-genai==1.7.0` (backend); `@google/genai ^2.4.0` (preview server) |
| **Production WSGI (Linux/macOS)** | Gunicorn | `gunicorn==23.0.0` |
| **Database** | SQLite 3 | Built into Python; WAL mode & foreign keys enabled |
| **Browser** | Modern evergreen browser | Chrome, Edge, Firefox, or Safari |

---

## 5. System Architecture

### 5.1 Architectural Overview

The application uses a layered client–server architecture:

1. **Presentation Layer (React SPA):** Renders views, forms, charts, and modals; manages session state in `src/context/TaxContext.tsx`; routes all HTTP calls through `src/services/api.ts`.
2. **API & Security Layer (Flask Blueprints):** Exposes RESTful JSON endpoints under `/api/*` with CORS origin allowlisting, JWT verification, token blocklist revocation, payload size limits (`MAX_CONTENT_LENGTH`, default 2 MB), and centralized error handlers.
3. **Domain Service Layer:**
   - **Tax Engine (`tax_engine.py`):** Pure deterministic calculation and structured recommendation generation.
   - **Gemini Advisor Service (`gemini_service.py`):** Server-side wrapper around `google-genai` sending verified calculation context as system instruction.
   - **PDF Service (`pdf_service.py`):** ReportLab A4 executive summary generator with XML/HTML escaping and filename sanitization.
4. **Persistence Layer (SQLAlchemy + SQLite):** 10 normalized tables in `backend/instance/tax_assistant.db` with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`, plus idempotent startup migrations via `backend/migrate_db.py`.
5. **Optional Preview Mode (`server.ts`):** When `VITE_API_BASE_URL` is blank, the frontend communicates with the built-in same-origin Express preview server instead of Flask.

### 5.2 Mermaid Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Presentation Layer (Browser — Port 3000)"]
        UI["React 19 + TypeScript UI\n(Dashboard, Income, Deductions,\nCalculator, Comparison, Advisor,\nProfile, Reports, Settings)"]
        CTX["TaxContext.tsx\n(Auth & Tax State)"]
        API["src/services/api.ts\n(Bearer JWT, Refresh Rotation,\nLogout Revocation)"]
        JSPDF["jsPDF Report Builder\n(src/utils/pdfReport.ts)"]
        UI --> CTX --> API
        UI --> JSPDF
    end

    subgraph Flask["Backend Layer (Python Flask — Port 5000)"]
        MW["CORS + JWT Manager +\nToken Blocklist + Error Handlers"]
        BP["REST API Blueprints\n/api/health, /api/auth, /api/profile,\n/api/income, /api/deductions,\n/api/tax/calculate, /api/calculations,\n/api/recommendations, /api/advisor, /api/reports"]
        VAL["schemas.py\n(Validation & Sanitization)"]
        ENG["tax_engine.py\n(Deterministic FY 2025-26 & 2024-25\nCalculation + Recommendations)"]
        GEM["gemini_service.py\n(Server-side AI Explanations)"]
        PDF["pdf_service.py\n(ReportLab A4 PDF Generator)"]
        MW --> BP --> VAL
        BP --> ENG
        BP --> GEM
        BP --> PDF
    end

    subgraph Data["Persistence Layer"]
        DB[("SQLite Database\nbackend/instance/tax_assistant.db\n(10 Tables, FK ON, WAL Mode)")]
        MIG["migrate_db.py\n(Idempotent Column Migrations)"]
        MIG -.-> DB
    end

    subgraph External["External AI Service"]
        GEMINI["Google Gemini API\n(Default: gemini-2.5-flash)"]
    end

    API -- "HTTPS / HTTP JSON\nAuthorization: Bearer <JWT>" --> MW
    BP -- "SQLAlchemy ORM" --> DB
    GEM -- "GEMINI_API_KEY\n(Server Environment Only)" --> GEMINI
```

### 5.3 End-to-End Data Flow

1. **Authentication:** User registers or logs in via `AuthModal.tsx` → `POST /api/auth/register` or `/login` → Flask hashes/verifies password using `scrypt`, issues access JWT (30 min) and refresh JWT (7 days) → frontend stores tokens in `sessionStorage` (`tsa_jwt_access_v1`, `tsa_jwt_refresh_v1`).
2. **Data Hydration & Updates:** Authenticated requests include `Authorization: Bearer <accessToken>`. If an access token expires (`401`), `api.ts` performs a single-flight `POST /api/auth/refresh` (rotating and revoking the old refresh token). Income and deduction saves (`PUT /api/income`, `PUT /api/deductions`) validate ranges and upsert rows scoped to `(user_id, financial_year)`.
3. **Tax Calculation:** Frontend sends financial year, age category, income, and deductions to `POST /api/tax/calculate`. Python computes Old Regime, New Regime, special-rate tax, rebates, marginal relief, surcharge, cess, comparison delta, and optimization headroom, returning structured JSON. When saving (`POST /api/calculations`), the server **recomputes** all figures before storing and automatically generates structured `ai_recommendations`.
4. **AI Tax Advisor:** User submits a question to `POST /api/advisor/chat` with optional `calculationId` or `taxContext`. Backend loads the owned saved calculation or recomputes from validated inputs (never trusting client totals), calls Gemini using server-side `GEMINI_API_KEY`, and persists both user and assistant messages to `advisor_messages` when authenticated.
5. **PDF Export:** `POST /api/reports/export-pdf` recomputes verified tax figures server-side, sanitizes user strings with `xml.sax.saxutils.escape`, streams an A4 PDF built with ReportLab, and logs metadata in `report_exports` for authenticated users. (Client-side `jsPDF` is used in Express preview mode or fallback.)
6. **Logout:** `POST /api/auth/logout` revokes both the active access token and the matching refresh token in `token_blocklist`, and the frontend clears `sessionStorage`.

---

## 6. Module Description

| Module | Frontend Component(s) | Backend Files / Endpoints | Key Responsibilities |
| :--- | :--- | :--- | :--- |
| **Landing Page** | `LandingPage.tsx`, `BrandLogo.tsx` | — | Introduces system capabilities, FY 2025–26 focus, and opens Sign In / Register flow. |
| **Authentication & User Management** | `AuthModal.tsx`, `TaxContext.tsx`, `api.ts` | `routes/auth.py` (`/api/auth/*`) | Registration (optional editable sample data seeding), login, JWT issuance/refresh rotation, logout revocation, `/me`, and password change (`POST /api/auth/change-password`). |
| **Dashboard** | `DashboardView.tsx` | Uses hydrated profile, income, deductions, and calculation data | Displays gross income (including all 5 special-rate heads), tax payable summary, recommended regime, savings potential, and Recharts distribution charts. |
| **Income Management** | `IncomeDetailsView.tsx`, `CurrencyField.tsx` | `routes/financials.py` (`GET/PUT/DELETE /api/income`) | Edits and persists 6 ordinary income heads (salary, house property, business, capital gains, interest, other) and 5 special-rate heads (`stcg111A`, `ltcg112A`, `ltcg112`, `lottery115BB`, `vda115BBH`). |
| **Deduction Management** | `DeductionsView.tsx` | `routes/financials.py` (`GET/PUT/DELETE /api/deductions`) | Manages `80C`, `80D`, `80CCD(1B)`, `80CCD(2)` (eligible in New Regime up to 14% of salary), `80E`, `80G`, HRA exemption, Section 24(b) home loan interest, and other deductions with cap visibility. |
| **Tax Calculation** | `TaxCalculatorView.tsx` | `routes/tax.py`, `services/tax_engine.py` | Runs deterministic FY 2025–26 / FY 2024–25 calculations, shows slab-by-slab breakdown, special-rate taxes, Section 87A rebate, marginal relief, surcharge, cess, and saves verified snapshots. |
| **Old vs. New Regime Comparison** | `RegimeComparisonView.tsx` | `routes/tax.py`, `routes/recommendations.py` | Side-by-side tabular and visual comparison of Old vs. New Regime liabilities, optimal regime verdict, exact rupee difference, and actionable recommendation tracking. |
| **AI Tax Advisor** | `AIAdvisorView.tsx` | `routes/advisor.py`, `services/gemini_service.py` | Multi-turn conversational interface backed by server-side Gemini; supports creating, listing, renaming, and deleting persisted consultation threads grounded in verified tax calculations. |
| **Reports & PDF Generation** | `ReportsView.tsx`, `utils/pdfReport.ts` | `routes/reports.py`, `services/pdf_service.py` | Lists saved calculations and PDF export history; exports formatted A4 summary reports containing itemized income (including special rates), deductions (including `80CCD(2)`), regime comparison, and recommendations. |
| **Profile & Settings** | `UserProfileView.tsx`, `SettingsView.tsx` | `routes/profile.py` (`GET/PUT /api/profile`), `routes/health.py` | Manages personal details, masked PAN, age category, employment type, default financial year, avatar URL (validated), password update, and API mode awareness. |

---

## 7. Database Design

### 7.1 Overview

The backend uses **SQLite 3** managed through **SQLAlchemy 2.0** (`backend/app/models.py`) and documented in DDL form in `backend/schema.sql`. Every connection enables:
- `PRAGMA foreign_keys = ON;` (enforces referential integrity and `ON DELETE CASCADE` / `SET NULL`).
- `PRAGMA journal_mode = WAL;` (improves concurrent read reliability over default rollback journaling).

Total tables implemented: **10**.

### 7.2 Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    users ||--o| user_profiles : "has profile"
    users ||--o{ income_entries : "owns"
    users ||--o{ deduction_entries : "owns"
    users ||--o{ saved_calculations : "saves"
    users ||--o{ ai_recommendations : "receives"
    users ||--o{ advisor_threads : "starts"
    users ||--o{ advisor_messages : "writes"
    users ||--o{ token_blocklist : "revokes"
    users ||--o{ report_exports : "generates"
    advisor_threads ||--o{ advisor_messages : "contains"
    saved_calculations ||--o{ ai_recommendations : "generates (SET NULL)"
    saved_calculations ||--o{ advisor_messages : "contexts (SET NULL)"
    saved_calculations ||--o{ report_exports : "exports (SET NULL)"

    users {
        TEXT id PK
        TEXT email UK
        TEXT username UK
        TEXT password_hash
        INTEGER is_active
        TEXT password_updated_at
        TEXT created_at
        TEXT updated_at
    }
    user_profiles {
        TEXT id PK
        TEXT user_id FK "UNIQUE"
        TEXT full_name
        TEXT phone
        TEXT date_of_birth
        TEXT gender
        TEXT address
        TEXT city
        TEXT bio
        TEXT avatar_url
        TEXT pan_masked
        TEXT age_category
        TEXT employment_type
        TEXT default_financial_year
        INTEGER is_demo_data
        TEXT updated_at
    }
    income_entries {
        TEXT id PK
        TEXT user_id FK "UNIQUE w/ FY"
        TEXT financial_year "UNIQUE w/ user_id"
        REAL salary
        REAL house_property
        REAL business
        REAL capital_gains
        REAL interest_income
        REAL other_income
        REAL stcg_111a
        REAL ltcg_112a
        REAL ltcg_112
        REAL lottery_115bb
        REAL vda_115bbh
        TEXT updated_at
    }
    deduction_entries {
        TEXT id PK
        TEXT user_id FK "UNIQUE w/ FY"
        TEXT financial_year "UNIQUE w/ user_id"
        REAL section_80c
        REAL section_80d
        REAL section_80ccd1b
        REAL section_80ccd2
        REAL section_80e
        REAL section_80g
        REAL hra_exemption
        REAL home_loan_interest
        REAL other_deductions
        TEXT updated_at
    }
    saved_calculations {
        TEXT id PK
        TEXT user_id FK
        TEXT label
        TEXT financial_year
        TEXT assessment_year
        TEXT age_category
        REAL gross_income
        REAL old_regime_tax
        REAL new_regime_tax
        TEXT recommended_regime
        REAL tax_difference
        TEXT payload_json
        TEXT saved_at
    }
    ai_recommendations {
        TEXT id PK
        TEXT user_id FK
        TEXT calculation_id FK "nullable"
        TEXT financial_year
        TEXT category
        TEXT title
        TEXT description
        REAL estimated_savings
        INTEGER is_applied
        TEXT created_at
        TEXT updated_at
    }
    advisor_threads {
        TEXT id PK
        TEXT user_id FK
        TEXT title
        TEXT created_at
        TEXT updated_at
    }
    advisor_messages {
        TEXT id PK
        TEXT thread_id FK
        TEXT user_id FK
        TEXT role
        TEXT content
        TEXT calculation_id FK "nullable"
        TEXT created_at
    }
    token_blocklist {
        INTEGER id PK "AUTOINCREMENT"
        TEXT jti UK
        TEXT token_type
        TEXT user_id FK
        TEXT expires_at
        TEXT revoked_at
    }
    report_exports {
        TEXT id PK
        TEXT user_id FK
        TEXT calculation_id FK "nullable"
        TEXT financial_year
        TEXT file_name
        TEXT created_at
    }
```

### 7.3 Key Constraints and Indexes

| Table | Key Constraints | Index |
| :--- | :--- | :--- |
| `users` | `email UNIQUE NOT NULL`, `username UNIQUE`, `is_active IN (0, 1)` | `idx_users_email` |
| `user_profiles` | `user_id UNIQUE FK CASCADE`, `gender`, `age_category`, `employment_type` `CHECK` enums | `idx_profiles_user` |
| `income_entries` | `UNIQUE(user_id, financial_year)`, `house_property >= -5000000`, all other 10 income columns `>= 0` | `idx_income_user_fy` |
| `deduction_entries` | `UNIQUE(user_id, financial_year)`, all 9 deduction columns `>= 0` | `idx_deductions_user_fy` |
| `saved_calculations` | `age_category` enum, `recommended_regime IN ('old', 'new', 'equal')`, `FK users CASCADE` | `idx_saved_calcs_user_date` |
| `ai_recommendations` | `category IN ('regime','deduction','investment','compliance','general')`, `estimated_savings >= 0`, `is_applied IN (0, 1)` | `idx_recommendations_user` |
| `advisor_threads` | `FK users CASCADE` | `idx_threads_user_updated` |
| `advisor_messages` | `role IN ('user', 'assistant')`, `FK advisor_threads CASCADE`, `FK saved_calculations SET NULL` | `idx_messages_thread_created` |
| `token_blocklist` | `jti UNIQUE NOT NULL`, `token_type IN ('access', 'refresh')`, `FK users CASCADE` | `idx_blocklist_jti` |
| `report_exports` | `FK users CASCADE`, `FK saved_calculations SET NULL` | `idx_reports_user_created` |

---

## 8. Implementation Details

### 8.1 Frontend Architecture (`src/`)

- Built as a React 19 TypeScript SPA using Vite 8 and Tailwind CSS v4 (`@tailwindcss/vite`).
- Global state in `src/context/TaxContext.tsx` synchronizes authentication status, taxpayer profile, income, deductions, saved calculations, recommendations, and advisor threads.
- `src/services/api.ts` centralizes all REST requests, reads `VITE_API_BASE_URL`, stores JWTs in `sessionStorage`, injects `Authorization: Bearer <accessToken>`, performs single-flight refresh rotation on HTTP `401`, and passes `refreshToken` on logout for server-side revocation.
- Client-side PDF generation in `src/utils/pdfReport.ts` uses `jsPDF` and `jspdf-autotable` for fallback/preview exports.

### 8.2 Backend REST API Surface (`backend/app/routes/`)

All JSON keys use **camelCase** matching the TypeScript frontend interfaces.

| Group | Method & Path | Auth | Description |
| :--- | :--- | :---: | :--- |
| **Health** | `GET /api/health` | Public | Verifies DB connectivity (`SELECT 1`) and `advisorConfigured` flag |
| **Auth** | `POST /api/auth/register` | Public | Creates account + profile (optional `loadDemo: true`) |
| **Auth** | `POST /api/auth/login` | Public | Authenticates user and returns access + refresh JWTs |
| **Auth** | `POST /api/auth/refresh` | Refresh JWT | Rotates refresh token (revokes old `jti`) and returns new pair |
| **Auth** | `POST /api/auth/logout` | Access JWT | Revokes current access JWT and matching refresh JWT |
| **Auth** | `GET /api/auth/me` | Access JWT | Returns authenticated taxpayer profile |
| **Auth** | `POST /api/auth/change-password` | Access JWT | Verifies current password and updates `scrypt` hash |
| **Profile** | `GET / PUT /api/profile` | Access JWT | Reads or updates taxpayer profile (validates `is_active`) |
| **Income** | `GET / PUT / DELETE /api/income` | Access JWT | Manages 11 income fields per `financialYear` |
| **Deductions** | `GET / PUT / DELETE /api/deductions` | Access JWT | Manages 9 deduction fields per `financialYear` |
| **Tax** | `POST /api/tax/calculate` | Optional | Authoritative Old vs. New Regime calculation |
| **Calculations** | `GET / POST /api/calculations` | Access JWT | Lists or saves server-recomputed snapshots + auto-recommendations |
| **Calculations** | `GET / DELETE /api/calculations/<id>` | Access JWT | Retrieves or deletes an owned saved calculation |
| **Recommendations** | `GET / POST /api/recommendations` | Access JWT | Lists or creates structured tax-saving recommendations |
| **Recommendations** | `PATCH / DELETE /api/recommendations/<id>` | Access JWT | Updates applied state/details or removes an owned record |
| **Advisor** | `POST /api/advisor/chat` | Optional | Grounded Gemini response (persists turn when authenticated) |
| **Advisor** | `GET / POST /api/advisor/threads` | Access JWT | Lists or creates consultation threads |
| **Advisor** | `GET / PATCH / DELETE /api/advisor/threads/<id>` | Access JWT | Fetches, renames, or deletes an owned thread |
| **Advisor** | `GET /api/advisor/messages` | Access JWT | Lists messages (optional `?threadId=`) |
| **Reports** | `GET /api/reports` | Access JWT | Lists user PDF export history |
| **Reports** | `POST /api/reports/export-pdf` | Optional* | Streams ReportLab A4 PDF (*requires JWT if `calculationId` passed) |

### 8.3 Deterministic Tax Engine (`backend/app/services/tax_engine.py`)

Key FY 2025–26 (AY 2026–27) statutory rules implemented purely in Python using `Decimal` half-up rounding and Sections 288A/288B ₹10 rounding:

- **New Regime (Sec 115BAC(1A)) slabs:** 0% up to ₹4L, 5% (₹4L–₹8L), 10% (₹8L–₹12L), 15% (₹12L–₹16L), 20% (₹16L–₹20L), 25% (₹20L–₹24L), 30% above ₹24L. Standard deduction: ₹75,000. Employer NPS `80CCD(2)`: capped at 14% of salary. Section 87A rebate: up to ₹60,000 on normal taxable income up to ₹12,00,000, with marginal relief just above ₹12,00,000.
- **Old Regime slabs:** Basic exemption ₹2,50,000 (`under60`), ₹3,00,000 (`senior60to79`), ₹5,00,000 (`superSenior80Plus`); 5% (up to ₹5L), 20% (₹5L–₹10L), 30% (above ₹10L). Standard deduction: ₹50,000. Deductions capped per statutory limits (`80C`: ₹1.5L, `80CCD(1B)`: ₹50k, `80CCD(2)`: 10% conservative private-sector cap, `80D`: age-dependent ₹25k/₹50k/₹75k/₹1L caps, `24(b)`: ₹2L, house property loss set-off: `-₹2L` cap). Rebate 87A: up to ₹12,500 on normal taxable income up to ₹5,00,000.
- **Special-rate income (separate calculation):** `STCG 111A` (20%), `LTCG 112A` (12.5% above ₹1,25,000 annual exemption), `LTCG 112` (12.5%), `115BB` lottery (30%), `115BBH` VDA/crypto (30%). Unexhausted basic exemption shifts in the taxpayer's optimal rate order (111A → 112 → 112A) but never against 115BB or 115BBH.
- **Surcharge, marginal relief & cess:** Capital gains surcharge (`111A`, `112A`, `112`) capped at 15%; New Regime max surcharge capped at 25% vs. Old Regime 37% above ₹5 crore; surcharge marginal relief applied at thresholds; **4% Health & Education Cess** applied to final tax + surcharge.

```python
# Excerpt from backend/app/services/tax_engine.py (FY 2025-26 Sec 115BAC slabs)
return (
    [
        (0, 400_000, 0, "Up to ₹4,00,000"),
        (400_000, 800_000, 5, "₹4,00,001 – ₹8,00,000"),
        (800_000, 1_200_000, 10, "₹8,00,001 – ₹12,00,000"),
        (1_200_000, 1_600_000, 15, "₹12,00,001 – ₹16,00,000"),
        (1_600_000, 2_000_000, 20, "₹16,00,001 – ₹20,00,000"),
        (2_000_000, 2_400_000, 25, "₹20,00,001 – ₹24,00,000"),
        (2_400_000, None, 30, "Above ₹24,00,000"),
    ],
    400_000,      # Basic exemption limit
    1_200_000,    # Sec 87A rebate income threshold
    60_000,       # Max Sec 87A rebate
)
```

### 8.4 Authentication, Validation, and Security Hardening

- **Password hashing:** `werkzeug.security.generate_password_hash(..., method="scrypt")` and constant-time `check_password_hash`.
- **Password change strength:** `validate_password_change()` enforces all 3 character classes (uppercase, lowercase, and digit/symbol) and rejects reusing the current password.
- **JWT lifecycle:** Header-based Bearer tokens; `refresh()` rotates and revokes the old refresh token; `logout()` revokes both access and matching refresh tokens in `token_blocklist`.
- **Ownership scoping:** All user records are filtered by `user_id = get_jwt_identity()`, and `profile.py` / `auth.py` guard against inactive users (`user.is_active`).
- **Input validation (`schemas.py`):** Rejects booleans, `NaN`, `Infinity`, negative values (except bounded house property loss), unsafe avatar URLs, and malformed numeric inputs.
- **Production fail-fast config (`config.py`):** In `FLASK_ENV=production` (`not TESTING`), `validate_production_config()` raises a `RuntimeError` if `SECRET_KEY` (<32 chars), `JWT_SECRET_KEY` (<32 chars), or `CORS_ALLOWED_ORIGINS` (empty or containing `*`) are unsafe.
- **PDF safety (`pdf_service.py`):** Escapes all dynamic text with `xml.sax.saxutils.escape` and sanitizes download filenames to block path traversal.

### 8.5 Safe Repeatable Database Migrations (`backend/migrate_db.py`)

`migrate_db.py` performs idempotent `ALTER TABLE ... ADD COLUMN` migrations for the 6 extended columns (`stcg_111a`, `ltcg_112a`, `ltcg_112`, `lottery_115bb`, `vda_115bbh` in `income_entries`, and `section_80ccd2` in `deduction_entries`), backfilling any legacy `NULL` values to `0` without dropping or recreating existing tables. It executes automatically during `create_app()` and `init_db.py`, and also runs standalone via Python standard library only. Relative `sqlite:///...` URLs resolve under `backend/instance/`, matching Flask-SQLAlchemy 3.x.

### 8.6 Server-Side AI Advisor Integration (`backend/app/services/gemini_service.py`)

- Reads `GEMINI_API_KEY` and `GEMINI_MODEL` (default `gemini-2.5-flash`) exclusively from backend config.
- Passes only **verified** engine context (either loaded from an owned `saved_calculations` row or recomputed server-side from validated inputs).
- Uses a strict system instruction prohibiting Gemini from inventing or overriding numeric tax totals, and caps chat history to the last 12 turns (`2000` characters per message).
- Logs exceptions server-side while returning sanitized HTTP `503` (key missing) or `502` (upstream failure) JSON errors to the client without exposing secrets or raw upstream traces.

---

## 9. Testing and Results

### 9.1 Honest Test Environment Note

Tests were executed in a containerized environment containing **Node.js v22.24.0** and **Python 3.11.2 (standard library)**. Third-party Python runtime packages (`Flask`, `Flask-SQLAlchemy`, `Flask-JWT-Extended`, `google-genai`, `reportlab`, `gunicorn`) and headless Chromium/Playwright are **not** installed in this container. Therefore, unexecuted live runtime tests are explicitly separated from verified automated checks below.

### 9.2 Verified Automated Checks (Executed & Passed)

| Check / Suite | Step | Command / Scope | Result |
| :--- | :--- | :--- | :--- |
| **Backend unit & security suite** | Step 5 | `python3 -m unittest discover -s backend/tests -v` | **33/33 passed** (`0.268s`) |
| **Backend full suite (incl. deployment config)** | Step 6 | `python3 -m unittest discover -s backend/tests -v` | **42/42 passed** (`0.986s`) |
| **Tax engine parity check** | Step 5 | Python `tax_engine.py` vs. `server.ts` across 13 scenarios | **13/13 exact ₹-for-₹ matches** |
| **Python syntax compilation** | Steps 5–6 | `python3 -m py_compile` across all `backend/**/*.py` | **Passed (0 syntax errors)** |
| **TypeScript static type-check** | Steps 5–6 | `npm run lint` (`tsc --noEmit`) | **Passed (0 errors)** |
| **Frontend production build** | Steps 5–6 | `vite build` | **Succeeded** |
| **Client jsPDF generation check** | Step 5 | Programmatic `generateTaxReportPDF()` verification | **Passed** (4 pages, 62,453 bytes, all required labels present) |
| **Frontend & bundle secret scan** | Step 6 | `grep` on `src/`, `index.html`, `vite.config.ts`, `dist/` | **Clean** (0 occurrences of `GEMINI_API_KEY`, `AIza...`, `SECRET_KEY`, `JWT_SECRET_KEY`) |
| **Test file breakdown (Step 6)** | Step 6 | `test_tax_engine.py`, `test_db_migration_and_financials.py`, `test_step5_security_and_validation.py`, `test_step6_deployment_config.py` | All 42 tests green |

### 9.3 Pending Local Verification (Not Yet Executed in Container)

The following checks **must be run locally** after installing `backend/requirements.txt` inside a Python virtual environment and setting `backend/.env`:

| Pending Verification | Why Not Executed Here | How to Verify Locally |
| :--- | :--- | :--- |
| Live Flask server startup & `/api/health` | `Flask` not installed in container | Run `python run.py` and open `http://localhost:5000/api/health` |
| End-to-end SQLAlchemy CRUD & persistence across restarts | `Flask-SQLAlchemy` not installed | Register user, save income/deductions, restart Flask, verify data persists |
| Live JWT refresh & logout revocation over HTTP | `Flask-JWT-Extended` not installed | Inspect Network tab on token refresh and confirm revoked token returns `401` |
| Live Google Gemini AI Advisor chat | `google-genai` & API key not configured here | Add `GEMINI_API_KEY` to `backend/.env`, ask tax questions in AI Advisor |
| Live ReportLab binary PDF download | `reportlab` not installed | Click Export PDF in `ReportsView` while connected to Flask |
| Automated / manual browser E2E testing | No Chromium/Playwright in container | Test all 12 screens manually at `http://localhost:3000` |

*(No live screenshots or latency benchmarks are fabricated in this report; capture real screenshots during local execution and insert them into the final submission document.)*

---

## 10. Installation and User Guide

### 10.1 Quick Installation & Startup

**1. Backend Setup (Windows PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Generate SECRET_KEY and JWT_SECRET_KEY:
python -c "import secrets; print(secrets.token_hex(32))"
python init_db.py
python run.py
```

**Backend Setup (Linux / macOS):**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python3 -c "import secrets; print(secrets.token_hex(32))"
python3 init_db.py
python3 run.py
```

Add your generated keys (`SECRET_KEY`, `JWT_SECRET_KEY`) and optional `GEMINI_API_KEY` inside `backend/.env`. Expected backend URLs: `http://localhost:5000` and `http://localhost:5000/api/health`.

**2. Frontend Setup (Second Terminal at Project Root):**
```bash
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
# Ensure root .env has: VITE_API_BASE_URL=http://localhost:5000
npm run dev
```

Open `http://localhost:3000` in your browser. *(Leaving `VITE_API_BASE_URL` blank runs the optional Express preview mode instead of Flask + SQLite.)*

### 10.2 Step-by-Step User Guide

1. **Register or Sign In:** Click **Get Started / Sign In** on the Landing Page. Create an account (optionally enabling sample FY 2025–26 figures for exploration) or log in with an existing account.
2. **Update Profile:** Open **Profile** to set age category (`under60`, `senior60to79`, `superSenior80Plus`), employment type, default financial year, and optional details.
3. **Enter Income Details:** Navigate to **Income Details**, select the financial year, enter ordinary income heads (salary, house property, business, capital gains, interest, other) and special-rate heads (`STCG 111A`, `LTCG 112A`, `LTCG 112`, `115BB` lottery, `115BBH` VDA/crypto), and save.
4. **Enter Deductions:** Navigate to **Deductions**, enter eligible claims (`80C`, `80D`, `80CCD(1B)`, `80CCD(2)`, `80E`, `80G`, HRA, Section 24(b), others), and save.
5. **Calculate Tax:** Open **Tax Calculator** to run the authoritative Old vs. New Regime engine, review slab breakdowns, special-rate tax lines, Section 87A rebate, surcharge, cess, and save a labeled calculation snapshot.
6. **Compare Regimes:** Open **Regime Comparison** to inspect side-by-side totals, the recommended regime, exact tax savings, and trackable tax-saving recommendations.
7. **Consult AI Tax Advisor:** Open **AI Tax Advisor**, ask questions such as *"Why is the New Regime better for my income?"* or *"How can I reduce tax using 80CCD(2)?"*. Create, rename, or revisit saved consultation threads.
8. **Export PDF Report:** Open **Reports**, select the current or saved calculation, and download the structured A4 PDF summary report.
9. **Security & Sign Out:** Use **Settings** to change your password or inspect backend mode, and click **Sign Out** to revoke active session tokens.

---

## 11. Limitations and Future Enhancements

### 11.1 Current Limitations

- **SQLite concurrency:** SQLite (even with WAL journaling) is intended for single-instance local or low-traffic deployments; high-concurrency or multi-container production deployments require migrating `DATABASE_URL` to a client–server database such as PostgreSQL.
- **Production server & HTTPS required:** The Flask dev server (`run.py`) is not intended for public traffic. Public deployment requires HTTPS termination behind a reverse proxy and a WSGI server (`gunicorn` on Linux/macOS or `waitress` on Windows) with `FLASK_ENV=production` and strong 32+ character secrets.
- **Gemini API dependency:** AI Tax Advisor explanations require a valid `GEMINI_API_KEY` and outbound internet connectivity; when absent, the endpoint safely returns HTTP `503` while deterministic tax calculation continues to work offline.
- **Tax scope boundaries:** Covers resident individuals only (excludes HUF, firms, NRIs, capital loss carry-forward across years, AMT, and business depreciation schedules). Employer `80CCD(2)` under the Old Regime uses a conservative 10% private-sector cap.
- **Browser storage:** JWTs are currently stored in `sessionStorage` rather than `HttpOnly; Secure; SameSite` cookies (appropriate for decoupled local ports, though cookies with CSRF protection can harden same-site production deployments further).
- **Local verification pending:** Full runtime verification of Flask, SQLite persistence, Gemini calls, and ReportLab PDF downloads must be completed locally as noted in Section 9.3.

### 11.2 Realistic Future Enhancements

- Migrate production persistence to **PostgreSQL** with Alembic migrations for multi-instance scalability.
- Add **Form 16 / AIS PDF parsing** to pre-fill income and TDS fields with mandatory user review.
- Extend tax engine support for **FY 2026–27** statutory amendments, **capital loss carry-forward**, **central/state government 14% `80CCD(2)` toggle**, and **HRA calculator wizard** (rent paid, metro/non-metro, basic salary).
- Export structured **ITR-1 / ITR-2 draft checklists** (educational summary, not direct e-filing).
- Add **HttpOnly cookie-based auth**, rate limiting (`Flask-Limiter`) on `/api/auth/*` and `/api/advisor/chat`, and automated **Playwright E2E tests** in CI.
- Add multi-year trend charts comparing tax liability across saved financial years.

---

## 12. Conclusion

**Tax Saving Assistant – AI Powered Tax Planning and Optimisation System** successfully demonstrates how deterministic financial rule engineering and grounded generative AI can complement one another inside a secure, modular web application. By executing all Indian income tax computations for **FY 2025–26 (AY 2026–27)**—including special-rate incomes, Section 80CCD(2), rebates, marginal relief, surcharge caps, and cess—in deterministic Python code and restricting Google Gemini to server-side explanations over verified numbers, the system avoids arithmetic hallucinations while remaining approachable to everyday taxpayers.

The codebase cleanly integrates a React 19 + TypeScript frontend, a 10-table SQLite database with safe idempotent migrations, JWT authentication with refresh rotation and logout revocation, dual PDF reporting, and fail-fast production configuration checks. All automated unit, migration, security, configuration, parity, lint, and build checks available in the development environment pass (`42/42` backend tests, `13/13` parity cases, `0` TypeScript errors, clean bundle secret scan). Completing the local runtime checklist documented in Section 9.3 will prepare the project for final live demonstration and college submission.

---

## 13. Related Submission Documents

- **Viva Preparation (25 Q&A):** [`docs/VIVA_QUESTIONS.md`](./VIVA_QUESTIONS.md)
- **5–7 Minute Live Demo Script:** [`docs/DEMO_CHECKLIST.md`](./DEMO_CHECKLIST.md)
- **Final College Submission Checklist:** [`docs/SUBMISSION_CHECKLIST.md`](./SUBMISSION_CHECKLIST.md)
- **Local Setup & Troubleshooting Guide:** [`README.md`](../README.md)
