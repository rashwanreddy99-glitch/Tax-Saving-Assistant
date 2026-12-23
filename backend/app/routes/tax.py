"""Tax calculation and saved calculations CRUD endpoints."""

from __future__ import annotations

import json

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.extensions import db
from app.models import AIRecommendation, TaxCalculation, new_id, utc_now_iso
from app.schemas import (
    validate_age_category,
    validate_deductions,
    validate_financial_year,
    validate_income,
)
from app.services.tax_engine import calculate_tax, generate_structured_recommendations

tax_bp = Blueprint("tax", __name__, url_prefix="/api")


@tax_bp.post("/tax/calculate")
@jwt_required(optional=True)
def run_calculation():
    body = request.get_json(silent=True) or {}
    fy = validate_financial_year(body.get("financialYear", "2025-26"))
    age_category = validate_age_category(body.get("ageCategory", "under60"))
    income = validate_income(body.get("income", {}))
    deductions = validate_deductions(body.get("deductions", {}), salary=income["salary"])

    result = calculate_tax(fy, age_category, income, deductions)
    return jsonify(result)


@tax_bp.get("/calculations")
@jwt_required()
def list_calculations():
    user_id = get_jwt_identity()
    fy = request.args.get("financialYear")
    try:
        raw_limit = request.args.get("limit")
        raw_offset = request.args.get("offset")
        limit = min(max(int(raw_limit) if raw_limit not in (None, "") else 20, 1), 100)
        offset = max(int(raw_offset) if raw_offset not in (None, "") else 0, 0)
    except ValueError:
        return jsonify({"error": "Query parameters 'limit' and 'offset' must be valid integers."}), 400

    query = TaxCalculation.query.filter_by(user_id=user_id)
    if fy:
        query = query.filter_by(financial_year=validate_financial_year(fy))

    items = (
        query.order_by(TaxCalculation.saved_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return jsonify([item.to_dict() for item in items])


@tax_bp.get("/calculations/<string:calc_id>")
@jwt_required()
def get_calculation(calc_id: str):
    item = TaxCalculation.query.filter_by(id=calc_id, user_id=get_jwt_identity()).first()
    if not item:
        return jsonify({"error": "Saved calculation not found."}), 404
    return jsonify(item.to_dict())


@tax_bp.post("/calculations")
@jwt_required()
def save_calculation():
    """Persist a verified calculation snapshot. Never trusts client-computed tax totals."""
    user_id = get_jwt_identity()
    body = request.get_json(silent=True) or {}
    raw_result = body.get("result") if isinstance(body.get("result"), dict) else body

    fy = validate_financial_year(raw_result.get("financialYear", "2025-26"))
    age_category = validate_age_category(raw_result.get("ageCategory", "under60"))
    income = validate_income(raw_result.get("income", {}))
    deductions = validate_deductions(raw_result.get("deductions", {}), salary=income["salary"])

    # Always recompute authoritatively on the server
    verified = calculate_tax(fy, age_category, income, deductions)
    label = str(body.get("label") or f"FY {fy} Scenario").strip()[:140]

    candidate_id = str(body.get("id") or "").strip()
    if candidate_id and not TaxCalculation.query.filter_by(id=candidate_id).first():
        record_id = candidate_id[:64]
    else:
        record_id = new_id("calc-")

    calc = TaxCalculation(
        id=record_id,
        user_id=user_id,
        label=label,
        financial_year=verified["financialYear"],
        assessment_year=verified["assessmentYear"],
        age_category=verified["ageCategory"],
        gross_income=float(verified["newRegime"]["grossTotalIncome"]),
        old_regime_tax=float(verified["oldRegime"]["totalTaxPayable"]),
        new_regime_tax=float(verified["newRegime"]["totalTaxPayable"]),
        recommended_regime=verified["recommendation"]["recommendedRegime"],
        tax_difference=float(verified["recommendation"]["taxDifference"]),
        payload_json=json.dumps(verified),
        saved_at=utc_now_iso(),
    )
    db.session.add(calc)
    db.session.flush()

    # Automatically derive structured recommendations linked to this verified snapshot
    if body.get("generateRecommendations", True):
        for rec_data in generate_structured_recommendations(verified):
            db.session.add(
                AIRecommendation(
                    user_id=user_id,
                    calculation_id=calc.id,
                    financial_year=rec_data["financialYear"],
                    category=rec_data["category"],
                    title=rec_data["title"],
                    description=rec_data["description"],
                    estimated_savings=rec_data["estimatedSavings"],
                )
            )

    db.session.commit()
    return jsonify(calc.to_dict()), 201


@tax_bp.delete("/calculations/<string:calc_id>")
@jwt_required()
def delete_calculation(calc_id: str):
    item = TaxCalculation.query.filter_by(id=calc_id, user_id=get_jwt_identity()).first()
    if not item:
        return jsonify({"error": "Saved calculation not found."}), 404
    db.session.delete(item)
    db.session.commit()
    return jsonify({"ok": True, "deletedId": calc_id})
