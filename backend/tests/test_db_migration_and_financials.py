"""Tests for schema.sql, idempotent SQLite migration, and financials persistence."""

from __future__ import annotations

import importlib.util
import sqlite3
import subprocess
import sys
import tempfile
import types
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
SCHEMA_PATH = BACKEND_DIR / "schema.sql"
MIGRATE_PATH = BACKEND_DIR / "migrate_db.py"
MODELS_PATH = BACKEND_DIR / "app" / "models.py"
FINANCIALS_PATH = BACKEND_DIR / "app" / "routes" / "financials.py"


def _load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


migrate_db = _load_module("migrate_db_test_mod", MIGRATE_PATH)
schemas = _load_module("schemas_fin_test_mod", BACKEND_DIR / "app" / "schemas.py")
tax_engine = _load_module("tax_engine_fin_test_mod", BACKEND_DIR / "app" / "services" / "tax_engine.py")

NEW_INCOME_DB_COLS = [
    "stcg_111a",
    "ltcg_112a",
    "ltcg_112",
    "lottery_115bb",
    "vda_115bbh",
]
NEW_DEDUCTION_DB_COLS = ["section_80ccd2"]

LEGACY_SCHEMA_SQL = """
PRAGMA foreign_keys = ON;
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL
);
CREATE TABLE income_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  salary REAL NOT NULL DEFAULT 0 CHECK (salary >= 0),
  house_property REAL NOT NULL DEFAULT 0 CHECK (house_property >= -5000000),
  business REAL NOT NULL DEFAULT 0 CHECK (business >= 0),
  capital_gains REAL NOT NULL DEFAULT 0 CHECK (capital_gains >= 0),
  interest_income REAL NOT NULL DEFAULT 0 CHECK (interest_income >= 0),
  other_income REAL NOT NULL DEFAULT 0 CHECK (other_income >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, financial_year),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE deduction_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  section_80c REAL NOT NULL DEFAULT 0 CHECK (section_80c >= 0),
  section_80d REAL NOT NULL DEFAULT 0 CHECK (section_80d >= 0),
  section_80ccd1b REAL NOT NULL DEFAULT 0 CHECK (section_80ccd1b >= 0),
  section_80e REAL NOT NULL DEFAULT 0 CHECK (section_80e >= 0),
  section_80g REAL NOT NULL DEFAULT 0 CHECK (section_80g >= 0),
  hra_exemption REAL NOT NULL DEFAULT 0 CHECK (hra_exemption >= 0),
  home_loan_interest REAL NOT NULL DEFAULT 0 CHECK (home_loan_interest >= 0),
  other_deductions REAL NOT NULL DEFAULT 0 CHECK (other_deductions >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, financial_year),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
"""


def _table_columns(conn: sqlite3.Connection, table: str) -> dict[str, tuple]:
    rows = conn.execute(f'PRAGMA table_info("{table}")').fetchall()
    return {row[1]: row for row in rows}


def _load_financials_with_sqlite_harness(conn: sqlite3.Connection):
    """Load routes/financials.py against a minimal in-memory Flask/SQLAlchemy stub."""
    state = {"user_id": "usr-1", "json_body": {}, "args": {}}

    class _FakeQuery:
        def __init__(self, table: str):
            self.table = table

        def filter_by(self, **kwargs):
            return _FakeFilter(self.table, kwargs)

    class _FakeRow:
        def __init__(self, table: str, data: dict):
            self._table = table
            for k, v in data.items():
                setattr(self, k, v)

        def to_income_dict(self) -> dict:
            return {
                "salary": float(getattr(self, "salary", 0.0) or 0.0),
                "houseProperty": float(getattr(self, "house_property", 0.0) or 0.0),
                "business": float(getattr(self, "business", 0.0) or 0.0),
                "capitalGains": float(getattr(self, "capital_gains", 0.0) or 0.0),
                "interestIncome": float(getattr(self, "interest_income", 0.0) or 0.0),
                "otherIncome": float(getattr(self, "other_income", 0.0) or 0.0),
                "stcg111A": float(getattr(self, "stcg_111a", 0.0) or 0.0),
                "ltcg112A": float(getattr(self, "ltcg_112a", 0.0) or 0.0),
                "ltcg112": float(getattr(self, "ltcg_112", 0.0) or 0.0),
                "lottery115BB": float(getattr(self, "lottery_115bb", 0.0) or 0.0),
                "vda115BBH": float(getattr(self, "vda_115bbh", 0.0) or 0.0),
            }

        def to_deductions_dict(self) -> dict:
            return {
                "section80C": float(getattr(self, "section_80c", 0.0) or 0.0),
                "section80D": float(getattr(self, "section_80d", 0.0) or 0.0),
                "section80CCD1B": float(getattr(self, "section_80ccd1b", 0.0) or 0.0),
                "section80CCD2": float(getattr(self, "section_80ccd2", 0.0) or 0.0),
                "section80E": float(getattr(self, "section_80e", 0.0) or 0.0),
                "section80G": float(getattr(self, "section_80g", 0.0) or 0.0),
                "hraExemption": float(getattr(self, "hra_exemption", 0.0) or 0.0),
                "homeLoanInterest": float(getattr(self, "home_loan_interest", 0.0) or 0.0),
                "otherDeductions": float(getattr(self, "other_deductions", 0.0) or 0.0),
            }

        def to_dict(self) -> dict:
            if self._table == "income_entries":
                return {
                    "id": getattr(self, "id", "inc-1"),
                    "financialYear": self.financial_year,
                    "income": self.to_income_dict(),
                    "updatedAt": getattr(self, "updated_at", "2026-01-01T00:00:00Z"),
                }
            return {
                "id": getattr(self, "id", "ded-1"),
                "financialYear": self.financial_year,
                "deductions": self.to_deductions_dict(),
                "updatedAt": getattr(self, "updated_at", "2026-01-01T00:00:00Z"),
            }

    class _FakeFilter:
        def __init__(self, table: str, filters: dict):
            self.table = table
            self.filters = filters

        def first(self):
            cols = [c[1] for c in conn.execute(f'PRAGMA table_info("{self.table}")').fetchall()]
            where = " AND ".join(f'"{k}" = ?' for k in self.filters)
            row = conn.execute(
                f'SELECT * FROM "{self.table}" WHERE {where} LIMIT 1',
                tuple(self.filters.values()),
            ).fetchone()
            if not row:
                return None
            return _FakeRow(self.table, dict(zip(cols, row)))

    class _IncomeModel:
        query = _FakeQuery("income_entries")

        def __init__(self, **kwargs):
            defaults = {
                "id": f"inc-{kwargs.get('user_id')}-{kwargs.get('financial_year')}",
                "salary": 0.0,
                "house_property": 0.0,
                "business": 0.0,
                "capital_gains": 0.0,
                "interest_income": 0.0,
                "other_income": 0.0,
                "stcg_111a": 0.0,
                "ltcg_112a": 0.0,
                "ltcg_112": 0.0,
                "lottery_115bb": 0.0,
                "vda_115bbh": 0.0,
                "updated_at": "2026-01-01T00:00:00Z",
            }
            defaults.update(kwargs)
            self._row = _FakeRow("income_entries", defaults)
            for k, v in defaults.items():
                setattr(self, k, v)

        def to_dict(self):
            for k in (
                "salary",
                "house_property",
                "business",
                "capital_gains",
                "interest_income",
                "other_income",
                "stcg_111a",
                "ltcg_112a",
                "ltcg_112",
                "lottery_115bb",
                "vda_115bbh",
            ):
                setattr(self._row, k, getattr(self, k))
            return self._row.to_dict()

    class _DeductionModel:
        query = _FakeQuery("deduction_entries")

        def __init__(self, **kwargs):
            defaults = {
                "id": f"ded-{kwargs.get('user_id')}-{kwargs.get('financial_year')}",
                "section_80c": 0.0,
                "section_80d": 0.0,
                "section_80ccd1b": 0.0,
                "section_80ccd2": 0.0,
                "section_80e": 0.0,
                "section_80g": 0.0,
                "hra_exemption": 0.0,
                "home_loan_interest": 0.0,
                "other_deductions": 0.0,
                "updated_at": "2026-01-01T00:00:00Z",
            }
            defaults.update(kwargs)
            self._row = _FakeRow("deduction_entries", defaults)
            for k, v in defaults.items():
                setattr(self, k, v)

        def to_dict(self):
            for k in (
                "section_80c",
                "section_80d",
                "section_80ccd1b",
                "section_80ccd2",
                "section_80e",
                "section_80g",
                "hra_exemption",
                "home_loan_interest",
                "other_deductions",
            ):
                setattr(self._row, k, getattr(self, k))
            return self._row.to_dict()

    class _FakeSession:
        def __init__(self):
            self.pending: list = []

        def add(self, obj):
            self.pending.append(obj)

        def delete(self, obj):
            conn.execute(f'DELETE FROM "{obj._table}" WHERE id = ?', (obj.id,))

        def get(self, _model, _pk):
            return None

        def commit(self):
            for obj in self.pending:
                if isinstance(obj, _IncomeModel):
                    conn.execute(
                        """INSERT OR REPLACE INTO income_entries (
                            id, user_id, financial_year, salary, house_property, business,
                            capital_gains, interest_income, other_income,
                            stcg_111a, ltcg_112a, ltcg_112, lottery_115bb, vda_115bbh, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            obj.id,
                            obj.user_id,
                            obj.financial_year,
                            obj.salary,
                            obj.house_property,
                            obj.business,
                            obj.capital_gains,
                            obj.interest_income,
                            obj.other_income,
                            obj.stcg_111a,
                            obj.ltcg_112a,
                            obj.ltcg_112,
                            obj.lottery_115bb,
                            obj.vda_115bbh,
                            obj.updated_at,
                        ),
                    )
                elif isinstance(obj, _DeductionModel):
                    conn.execute(
                        """INSERT OR REPLACE INTO deduction_entries (
                            id, user_id, financial_year, section_80c, section_80d,
                            section_80ccd1b, section_80ccd2, section_80e, section_80g,
                            hra_exemption, home_loan_interest, other_deductions, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            obj.id,
                            obj.user_id,
                            obj.financial_year,
                            obj.section_80c,
                            obj.section_80d,
                            obj.section_80ccd1b,
                            obj.section_80ccd2,
                            obj.section_80e,
                            obj.section_80g,
                            obj.hra_exemption,
                            obj.home_loan_interest,
                            obj.other_deductions,
                            obj.updated_at,
                        ),
                    )
            # Also persist updates performed directly on fetched _FakeRow objects
            for table, cols in [
                (
                    "income_entries",
                    [
                        "salary",
                        "house_property",
                        "business",
                        "capital_gains",
                        "interest_income",
                        "other_income",
                        "stcg_111a",
                        "ltcg_112a",
                        "ltcg_112",
                        "lottery_115bb",
                        "vda_115bbh",
                    ],
                ),
                (
                    "deduction_entries",
                    [
                        "section_80c",
                        "section_80d",
                        "section_80ccd1b",
                        "section_80ccd2",
                        "section_80e",
                        "section_80g",
                        "hra_exemption",
                        "home_loan_interest",
                        "other_deductions",
                    ],
                ),
            ]:
                if getattr(state.get("last_updated"), "_table", None) == table:
                    row = state["last_updated"]
                    assignments = ", ".join(f'"{c}" = ?' for c in cols)
                    conn.execute(
                        f'UPDATE "{table}" SET {assignments} WHERE id = ?',
                        tuple(getattr(row, c) for c in cols) + (row.id,),
                    )
            self.pending.clear()
            state["last_updated"] = None
            conn.commit()

    orig_filter_first = _FakeFilter.first

    def _tracked_first(self):
        row = orig_filter_first(self)
        if row is not None:
            state["last_updated"] = row
        return row

    _FakeFilter.first = _tracked_first  # type: ignore[method-assign]

    fake_flask = types.ModuleType("flask")

    class _FakeBlueprint:
        def __init__(self, *_a, **_kw):
            pass

        def get(self, _path):
            return lambda fn: fn

        def put(self, _path):
            return lambda fn: fn

        def delete(self, _path):
            return lambda fn: fn

    class _FakeRequest:
        @property
        def args(self):
            return state["args"]

        def get_json(self, silent=True):
            return state["json_body"]

    fake_flask.Blueprint = _FakeBlueprint
    fake_flask.jsonify = lambda payload: payload
    fake_flask.request = _FakeRequest()

    fake_jwt = types.ModuleType("flask_jwt_extended")
    fake_jwt.get_jwt_identity = lambda: state["user_id"]
    fake_jwt.jwt_required = lambda: (lambda fn: fn)

    fake_app_pkg = types.ModuleType("app")
    fake_ext = types.ModuleType("app.extensions")
    fake_ext.db = types.SimpleNamespace(session=_FakeSession())
    fake_models = types.ModuleType("app.models")
    fake_models.IncomeEntry = _IncomeModel
    fake_models.DeductionEntry = _DeductionModel
    fake_models.User = object

    saved = {
        k: sys.modules.get(k)
        for k in ["flask", "flask_jwt_extended", "app", "app.extensions", "app.models", "app.schemas"]
    }
    sys.modules.update(
        {
            "flask": fake_flask,
            "flask_jwt_extended": fake_jwt,
            "app": fake_app_pkg,
            "app.extensions": fake_ext,
            "app.models": fake_models,
            "app.schemas": schemas,
        }
    )
    try:
        mod = _load_module("financials_harness_mod", FINANCIALS_PATH)
    finally:
        for k, v in saved.items():
            if v is None:
                sys.modules.pop(k, None)
            else:
                sys.modules[k] = v

    return mod, state


class TestSchemaAndMigration(unittest.TestCase):
    def test_fresh_schema_sql_contains_all_six_columns_and_checks(self):
        conn = sqlite3.connect(":memory:")
        try:
            conn.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
            inc_cols = _table_columns(conn, "income_entries")
            ded_cols = _table_columns(conn, "deduction_entries")

            for col in NEW_INCOME_DB_COLS:
                self.assertIn(col, inc_cols)
                self.assertEqual(inc_cols[col][3], 1)  # NOT NULL
                self.assertEqual(str(inc_cols[col][4]), "0")  # DEFAULT 0

            for col in NEW_DEDUCTION_DB_COLS:
                self.assertIn(col, ded_cols)
                self.assertEqual(ded_cols[col][3], 1)
                self.assertEqual(str(ded_cols[col][4]), "0")

            # Verify CHECK constraints reject negative values
            conn.execute(
                "INSERT INTO users (id, email, password_hash) VALUES ('u1', 'u1@example.com', 'hash')"
            )
            with self.assertRaises(sqlite3.IntegrityError):
                conn.execute(
                    "INSERT INTO income_entries (id, user_id, financial_year, stcg_111a) VALUES ('i1', 'u1', '2025-26', -10)"
                )
            with self.assertRaises(sqlite3.IntegrityError):
                conn.execute(
                    "INSERT INTO deduction_entries (id, user_id, financial_year, section_80ccd2) VALUES ('d1', 'u1', '2025-26', -5)"
                )
        finally:
            conn.close()

    def test_migration_preserves_existing_records_and_is_repeatable(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = Path(tmpdir) / "legacy.db"
            conn = sqlite3.connect(str(db_path))
            conn.executescript(LEGACY_SCHEMA_SQL)
            conn.execute(
                "INSERT INTO users (id, email, password_hash) VALUES ('usr-1', 'a@example.com', 'scrypt$h')"
            )
            conn.execute(
                """INSERT INTO income_entries
                   (id, user_id, financial_year, salary, house_property, business, capital_gains, interest_income, other_income)
                   VALUES ('inc-1', 'usr-1', '2025-26', 1450000, -50000, 120000, 85000, 42000, 25000)"""
            )
            conn.execute(
                """INSERT INTO deduction_entries
                   (id, user_id, financial_year, section_80c, section_80d, section_80ccd1b, section_80e, section_80g, hra_exemption, home_loan_interest, other_deductions)
                   VALUES ('ded-1', 'usr-1', '2025-26', 120000, 25000, 50000, 10000, 15000, 180000, 145000, 10000)"""
            )
            conn.commit()
            conn.close()

            # First migration adds all 6 columns
            first = migrate_db.migrate_sqlite_database(db_path)
            self.assertEqual(first["added_columns"]["income_entries"], NEW_INCOME_DB_COLS)
            self.assertEqual(first["added_columns"]["deduction_entries"], NEW_DEDUCTION_DB_COLS)
            self.assertEqual(first["skipped_tables"], [])

            # Existing records preserved verbatim and new columns default to 0.0
            conn = sqlite3.connect(str(db_path))
            inc_row = conn.execute(
                """SELECT id, salary, house_property, business, capital_gains, interest_income, other_income,
                          stcg_111a, ltcg_112a, ltcg_112, lottery_115bb, vda_115bbh
                   FROM income_entries WHERE id = 'inc-1'"""
            ).fetchone()
            self.assertEqual(
                inc_row,
                ("inc-1", 1450000.0, -50000.0, 120000.0, 85000.0, 42000.0, 25000.0, 0.0, 0.0, 0.0, 0.0, 0.0),
            )
            ded_row = conn.execute(
                """SELECT id, section_80c, section_80d, section_80ccd1b, section_80ccd2,
                          section_80e, section_80g, hra_exemption, home_loan_interest, other_deductions
                   FROM deduction_entries WHERE id = 'ded-1'"""
            ).fetchone()
            self.assertEqual(
                ded_row,
                ("ded-1", 120000.0, 25000.0, 50000.0, 0.0, 10000.0, 15000.0, 180000.0, 145000.0, 10000.0),
            )

            # Update new fields, then run migration a second time -> idempotent & no data loss
            conn.execute(
                "UPDATE income_entries SET stcg_111a = 150000, vda_115bbh = 40000 WHERE id = 'inc-1'"
            )
            conn.execute("UPDATE deduction_entries SET section_80ccd2 = 90000 WHERE id = 'ded-1'")
            conn.commit()
            conn.close()

            second = migrate_db.migrate_sqlite_database(db_path)
            self.assertEqual(second["added_columns"]["income_entries"], [])
            self.assertEqual(second["added_columns"]["deduction_entries"], [])

            conn = sqlite3.connect(str(db_path))
            self.assertEqual(
                conn.execute(
                    "SELECT stcg_111a, vda_115bbh FROM income_entries WHERE id = 'inc-1'"
                ).fetchone(),
                (150000.0, 40000.0),
            )
            self.assertEqual(
                conn.execute(
                    "SELECT section_80ccd2 FROM deduction_entries WHERE id = 'ded-1'"
                ).fetchone(),
                (90000.0,),
            )
            conn.close()

            # Verify CLI execution is also clean and repeatable
            proc = subprocess.run(
                [sys.executable, str(MIGRATE_PATH), "--db", str(db_path)],
                capture_output=True,
                text=True,
                check=True,
            )
            self.assertIn("Migration up to date", proc.stdout)

    def test_migration_handles_missing_database_file_gracefully(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            missing = Path(tmpdir) / "does_not_exist.db"
            summary = migrate_db.migrate_sqlite_database(missing)
            self.assertFalse(summary["exists"])
            self.assertFalse(missing.exists())


class TestFinancialsRoundTripAndTaxEngineCompatibility(unittest.TestCase):
    def setUp(self):
        self.conn = sqlite3.connect(":memory:")
        self.conn.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
        self.conn.execute(
            "INSERT INTO users (id, email, password_hash) VALUES ('usr-1', 'test@example.com', 'hash')"
        )
        self.conn.commit()
        self.fin, self.state = _load_financials_with_sqlite_harness(self.conn)

    def tearDown(self):
        self.conn.close()

    def test_empty_get_includes_all_six_new_fields(self):
        self.state["args"] = {"financialYear": "2025-26"}
        inc = self.fin.get_income()["income"]
        ded = self.fin.get_deductions()["deductions"]

        for key in ["stcg111A", "ltcg112A", "ltcg112", "lottery115BB", "vda115BBH"]:
            self.assertIn(key, inc)
            self.assertEqual(inc[key], 0.0)
        self.assertIn("section80CCD2", ded)
        self.assertEqual(ded["section80CCD2"], 0.0)

    def test_save_retrieve_update_and_null_handling_for_all_six_fields(self):
        # 1. Save all fields via PUT
        self.state["json_body"] = {
            "financialYear": "2025-26",
            "income": {
                "salary": 1_500_000,
                "houseProperty": 0,
                "business": 100_000,
                "capitalGains": 0,
                "interestIncome": 20_000,
                "otherIncome": 10_000,
                "stcg111A": 150_000,
                "ltcg112A": 250_000,
                "ltcg112": 80_000,
                "lottery115BB": 50_000,
                "vda115BBH": 30_000,
            },
        }
        saved_inc = self.fin.upsert_income()
        self.assertEqual(saved_inc["income"]["stcg111A"], 150_000.0)
        self.assertEqual(saved_inc["income"]["ltcg112A"], 250_000.0)
        self.assertEqual(saved_inc["income"]["ltcg112"], 80_000.0)
        self.assertEqual(saved_inc["income"]["lottery115BB"], 50_000.0)
        self.assertEqual(saved_inc["income"]["vda115BBH"], 30_000.0)

        self.state["json_body"] = {
            "financialYear": "2025-26",
            "deductions": {
                "section80C": 150_000,
                "section80D": 25_000,
                "section80CCD1B": 50_000,
                "section80CCD2": 120_000,
                "section80E": 0,
                "section80G": 10_000,
                "hraExemption": 120_000,
                "homeLoanInterest": 100_000,
                "otherDeductions": 5_000,
            },
        }
        saved_ded = self.fin.upsert_deductions()
        self.assertEqual(saved_ded["deductions"]["section80CCD2"], 120_000.0)

        # 2. Retrieve via GET and confirm persistence
        self.state["args"] = {"financialYear": "2025-26"}
        got_inc = self.fin.get_income()["income"]
        got_ded = self.fin.get_deductions()["deductions"]
        self.assertEqual(got_inc, saved_inc["income"])
        self.assertEqual(got_ded, saved_ded["deductions"])

        # 3. Verify compatibility with deterministic tax calculation engine
        calc = tax_engine.calculate_tax("2025-26", "under60", got_inc, got_ded)
        self.assertGreater(calc["newRegime"]["specialRateTax"], 0)
        self.assertGreater(calc["oldRegime"]["specialRateTax"], 0)
        ccd2_new = next(
            d for d in calc["newRegime"]["appliedDeductions"] if d["key"] == "section80CCD2"
        )
        self.assertEqual(ccd2_new["allowed"], 120_000)

        # 4. Update existing record with modified values and null/missing fields
        self.state["json_body"] = {
            "financialYear": "2025-26",
            "income": {
                "salary": 1_500_000,
                "stcg111A": 200_000,
                "ltcg112A": None,
                # ltcg112, lottery115BB, vda115BBH omitted -> default safely to 0.0
            },
        }
        updated_inc = self.fin.upsert_income()["income"]
        self.assertEqual(updated_inc["stcg111A"], 200_000.0)
        self.assertEqual(updated_inc["ltcg112A"], 0.0)
        self.assertEqual(updated_inc["ltcg112"], 0.0)
        self.assertEqual(updated_inc["lottery115BB"], 0.0)
        self.assertEqual(updated_inc["vda115BBH"], 0.0)

        self.state["json_body"] = {
            "financialYear": "2025-26",
            "deductions": {"section80C": 150_000, "section80CCD2": None},
        }
        updated_ded = self.fin.upsert_deductions()["deductions"]
        self.assertEqual(updated_ded["section80CCD2"], 0.0)

    def test_models_py_declares_all_six_new_columns(self):
        src = MODELS_PATH.read_text(encoding="utf-8")
        for col in NEW_INCOME_DB_COLS + NEW_DEDUCTION_DB_COLS:
            self.assertIn(f"{col} = db.Column", src)
        for key in ["stcg111A", "ltcg112A", "ltcg112", "lottery115BB", "vda115BBH", "section80CCD2"]:
            self.assertIn(f'"{key}":', src)


if __name__ == "__main__":
    unittest.main()
