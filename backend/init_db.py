"""Standalone SQLite database initializer for Tax Saving Assistant.

Safe to run repeatedly: creates missing tables and prints the verified schema list.
"""

from __future__ import annotations

from sqlalchemy import inspect

from app import create_app
from app.extensions import db


def init_database() -> None:
    from migrate_db import migrate_sqlalchemy_engine

    app = create_app()
    with app.app_context():
        db.create_all()
        migration_summary = migrate_sqlalchemy_engine(db.engine)
        inspector = inspect(db.engine)
        tables = sorted(inspector.get_table_names())
        print(f"Database URI: {app.config['SQLALCHEMY_DATABASE_URI']}")
        print(f"Initialized {len(tables)} tables:")
        for name in tables:
            print(f"  - {name}")
        added = {k: v for k, v in migration_summary.get("added_columns", {}).items() if v}
        if added:
            print(f"Migrated columns added: {added}")
        else:
            print("Schema migration status: up to date.")


if __name__ == "__main__":
    init_database()
