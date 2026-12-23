# Phase 3 Backend Integration Specification & Database Schema Proposal

**Project:** Tax Saving Assistant – AI Powered Tax Planning and Optimisation System  
**Target Financial Year:** FY 2025-26 (Assessment Year 2026-27)  
**Target Backend Stack:** Python · Flask · SQLite · SQLAlchemy · Flask-CORS · Flask-JWT-Extended · Google Gemini API (server-side) · ReportLab  
**Document Scope:** Contract specification and database schema proposal only. No frontend files have been modified and no Flask tax calculation logic is implemented in this phase.

---

## 1. Frontend Architecture & Base URL Audit

### 1.1 Centralized API Service Layer Verification
All HTTP requests in `src/` were audited (`fetch`, `XMLHttpRequest`, `axios`, `/api/`).

- **Verified:** 100% of frontend network calls live exclusively inside `src/services/api.ts` (7 `fetch()` calls total). No component or context calls `fetch()` directly.
- **Base URL configuration (`src/services/api.ts` lines 29–32):**
  ```ts
  const API_BASE_URL =
    (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";

  export const IS_EXTERNAL_FLASK_API = Boolean(API_BASE_URL);
  ```
- **Environment variable (`.env.example`):**
  ```env
  VITE_API_BASE_URL=""   # Leave blank for built-in Express server; set to http://localhost:5000 for Flask
  ```
- **Wire format convention:** All JSON request and response bodies use **camelCase** matching `src/types/tax.ts`. Database columns use **snake_case** (mapping table in Section 4.2).
- **Error contract expected by frontend:** Any non-2xx JSON response should return:
  ```json
  { "error": "Human-readable error message." }
  ```

### 1.2 Current Client-Side State & LocalStorage Audit (`TaxContext.tsx`)
| Storage Key | TypeScript Type | Current Role | Future Flask Source |
| :--- | :--- | :--- | :--- |
| `tsa_session_active_v1` | `boolean` | Local demo session flag | Flask-JWT-Extended access/refresh token state |
| `tsa_profile_v1` | `UserProfile` | Editable taxpayer profile | `GET` / `PUT /api/profile` |
| `tsa_income_v1` | `IncomeDetails` | Active FY income inputs | `GET` / `PUT /api/income` |
| `tsa_deductions_v1` | `DeductionDetails` | Active FY deduction inputs | `GET` / `PUT /api/deductions` |
| `tsa_saved_calcs_v1` | `SavedCalculation[]` | Saved snapshots (local cap: 20) | `GET` / `POST` / `DELETE /api/calculations` |
| `tsa_advisor_threads_v2` | `AdvisorThread[]` | Multi-thread AI chat history | `GET` / `POST` / `DELETE /api/advisor/threads` |
| `tsa_advisor_messages_v1` | `AdvisorMessage[]` | Legacy single-thread fallback | Migrated to `advisor_messages` under a default thread |
| `tsa_seeded_demo_v1` | `boolean` | Declared constant (unused seed marker) | Replaced by `users.is_demo_data` |

### 1.3 Audit Gaps Noted for Phase 4 Cutover (No Frontend Changes Made Yet)
1. **No `Authorization` header yet:** `src/services/api.ts` does not currently attach `Authorization: Bearer <access_token>`. Section 7 specifies the minimal wrapper update required when enabling `Flask-JWT-Extended`.
2. **Demo auth modal only:** `src/components/AuthModal.tsx` currently validates `{ fullName?, email, password, loadDemo }` locally and calls `TaxContext.handleAuthSuccess` without hitting an API.
3. **External-only sync calls:** `exportTaxReportPdfApi`, `saveProfileToBackendApi`, `saveCalculationToBackendApi`, and `deleteCalculationFromBackendApi` are gated by `IS_EXTERNAL_FLASK_API`.
4. **History hydration:** `GET /api/calculations` is documented in `src/services/api.ts` comments but has no frontend caller yet.
5. **Client-supplied tax totals:** `POST /api/calculations`, `POST /api/reports/export-pdf`, and `POST /api/advisor/chat` currently pass a client-held `TaxCalculationResult`. The Flask backend **must treat those totals as untrusted** and recompute/verify them server-side (see Section 5).
6. **Non-blocking silent catches in `TaxContext.tsx`:** `saveSnapshot` and `deleteSnapshot` keep local state if an external backend request fails; in Phase 4, server errors should surface cleanly once Flask is authoritative.

---

## 2. Canonical REST API Contract (Exact Frontend Match)

### 2.1 Existing Frontend Endpoints (`src/services/api.ts`)

| Method | Endpoint | Frontend Function | Auth Target | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | `checkBackendHealth` | Public | Liveness, FY/AY metadata, Gemini readiness |
| `POST` | `/api/tax/calculate` | `calculateTaxApi` | Public or JWT* | Server-authoritative Old vs New tax computation |
| `POST` | `/api/advisor/chat` | `sendAdvisorMessageApi` | Public or JWT* | Server-side Gemini tax explanation |
| `POST` | `/api/reports/export-pdf` | `exportTaxReportPdfApi` | JWT (required in prod) | ReportLab PDF download |
| `PUT` | `/api/profile` | `saveProfileToBackendApi` | JWT | Persist taxpayer profile |
| `GET` | `/api/calculations` | *(commented contract)* | JWT | Load saved calculation history |
| `POST` | `/api/calculations` | `saveCalculationToBackendApi` | JWT | Re-verify and persist snapshot |
| `DELETE` | `/api/calculations/:id` | `deleteCalculationFromBackendApi` | JWT | Delete owned snapshot |

*\*Allow public access only if supporting pre-login guest preview with strict rate limiting; require JWT for persisted user data, threads, calculations, and PDF reports.*

---

#### `GET /api/health`
- **Auth:** Public
- **Response `200 OK`:**
  ```json
  {
    "ok": true,
    "engine": "flask-python-fy2025-26",
    "financialYear": "2025-26",
    "assessmentYear": "2026-27",
    "advisorConfigured": true
  }
  ```
- **Errors:** `503 Service Unavailable` `{ "ok": false, "error": "Database unreachable." }`

---

#### `POST /api/tax/calculate`
- **Auth:** Public (rate-limited) or JWT Bearer
- **Request Body (`CalculateTaxPayload`):**
  ```json
  {
    "financialYear": "2025-26",
    "ageCategory": "under60",
    "income": {
      "salary": 1450000,
      "houseProperty": 0,
      "business": 0,
      "capitalGains": 85000,
      "otherIncome": 25000,
      "interestIncome": 42000
    },
    "deductions": {
      "section80C": 120000,
      "section80D": 25000,
      "section80CCD1B": 50000,
      "section80E": 0,
      "section80G": 15000,
      "hraExemption": 180000,
      "homeLoanInterest": 145000,
      "otherDeductions": 10000
    }
  }
  ```
- **Response `200 OK` (`TaxCalculationResult`):**
  ```json
  {
    "financialYear": "2025-26",
    "assessmentYear": "2026-27",
    "ageCategory": "under60",
    "calculatedAt": "2026-12-21T01:38:00.000Z",
    "income": { "salary": 0, "houseProperty": 0, "business": 0, "capitalGains": 0, "otherIncome": 0, "interestIncome": 0 },
    "deductions": { "section80C": 0, "section80D": 0, "section80CCD1B": 0, "section80E": 0, "section80G": 0, "hraExemption": 0, "homeLoanInterest": 0, "otherDeductions": 0 },
    "oldRegime": {
      "regime": "old",
      "regimeName": "Old Tax Regime",
      "grossTotalIncome": 0,
      "standardDeduction": 0,
      "totalDeductions": 0,
      "appliedDeductions": [
        { "key": "section80C", "label": "Section 80C", "claimed": 0, "allowed": 0, "cap": 150000, "note": "Optional cap note" }
      ],
      "taxableIncome": 0,
      "slabBreakdown": [
        { "label": "Up to ₹2.5L", "rate": 0, "taxableAmount": 0, "tax": 0 }
      ],
      "taxBeforeRebate": 0,
      "rebate87A": 0,
      "marginalReliefRebate": 0,
      "taxAfterRebate": 0,
      "surcharge": 0,
      "marginalReliefSurcharge": 0,
      "cess": 0,
      "totalTaxPayable": 0,
      "effectiveTaxRate": 0
    },
    "newRegime": { "...same RegimeResult shape with regime: 'new'..." },
    "recommendation": {
      "recommendedRegime": "new",
      "taxDifference": 0,
      "headline": "Plain-language summary",
      "rationale": "Explanation derived from verified engine outputs",
      "optimizationHeadroom": {
        "unused80C": 0,
        "unused80CCD1B": 0,
        "unused80D": 0
      }
    },
    "notes": ["Assumptions or statutory cap explanations."]
  }
  ```
- **Errors:**
  - `400 Bad Request` `{ "error": "Annual salary cannot be negative.", "fieldErrors": { "income.salary": "..." } }`
  - `422 Unprocessable Entity` unsupported `financialYear` or `ageCategory`
  - `500 Internal Server Error` `{ "error": "Tax calculation service returned an error." }`

---

#### `POST /api/advisor/chat`
- **Auth:** Public (strictly rate-limited) or JWT Bearer (recommended in production)
- **Request Body (`AdvisorChatPayload` + optional Phase 4 persistence fields):**
  ```json
  {
    "message": "How can I make better use of my remaining Section 80C headroom?",
    "history": [
      { "role": "user", "content": "Why is New Regime better for me?" },
      { "role": "assistant", "content": "Based on your verified calculation..." }
    ],
    "taxContext": { "...TaxCalculationResult or null..." },
    "threadId": "optional-phase-4-thread-id",
    "calculationId": "optional-phase-4-server-calculation-id"
  }
  ```
  - **Security rule:** When `calculationId` is provided (or when `taxContext` contains raw `income`/`deductions`), the backend must load the user's owned `saved_calculations` record or re-run the server tax engine rather than trusting client-supplied `totalTaxPayable` figures.
  - **History guard:** Server must truncate/cap `history` (e.g., last 12–20 messages, max char length per message) and restrict `role` strictly to `"user"` or `"assistant"`.
- **Response `200 OK`:**
  ```json
  {
    "reply": "Markdown-lite plain-text explanation referencing verified FY 2025-26 rules."
  }
  ```
- **Errors:**
  - `400 Bad Request` `{ "error": "Message cannot be empty." }`
  - `429 Too Many Requests` `{ "error": "Rate limit exceeded. Please wait before asking again." }`
  - `502 Bad Gateway` / `503 Service Unavailable` `{ "error": "AI Tax Advisor service is temporarily unavailable." }`

---

#### `POST /api/reports/export-pdf`
- **Auth:** JWT Bearer (recommended)
- **Request Body (exact current `api.ts` payload):**
  ```json
  {
    "profile": {
      "fullName": "Aarav Kulkarni",
      "email": "aarav.kulkarni@example.in",
      "phone": "+91 98450 21490",
      "panMasked": "ABCPK****F",
      "city": "Bengaluru",
      "ageCategory": "under60",
      "employmentType": "salaried",
      "financialYear": "2025-26",
      "isDemoData": false
    },
    "result": { "...TaxCalculationResult..." }
  }
  ```
  - **Security rule:** ReportLab PDF generation **must** re-compute tax numbers server-side from `result.financialYear`, `result.ageCategory`, `result.income`, and `result.deductions` (or from an owned `calculationId` if passed later) before rendering the PDF. Escape all user-provided strings (name, city, email, PAN) before passing to ReportLab `Paragraph` to prevent markup injection.
- **Response `200 OK`:**
  - `Content-Type: application/pdf`
  - `Content-Disposition: attachment; filename="tax_report_<safeName>_FY<financialYear>.pdf"`
  - Binary PDF stream (frontend uses `response.blob()` and names file `tax_report_${safeName}_FY${result.financialYear}.pdf`).
- **Errors:** `400 Bad Request`, `401 Unauthorized`, `500 Internal Server Error` (`{ "error": "Unable to export PDF report from the configured backend." }`).

---

#### `PUT /api/profile`
- **Auth:** JWT Bearer
- **Request Body (`UserProfile`):**
  ```json
  {
    "fullName": "Aarav Kulkarni",
    "email": "aarav.kulkarni@example.in",
    "phone": "+91 98450 21490",
    "panMasked": "ABCPK****F",
    "city": "Bengaluru",
    "ageCategory": "under60",
    "employmentType": "salaried",
    "financialYear": "2025-26",
    "isDemoData": false
  }
  ```
  - **Note on `email`:** If email changes are disallowed without re-verification, either reject conflicting emails with `409 Conflict` or ignore `email` mutations until verified. Never allow changing another user's record (always scope by `get_jwt_identity()`).
- **Response `200 OK`:** Persisted `UserProfile` JSON.
- **Errors:** `400 Bad Request`, `401 Unauthorized`, `409 Conflict` (duplicate email).

---

#### `GET /api/calculations`
- **Auth:** JWT Bearer
- **Query Params (optional):** `?financialYear=2025-26&limit=20&offset=0`
- **Response `200 OK`:**
  ```json
  [
    {
      "id": "calc-1734745000000",
      "label": "FY 2025-26 Baseline",
      "savedAt": "2026-12-21T01:38:00.000Z",
      "result": { "...TaxCalculationResult..." }
    }
  ]
  ```
  *(Note: Returning a bare JSON array `SavedCalculation[]` matches the frontend `TaxCalculationResult`/`SavedCalculation` convention. If pagination metadata is later needed, wrap behind `?envelope=true` or response header `X-Total-Count`.)*
- **Errors:** `401 Unauthorized`.

---

#### `POST /api/calculations`
- **Auth:** JWT Bearer
- **Request Body (`SavedCalculation`):**
  ```json
  {
    "id": "calc-1734745000000",
    "label": "FY 2025-26 Baseline",
    "savedAt": "2026-12-21T01:38:00.000Z",
    "result": {
      "financialYear": "2025-26",
      "assessmentYear": "2026-27",
      "ageCategory": "under60",
      "calculatedAt": "2026-12-21T01:38:00.000Z",
      "income": { "...IncomeDetails..." },
      "deductions": { "...DeductionDetails..." },
      "oldRegime": { "...ignored/recomputed by server..." },
      "newRegime": { "...ignored/recomputed by server..." },
      "recommendation": { "...ignored/recomputed by server..." },
      "notes": []
    }
  }
  ```
  - **Security rule:** Generate or validate a collision-safe UUID/ID (scoped to owner), sanitize `label` (max 120 chars), and **recompute `oldRegime`, `newRegime`, `recommendation`, and summary columns server-side** from `result.financialYear`, `result.ageCategory`, `result.income`, and `result.deductions`. Never store client-calculated tax totals blindly.
- **Response `201 Created`:** Verified `SavedCalculation` object.
- **Errors:** `400 Bad Request`, `401 Unauthorized`, `409 Conflict` (duplicate ID owned by another user).

---

#### `DELETE /api/calculations/:id`
- **Auth:** JWT Bearer
- **Path Param:** `id` (URL-encoded string)
- **Behavior:** Delete only where `saved_calculations.id == id AND saved_calculations.user_id == current_user_id`.
- **Response `200 OK`:** `{ "ok": true, "deletedId": "calc-1734745000000" }` (or `204 No Content`).
- **Errors:** `401 Unauthorized`, `404 Not Found` (also returned when the record belongs to another user to prevent ID enumeration).

---

### 2.2 Required Phase 3/4 Backend Extension Endpoints (Auth & Full Persistence)

These endpoints are **not yet called** by `src/services/api.ts`, and are required to complete the production Flask + SQLite + JWT architecture.

#### Authentication (`Flask-JWT-Extended`)
| Method | Endpoint | Auth | Request Body | Response | Status Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | `{ fullName, email, password, loadDemo?: boolean }` | `{ accessToken, refreshToken, user: UserProfile }` | `201`, `400`, `409` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | `{ accessToken, refreshToken, user: UserProfile }` | `200`, `400`, `401` |
| `POST` | `/api/auth/refresh` | JWT Refresh | *(empty or cookie)* | `{ accessToken }` | `200`, `401` |
| `POST` | `/api/auth/logout` | JWT Access | *(optional `{ refreshJti }`)* | `{ ok: true }` | `200`, `401` |
| `GET` | `/api/auth/me` | JWT Access | — | `UserProfile` | `200`, `401` |

*(If `loadDemo: true` is passed to `/api/auth/register`, the backend may explicitly mark `users.is_demo_data = 1` and seed editable sample `income_entries` / `deduction_entries` clearly flagged as demo data.)*

#### Profile, Income & Deductions Persistence
| Method | Endpoint | Auth | Request Body | Response | Status Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/profile` | JWT | — | `UserProfile` | `200`, `401` |
| `GET` | `/api/income?financialYear=2025-26` | JWT | — | `{ financialYear, income: IncomeDetails, updatedAt }` | `200`, `401` |
| `PUT` | `/api/income` | JWT | `{ financialYear, income: IncomeDetails }` | `{ financialYear, income: IncomeDetails, updatedAt }` | `200`, `400`, `401` |
| `GET` | `/api/deductions?financialYear=2025-26` | JWT | — | `{ financialYear, deductions: DeductionDetails, updatedAt }` | `200`, `401` |
| `PUT` | `/api/deductions` | JWT | `{ financialYear, deductions: DeductionDetails }` | `{ financialYear, deductions: DeductionDetails, updatedAt }` | `200`, `400`, `401` |

#### AI Advisor Threads & Messages Persistence
| Method | Endpoint | Auth | Request Body | Response | Status Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/advisor/threads` | JWT | — | `AdvisorThread[]` (ordered by `updatedAt DESC`) | `200`, `401` |
| `POST` | `/api/advisor/threads` | JWT | `{ title?: string }` | `AdvisorThread` | `201`, `400`, `401` |
| `GET` | `/api/advisor/threads/:id` | JWT | — | `AdvisorThread` (with ordered `messages`) | `200`, `401`, `404` |
| `PATCH` | `/api/advisor/threads/:id` | JWT | `{ title: string }` | `AdvisorThread` | `200`, `400`, `401`, `404` |
| `DELETE` | `/api/advisor/threads/:id` | JWT | — | `{ ok: true, deletedId }` | `200`, `401`, `404` |

#### Report Export History (Optional Audit Trail)
| Method | Endpoint | Auth | Request Body | Response | Status Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/reports` | JWT | — | `Array<{ id, calculationId, financialYear, fileName, createdAt }>` | `200`, `401` |

---

## 3. Canonical Data Structures (Matching `src/types/tax.ts`)

### 3.1 Enumerated Types
- `AgeCategory`: `"under60" | "senior60to79" | "superSenior80Plus"`
- `EmploymentType`: `"salaried" | "self_employed" | "business" | "retired"`
- `Regime`: `"old" | "new"`
- `RecommendedRegime`: `"old" | "new" | "equal"`
- `AdvisorRole`: `"user" | "assistant"`

### 3.2 Core Domain Objects
- **`IncomeDetails`**: `{ salary, houseProperty, business, capitalGains, otherIncome, interestIncome }` (all numeric INR; `houseProperty` may be negative).
- **`DeductionDetails`**: `{ section80C, section80D, section80CCD1B, section80E, section80G, hraExemption, homeLoanInterest, otherDeductions }` (all non-negative numeric INR).
- **`SlabRow`**: `{ label: string, rate: number, taxableAmount: number, tax: number }`.
- **`AppliedDeduction`**: `{ key: string, label: string, claimed: number, allowed: number, cap: number | null, note?: string }`.
- **`RegimeResult`**: `{ regime, regimeName, grossTotalIncome, standardDeduction, totalDeductions, appliedDeductions: AppliedDeduction[], taxableIncome, slabBreakdown: SlabRow[], taxBeforeRebate, rebate87A, marginalReliefRebate, taxAfterRebate, surcharge, marginalReliefSurcharge, cess, totalTaxPayable, effectiveTaxRate }`.
- **`TaxRecommendation`**: `{ recommendedRegime, taxDifference, headline, rationale, optimizationHeadroom: { unused80C, unused80CCD1B, unused80D } }`.
- **`TaxCalculationResult`**: `{ financialYear, assessmentYear, ageCategory, calculatedAt, income: IncomeDetails, deductions: DeductionDetails, oldRegime: RegimeResult, newRegime: RegimeResult, recommendation: TaxRecommendation, notes: string[] }`.
- **`UserProfile`**: `{ fullName, email, phone, panMasked, city, ageCategory, employmentType, financialYear, isDemoData }`.
- **`SavedCalculation`**: `{ id, label, savedAt, result: TaxCalculationResult }`.
- **`AdvisorMessage`**: `{ id, role: "user" | "assistant", content, timestamp }`.
- **`AdvisorThread`**: `{ id, title, createdAt, updatedAt, messages: AdvisorMessage[] }`.

---

## 4. Relational Database Schema Proposal (SQLite + SQLAlchemy)

The updated DDL reference is stored at `/backend/schema.sql`.

### 4.1 Entity-Relationship Diagram
```mermaid
erDiagram
    users ||--o{ income_entries : "has per FY"
    users ||--o{ deduction_entries : "has per FY"
    users ||--o{ saved_calculations : "owns"
    users ||--o{ advisor_threads : "owns"
    users ||--o{ advisor_messages : "owns"
    users ||--o{ report_exports : "generates"
    advisor_threads ||--o{ advisor_messages : "contains"
    saved_calculations ||--o{ advisor_messages : "context for"
    saved_calculations ||--o{ report_exports : "exported as"
```

### 4.2 Tables, Constraints & API Field Mapping

1. **`users`** — Accounts & taxpayer profile metadata
   - `id` (`TEXT PK`, UUID v4)
   - `full_name` (`TEXT NOT NULL`) ↔ `fullName`
   - `email` (`TEXT UNIQUE NOT NULL`) ↔ `email` (store lowercased)
   - `password_hash` (`TEXT NOT NULL`) — never serialized in API responses
   - `phone` (`TEXT NOT NULL DEFAULT ''`) ↔ `phone` *(added to align with `UserProfile`)*
   - `pan_masked` (`TEXT NOT NULL DEFAULT ''`) ↔ `panMasked` *(store masked only, never full PAN)*
   - `city` (`TEXT NOT NULL DEFAULT ''`) ↔ `city` *(added to align with `UserProfile`)*
   - `age_category` (`TEXT CHECK IN ('under60','senior60to79','superSenior80Plus')`) ↔ `ageCategory`
   - `employment_type` (`TEXT CHECK IN ('salaried','self_employed','business','retired')`) ↔ `employmentType`
   - `default_financial_year` (`TEXT NOT NULL DEFAULT '2025-26'`) ↔ `financialYear`
   - `is_demo_data` (`INTEGER NOT NULL DEFAULT 0 CHECK (is_demo_data IN (0, 1))`) ↔ `isDemoData`
   - `is_active` (`INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))`)
   - `created_at`, `updated_at` (`TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP`)

2. **`token_blocklist`** — Revoked JWT IDs (`jti`) for logout & rotation
   - `id` (`INTEGER PK AUTOINCREMENT`)
   - `jti` (`TEXT UNIQUE NOT NULL`)
   - `token_type` (`TEXT NOT NULL CHECK IN ('access','refresh')`)
   - `user_id` (`TEXT FK -> users.id ON DELETE CASCADE`)
   - `expires_at` (`TEXT NOT NULL`)
   - `revoked_at` (`TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP`)

3. **`income_entries`** — Active editable income values per user per financial year
   - `id` (`TEXT PK`), `user_id` (`TEXT FK -> users.id ON DELETE CASCADE`), `financial_year` (`TEXT NOT NULL`)
   - `salary`, `house_property`, `business`, `capital_gains`, `other_income`, `interest_income` (`REAL NOT NULL DEFAULT 0`)
   - `updated_at` (`TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP`)
   - **Constraint:** `UNIQUE(user_id, financial_year)` for clean upsert semantics.
   - **CHECKs:** Non-negative checks on `salary`, `business`, `capital_gains`, `other_income`, `interest_income`; `house_property` permits negative loss values (`>= -5000000`).

4. **`deduction_entries`** — Active editable deduction claims per user per financial year
   - `id` (`TEXT PK`), `user_id` (`TEXT FK -> users.id ON DELETE CASCADE`), `financial_year` (`TEXT NOT NULL`)
   - `section_80c`, `section_80d`, `section_80ccd1b`, `section_80e`, `section_80g`, `hra_exemption`, `home_loan_interest`, `other_deductions` (`REAL NOT NULL DEFAULT 0`)
   - `updated_at` (`TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP`)
   - **Constraint:** `UNIQUE(user_id, financial_year)`.
   - **CHECKs:** All deduction columns `>= 0`.

5. **`saved_calculations`** — Immutable verified server-computed snapshots
   - `id` (`TEXT PK`), `user_id` (`TEXT FK -> users.id ON DELETE CASCADE`)
   - `label` (`TEXT NOT NULL`) ↔ `label`
   - `financial_year` ↔ `result.financialYear`, `assessment_year` ↔ `result.assessmentYear`
   - `age_category` (`TEXT CHECK IN (...)`) ↔ `result.ageCategory`
   - Summary query columns (always server-computed): `gross_income`, `old_regime_tax`, `new_regime_tax`, `recommended_regime` (`CHECK IN ('old','new','equal')`), `tax_difference`
   - `payload_json` (`TEXT NOT NULL`) — canonical serialized `TaxCalculationResult` JSON
   - `saved_at` (`TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP`) ↔ `savedAt`

6. **`advisor_threads`** — Conversation threads matching `AdvisorThread` *(added)*
   - `id` (`TEXT PK`), `user_id` (`TEXT FK -> users.id ON DELETE CASCADE`)
   - `title` (`TEXT NOT NULL DEFAULT 'New Tax Consultation'`)
   - `created_at` ↔ `createdAt`, `updated_at` ↔ `updatedAt`

7. **`advisor_messages`** — Messages inside a conversation thread
   - `id` (`TEXT PK`), `thread_id` (`TEXT NOT NULL FK -> advisor_threads.id ON DELETE CASCADE`), `user_id` (`TEXT NOT NULL FK -> users.id ON DELETE CASCADE`)
   - `role` (`TEXT NOT NULL CHECK IN ('user','assistant')`)
   - `content` (`TEXT NOT NULL`)
   - `calculation_id` (`TEXT NULL FK -> saved_calculations.id ON DELETE SET NULL`)
   - `created_at` ↔ `timestamp`

8. **`report_exports`** — Audit trail of generated ReportLab PDF exports *(added)*
   - `id` (`TEXT PK`), `user_id` (`TEXT NOT NULL FK -> users.id ON DELETE CASCADE`)
   - `calculation_id` (`TEXT NULL FK -> saved_calculations.id ON DELETE SET NULL`)
   - `financial_year` (`TEXT NOT NULL`)
   - `file_name` (`TEXT NOT NULL`)
   - `created_at` (`TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP`)

### 4.3 Indexes & SQLite Pragmas
- **Mandatory SQLite pragma on every connection:** `PRAGMA foreign_keys = ON;` (SQLite disables FK cascades by default). Also consider `PRAGMA journal_mode = WAL;` for better concurrent read/write performance.
- **Indexes:**
  - `idx_users_email` (`users.email`) — unique lookup during login
  - `idx_blocklist_jti` (`token_blocklist.jti`) — fast JWT revocation lookup
  - `idx_income_user_fy` (`income_entries(user_id, financial_year)`)
  - `idx_deductions_user_fy` (`deduction_entries(user_id, financial_year)`)
  - `idx_saved_calcs_user_date` (`saved_calculations(user_id, saved_at DESC)`)
  - `idx_threads_user_updated` (`advisor_threads(user_id, updated_at DESC)`)
  - `idx_messages_thread_created` (`advisor_messages(thread_id, created_at ASC)`)
  - `idx_reports_user_created` (`report_exports(user_id, created_at DESC)`)

---

## 5. Authentication, Security & Validation Requirements

### 5.1 Authentication & Authorization (`Flask-JWT-Extended`)
- **Password hashing:** `werkzeug.security.generate_password_hash` (scrypt/pbkdf2) or `argon2-cffi` / `bcrypt`. Never store plaintext passwords or reversible encryption.
- **JWT configuration:**
  - `JWT_SECRET_KEY` loaded exclusively from environment (32+ random bytes, never committed).
  - Short-lived access tokens (`15–30 minutes`) + refresh tokens (`7 days`).
  - Logout & refresh rotation persist revoked `jti` values in `token_blocklist`, checked via `@jwt.token_in_blocklist_loader`.
  - Support `Authorization: Bearer <access_token>` headers cleanly with CORS preflight (`allow_headers=["Content-Type", "Authorization"]`). *(If moving to HttpOnly cookies later, enforce `SameSite`, `Secure`, and CSRF protection.)*
- **Ownership enforcement:** Every query on `income_entries`, `deduction_entries`, `saved_calculations`, `advisor_threads`, `advisor_messages`, and `report_exports` **must** filter by `user_id == get_jwt_identity()`. Return `404` on foreign IDs to avoid leaking existence.

### 5.2 Secrets, CORS & AI Safety
- **Server-only Gemini API key:** Store `GEMINI_API_KEY` only in backend `.env` / runtime secrets. Never prefix with `VITE_` and never return it in responses or logs.
- **Flask-CORS:** Restrict `origins` to an explicit allowlist via `CORS_ALLOWED_ORIGINS` (never `*` with credentials).
- **Rate limiting:** Add `Flask-Limiter` (e.g., auth endpoints 5–10/min per IP, `/api/advisor/chat` 20/min per user/IP, `/api/tax/calculate` 60/min).
- **Never trust frontend calculations:** Recompute `oldRegime`, `newRegime`, `recommendation`, `gross_income`, and `tax_difference` inside the Flask tax engine (Phase 4) for `/api/tax/calculate`, `/api/calculations`, `/api/reports/export-pdf`, and `/api/advisor/chat`.
- **SQL injection prevention:** Use SQLAlchemy ORM parameterized queries exclusively — never interpolate request strings into SQL.
- **ReportLab sanitization:** Escape XML/HTML entities (`xml.sax.saxutils.escape`) on user-supplied text before rendering PDF `Paragraph` blocks; strip path separators from `Content-Disposition` filenames.
- **PAN privacy:** Accept and store only masked PAN strings (e.g., `ABCPK****F`).

### 5.3 Server-Side Validation Rules (Mirroring `src/utils/validation.ts`)
Validate all inputs with Marshmallow or Pydantic before hitting the database or tax engine:

- **Shared numeric guard:** Finite numbers only (`NaN`/`Infinity` rejected); max bound `₹50,00,00,000` (`500_000_000`).
- **Income (`IncomeDetails`):**
  - `salary`, `business`, `capitalGains`, `interestIncome`, `otherIncome`: `>= 0` and `<= 500_000_000`.
  - `houseProperty`: `>= -5_000_000` and `<= 500_000_000`.
- **Deductions (`DeductionDetails`):**
  - All 8 fields: `>= 0` and `<= 500_000_000`.
  - `hraExemption`: reject if `salary > 0` and `hraExemption > salary`; warn/allow `0` if `salary <= 0`.
  - Statutory caps applied **server-side** (not rejected): `section80C <= 150_000`, `section80D <= 75_000` (`under60`) or `100_000` (`senior60to79`/`superSenior80Plus`), `section80CCD1B <= 50_000`, `homeLoanInterest <= 200_000`.
- **Profile (`UserProfile`):**
  - `fullName`: trimmed length `2–120`.
  - `email`: RFC-valid email, lowercased, unique.
  - `phone`: optional; if non-empty, `>= 8` digits (max 20 chars).
  - `panMasked`: optional; if non-empty, trimmed length `5–10`.
  - `ageCategory`, `employmentType`: strict enum checks.
  - `financialYear`: regex `^\d{4}-\d{2}$` within supported FY list (initially `["2025-26"]`).
- **Auth:**
  - `password`: minimum 6 characters for compatibility with `AuthModal.tsx` (recommended 8+ in production), max 128 characters.

---

## 6. Recommended Python Flask Project Layout (for Phase 4)

```text
backend/
├── schema.sql                  # Updated SQLite DDL reference
├── API_SPECIFICATION.md        # This contract & schema specification
├── requirements.txt            # Flask, SQLAlchemy, Flask-CORS, Flask-JWT-Extended, etc.
├── .env.example                # SECRET_KEY, JWT_SECRET_KEY, DATABASE_URL, GEMINI_API_KEY, CORS_ALLOWED_ORIGINS
├── run.py                      # App entry point (WSGI/dev server)
└── app/
    ├── __init__.py             # App factory, CORS, JWT, SQLite FK pragma, error handlers
    ├── config.py               # Environment-based configuration
    ├── extensions.py           # db (SQLAlchemy), jwt (JWTManager), limiter (optional)
    ├── models.py               # SQLAlchemy ORM models matching schema.sql
    ├── schemas.py              # Marshmallow/Pydantic request & response validation
    ├── routes/
    │   ├── health.py           # GET /api/health
    │   ├── auth.py             # /api/auth/*
    │   ├── profile.py          # GET/PUT /api/profile
    │   ├── financials.py       # GET/PUT /api/income, GET/PUT /api/deductions
    │   ├── tax.py              # POST /api/tax/calculate, GET/POST/DELETE /api/calculations
    │   ├── advisor.py          # POST /api/advisor/chat, /api/advisor/threads/*
    │   └── reports.py          # POST /api/reports/export-pdf, GET /api/reports
    └── services/
        ├── tax_engine.py       # PLACEHOLDER — to be implemented in Phase 4
        ├── gemini_service.py   # Server-side Google Gemini API client
        └── pdf_service.py      # ReportLab PDF builder
```

### Flask Backend Environment Variables (`.env`)
```env
FLASK_ENV=development
SECRET_KEY=replace-with-strong-random-secret
JWT_SECRET_KEY=replace-with-different-strong-random-secret
DATABASE_URL=sqlite:///tax_assistant.db
GEMINI_API_KEY=your-gemini-api-key
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
ACCESS_TOKEN_EXPIRES_MINUTES=30
REFRESH_TOKEN_EXPIRES_DAYS=7
```

---

## 7. Frontend Cutover Checklist (When Phase 4 Is Ready)

No frontend edits are needed right now. When connecting the finished Flask server later:
1. Set `VITE_API_BASE_URL=http://localhost:5000` (or deployed HTTPS origin) in the frontend `.env`.
2. Add a small `authHeaders()` helper inside `src/services/api.ts` that attaches `Authorization: Bearer <accessToken>` and handles `401` refresh via `/api/auth/refresh`.
3. Add typed wrappers in `src/services/api.ts` for `/api/auth/*`, `GET /api/profile`, `GET/PUT /api/income`, `GET/PUT /api/deductions`, `GET /api/calculations`, and `/api/advisor/threads/*`.
4. Wire `AuthModal.tsx` and `TaxContext.tsx` login/register/logout handlers to `/api/auth/*`, hydrating profile, income, deductions, saved calculations, and advisor threads from SQLite on session load.
5. Pass `calculationId` and `threadId` from `AIAdvisorView.tsx` so the Flask backend persists AI conversation turns and binds explanations to verified server records.
