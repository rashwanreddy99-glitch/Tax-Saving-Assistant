"""User profile CRUD endpoints (GET/PUT /api/profile)."""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.extensions import db
from app.models import User, UserProfile
from app.schemas import validate_profile_update

profile_bp = Blueprint("profile", __name__, url_prefix="/api/profile")


@profile_bp.get("")
@jwt_required()
def get_profile():
    user = db.session.get(User, get_jwt_identity())
    if not user or not user.is_active:
        return jsonify({"error": "Account not found."}), 404
    return jsonify(user.to_profile_dict())


@profile_bp.put("")
@jwt_required()
def update_profile():
    user = db.session.get(User, get_jwt_identity())
    if not user or not user.is_active:
        return jsonify({"error": "Account not found."}), 404

    payload = validate_profile_update(request.get_json(silent=True) or {})

    # Check email uniqueness if changed
    new_email = payload["email"]
    if new_email and new_email != user.email:
        if User.query.filter(User.email == new_email, User.id != user.id).first():
            return jsonify({"error": "That email address is already registered to another account."}), 409
        user.email = new_email

    # Check username uniqueness if changed
    new_username = payload["username"] or None
    if new_username != user.username:
        if new_username and User.query.filter(
            User.username == new_username, User.id != user.id
        ).first():
            return jsonify({"error": "That username is already taken."}), 409
        user.username = new_username

    prof = user.profile
    if not prof:
        prof = UserProfile(user_id=user.id, full_name=payload["fullName"])
        db.session.add(prof)

    prof.full_name = payload["fullName"]
    prof.phone = payload["phone"]
    prof.date_of_birth = payload["dateOfBirth"]
    prof.gender = payload["gender"]
    prof.address = payload["address"]
    prof.city = payload["city"]
    prof.bio = payload["bio"]
    prof.avatar_url = payload["avatarUrl"]
    prof.pan_masked = payload["panMasked"]
    prof.age_category = payload["ageCategory"]
    prof.employment_type = payload["employmentType"]
    prof.default_financial_year = payload["financialYear"]
    prof.is_demo_data = payload["isDemoData"]

    db.session.commit()
    return jsonify(user.to_profile_dict())
