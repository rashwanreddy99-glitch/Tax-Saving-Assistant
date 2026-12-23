# Tax Saving Assistant — Python Flask & SQLite Backend

REST API backend for **Tax Saving Assistant – AI Powered Tax Planning and Optimisation System** (Indian taxpayers, **FY 2025-26 / AY 2026-27**, plus **FY 2024-25 / AY 2025-26** support).

Built with **Flask**, **SQLAlchemy**, **SQLite**, **Flask-CORS**, **Flask-JWT-Extended**, **Google Gemini (`google-genai`)**, and **ReportLab**.

---

## Project Structure

```text
backend/
├── app/
│   ├── __init__.py              # App factory, CORS, SQLite pragmas, JWT callbacks, error handlers
│   ├── config.py                # Environment-driven configuration (.env support)
│   ├── extensions.py            # SQLAlchemy & JWTManager instances
│   ├── models.py                # ORM models for all 10 SQLite tables
│   ├── schemas.py               # Input validation & sanitization helpers
│   ├── routes/
│   │   ├── health.py            # GET /api/health
│   │   ├── auth.py              # Register, login, refresh, logout, me, change-password
│   │   ├── profile.py           # GET/PUT /api/profile
│   │   ├── financials.py        # GET/PUT/DELETE /api/income & /api/deductions
│   │   ├── tax.py               # POST /api/tax/calculate & /api/calculations CRUD
│   │   ├── recommendations.py   # GET/POST/PATCH/DELETE /api/recommendations
│   │   ├── advisor.py           # POST /api/advisor/chat, /threads CRUD, /messages
│   │   └── reports.py           # GET /api/reports & POST /api/reports/export-pdf
│   └── services/
│       ├── tax_engine.py        # Deterministic Old vs New Regime engine + recommendation builder
│       ├── gemini_service.py    # Server-side Gemini Tax Advisor client
│       └── pdf_service.py       # ReportLab PDF tax summary generator
├── .env.example                 # Environment variable template
├── API_SPECIFICATION.md         # Full API contract specification
├── init_db.py                   # Standalone SQLite table initializer
├── requirements.txt             # Pinned Python dependencies
├── run.py                       # Development & WSGI entry point
├── schema.sql                   # Reference SQLite DDL schema
└── README.md
```

---

## Database Tables (SQLite)

1. `users` — Accounts, usernames, `scrypt` password hashes, password update timestamps.
2. `user_profiles` — Personal info (full name, phone, DOB, gender, address, city, bio, avatar, masked PAN, age category, employment type, default FY).
3. `income_entries` — Annual income categories per `(user_id, financial_year)`.
4. `deduction_entries` — Sections 80C, 80D, 80CCD(1B), 80E, 80G, HRA, 24(b) home loan interest, other deductions per `(user_id, financial_year)`.
5. `saved_calculations` — Verified tax calculation snapshots recomputed server-side.
6. `ai_recommendations` — Actionable structured tax-saving recommendations linked to users and calculations.
7. `advisor_threads` — AI advisor conversation threads.
8. `advisor_messages` — Ordered user and assistant chat history per thread.
9. `token_blocklist` — Revoked access/refresh JWT identifiers for secure logout & rotation.
10. `report_exports` — History of generated PDF reports per user.

---

## Setup & Installation

Requires **Python 3.10+**.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 1. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Generate strong secrets for `SECRET_KEY` and `JWT_SECRET_KEY`:

```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

Key environment variables:
- `SECRET_KEY` / `JWT_SECRET_KEY` — Signing keys for sessions and JWTs (keep secret).
- `DATABASE_URL` — Optional SQLAlchemy URI (defaults to `sqlite:///backend/instance/tax_assistant.db`).
- `CORS_ALLOWED_ORIGINS` — Comma-separated frontend origins allowed to call `/api/*` (e.g. `http://localhost:3000,http://localhost:5173`).
- `GEMINI_API_KEY` — Google Gemini API key (stays exclusively on the backend; required only for `/api/advisor/chat`).
- `GEMINI_MODEL` — Defaults to `gemini-2.5-flash`.
- `PORT` — Defaults to `5000`.

### 2. Initialize the SQLite Database

```bash
python3 init_db.py
```

This creates `backend/instance/tax_assistant.db` with all 10 tables, foreign-key enforcement, and WAL journaling enabled. You can also inspect or bootstrap directly from the DDL:

```bash
sqlite3 instance/tax_assistant.db < schema.sql
```

### 3. Run the Flask Server

Development:

```bash
python3 run.py
```

Production (Gunicorn):

```bash
gunicorn -w 2 -b 0.0.0.0:5000 "run:app"
```

Verify health:

```bash
curl http://localhost:5000/api/health
```

---

## REST API Overview

All responses use **JSON** with **camelCase** keys matching the React frontend (`src/services/api.ts`). Errors return `{ "error": "...", "fieldErrors": { ... } }`.

| Group | Method & Endpoint | Auth | Purpose |
| :--- | :--- | :---: | :--- |
| Health | `GET /api/health` | No | DB check & Gemini configuration status |
| Auth | `POST /api/auth/register` | No | Create account (optional `loadDemo: true`) |
| Auth | `POST /api/auth/login` | No | Obtain access & refresh JWTs |
| Auth | `POST /api/auth/refresh` | Refresh JWT | Rotate refresh token & issue new access token |
| Auth | `POST /api/auth/logout` | JWT | Revoke current token |
| Auth | `GET /api/auth/me` | JWT | Fetch authenticated taxpayer profile |
| Auth | `POST /api/auth/change-password` | JWT | Verify current password & update hash |
| Profile | `GET /api/profile`, `PUT /api/profile` | JWT | Read & update user profile |
| Income | `GET/PUT/DELETE /api/income` | JWT | Manage annual income by `financialYear` |
| Deductions | `GET/PUT/DELETE /api/deductions` | JWT | Manage eligible deductions by `financialYear` |
| Tax | `POST /api/tax/calculate` | Optional | Authoritative Old vs New Regime calculation |
| Tax | `GET/POST /api/calculations` | JWT | List & save verified calculations (auto-creates recommendations) |
| Tax | `GET/DELETE /api/calculations/<id>` | JWT | Fetch or delete one saved calculation |
| Recommendations | `GET/POST /api/recommendations` | JWT | List or create structured tax-saving recommendations |
| Recommendations | `PATCH/DELETE /api/recommendations/<id>` | JWT | Update applied status/details or remove |
| Advisor | `POST /api/advisor/chat` | Optional | Grounded Gemini chat (saves turn when authenticated) |
| Advisor | `GET/POST /api/advisor/threads` | JWT | List or create conversation threads |
| Advisor | `GET/PATCH/DELETE /api/advisor/threads/<id>` | JWT | View, rename, or delete a thread |
| Advisor | `GET /api/advisor/messages` | JWT | List messages (optional `?threadId=`) |
| Reports | `GET /api/reports` | JWT | List PDF export history |
| Reports | `POST /api/reports/export-pdf` | Optional* | Stream PDF summary (*requires JWT if `calculationId` is sent) |

---

## Connecting the Existing React Frontend

The React frontend uses a centralized base URL (`VITE_API_BASE_URL`) inside `src/services/api.ts`:

```env
VITE_API_BASE_URL=http://localhost:5000
```

- Stateless endpoints (`/api/health`, `/api/tax/calculate`, `/api/advisor/chat`, `/api/reports/export-pdf` without `calculationId`) work immediately with zero frontend changes.
- To persist user accounts, profiles, income, deductions, saved calculations, recommendations, and chat threads from the UI, attach the JWT returned by `/api/auth/login` in the `Authorization: Bearer <accessToken>` header on requests in `src/services/api.ts`.
