"""Safe, repeatable SQLite migration for special-rate income fields and Section 80CCD(2).

Adds the following columns without dropping or recreating existing tables:
  - income_entries: stcg_111a, ltcg_112a, ltcg_112, lottery_115bb, vda_115bbh
  - deduction_entries: section_80ccd2

Usage (standalone CLI, requires only Python standard library):
  python migrate_db.py
  python migrate_db.py --db /path/to/tax_assistant.db
"""

from __future__ import annotations

import argparse
import os
import sqlite3
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent

# Ordered column definitions matching backend/schema.sql and backend/app/models.py
MIGRATION_COLUMNS: dict[str, list[tuple[str, str]]] = {
    "income_entries": [
        ("stcg_111a", "REAL NOT NULL DEFAULT 0 CHECK (stcg_111a >= 0)"),
        ("ltcg_112a", "REAL NOT NULL DEFAULT 0 CHECK (ltcg_112a >= 0)"),
        ("ltcg_112", "REAL NOT NULL DEFAULT 0 CHECK (ltcg_112 >= 0)"),
        ("lottery_115bb", "REAL NOT NULL DEFAULT 0 CHECK (lottery_115bb >= 0)"),
        ("vda_115bbh", "REAL NOT NULL DEFAULT 0 CHECK (vda_115bbh >= 0)"),
    ],
    "deduction_entries": [
        ("section_80ccd2", "REAL NOT NULL DEFAULT 0 CHECK (section_80ccd2 >= 0)"),
    ],
}


def _table_exists(cursor: sqlite3.Cursor, table_name: str) -> bool:
    cursor.execute(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
        (table_name,),
    )
    return cursor.fetchone() is not None


def _get_existing_columns(cursor: sqlite3.Cursor, table_name: str) -> set[str]:
    cursor.execute(f'PRAGMA table_info("{table_name}")')
    return {str(row[1]) for row in cursor.fetchall()}


def migrate_sqlite_connection(conn: sqlite3.Connection) -> dict[str, Any]:
    """Run idempotent ALTER TABLE migrations on an open sqlite3 connection."""
    cursor = conn.cursor()
    added_columns: dict[str, list[str]] = {}
    nulls_backfilled: dict[str, int] = {}
    skipped_tables: list[str] = []

    try:
        cursor.execute("PRAGMA foreign_keys = ON;")
        for table_name, columns in MIGRATION_COLUMNS.items():
            if not _table_exists(cursor, table_name):
                skipped_tables.append(table_name)
                continue

            existing = _get_existing_columns(cursor, table_name)
            added_for_table: list[str] = []

            for col_name, col_def in columns:
                if col_name not in existing:
                    cursor.execute(
                        f'ALTER TABLE "{table_name}" ADD COLUMN "{col_name}" {col_def}'
                    )
                    added_for_table.append(col_name)

                # Defensive backfill if any legacy row contains NULL
                cursor.execute(
                    f'UPDATE "{table_name}" SET "{col_name}" = 0 WHERE "{col_name}" IS NULL'
                )
                if cursor.rowcount and cursor.rowcount > 0:
                    nulls_backfilled[f"{table_name}.{col_name}"] = int(cursor.rowcount)

            added_columns[table_name] = added_for_table

        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()

    return {
        "added_columns": added_columns,
        "nulls_backfilled": nulls_backfilled,
        "skipped_tables": skipped_tables,
    }


def migrate_sqlite_database(db_path: str | Path) -> dict[str, Any]:
    """Open an existing SQLite database file and apply pending column migrations."""
    path = Path(db_path).expanduser().resolve()
    if not path.exists():
        return {
            "database_path": str(path),
            "exists": False,
            "added_columns": {},
            "nulls_backfilled": {},
            "skipped_tables": list(MIGRATION_COLUMNS.keys()),
        }

    conn = sqlite3.connect(str(path))
    try:
        result = migrate_sqlite_connection(conn)
        result["database_path"] = str(path)
        result["exists"] = True
        return result
    finally:
        conn.close()


def migrate_sqlalchemy_engine(engine: Any) -> dict[str, Any]:
    """Run idempotent migrations against a SQLAlchemy Engine (SQLite only)."""
    if getattr(getattr(engine, "dialect", None), "name", None) != "sqlite":
        return {"skipped_non_sqlite": True, "added_columns": {}, "nulls_backfilled": {}}

    raw_conn = engine.raw_connection()
    try:
        dbapi_conn = getattr(raw_conn, "driver_connection", None) or getattr(
            raw_conn, "connection", raw_conn
        )
        return migrate_sqlite_connection(dbapi_conn)
    finally:
        raw_conn.close()


def _resolve_default_db_path() -> Path:
    raw = os.getenv("DATABASE_URL", "").strip()
    if raw.startswith("sqlite:///"):
        sqlite_part = raw[len("sqlite:///") :]
        if sqlite_part and sqlite_part != ":memory:":
            candidate = Path(sqlite_part).expanduser()
            if candidate.is_absolute():
                return candidate.resolve()
            # Match Flask-SQLAlchemy 3.x: relative SQLite URIs live in backend/instance/
            return (BASE_DIR / "instance" / candidate).resolve()
    return (BASE_DIR / "instance" / "tax_assistant.db").resolve()


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Safely migrate an existing Tax Saving Assistant SQLite database."
    )
    parser.add_argument(
        "--db",
        type=str,
        default=None,
        help="Path to the SQLite database file (defaults to DATABASE_URL or backend/instance/tax_assistant.db).",
    )
    args = parser.parse_args()

    target = Path(args.db) if args.db else _resolve_default_db_path()
    summary = migrate_sqlite_database(target)

    print(f"Target database: {summary['database_path']}")
    if not summary.get("exists"):
        print("Database file does not exist yet; fresh schema.sql / init_db.py will include all columns.")
        return 0

    total_added = sum(len(cols) for cols in summary["added_columns"].values())
    if total_added == 0:
        print("Migration up to date: no columns needed to be added.")
    else:
        for table, cols in summary["added_columns"].items():
            if cols:
                print(f"  {table}: added {', '.join(cols)}")

    if summary["nulls_backfilled"]:
        print(f"  Backfilled NULL values to 0: {summary['nulls_backfilled']}")
    if summary["skipped_tables"]:
        print(f"  Skipped missing tables: {', '.join(summary['skipped_tables'])}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
