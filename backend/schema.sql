-- SQLite database schema for Tax Saving Assistant (Python Flask Backend)
-- Compatible with Flask + SQLAlchemy / sqlite3
-- Always enable foreign keys on every connection:
--   PRAGMA foreign_keys = ON;
--   PRAGMA journal_mode = WAL;

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  password_updated_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  date_of_birth TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL DEFAULT ''
    CHECK (gender IN ('', 'male', 'female', 'non_binary', 'prefer_not_to_say')),
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  pan_masked TEXT NOT NULL DEFAULT '',
  age_category TEXT NOT NULL DEFAULT 'under60'
    CHECK (age_category IN ('under60', 'senior60to79', 'superSenior80Plus')),
  employment_type TEXT NOT NULL DEFAULT 'salaried'
    CHECK (employment_type IN ('salaried', 'self_employed', 'business', 'retired')),
  default_financial_year TEXT NOT NULL DEFAULT '2025-26',
  is_demo_data INTEGER NOT NULL DEFAULT 0 CHECK (is_demo_data IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS income_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  salary REAL NOT NULL DEFAULT 0 CHECK (salary >= 0),
  house_property REAL NOT NULL DEFAULT 0 CHECK (house_property >= -5000000),
  business REAL NOT NULL DEFAULT 0 CHECK (business >= 0),
  capital_gains REAL NOT NULL DEFAULT 0 CHECK (capital_gains >= 0),
  interest_income REAL NOT NULL DEFAULT 0 CHECK (interest_income >= 0),
  other_income REAL NOT NULL DEFAULT 0 CHECK (other_income >= 0),
  stcg_111a REAL NOT NULL DEFAULT 0 CHECK (stcg_111a >= 0),
  ltcg_112a REAL NOT NULL DEFAULT 0 CHECK (ltcg_112a >= 0),
  ltcg_112 REAL NOT NULL DEFAULT 0 CHECK (ltcg_112 >= 0),
  lottery_115bb REAL NOT NULL DEFAULT 0 CHECK (lottery_115bb >= 0),
  vda_115bbh REAL NOT NULL DEFAULT 0 CHECK (vda_115bbh >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, financial_year),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS deduction_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  section_80c REAL NOT NULL DEFAULT 0 CHECK (section_80c >= 0),
  section_80d REAL NOT NULL DEFAULT 0 CHECK (section_80d >= 0),
  section_80ccd1b REAL NOT NULL DEFAULT 0 CHECK (section_80ccd1b >= 0),
  section_80ccd2 REAL NOT NULL DEFAULT 0 CHECK (section_80ccd2 >= 0),
  section_80e REAL NOT NULL DEFAULT 0 CHECK (section_80e >= 0),
  section_80g REAL NOT NULL DEFAULT 0 CHECK (section_80g >= 0),
  hra_exemption REAL NOT NULL DEFAULT 0 CHECK (hra_exemption >= 0),
  home_loan_interest REAL NOT NULL DEFAULT 0 CHECK (home_loan_interest >= 0),
  other_deductions REAL NOT NULL DEFAULT 0 CHECK (other_deductions >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, financial_year),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS saved_calculations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  label TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  assessment_year TEXT NOT NULL,
  age_category TEXT NOT NULL DEFAULT 'under60'
    CHECK (age_category IN ('under60', 'senior60to79', 'superSenior80Plus')),
  gross_income REAL NOT NULL,
  old_regime_tax REAL NOT NULL,
  new_regime_tax REAL NOT NULL,
  recommended_regime TEXT NOT NULL CHECK (recommended_regime IN ('old', 'new', 'equal')),
  tax_difference REAL NOT NULL,
  payload_json TEXT NOT NULL,
  saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ai_recommendations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  calculation_id TEXT,
  financial_year TEXT NOT NULL DEFAULT '2025-26',
  category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('regime', 'deduction', 'investment', 'compliance', 'general')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  estimated_savings REAL NOT NULL DEFAULT 0 CHECK (estimated_savings >= 0),
  is_applied INTEGER NOT NULL DEFAULT 0 CHECK (is_applied IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (calculation_id) REFERENCES saved_calculations(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS advisor_threads (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'New Tax Consultation',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS advisor_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  calculation_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (thread_id) REFERENCES advisor_threads(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (calculation_id) REFERENCES saved_calculations(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS token_blocklist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jti TEXT UNIQUE NOT NULL,
  token_type TEXT NOT NULL CHECK (token_type IN ('access', 'refresh')),
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS report_exports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  calculation_id TEXT,
  financial_year TEXT NOT NULL,
  file_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (calculation_id) REFERENCES saved_calculations(id) ON DELETE SET NULL
);

-- Indexes for fast owner-scoped lookups
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_profiles_user ON user_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_income_user_fy ON income_entries(user_id, financial_year);
CREATE INDEX IF NOT EXISTS idx_deductions_user_fy ON deduction_entries(user_id, financial_year);
CREATE INDEX IF NOT EXISTS idx_saved_calcs_user_date ON saved_calculations(user_id, saved_at DESC);
CREATE INDEX IF NOT EXISTS idx_recommendations_user ON ai_recommendations(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_user_updated ON advisor_threads(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_thread_created ON advisor_messages(thread_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_blocklist_jti ON token_blocklist(jti);
CREATE INDEX IF NOT EXISTS idx_reports_user_created ON report_exports(user_id, created_at DESC);
