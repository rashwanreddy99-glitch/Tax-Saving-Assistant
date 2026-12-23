"""Environment-driven Flask application configuration."""

from __future__ import annotations

import os
import secrets
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _parse_int_env(name: str, default: int, *, minimum: int = 1) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError(f"Environment variable {name} must be a valid integer.") from exc
    if value < minimum:
        raise ValueError(f"Environment variable {name} must be at least {minimum}.")
    return value


def _parse_origins(raw: str | None) -> list[str]:
    if not raw or not raw.strip():
        return [
            "http://localhost:3000",
            "http://localhost:5173",
            "http://127.0.0.1:3000",
            "http://127.0.0.1:5173",
        ]
    origins: list[str] = []
    for entry in raw.split(","):
        cleaned = entry.strip().rstrip("/")
        if cleaned and cleaned != "*":
            origins.append(cleaned)
    return origins


def _resolve_database_uri() -> str:
    raw = os.getenv("DATABASE_URL", "").strip()
    if raw:
        return raw
    instance_dir = BASE_DIR / "instance"
    instance_dir.mkdir(parents=True, exist_ok=True)
    return f"sqlite:///{instance_dir / 'tax_assistant.db'}"


def validate_production_config(app_config: dict | None = None) -> None:
    """Fail fast in production when required secrets or CORS origins are unsafe or missing."""
    cfg = app_config or {}
    env = str(cfg.get("ENV", os.getenv("FLASK_ENV", "development"))).strip().lower()
    testing = bool(cfg.get("TESTING", False))
    if env != "production" or testing:
        return

    issues: list[str] = []

    secret_key = os.getenv("SECRET_KEY", "").strip()
    if len(secret_key) < 32:
        issues.append("SECRET_KEY must be set in the environment and be at least 32 characters long.")

    jwt_secret_key = os.getenv("JWT_SECRET_KEY", "").strip()
    if len(jwt_secret_key) < 32:
        issues.append("JWT_SECRET_KEY must be set in the environment and be at least 32 characters long.")

    raw_origins = os.getenv("CORS_ALLOWED_ORIGINS", "").strip()
    if not raw_origins:
        issues.append("CORS_ALLOWED_ORIGINS must be explicitly set to your frontend origin(s).")
    elif "*" in [item.strip() for item in raw_origins.split(",")]:
        issues.append("CORS_ALLOWED_ORIGINS cannot contain wildcard '*' when credentials are enabled.")
    elif not _parse_origins(raw_origins):
        issues.append("CORS_ALLOWED_ORIGINS must contain at least one valid origin URL.")

    if issues:
        bullet_list = "\n  - ".join(issues)
        raise RuntimeError(f"Invalid production configuration:\n  - {bullet_list}")


class Config:
    """Default configuration loaded from environment variables."""

    ENV: str = os.getenv("FLASK_ENV", "development").strip().lower()
    DEBUG: bool = ENV == "development"
    TESTING: bool = False

    # Use ephemeral in-memory random keys only in local development/testing when env vars are unset.
    # In production, validate_production_config() requires strong explicit keys.
    SECRET_KEY: str = os.getenv("SECRET_KEY", "").strip() or secrets.token_hex(32)
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "").strip() or secrets.token_hex(32)

    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        minutes=_parse_int_env("ACCESS_TOKEN_EXPIRES_MINUTES", 30)
    )
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(
        days=_parse_int_env("REFRESH_TOKEN_EXPIRES_DAYS", 7)
    )
    JWT_TOKEN_LOCATION = ["headers"]
    JWT_HEADER_NAME = "Authorization"
    JWT_HEADER_TYPE = "Bearer"

    SQLALCHEMY_DATABASE_URI: str = _resolve_database_uri()
    SQLALCHEMY_TRACK_MODIFICATIONS: bool = False

    CORS_ALLOWED_ORIGINS: list[str] = _parse_origins(os.getenv("CORS_ALLOWED_ORIGINS"))

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    MAX_CONTENT_LENGTH: int = _parse_int_env("MAX_CONTENT_LENGTH", 2 * 1024 * 1024)
    JSON_SORT_KEYS: bool = False

