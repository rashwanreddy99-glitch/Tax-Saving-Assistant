# Project Demonstration Checklist (5–7 Minutes)

**Project:** Tax Saving Assistant – AI Powered Tax Planning and Optimisation System  
**Target Duration:** 5–7 minutes

---

## Pre-Demo Preparation (Before Examiners Arrive)

- [ ] Activate `backend/.venv` and confirm `backend/.env` has `SECRET_KEY`, `JWT_SECRET_KEY`, `CORS_ALLOWED_ORIGINS=http://localhost:3000`, and a valid `GEMINI_API_KEY`.
- [ ] Run `python init_db.py` in `backend/` and verify all 10 tables exist.
- [ ] Start Flask backend (`python run.py` in `backend/`) and verify `http://localhost:5000/api/health` shows `"ok": true` and `"advisorConfigured": true`.
- [ ] Confirm root `.env` has `VITE_API_BASE_URL=http://localhost:5000` and start frontend (`npm run dev`).
- [ ] Open `http://localhost:3000` in a clean browser window at 100% zoom.
- [ ] Prepare one test account email/password (e.g., salaried income ₹12,75,000 or ₹14,50,000 + sample special-rate gains and `80CCD(2)`).
- [ ] Have a backup terminal open showing `python3 -m unittest discover -s backend/tests -v` output (`42/42` passing tests).
- [ ] Keep **two backup PDF reports** (one already generated) in case Wi-Fi drops during live Gemini demo.

---

## Minute-by-Minute Live Demo Sequence

### Minute 0:00 – 0:45 | Introduction & Architecture Overview
- [ ] State the project title, objective, and **FY 2025–26 (AY 2026–27)** scope.
- [ ] Emphasize the core engineering decision: **deterministic Python tax engine for accuracy + server-side Google Gemini strictly for grounded explanations**.
- [ ] Briefly mention the stack: React 19 + TypeScript + Flask + SQLite (10 tables) + JWT + ReportLab.

### Minute 0:45 – 1:30 | Landing Page, Registration & Authentication
- [ ] Show the Landing Page and open **Register / Sign In**.
- [ ] Register a new user (or sign in) to demonstrate JWT authentication (`sessionStorage` token issuance, zero plaintext passwords—`scrypt` hashing on Flask).
- [ ] Briefly show **Profile** (age category, employment type, default FY `2025-26`).

### Minute 1:30 – 2:45 | Income Details & Deductions
- [ ] Open **Income Details**: enter ordinary salary (e.g., ₹14,50,000) and highlight the 5 special-rate heads (`STCG 111A`, `LTCG 112A`, `LTCG 112`, `115BB` lottery, `115BBH` VDA/crypto). Save to SQLite.
- [ ] Open **Deductions**: enter `80C`, `80D`, `80CCD(1B)`, **employer NPS `80CCD(2)`** (mentioning it applies in the New Regime up to 14%), HRA, and home loan interest. Save to SQLite.
- [ ] Switch quickly to **Dashboard** to confirm gross income totals and distribution charts reflect all income heads.

### Minute 2:45 – 4:00 | Deterministic Tax Calculation & Regime Comparison
- [ ] Open **Tax Calculator**: run calculation for FY 2025–26.
- [ ] Walk through slab breakdown, standard deduction (₹75k New vs. ₹50k Old), special-rate income tax (e.g., ₹1.25L `112A` exemption), Section 87A rebate, surcharge/cess, and rounded final payable.
- [ ] Optional quick proof: test salaried **₹12,75,000** (no special income) → show **₹0** New Regime tax.
- [ ] Save a labeled calculation snapshot (`POST /api/calculations`).
- [ ] Open **Regime Comparison**: highlight side-by-side totals, recommended regime, rupee savings delta, and auto-generated recommendations.

### Minute 4:00 – 5:15 | AI Tax Advisor (Grounded Gemini Chat)
- [ ] Open **AI Tax Advisor**.
- [ ] Ask a grounded question, e.g., *"Why is the recommended regime better for my income, and how much headroom do I have in 80CCD(2)?"*
- [ ] Point out that Gemini references the **exact verified server-computed figures** and never exposes the API key to the browser.
- [ ] Show the persisted conversation thread in the sidebar.

### Minute 5:15 – 6:00 | PDF Export & Persistence Proof
- [ ] Open **Reports**, select the saved calculation, and download the A4 PDF report.
- [ ] Open the PDF briefly to show itemized income (incl. special rates), deductions (incl. `80CCD(2)`), comparison summary, and recommendations.
- [ ] Mention export history logging (`report_exports` table) and logout token revocation.

### Minute 6:00 – 6:45 | Security, Testing & Wrap-Up
- [ ] Briefly note security highlights: `scrypt` hashing, JWT rotation/revocation, ownership scoping, XML-escaped PDF text, and `validate_production_config()` fail-fast checks.
- [ ] Show (or state) automated test results: **`42/42` backend tests passing**, **`13/13` parity matches**, `0` TypeScript errors, clean bundle secret scan.
- [ ] Mention honest limitations (SQLite single-node scaling, HTTPS/WSGI for public hosting, resident individuals scope) and open the floor for viva questions.

---

## Fallback Plan if Live Network / Gemini Is Unavailable
- Deterministic tax calculation, saving, comparison, charts, SQLite persistence, and PDF export **all run 100% locally offline**.
- If Gemini API is unreachable due to college Wi-Fi restrictions, show the graceful `502`/`503` error handling message and explain `backend/app/services/gemini_service.py` grounding logic directly from the code.
