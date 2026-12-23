"""Income details and deductions CRUD endpoints scoped by user and financial year."""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.extensions import db
from app.models import DeductionEntry, IncomeEntry, User
from app.schemas import validate_deductions, validate_financial_year, validate_income

financials_bp = Blueprint("financials", __name__, url_prefix="/api")


def _empty_income() -> dict[str, float]:
    return {
        "salary": 0.0,
        "houseProperty": 0.0,
        "business": 0.0,
        "capitalGains": 0.0,
        "interestIncome": 0.0,
        "otherIncome": 0.0,
        "stcg111A": 0.0,
        "ltcg112A": 0.0,
        "ltcg112": 0.0,
        "lottery115BB": 0.0,
        "vda115BBH": 0.0,
    }


def _empty_deductions() -> dict[str, float]:
    return {
        "section80C": 0.0,
        "section80D": 0.0,
        "section80CCD1B": 0.0,
        "section80CCD2": 0.0,
        "section80E": 0.0,
        "section80G": 0.0,
        "hraExemption": 0.0,
        "homeLoanInterest": 0.0,
        "otherDeductions": 0.0,
    }


# ---------- Income Details ----------


@financials_bp.get("/income")
@jwt_required()
def get_income():
    user_id = get_jwt_identity()
    fy = validate_financial_year(request.args.get("financialYear", "2025-26"))
    entry = IncomeEntry.query.filter_by(user_id=user_id, financial_year=fy).first()
    if not entry:
        return jsonify({"financialYear": fy, "income": _empty_income(), "updatedAt": None})
    return jsonify(entry.to_dict())


@financials_bp.put("/income")
@jwt_required()
def upsert_income():
    user_id = get_jwt_identity()
    body = request.get_json(silent=True) or {}
    fy = validate_financial_year(body.get("financialYear", "2025-26"))
    income = validate_income(body.get("income", body))

    entry = IncomeEntry.query.filter_by(user_id=user_id, financial_year=fy).first()
    if not entry:
        entry = IncomeEntry(user_id=user_id, financial_year=fy)
        db.session.add(entry)

    entry.salary = income["salary"]
    entry.house_property = income["houseProperty"]
    entry.business = income["business"]
    entry.capital_gains = income["capitalGains"]
    entry.interest_income = income["interestIncome"]
    entry.other_income = income["otherIncome"]
    entry.stcg_111a = income["stcg111A"]
    entry.ltcg_112a = income["ltcg112A"]
    entry.ltcg_112 = income["ltcg112"]
    entry.lottery_115bb = income["lottery115BB"]
    entry.vda_115bbh = income["vda115BBH"]

    user = db.session.get(User, user_id)
    if user and user.profile:
        user.profile.is_demo_data = False

    db.session.commit()
    return jsonify(entry.to_dict())


@financials_bp.delete("/income")
@jwt_required()
def reset_income():
    user_id = get_jwt_identity()
    fy = validate_financial_year(request.args.get("financialYear", "2025-26"))
    entry = IncomeEntry.query.filter_by(user_id=user_id, financial_year=fy).first()
    if entry:
        db.session.delete(entry)
        db.session.commit()
    return jsonify({"ok": True, "financialYear": fy, "income": _empty_income()})


# ---------- Deductions ----------


@financials_bp.get("/deductions")
@jwt_required()
def get_deductions():
    user_id = get_jwt_identity()
    fy = validate_financial_year(request.args.get("financialYear", "2025-26"))
    entry = DeductionEntry.query.filter_by(user_id=user_id, financial_year=fy).first()
    if not entry:
        return jsonify({"financialYear": fy, "deductions": _empty_deductions(), "updatedAt": None})
    return jsonify(entry.to_dict())


@financials_bp.put("/deductions")
@jwt_required()
def upsert_deductions():
    user_id = get_jwt_identity()
    body = request.get_json(silent=True) or {}
    fy = validate_financial_year(body.get("financialYear", "2025-26"))

    income_entry = IncomeEntry.query.filter_by(user_id=user_id, financial_year=fy).first()
    salary = float(income_entry.salary or 0.0) if income_entry else 0.0
    deductions = validate_deductions(body.get("deductions", body), salary=salary)

    entry = DeductionEntry.query.filter_by(user_id=user_id, financial_year=fy).first()
    if not entry:
        entry = DeductionEntry(user_id=user_id, financial_year=fy)
        db.session.add(entry)

    entry.section_80c = deductions["section80C"]
    entry.section_80d = deductions["section80D"]
    entry.section_80ccd1b = deductions["section80CCD1B"]
    entry.section_80ccd2 = deductions["section80CCD2"]
    entry.section_80e = deductions["section80E"]
    entry.section_80g = deductions["section80G"]
    entry.hra_exemption = deductions["hraExemption"]
    entry.home_loan_interest = deductions["homeLoanInterest"]
    entry.other_deductions = deductions["otherDeductions"]

    user = db.session.get(User, user_id)
    if user and user.profile:
        user.profile.is_demo_data = False

    db.session.commit()
    return jsonify(entry.to_dict())


@financials_bp.delete("/deductions")
@jwt_required()
def reset_deductions():
    user_id = get_jwt_identity()
    fy = validate_financial_year(request.args.get("financialYear", "2025-26"))
    entry = DeductionEntry.query.filter_by(user_id=user_id, financial_year=fy).first()
    if entry:
        db.session.delete(entry)
        db.session.commit()
    return jsonify({"ok": True, "financialYear": fy, "deductions": _empty_deductions()})
