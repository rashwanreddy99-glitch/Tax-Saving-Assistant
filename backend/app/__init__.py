"""Flask application factory for Tax Saving Assistant."""

from __future__ import annotations

from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy import event
from werkzeug.exceptions import HTTPException

from app.config import Config, validate_production_config
from app.extensions import db, jwt
from app.schemas import ValidationError


def _configure_sqlite_pragmas(app: Flask) -> None:
    """Enable foreign-key enforcement and WAL journaling on SQLite connections."""
    with app.app_context():
        if db.engine.dialect.name != "sqlite":
            return

        @event.listens_for(db.engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys = ON;")
            cursor.execute("PRAGMA journal_mode = WAL;")
            cursor.close()


def _register_jwt_callbacks() -> None:
    from app.models import TokenBlocklist

    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(_jwt_header, jwt_payload) -> bool:
        jti = jwt_payload.get("jti")
        if not jti:
            return True
        return db.session.query(TokenBlocklist.id).filter_by(jti=jti).first() is not None

    @jwt.expired_token_loader
    def expired_token_callback(_jwt_header, _jwt_payload):
        return jsonify({"error": "Your session has expired. Please sign in again."}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(_reason):
        return jsonify({"error": "Invalid authentication token."}), 401

    @jwt.unauthorized_loader
    def missing_token_callback(_reason):
        return jsonify({"error": "Authentication is required for this action."}), 401

    @jwt.revoked_token_loader
    def revoked_token_callback(_jwt_header, _jwt_payload):
        return jsonify({"error": "This session has been signed out. Please sign in again."}), 401


def _register_error_handlers(app: Flask) -> None:
    @app.errorhandler(ValidationError)
    def handle_validation_error(exc: ValidationError):
        payload: dict = {"error": exc.message}
        if exc.field_errors:
            payload["fieldErrors"] = exc.field_errors
        return jsonify(payload), 400

    @app.errorhandler(400)
    def handle_bad_request(_exc):
        return jsonify({"error": "Malformed or invalid request payload."}), 400

    @app.errorhandler(401)
    def handle_unauthorized(_exc):
        return jsonify({"error": "Authentication required."}), 401

    @app.errorhandler(403)
    def handle_forbidden(_exc):
        return jsonify({"error": "You do not have permission to access this resource."}), 403

    @app.errorhandler(404)
    def handle_not_found(_exc):
        return jsonify({"error": "Requested resource was not found."}), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(_exc):
        return jsonify({"error": "HTTP method is not allowed for this endpoint."}), 405

    @app.errorhandler(413)
    def handle_payload_too_large(_exc):
        return jsonify({"error": "Request payload exceeds the maximum allowed size."}), 413

    @app.errorhandler(HTTPException)
    def handle_http_exception(exc: HTTPException):
        return jsonify({"error": exc.description or "Request failed."}), exc.code or 500

    @app.errorhandler(Exception)
    def handle_unexpected_error(exc: Exception):
        app.logger.exception("Unhandled backend exception: %s", exc)
        db.session.rollback()
        return jsonify({"error": "An unexpected server error occurred. Please try again."}), 500


def _register_blueprints(app: Flask) -> None:
    from app.routes.advisor import advisor_bp
    from app.routes.auth import auth_bp
    from app.routes.financials import financials_bp
    from app.routes.health import health_bp
    from app.routes.profile import profile_bp
    from app.routes.recommendations import recommendations_bp
    from app.routes.reports import reports_bp
    from app.routes.tax import tax_bp

    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(profile_bp)
    app.register_blueprint(financials_bp)
    app.register_blueprint(tax_bp)
    app.register_blueprint(recommendations_bp)
    app.register_blueprint(advisor_bp)
    app.register_blueprint(reports_bp)


def create_app(config_object: type[Config] | None = None) -> Flask:
    """Create and configure a Flask application instance."""
    app = Flask(__name__)
    app.config.from_object(config_object or Config)

    validate_production_config(app.config)

    if app.config.get("ENV") != "production" and not app.config.get("TESTING"):
        import os

        raw_origins = os.getenv("CORS_ALLOWED_ORIGINS", "")
        if "*" in [item.strip() for item in raw_origins.split(",") if item.strip()]:
            app.logger.warning(
                "Wildcard '*' was removed from CORS_ALLOWED_ORIGINS because credentials are enabled."
            )

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ALLOWED_ORIGINS"]}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        expose_headers=["Content-Disposition"],
    )

    db.init_app(app)
    jwt.init_app(app)

    # Import models so SQLAlchemy metadata registers all tables before create_all
    from app import models  # noqa: F401

    _configure_sqlite_pragmas(app)
    _register_jwt_callbacks()
    _register_error_handlers(app)
    _register_blueprints(app)

    with app.app_context():
        db.create_all()
        try:
            from migrate_db import migrate_sqlalchemy_engine
        except ModuleNotFoundError:
            import sys
            from pathlib import Path

            backend_root = str(Path(__file__).resolve().parent.parent)
            if backend_root not in sys.path:
                sys.path.insert(0, backend_root)
            from migrate_db import migrate_sqlalchemy_engine

        migrate_sqlalchemy_engine(db.engine)

    return app
