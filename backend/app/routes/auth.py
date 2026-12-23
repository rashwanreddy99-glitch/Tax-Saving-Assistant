"""Authentication endpoints powered by Flask-JWT-Extended and scrypt password hashing."""

from __future__ import annotations

from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
)
from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import db
from app.models import (
    DeductionEntry,
    IncomeEntry,
    TokenBlocklist,
    User,
    UserProfile,
    utc_now_iso,
)
from app.schemas import (
    validate_login,
    validate_password_change,
    validate_register,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _revoke_token(jti: str, token_type: str, user_id: str, exp_timestamp: int | float) -> None:
    if TokenBlocklist.query.filter_by(jti=jti).first():
        return
    expires_iso = (
        datetime.fromtimestamp(exp_timestamp, tz=timezone.utc).isoformat().replace("+00:00", "Z")
    )
    db.session.add(
        TokenBlocklist(
            jti=jti,
            token_type=token_type,
            user_id=user_id,
            expires_at=expires_iso,
        )
    )


def _seed_demo_records(user_id: str) -> None:
    """Seed editable clearly flagged FY 2025-26 sample figures when requested on registration."""
    db.session.add(
        IncomeEntry(
            user_id=user_id,
            financial_year="2025-26",
            salary=1_450_000,
            house_property=0,
            business=0,
            capital_gains=85_000,
            interest_income=42_000,
            other_income=25_000,
        )
    )
    db.session.add(
        DeductionEntry(
            user_id=user_id,
            financial_year="2025-26",
            section_80c=120_000,
            section_80d=25_000,
            section_80ccd1b=50_000,
            section_80e=0,
            section_80g=15_000,
            hra_exemption=180_000,
            home_loan_interest=145_000,
            other_deductions=10_000,
        )
    )


@auth_bp.post("/register")
def register():
    payload = validate_register(request.get_json(silent=True) or {})

    if User.query.filter_by(email=payload["email"]).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    if payload["username"] and User.query.filter_by(username=payload["username"]).first():
        return jsonify({"error": "That username is already taken."}), 409

    user = User(
        email=payload["email"],
        username=payload["username"],
        password_hash=generate_password_hash(payload["password"], method="scrypt"),
        password_updated_at=utc_now_iso(),
    )
    db.session.add(user)
    db.session.flush()

    profile = UserProfile(
        user_id=user.id,
        full_name=payload["fullName"],
        default_financial_year="2025-26",
        is_demo_data=payload["loadDemo"],
    )
    db.session.add(profile)

    if payload["loadDemo"]:
        _seed_demo_records(user.id)

    db.session.commit()

    access_token = create_access_token(identity=user.id)
    refresh_token = create_refresh_token(identity=user.id)
    return (
        jsonify(
            {
                "accessToken": access_token,
                "refreshToken": refresh_token,
                "user": user.to_profile_dict(),
            }
        ),
        201,
    )


@auth_bp.post("/login")
def login():
    payload = validate_login(request.get_json(silent=True) or {})
    user = User.query.filter_by(email=payload["email"]).first()

    if not user or not user.is_active or not check_password_hash(user.password_hash, payload["password"]):
        return jsonify({"error": "Invalid email or password."}), 401

    access_token = create_access_token(identity=user.id)
    refresh_token = create_refresh_token(identity=user.id)
    return jsonify(
        {
            "accessToken": access_token,
            "refreshToken": refresh_token,
            "user": user.to_profile_dict(),
        }
    )


@auth_bp.post("/refresh")
@jwt_required(refresh=True)
def refresh():
    user_id = get_jwt_identity()
    jwt_data = get_jwt()
    user = db.session.get(User, user_id)
    if not user or not user.is_active:
        return jsonify({"error": "Account not found or inactive."}), 401

    # Rotate refresh token by revoking the old one
    _revoke_token(jwt_data["jti"], "refresh", user_id, jwt_data["exp"])
    db.session.commit()

    return jsonify(
        {
            "accessToken": create_access_token(identity=user_id),
            "refreshToken": create_refresh_token(identity=user_id),
        }
    )


@auth_bp.post("/logout")
@jwt_required()
def logout():
    user_id = get_jwt_identity()
    jwt_data = get_jwt()
    _revoke_token(jwt_data["jti"], jwt_data.get("type", "access"), user_id, jwt_data["exp"])

    body = request.get_json(silent=True) or {}
    raw_refresh = str(body.get("refreshToken", "")).strip() if isinstance(body, dict) else ""
    if raw_refresh:
        try:
            refresh_data = decode_token(raw_refresh)
            if (
                refresh_data.get("type") == "refresh"
                and refresh_data.get("sub") == user_id
                and refresh_data.get("jti")
                and refresh_data.get("exp")
            ):
                _revoke_token(refresh_data["jti"], "refresh", user_id, refresh_data["exp"])
        except Exception:
            # Ignore malformed or already-expired refresh token during logout
            pass

    db.session.commit()
    return jsonify({"ok": True})


@auth_bp.get("/me")
@jwt_required()
def me():
    user = db.session.get(User, get_jwt_identity())
    if not user or not user.is_active:
        return jsonify({"error": "Account not found."}), 404
    return jsonify(user.to_profile_dict())


@auth_bp.post("/change-password")
@jwt_required()
def change_password():
    user = db.session.get(User, get_jwt_identity())
    if not user or not user.is_active:
        return jsonify({"error": "Account not found."}), 404

    payload = validate_password_change(request.get_json(silent=True) or {})
    if not check_password_hash(user.password_hash, payload["currentPassword"]):
        return (
            jsonify(
                {
                    "error": "Current password is incorrect.",
                    "fieldErrors": {"currentPassword": "Current password is incorrect."},
                }
            ),
            401,
        )

    user.password_hash = generate_password_hash(payload["newPassword"], method="scrypt")
    user.password_updated_at = utc_now_iso()
    db.session.commit()
    return jsonify({"ok": True, "passwordUpdatedAt": user.password_updated_at})
