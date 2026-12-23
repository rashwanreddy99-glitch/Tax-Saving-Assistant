"""AI Recommendations CRUD endpoints scoped to the authenticated user."""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.extensions import db
from app.models import AIRecommendation, TaxCalculation
from app.schemas import validate_financial_year, validate_recommendation

recommendations_bp = Blueprint("recommendations", __name__, url_prefix="/api/recommendations")


@recommendations_bp.get("")
@jwt_required()
def list_recommendations():
    user_id = get_jwt_identity()
    query = AIRecommendation.query.filter_by(user_id=user_id)

    fy = request.args.get("financialYear")
    if fy:
        query = query.filter_by(financial_year=validate_financial_year(fy))

    calc_id = request.args.get("calculationId")
    if calc_id:
        query = query.filter_by(calculation_id=calc_id)

    items = query.order_by(AIRecommendation.created_at.desc()).all()
    return jsonify([item.to_dict() for item in items])


@recommendations_bp.post("")
@jwt_required()
def create_recommendation():
    user_id = get_jwt_identity()
    data = validate_recommendation(request.get_json(silent=True) or {})

    calc_id = data.get("calculationId")
    if calc_id:
        owned = TaxCalculation.query.filter_by(id=calc_id, user_id=user_id).first()
        if not owned:
            return jsonify({"error": "Referenced calculation not found."}), 404

    rec = AIRecommendation(
        user_id=user_id,
        calculation_id=calc_id,
        financial_year=data["financialYear"],
        category=data["category"],
        title=data["title"],
        description=data["description"],
        estimated_savings=data["estimatedSavings"],
        is_applied=bool(data.get("isApplied", False)),
    )
    db.session.add(rec)
    db.session.commit()
    return jsonify(rec.to_dict()), 201


@recommendations_bp.patch("/<string:rec_id>")
@jwt_required()
def update_recommendation(rec_id: str):
    rec = AIRecommendation.query.filter_by(id=rec_id, user_id=get_jwt_identity()).first()
    if not rec:
        return jsonify({"error": "Recommendation not found."}), 404

    data = validate_recommendation(request.get_json(silent=True) or {}, partial=True)
    if "title" in data:
        rec.title = data["title"]
    if "description" in data:
        rec.description = data["description"]
    if "category" in data:
        rec.category = data["category"]
    if "financialYear" in data:
        rec.financial_year = data["financialYear"]
    if "estimatedSavings" in data:
        rec.estimated_savings = data["estimatedSavings"]
    if "isApplied" in data:
        rec.is_applied = data["isApplied"]

    db.session.commit()
    return jsonify(rec.to_dict())


@recommendations_bp.delete("/<string:rec_id>")
@jwt_required()
def delete_recommendation(rec_id: str):
    rec = AIRecommendation.query.filter_by(id=rec_id, user_id=get_jwt_identity()).first()
    if not rec:
        return jsonify({"error": "Recommendation not found."}), 404
    db.session.delete(rec)
    db.session.commit()
    return jsonify({"ok": True, "deletedId": rec_id})
