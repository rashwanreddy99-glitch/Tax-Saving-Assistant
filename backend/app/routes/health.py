"""Health check endpoint matching frontend src/services/api.ts."""

from flask import Blueprint, current_app, jsonify
from sqlalchemy import text

from app.extensions import db

health_bp = Blueprint("health", __name__)


@health_bp.get("/api/health")
def health_check():
    try:
        db.session.execute(text("SELECT 1"))
    except Exception:
        return jsonify({"ok": False, "error": "Database connection unavailable."}), 503

    return jsonify(
        {
            "ok": True,
            "engine": "flask-python-fy2025-26",
            "financialYear": "2025-26",
            "assessmentYear": "2026-27",
            "advisorConfigured": bool(current_app.config.get("GEMINI_API_KEY")),
        }
    )
