"""Step 6 deployment preparation, .gitignore, config validation, and requirements tests.

Pure standard-library unittest suite (runs even when optional third-party packages are absent).
"""

from __future__ import annotations

import ast
import importlib.util
import os
import re
import sys
import types
import unittest
from pathlib import Path
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = REPO_ROOT / "backend"


def _load_config_module():
    """Load backend/app/config.py cleanly with a lightweight python-dotenv stub if needed."""
    stub_added = False
    if "dotenv" not in sys.modules:
        try:
            import dotenv  # noqa: F401
        except ModuleNotFoundError:
            dotenv_stub = types.ModuleType("dotenv")
            dotenv_stub.load_dotenv = lambda *args, **kwargs: False
            sys.modules["dotenv"] = dotenv_stub
            stub_added = True
    try:
        spec = importlib.util.spec_from_file_location(
            "backend_config_test_mod", BACKEND_DIR / "app" / "config.py"
        )
        assert spec and spec.loader
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod
    finally:
        if stub_added:
            sys.modules.pop("dotenv", None)


def _load_migrate_module():
    spec = importlib.util.spec_from_file_location(
        "backend_migrate_test_mod", BACKEND_DIR / "migrate_db.py"
    )
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestGitignoreCoverage(unittest.TestCase):
    def setUp(self) -> None:
        self.lines = {
            line.strip()
            for line in (REPO_ROOT / ".gitignore").read_text(encoding="utf-8").splitlines()
            if line.strip() and not line.strip().startswith("#")
        }

    def test_excludes_secrets_dbs_venvs_and_caches(self) -> None:
        expected = {
            ".env",
            "backend/.env",
            "!.env.example",
            "!backend/.env.example",
            "*.pem",
            "*.key",
            ".venv/",
            "venv/",
            "__pycache__/",
            "*.py[cod]",
            "instance/",
            "backend/instance/",
            "*.db",
            "*.db-wal",
            "*.db-shm",
            "*.sqlite",
            "*.sqlite3",
        }
        missing = sorted(expected - self.lines)
        self.assertEqual(missing, [], f"Missing .gitignore entries: {missing}")


class TestProductionConfigValidation(unittest.TestCase):
    def setUp(self) -> None:
        self.cfg_mod = _load_config_module()

    def test_dev_and_testing_allow_unset_keys(self) -> None:
        with mock.patch.dict(os.environ, {}, clear=True):
            self.cfg_mod.validate_production_config({"ENV": "development", "TESTING": False})
            self.cfg_mod.validate_production_config({"ENV": "production", "TESTING": True})

    def test_production_rejects_missing_secrets_and_origins(self) -> None:
        with mock.patch.dict(os.environ, {"FLASK_ENV": "production"}, clear=True):
            with self.assertRaises(RuntimeError) as ctx:
                self.cfg_mod.validate_production_config({"ENV": "production", "TESTING": False})
            msg = str(ctx.exception)
            self.assertIn("SECRET_KEY", msg)
            self.assertIn("JWT_SECRET_KEY", msg)
            self.assertIn("CORS_ALLOWED_ORIGINS", msg)

    def test_production_rejects_wildcard_cors(self) -> None:
        env = {
            "FLASK_ENV": "production",
            "SECRET_KEY": "a" * 32,
            "JWT_SECRET_KEY": "b" * 32,
            "CORS_ALLOWED_ORIGINS": "https://app.example.com,*",
        }
        with mock.patch.dict(os.environ, env, clear=True):
            with self.assertRaises(RuntimeError) as ctx:
                self.cfg_mod.validate_production_config({"ENV": "production", "TESTING": False})
            self.assertIn("wildcard", str(ctx.exception).lower())

    def test_production_accepts_strong_keys_and_explicit_origins(self) -> None:
        env = {
            "FLASK_ENV": "production",
            "SECRET_KEY": "a" * 64,
            "JWT_SECRET_KEY": "b" * 64,
            "CORS_ALLOWED_ORIGINS": "https://tax.example.com",
        }
        with mock.patch.dict(os.environ, env, clear=True):
            self.cfg_mod.validate_production_config({"ENV": "production", "TESTING": False})

    def test_parse_int_env_gives_clear_error(self) -> None:
        with mock.patch.dict(os.environ, {"ACCESS_TOKEN_EXPIRES_MINUTES": "abc"}, clear=True):
            with self.assertRaises(ValueError) as ctx:
                self.cfg_mod._parse_int_env("ACCESS_TOKEN_EXPIRES_MINUTES", 30)
            self.assertIn("ACCESS_TOKEN_EXPIRES_MINUTES", str(ctx.exception))

        with mock.patch.dict(os.environ, {"REFRESH_TOKEN_EXPIRES_DAYS": "0"}, clear=True):
            with self.assertRaises(ValueError) as ctx:
                self.cfg_mod._parse_int_env("REFRESH_TOKEN_EXPIRES_DAYS", 7)
            self.assertIn("REFRESH_TOKEN_EXPIRES_DAYS", str(ctx.exception))


class TestMigrateDbPathResolution(unittest.TestCase):
    def setUp(self) -> None:
        self.migrate_mod = _load_migrate_module()

    def test_relative_sqlite_url_resolves_to_instance_dir(self) -> None:
        with mock.patch.dict(os.environ, {"DATABASE_URL": "sqlite:///tax_assistant.db"}, clear=True):
            resolved = self.migrate_mod._resolve_default_db_path()
            self.assertEqual(
                resolved, (BACKEND_DIR / "instance" / "tax_assistant.db").resolve()
            )

    def test_absolute_sqlite_url_resolves_directly(self) -> None:
        with mock.patch.dict(os.environ, {"DATABASE_URL": "sqlite:////tmp/custom_tax.db"}, clear=True):
            resolved = self.migrate_mod._resolve_default_db_path()
            self.assertEqual(resolved, Path("/tmp/custom_tax.db").resolve())


class TestRequirementsCoverage(unittest.TestCase):
    def test_all_third_party_imports_declared_in_requirements(self) -> None:
        req_text = (BACKEND_DIR / "requirements.txt").read_text(encoding="utf-8")
        declared = {
            re.split(r"[=<>!~]", line.strip())[0].lower().replace("_", "-")
            for line in req_text.splitlines()
            if line.strip() and not line.strip().startswith("#")
        }
        import_to_pkg = {
            "flask": "flask",
            "flask_sqlalchemy": "flask-sqlalchemy",
            "sqlalchemy": "sqlalchemy",
            "flask_cors": "flask-cors",
            "flask_jwt_extended": "flask-jwt-extended",
            "dotenv": "python-dotenv",
            "werkzeug": "werkzeug",
            "google": "google-genai",
            "reportlab": "reportlab",
        }
        stdlib = set(sys.stdlib_module_names) | {"__future__", "app", "migrate_db"}

        missing: set[str] = set()
        for py_file in (BACKEND_DIR / "app").rglob("*.py"):
            tree = ast.parse(py_file.read_text(encoding="utf-8"), filename=str(py_file))
            for node in ast.walk(tree):
                top = None
                if isinstance(node, ast.Import):
                    for alias in node.names:
                        top = alias.name.split(".")[0]
                        if top not in stdlib:
                            pkg = import_to_pkg.get(top.lower(), top.lower().replace("_", "-"))
                            if pkg not in declared:
                                missing.add(pkg)
                elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
                    top = node.module.split(".")[0]
                    if top not in stdlib:
                        pkg = import_to_pkg.get(top.lower(), top.lower().replace("_", "-"))
                        if pkg not in declared:
                            missing.add(pkg)

        self.assertEqual(sorted(missing), [], f"Missing from requirements.txt: {sorted(missing)}")


if __name__ == "__main__":
    unittest.main()
