# Viva Preparation — 25 Technical Questions & Answers

**Project:** Tax Saving Assistant – AI Powered Tax Planning and Optimisation System  
**Primary Tax Context:** FY 2025–26 (AY 2026–27)

---

### Architecture & System Design

**1. What is the overall architecture of your project?**  
It is a three-tier client–server web application: a **React 19 + TypeScript + Vite 8** single-page frontend, a **Python Flask** REST API backend with modular blueprints, and a **SQLite** relational database managed via SQLAlchemy ORM. Google Gemini is integrated exclusively on the server side for AI explanations.

**2. Why did you separate tax calculations from the AI (Gemini) layer?**  
Large Language Models can produce arithmetic errors or outdated slab figures. By executing all calculations deterministically in Python (`backend/app/services/tax_engine.py`) and passing only verified JSON summaries to Gemini, the system guarantees accurate rupee figures while still offering natural-language explanations.

**3. What is the role of `server.ts` alongside the Python Flask backend?**  
`server.ts` is an optional built-in Express preview server used only when `VITE_API_BASE_URL` is left blank. Setting `VITE_API_BASE_URL=http://localhost:5000` routes the React frontend directly to the full Python Flask + SQLite backend with JWT authentication and persistence.

**4. How does the frontend communicate with the backend?**  
Through a centralized API service layer (`src/services/api.ts`) using `fetch`, JSON payloads with camelCase keys, `Authorization: Bearer <accessToken>` headers, CORS allowlisting, and automatic single-flight refresh rotation on HTTP `401`.

---

### Tax Calculation Engine (FY 2025–26 / AY 2026–27)

**5. What are the FY 2025–26 New Tax Regime slabs implemented in your engine?**  
Under Section 115BAC(1A) (Finance Act 2025): 0% up to ₹4L, 5% (₹4L–₹8L), 10% (₹8L–₹12L), 15% (₹12L–₹16L), 20% (₹16L–₹20L), 25% (₹20L–₹24L), and 30% above ₹24L, with a ₹75,000 standard deduction for salaried individuals and Section 87A rebate up to ₹60,000 for normal taxable income up to ₹12,00,000.

**6. How does a salaried taxpayer earning ₹12,75,000 pay zero tax under the New Regime?**  
Subtracting the ₹75,000 standard deduction brings normal taxable income to ₹12,00,000. Slab tax equals ₹60,000, which is completely offset by the Section 87A rebate (max ₹60,000), resulting in ₹0 final tax (assuming no special-rate income).

**7. How does your engine handle marginal relief?**  
When normal taxable income slightly exceeds ₹12,00,000 under the FY 2025–26 New Regime, marginal relief caps the normal tax before cess so it does not exceed the income earned above ₹12,00,000. Surcharge marginal relief is also computed at surcharge threshold boundaries (₹50L, ₹1Cr, ₹2Cr, ₹5Cr).

**8. Which special-rate incomes does your application handle separately?**  
Five special-rate heads: Listed equity STCG (`Sec 111A` at 20%), Listed equity LTCG (`Sec 112A` at 12.5% above ₹1,25,000 annual exemption), Other LTCG (`Sec 112` at 12.5%), Lottery/casual winnings (`Sec 115BB` at 30%), and Virtual Digital Assets/crypto (`Sec 115BBH` at 30%). Section 87A rebate and Chapter VI-A deductions do not reduce special-rate taxes.

**9. How does unexhausted basic exemption shifting work for special-rate income?**  
If normal taxable income is below the basic exemption limit, the engine shifts the remaining exemption against eligible capital gains in the taxpayer's most beneficial rate order: `STCG 111A` (20%) → `LTCG 112` (12.5%) → `LTCG 112A` (12.5%). It is never shifted against `115BB` lottery or `115BBH` VDA income.

**10. What deduction is allowed in the New Regime besides the standard deduction?**  
Employer NPS contribution under **Section 80CCD(2)** is allowed in the New Regime up to **14%** of salary (implemented in `tax_engine.py`). In the Old Regime, the engine applies a conservative 10% private-sector cap.

**11. Why do you use `Decimal` and round to the nearest ₹10?**  
Python's `Decimal` with `ROUND_HALF_UP` avoids binary floating-point rounding drift during currency math. Rounding taxable income and final tax to the nearest multiple of ₹10 follows Sections 288A and 288B of the Income-tax Act, 1961.

---

### Google Gemini AI Integration

**12. How is `GEMINI_API_KEY` kept secure?**  
It is stored strictly in `backend/.env` (or server environment variables), never prefixed with `VITE_`, and never imported into React code. Production bundle scans confirm zero occurrences of the key in `dist/`.

**13. How do you prevent Gemini from inventing incorrect tax numbers?**  
Before calling Gemini (`gemini-2.5-flash` by default), `/api/advisor/chat` loads the user's owned saved calculation or recomputes tax totals server-side from validated inputs. It embeds those verified figures inside the system instruction with an explicit rule forbidding the model from recalculating or overriding totals.

**14. What happens if `GEMINI_API_KEY` is missing or the Gemini API fails?**  
If the key is missing, the backend returns HTTP `503` with a clear configuration message and `/api/health` sets `"advisorConfigured": false`. If an upstream error occurs, the backend logs the exception server-side and returns a sanitized HTTP `502` without exposing raw upstream error traces or secrets.

---

### Database Design (SQLite & SQLAlchemy)

**15. How many tables are in your SQLite database, and what are they?**  
Ten tables: `users`, `user_profiles`, `income_entries`, `deduction_entries`, `saved_calculations`, `ai_recommendations`, `advisor_threads`, `advisor_messages`, `token_blocklist`, and `report_exports`.

**16. Why do you enable `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`?**  
SQLite disables foreign-key enforcement by default; enabling `PRAGMA foreign_keys = ON` guarantees referential integrity and `ON DELETE CASCADE` / `SET NULL` behavior. WAL (Write-Ahead Logging) allows concurrent readers alongside a writer and reduces lock contention.

**17. How do you add new database columns without losing existing user data?**  
`backend/migrate_db.py` inspects existing columns via `PRAGMA table_info`, runs `ALTER TABLE ... ADD COLUMN` only for missing columns (`stcg_111a`, `ltcg_112a`, `ltcg_112`, `lottery_115bb`, `vda_115bbh`, `section_80ccd2`), and backfills legacy `NULL` values to `0`. It is completely idempotent and never drops tables.

---

### Authentication, Security & APIs

**18. How are user passwords stored securely?**  
Passwords are hashed with `scrypt` via `werkzeug.security.generate_password_hash(..., method="scrypt")` and verified with constant-time `check_password_hash`. Plaintext passwords are never stored or logged.

**19. How does JWT refresh rotation and logout revocation work?**  
Login issues a short-lived access token (30 min) and refresh token (7 days). Calling `POST /api/auth/refresh` revokes the old refresh token's `jti` in `token_blocklist` and issues a fresh pair. Calling `POST /api/auth/logout` revokes both the active access token and the matching refresh token.

**20. How do you prevent one user from accessing another user's financial data?**  
Every protected query filters strictly by `user_id = get_jwt_identity()`, and routes verify `user.is_active`. Attempting to read, edit, or delete another user's calculation, thread, or recommendation returns HTTP `404`.

**21. What happens if someone tries to start the backend in production without strong secrets?**  
`validate_production_config()` in `backend/app/config.py` fails fast with a `RuntimeError` if `FLASK_ENV=production` (`not TESTING`) and `SECRET_KEY` or `JWT_SECRET_KEY` is missing/shorter than 32 characters, or if `CORS_ALLOWED_ORIGINS` is empty or contains wildcard `*`.

**22. Why doesn't the backend trust tax totals submitted by the frontend when saving calculations or exporting PDFs?**  
To prevent client-side tampering, `POST /api/calculations` and `POST /api/reports/export-pdf` always recompute all tax figures server-side from validated income, deductions, age category, and financial year (or load an owned server record).

---

### Testing, PDF Generation & Limitations

**23. How do you protect PDF report generation from injection or path traversal?**  
In `backend/app/services/pdf_service.py`, all user-provided strings pass through `xml.sax.saxutils.escape` before rendering ReportLab `Paragraph` blocks, and download filenames are sanitized with regex (`make_safe_filename`) to strip path separators and unsafe characters.

**24. What tests have actually been executed and passed?**  
`42/42` automated backend unit/migration/security/config tests (`python3 -m unittest discover -s backend/tests -v`), `13/13` exact ₹-for-₹ parity scenarios comparing Python `tax_engine.py` with `server.ts`, `py_compile`, `tsc --noEmit`, `vite build`, client jsPDF generation verification, and source/bundle secret scans. Live Flask HTTP, live Gemini, and browser E2E checks remain pending local execution after installing `backend/requirements.txt`.

**25. What are the main limitations of the current system and how would you scale it?**  
Current limitations include SQLite's single-node concurrency ceiling, lack of direct ITR e-filing/Form 16 OCR, resident-individual-only scope, `sessionStorage` token storage (instead of `HttpOnly` cookies), and reliance on an external Gemini key for AI chat. To scale, I would move `DATABASE_URL` to managed PostgreSQL with Alembic migrations, run Gunicorn/HTTPS behind a reverse proxy, add rate limiting, and implement automated Playwright E2E tests.
