"""PDF report generation and export history endpoints."""

from __future__ import annotations

import json

from flask import Blueprint, Response, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.extensions import db
from app.models import ReportExport, TaxCalculation, User
from app.schemas import (
    validate_age_category,
    validate_deductions,
    validate_financial_year,
    validate_income,
)
from app.services.pdf_service import build_tax_report_pdf, make_safe_filename
from app.services.tax_engine import calculate_tax

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


@reports_bp.get("")
@jwt_required()
def list_reports():
    items = (
        ReportExport.query.filter_by(user_id=get_jwt_identity())
        .order_by(ReportExport.created_at.desc())
        .all()
    )
    return jsonify([item.to_dict() for item in items])


@reports_bp.post("/export-pdf")
@jwt_required(optional=True)
def export_pdf():
    body = request.get_json(silent=True) or {}
    user_id = get_jwt_identity()

    profile = body.get("profile") if isinstance(body.get("profile"), dict) else {}
    raw_result = body.get("result") if isinstance(body.get("result"), dict) else {}
    calc_id = body.get("calculationId")

    verified = None
    verified_calc_id = None

    if calc_id:
        if not user_id:
            return jsonify({"error": "Authentication required to export saved calculations."}), 401
        owned = TaxCalculation.query.filter_by(id=str(calc_id), user_id=user_id).first()
        if not owned:
            return jsonify({"error": "Saved calculation not found."}), 404
        verified = json.loads(owned.payload_json)
        verified_calc_id = owned.id
        user = db.session.get(User, user_id)
        if user:
            profile = user.to_profile_dict()
    else:
        fy = validate_financial_year(raw_result.get("financialYear", "2025-26"))
        age = validate_age_category(raw_result.get("ageCategory", "under60"))
        income = validate_income(raw_result.get("income", {}))
        deductions = validate_deductions(raw_result.get("deductions", {}), salary=income["salary"])
        verified = calculate_tax(fy, age, income, deductions)

    pdf_bytes = build_tax_report_pdf(profile, verified)
    filename = make_safe_filename(str(profile.get("fullName") or "taxpayer"), verified["financialYear"])

    if user_id:
        db.session.add(
            ReportExport(
                user_id=user_id,
                calculation_id=verified_calc_id,
                financial_year=verified["financialYear"],
                file_name=filename,
            )
        )
        db.session.commit()

    return Response(
        pdf_bytes,
        status=200,
        headers={
            "Content-Type": "application/pdf",
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )
