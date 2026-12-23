# Tax Saving Assistant — AI Powered Tax Planning and Optimisation System

Full-stack Indian income tax planning and regime comparison web application for **FY 2025-26 (AY 2026-27)** (with **FY 2024-25 / AY 2025-26** comparison support).

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **Backend:** Python Flask, SQLAlchemy, SQLite, Flask-JWT-Extended, Flask-CORS, ReportLab
- **AI Advisor:** Server-side Google Gemini integration (`google-genai`) grounded in verified Python tax engine outputs

---

## Prerequisites

Install the following before running locally:

- **Python 3.10+** (3.11+ recommended) with `pip` and `venv`
- **Node.js 18+** (20 LTS recommended) and **npm**
- **Google Gemini API key** (optional; required only for the AI Tax Advisor chat)

Verify installed versions:

```bash
python3 --version   # Windows PowerShell: python --version
node --version
npm --version
```

---

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── __init__.py          # Flask app factory, CORS, JWT callbacks, error handlers, migrations
│   │   ├── config.py            # Environment config & production safety checks
│   │   ├── extensions.py        # SQLAlchemy & JWTManager instances
│   │   ├── models.py            # SQLite ORM models (10 tables)
│   │   ├── schemas.py           # Request validation & sanitization
│   │   ├── routes/              # REST API blueprints (auth, profile, financials, tax, advisor, reports)
│   │   └── services/            # tax_engine.py, gemini_service.py, pdf_service.py
│   ├── tests/                   # Unit, schema, security, and deployment-config tests
│   ├── .env.example             # Backend environment template
│   ├── init_db.py               # Safe, repeatable SQLite initializer + migration runner
│   ├── migrate_db.py            # Standalone idempotent SQLite column migration script
│   ├── requirements.txt         # Pinned Python dependencies
│   ├── run.py                   # Local dev & WSGI entry point
│   └── schema.sql               # Reference SQLite DDL schema
├── src/                         # React + TypeScript frontend
│   ├── components/              # Dashboard, Income, Deductions, Calculator, Advisor, Profile, Reports, Settings
│   ├── context/TaxContext.tsx   # Global auth & tax state synchronized with the API
│   ├── services/api.ts          # REST API client with JWT refresh & logout revocation
│   └── utils/pdfReport.ts       # Client-side jsPDF report builder
├── .env.example                 # Frontend / Express preview environment template
├── package.json                 # Node scripts (dev, build, lint, start)
├── server.ts                    # Optional built-in Express preview server
└── README.md
```

---

## 1. Backend Setup (Python Flask & SQLite)

### Windows PowerShell

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

> **Note:** If PowerShell blocks script execution when activating the virtual environment, run:
> ```powershell
> Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
> ```

### Linux / macOS

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env
```

---

## 2. Configure Backend Environment (`backend/.env`)

Open `backend/.env` and configure the following variables (never commit this file):

```env
FLASK_ENV=development
HOST=127.0.0.1
PORT=5000

SECRET_KEY=<generated-64-char-hex-string>
JWT_SECRET_KEY=<different-generated-64-char-hex-string>

DATABASE_URL=sqlite:///tax_assistant.db
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:5173

ACCESS_TOKEN_EXPIRES_MINUTES=30
REFRESH_TOKEN_EXPIRES_DAYS=7

GEMINI_API_KEY=<your-google-gemini-api-key>
GEMINI_MODEL=gemini-2.5-flash

MAX_CONTENT_LENGTH=2097152
```

Generate strong random keys for `SECRET_KEY` and `JWT_SECRET_KEY` (run twice so each key is unique):

- **Windows PowerShell:**
  ```powershell
  python -c "import secrets; print(secrets.token_hex(32))"
  ```
- **Linux / macOS:**
  ```bash
  python3 -c "import secrets; print(secrets.token_hex(32))"
  ```

### Secure Gemini API Key Setup

1. Create an API key in Google AI Studio.
2. Paste it **only** into `backend/.env` as `GEMINI_API_KEY=...` (or into root `.env` if using the optional Express preview server).
3. **Never** prefix it with `VITE_`, paste it into React files, or commit `.env` to Git.
4. All tax calculations run deterministically in Python (`backend/app/services/tax_engine.py`). Gemini is used only to explain verified numbers in the AI Tax Advisor chat.

---

## 3. Initialize the SQLite Database

Run from the `backend/` directory with the virtual environment activated:

- **Windows PowerShell:**
  ```powershell
  python init_db.py
  ```
- **Linux / macOS:**
  ```bash
  python3 init_db.py
  ```

This creates `backend/instance/tax_assistant.db` (if missing), enables foreign-key checks and WAL journaling, and applies safe idempotent column migrations without dropping existing records.

To run only the standalone migration script against an existing database:

- **Windows PowerShell:** `python migrate_db.py`
- **Linux / macOS:** `python3 migrate_db.py`

---

## 4. Start the Flask Backend

From `backend/` (virtual environment active):

- **Windows PowerShell:**
  ```powershell
  python run.py
  ```
- **Linux / macOS:**
  ```bash
  python3 run.py
  ```

Expected backend URLs:
- API Base: `http://localhost:5000`
- Health Check: `http://localhost:5000/api/health`

Verify `/api/health` returns `"ok": true`:

- **Windows PowerShell:** `Invoke-RestMethod http://localhost:5000/api/health`
- **Linux / macOS:** `curl http://localhost:5000/api/health`

For production on Linux/macOS (with `FLASK_ENV=production`, strong `SECRET_KEY`/`JWT_SECRET_KEY`, and explicit `CORS_ALLOWED_ORIGINS`):

```bash
gunicorn --chdir backend -w 2 -b 0.0.0.0:5000 "run:app"
```

---

## 5. Frontend Setup & Startup

Open a **second terminal** in the project root directory.

### Windows PowerShell

```powershell
npm install
Copy-Item .env.example .env
```

### Linux / macOS

```bash
npm install
cp .env.example .env
```

Confirm root `.env` contains:

```env
VITE_API_BASE_URL=http://localhost:5000
```

- When `VITE_API_BASE_URL` is set (e.g., `http://localhost:5000`), the React app connects to the **Python Flask + SQLite** backend with full JWT authentication and persistent data storage.
- Leaving `VITE_API_BASE_URL` blank runs against the built-in Express preview server (`server.ts`) instead.

Start the frontend server:

```bash
npm run dev
```

Expected frontend URL:
- Web App: `http://localhost:3000`

*(To build the frontend production bundle: `npm run build`. Output is written to `dist/`.)*

---

## 6. Verification & Automated Tests

Run from the project root:

```bash
# TypeScript type-check
npm run lint

# Production frontend build
npm run build
```

Run backend unit, security, migration, and config tests:

- **Windows PowerShell:**
  ```powershell
  python -m unittest discover -s backend/tests -v
  ```
- **Linux / macOS:**
  ```bash
  python3 -m unittest discover -s backend/tests -v
  ```

Syntax-check all backend Python files:

- **Windows PowerShell:**
  ```powershell
  python -m compileall -q backend
  ```
- **Linux / macOS:**
  ```bash
  python3 -m compileall -q backend
  ```

---

## 7. Security & Pre-Deployment Checklist

Before deploying publicly:

- Set `FLASK_ENV=production` in the backend environment. Startup will intentionally fail if `SECRET_KEY` (<32 chars), `JWT_SECRET_KEY` (<32 chars), or `CORS_ALLOWED_ORIGINS` (empty or containing `*`) are unsafe.
- Serve both frontend and backend over **HTTPS** behind a reverse proxy (Nginx, Caddy, Cloud Run, Render, etc.).
- Set `CORS_ALLOWED_ORIGINS` to your exact deployed frontend URL(s) (no trailing slash, no `*`).
- Confirm `.env`, `backend/.env`, `backend/instance/`, `*.db`, and virtual environments remain ignored by `.gitignore`.
- Run Gunicorn (Linux/macOS) or Waitress (Windows) rather than the Flask development server.
- Back up SQLite regularly or move `DATABASE_URL` to managed PostgreSQL if you expect multi-instance horizontal scaling.
- Keep `GEMINI_API_KEY` server-side only; rotate it immediately if ever accidentally shared or committed.

---

## 8. Troubleshooting

| Issue | Likely Cause & Fix |
| :--- | :--- |
| **`Activate.ps1 cannot be loaded` (Windows)** | Run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` in PowerShell, then retry `.\.venv\Scripts\Activate.ps1`. |
| **CORS error in browser console** | Verify `CORS_ALLOWED_ORIGINS` in `backend/.env` includes the exact frontend origin (e.g., `http://localhost:3000`, no trailing slash) and restart Flask. |
| **Port `5000` or `3000` already in use** | Change `PORT` in `backend/.env` (and update `VITE_API_BASE_URL` in root `.env` to match), or stop the conflicting process. |
| **AI Tax Advisor returns HTTP 503** | `GEMINI_API_KEY` is missing in `backend/.env`. Add a valid key and restart Flask. Check `advisorConfigured` in `GET /api/health`. |
| **Session expired (`401`) or login fails after restart** | If `SECRET_KEY`/`JWT_SECRET_KEY` are blank in dev, Flask generates new ephemeral keys on each restart. Set fixed keys in `backend/.env` for persistent sessions across restarts. |
| **Database missing columns after pulling updates** | Run `python init_db.py` (or `python migrate_db.py`) from `backend/` to add missing columns safely without deleting existing data. |
| **`Startup configuration error` in production** | `FLASK_ENV=production` requires 32+ character `SECRET_KEY` and `JWT_SECRET_KEY` plus explicit non-wildcard `CORS_ALLOWED_ORIGINS`. |
| **`sqlite3.OperationalError: database is locked`** | Stop duplicate Flask processes pointing at the same SQLite file. WAL mode is enabled automatically on connection. |
| **`No module named ...` when running Flask** | Ensure the virtual environment (`.venv`) is activated and `pip install -r requirements.txt` succeeded inside `backend/`. |
