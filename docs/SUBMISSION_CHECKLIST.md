# Final College Submission Checklist

**Project:** Tax Saving Assistant – AI Powered Tax Planning and Optimisation System

Use this checklist before printing, binding, uploading, or presenting your final-year project.

---

## 1. Replace Academic Placeholders
- [ ] Fill in `[Student Name(s)]` and `[Roll Number / USN]` in `docs/PROJECT_REPORT.md`.
- [ ] Fill in `[Degree / Branch, e.g., B.E. / B.Tech / MCA — Final Semester]` and `[Academic Year]`.
- [ ] Fill in `[Guide Name & Designation]`, `[Department Name]`, and `[College / University Name]`.
- [ ] Add official college-mandated front matter (Cover Page, Bonafide Certificate, Declaration, Acknowledgement, Abstract PDF page numbers) in your institute's required format.

## 2. Capture Real Local Screenshots & Evidence
*(Do not insert fabricated screenshots.)*
- [ ] Landing Page
- [ ] Register / Login Modal
- [ ] Dashboard (with income distribution chart)
- [ ] Income Details (showing the 5 special-rate income fields)
- [ ] Deductions (showing `80CCD(2)` and caps)
- [ ] Tax Calculator (FY 2025–26 slab & special-rate breakdown)
- [ ] Old vs. New Regime Comparison & recommendations
- [ ] AI Tax Advisor (showing grounded Gemini response & saved thread)
- [ ] Reports view + opened sample A4 PDF report
- [ ] Profile & Settings view
- [ ] Terminal screenshot of `http://localhost:5000/api/health` returning `"ok": true`
- [ ] Terminal screenshot of `python -m unittest discover -s backend/tests -v` (`42/42` OK)

## 3. Complete Local Runtime Verification
- [ ] Virtual environment created in `backend/.venv` and `pip install -r requirements.txt` succeeded.
- [ ] `backend/.env` created from `backend/.env.example` with strong `SECRET_KEY`, `JWT_SECRET_KEY`, and valid `GEMINI_API_KEY`.
- [ ] `python init_db.py` succeeded and created `backend/instance/tax_assistant.db` (10 tables).
- [ ] `python run.py` runs cleanly with zero errors.
- [ ] Root `.env` sets `VITE_API_BASE_URL=http://localhost:5000` and `npm run dev` serves `http://localhost:3000`.
- [ ] Tested register → save income/deductions → calculate → save snapshot → AI Advisor chat → PDF export → logout → login again (confirming persistence and revoked old token).
- [ ] Updated Section 9.3 in `docs/PROJECT_REPORT.md` only **after** executing those local checks.

## 4. Repository & Security Hygiene Before Packaging/Pushing
- [ ] Confirm **NO** real `.env` files (`/.env`, `backend/.env`) are included in the ZIP or Git repository.
- [ ] Confirm **NO** `GEMINI_API_KEY`, personal passwords, or API tokens appear in source code, screenshots, or report excerpts.
- [ ] Exclude `node_modules/`, `dist/`, `backend/.venv/`, `backend/__pycache__/`, and `backend/instance/*.db` from submission archives (keep `.env.example` and `backend/.env.example`).
- [ ] Verify `.gitignore` contains all exclusions listed above.

## 5. Build, Lint & Test Verification
- [ ] `npm run lint` (`tsc --noEmit`) passes with 0 errors.
- [ ] `npm run build` succeeds.
- [ ] `python -m compileall -q backend` passes.
- [ ] `python -m unittest discover -s backend/tests -v` passes (`42/42` tests).

## 6. Documentation & Presentation Readiness
- [ ] Render/export `docs/PROJECT_REPORT.md` (with Mermaid architecture and ER diagrams rendered via GitHub, VS Code Markdown Preview, Mermaid Live Editor, or Pandoc) to the required DOCX/PDF template.
- [ ] Review all 25 Q&A items in `docs/VIVA_QUESTIONS.md`.
- [ ] Rehearse the 5–7 minute demo flow in `docs/DEMO_CHECKLIST.md` at least twice with a timer.
- [ ] Prepare offline backup (saved PDF export + local tax calculation without Wi-Fi) for demo day.
