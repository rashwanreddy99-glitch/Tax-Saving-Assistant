"""SQLAlchemy ORM models for Tax Saving Assistant."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, Index, UniqueConstraint

from app.extensions import db


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def new_id(prefix: str = "") -> str:
    token = str(uuid.uuid4())
    return f"{prefix}{token}" if prefix else token


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.String(64), primary_key=True, default=lambda: new_id("usr-"))
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    username = db.Column(db.String(64), unique=True, nullable=True)
    password_hash = db.Column(db.String(512), nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    password_updated_at = db.Column(db.String(40), nullable=True)
    created_at = db.Column(db.String(40), nullable=False, default=utc_now_iso)
    updated_at = db.Column(db.String(40), nullable=False, default=utc_now_iso, onupdate=utc_now_iso)

    profile = db.relationship(
        "UserProfile",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    income_entries = db.relationship(
        "IncomeEntry", back_populates="user", cascade="all, delete-orphan"
    )
    deduction_entries = db.relationship(
        "DeductionEntry", back_populates="user", cascade="all, delete-orphan"
    )
    calculations = db.relationship(
        "TaxCalculation", back_populates="user", cascade="all, delete-orphan"
    )
    recommendations = db.relationship(
        "AIRecommendation", back_populates="user", cascade="all, delete-orphan"
    )
    threads = db.relationship(
        "ChatThread", back_populates="user", cascade="all, delete-orphan"
    )
    messages = db.relationship(
        "ChatMessage", back_populates="user", cascade="all, delete-orphan"
    )
    reports = db.relationship(
        "ReportExport", back_populates="user", cascade="all, delete-orphan"
    )

    def to_profile_dict(self) -> dict:
        prof = self.profile
        return {
            "fullName": prof.full_name if prof else "",
            "email": self.email,
            "phone": prof.phone if prof else "",
            "username": self.username or "",
            "dateOfBirth": prof.date_of_birth if prof else "",
            "gender": prof.gender if prof else "",
            "address": prof.address if prof else "",
            "city": prof.city if prof else "",
            "bio": prof.bio if prof else "",
            "avatarUrl": prof.avatar_url if prof else "",
            "panMasked": prof.pan_masked if prof else "",
            "ageCategory": prof.age_category if prof else "under60",
            "employmentType": prof.employment_type if prof else "salaried",
            "financialYear": prof.default_financial_year if prof else "2025-26",
            "isDemoData": bool(prof.is_demo_data) if prof else False,
            "passwordUpdatedAt": self.password_updated_at,
        }


class UserProfile(db.Model):
    __tablename__ = "user_profiles"
    __table_args__ = (
        CheckConstraint(
            "gender IN ('', 'male', 'female', 'non_binary', 'prefer_not_to_say')",
            name="ck_profile_gender",
        ),
        CheckConstraint(
            "age_category IN ('under60', 'senior60to79', 'superSenior80Plus')",
            name="ck_profile_age_category",
        ),
        CheckConstraint(
            "employment_type IN ('salaried', 'self_employed', 'business', 'retired')",
            name="ck_profile_employment_type",
        ),
        Index("idx_profiles_user", "user_id"),
    )

    id = db.Column(db.String(64), primary_key=True, default=lambda: new_id("prf-"))
    user_id = db.Column(
        db.String(64), db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    full_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(32), nullable=False, default="")
    date_of_birth = db.Column(db.String(16), nullable=False, default="")
    gender = db.Column(db.String(32), nullable=False, default="")
    address = db.Column(db.String(300), nullable=False, default="")
    city = db.Column(db.String(100), nullable=False, default="")
    bio = db.Column(db.String(400), nullable=False, default="")
    avatar_url = db.Column(db.Text, nullable=False, default="")
    pan_masked = db.Column(db.String(16), nullable=False, default="")
    age_category = db.Column(db.String(32), nullable=False, default="under60")
    employment_type = db.Column(db.String(32), nullable=False, default="salaried")
    default_financial_year = db.Column(db.String(16), nullable=False, default="2025-26")
    is_demo_data = db.Column(db.Boolean, nullable=False, default=False)
    updated_at = db.Column(db.String(40), nullable=False, default=utc_now_iso, onupdate=utc_now_iso)

    user = db.relationship("User", back_populates="profile")


class IncomeEntry(db.Model):
    __tablename__ = "income_entries"
    __table_args__ = (
        UniqueConstraint("user_id", "financial_year", name="uq_income_user_fy"),
        CheckConstraint("salary >= 0", name="ck_income_salary_nonneg"),
        CheckConstraint("house_property >= -5000000", name="ck_income_house_floor"),
        CheckConstraint("business >= 0", name="ck_income_business_nonneg"),
        CheckConstraint("capital_gains >= 0", name="ck_income_capgains_nonneg"),
        CheckConstraint("interest_income >= 0", name="ck_income_interest_nonneg"),
        CheckConstraint("other_income >= 0", name="ck_income_other_nonneg"),
        CheckConstraint("stcg_111a >= 0", name="ck_income_stcg111a_nonneg"),
        CheckConstraint("ltcg_112a >= 0", name="ck_income_ltcg112a_nonneg"),
        CheckConstraint("ltcg_112 >= 0", name="ck_income_ltcg112_nonneg"),
        CheckConstraint("lottery_115bb >= 0", name="ck_income_lottery115bb_nonneg"),
        CheckConstraint("vda_115bbh >= 0", name="ck_income_vda115bbh_nonneg"),
        Index("idx_income_user_fy", "user_id", "financial_year"),
    )

    id = db.Column(db.String(64), primary_key=True, default=lambda: new_id("inc-"))
    user_id = db.Column(
        db.String(64), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    financial_year = db.Column(db.String(16), nullable=False, default="2025-26")
    salary = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    house_property = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    business = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    capital_gains = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    interest_income = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    other_income = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    stcg_111a = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    ltcg_112a = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    ltcg_112 = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    lottery_115bb = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    vda_115bbh = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    updated_at = db.Column(db.String(40), nullable=False, default=utc_now_iso, onupdate=utc_now_iso)

    user = db.relationship("User", back_populates="income_entries")

    def to_income_dict(self) -> dict:
        return {
            "salary": float(self.salary or 0.0),
            "houseProperty": float(self.house_property or 0.0),
            "business": float(self.business or 0.0),
            "capitalGains": float(self.capital_gains or 0.0),
            "interestIncome": float(self.interest_income or 0.0),
            "otherIncome": float(self.other_income or 0.0),
            "stcg111A": float(self.stcg_111a or 0.0),
            "ltcg112A": float(self.ltcg_112a or 0.0),
            "ltcg112": float(self.ltcg_112 or 0.0),
            "lottery115BB": float(self.lottery_115bb or 0.0),
            "vda115BBH": float(self.vda_115bbh or 0.0),
        }

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "financialYear": self.financial_year,
            "income": self.to_income_dict(),
            "updatedAt": self.updated_at,
        }


class DeductionEntry(db.Model):
    __tablename__ = "deduction_entries"
    __table_args__ = (
        UniqueConstraint("user_id", "financial_year", name="uq_deduction_user_fy"),
        CheckConstraint("section_80c >= 0", name="ck_ded_80c_nonneg"),
        CheckConstraint("section_80d >= 0", name="ck_ded_80d_nonneg"),
        CheckConstraint("section_80ccd1b >= 0", name="ck_ded_80ccd1b_nonneg"),
        CheckConstraint("section_80ccd2 >= 0", name="ck_ded_80ccd2_nonneg"),
        CheckConstraint("section_80e >= 0", name="ck_ded_80e_nonneg"),
        CheckConstraint("section_80g >= 0", name="ck_ded_80g_nonneg"),
        CheckConstraint("hra_exemption >= 0", name="ck_ded_hra_nonneg"),
        CheckConstraint("home_loan_interest >= 0", name="ck_ded_homeloan_nonneg"),
        CheckConstraint("other_deductions >= 0", name="ck_ded_other_nonneg"),
        Index("idx_deductions_user_fy", "user_id", "financial_year"),
    )

    id = db.Column(db.String(64), primary_key=True, default=lambda: new_id("ded-"))
    user_id = db.Column(
        db.String(64), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    financial_year = db.Column(db.String(16), nullable=False, default="2025-26")
    section_80c = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    section_80d = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    section_80ccd1b = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    section_80ccd2 = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    section_80e = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    section_80g = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    hra_exemption = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    home_loan_interest = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    other_deductions = db.Column(db.Float, nullable=False, default=0.0, server_default="0")
    updated_at = db.Column(db.String(40), nullable=False, default=utc_now_iso, onupdate=utc_now_iso)

    user = db.relationship("User", back_populates="deduction_entries")

    def to_deductions_dict(self) -> dict:
        return {
            "section80C": float(self.section_80c or 0.0),
            "section80D": float(self.section_80d or 0.0),
            "section80CCD1B": float(self.section_80ccd1b or 0.0),
            "section80CCD2": float(self.section_80ccd2 or 0.0),
            "section80E": float(self.section_80e or 0.0),
            "section80G": float(self.section_80g or 0.0),
            "hraExemption": float(self.hra_exemption or 0.0),
            "homeLoanInterest": float(self.home_loan_interest or 0.0),
            "otherDeductions": float(self.other_deductions or 0.0),
        }

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "financialYear": self.financial_year,
            "deductions": self.to_deductions_dict(),
            "updatedAt": self.updated_at,
        }


class TaxCalculation(db.Model):
    __tablename__ = "saved_calculations"
    __table_args__ = (
        CheckConstraint(
            "age_category IN ('under60', 'senior60to79', 'superSenior80Plus')",
            name="ck_calc_age_category",
        ),
        CheckConstraint(
            "recommended_regime IN ('old', 'new', 'equal')",
            name="ck_calc_recommended_regime",
        ),
        Index("idx_saved_calcs_user_date", "user_id", "saved_at"),
    )

    id = db.Column(db.String(64), primary_key=True, default=lambda: new_id("calc-"))
    user_id = db.Column(
        db.String(64), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    label = db.Column(db.String(140), nullable=False)
    financial_year = db.Column(db.String(16), nullable=False)
    assessment_year = db.Column(db.String(16), nullable=False)
    age_category = db.Column(db.String(32), nullable=False, default="under60")
    gross_income = db.Column(db.Float, nullable=False)
    old_regime_tax = db.Column(db.Float, nullable=False)
    new_regime_tax = db.Column(db.Float, nullable=False)
    recommended_regime = db.Column(db.String(16), nullable=False)
    tax_difference = db.Column(db.Float, nullable=False)
    payload_json = db.Column(db.Text, nullable=False)
    saved_at = db.Column(db.String(40), nullable=False, default=utc_now_iso)

    user = db.relationship("User", back_populates="calculations")
    recommendations = db.relationship("AIRecommendation", back_populates="calculation")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "label": self.label,
            "savedAt": self.saved_at,
            "result": json.loads(self.payload_json),
        }


class AIRecommendation(db.Model):
    __tablename__ = "ai_recommendations"
    __table_args__ = (
        CheckConstraint(
            "category IN ('regime', 'deduction', 'investment', 'compliance', 'general')",
            name="ck_rec_category",
        ),
        CheckConstraint("estimated_savings >= 0", name="ck_rec_savings_nonneg"),
        Index("idx_recommendations_user", "user_id", "created_at"),
    )

    id = db.Column(db.String(64), primary_key=True, default=lambda: new_id("rec-"))
    user_id = db.Column(
        db.String(64), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    calculation_id = db.Column(
        db.String(64), db.ForeignKey("saved_calculations.id", ondelete="SET NULL"), nullable=True
    )
    financial_year = db.Column(db.String(16), nullable=False, default="2025-26")
    category = db.Column(db.String(32), nullable=False, default="general")
    title = db.Column(db.String(180), nullable=False)
    description = db.Column(db.Text, nullable=False)
    estimated_savings = db.Column(db.Float, nullable=False, default=0.0)
    is_applied = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.String(40), nullable=False, default=utc_now_iso)
    updated_at = db.Column(db.String(40), nullable=False, default=utc_now_iso, onupdate=utc_now_iso)

    user = db.relationship("User", back_populates="recommendations")
    calculation = db.relationship("TaxCalculation", back_populates="recommendations")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "calculationId": self.calculation_id,
            "financialYear": self.financial_year,
            "category": self.category,
            "title": self.title,
            "description": self.description,
            "estimatedSavings": self.estimated_savings,
            "isApplied": bool(self.is_applied),
            "createdAt": self.created_at,
            "updatedAt": self.updated_at,
        }


class ChatThread(db.Model):
    __tablename__ = "advisor_threads"
    __table_args__ = (Index("idx_threads_user_updated", "user_id", "updated_at"),)

    id = db.Column(db.String(64), primary_key=True, default=lambda: new_id("thr-"))
    user_id = db.Column(
        db.String(64), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    title = db.Column(db.String(140), nullable=False, default="New Tax Consultation")
    created_at = db.Column(db.String(40), nullable=False, default=utc_now_iso)
    updated_at = db.Column(db.String(40), nullable=False, default=utc_now_iso, onupdate=utc_now_iso)

    user = db.relationship("User", back_populates="threads")
    messages = db.relationship(
        "ChatMessage",
        back_populates="thread",
        cascade="all, delete-orphan",
        order_by="ChatMessage.created_at.asc()",
    )

    def to_dict(self, include_messages: bool = True) -> dict:
        data = {
            "id": self.id,
            "title": self.title,
            "createdAt": self.created_at,
            "updatedAt": self.updated_at,
        }
        if include_messages:
            data["messages"] = [m.to_dict() for m in self.messages]
        return data


class ChatMessage(db.Model):
    __tablename__ = "advisor_messages"
    __table_args__ = (
        CheckConstraint("role IN ('user', 'assistant')", name="ck_msg_role"),
        Index("idx_messages_thread_created", "thread_id", "created_at"),
    )

    id = db.Column(db.String(64), primary_key=True, default=lambda: new_id("msg-"))
    thread_id = db.Column(
        db.String(64), db.ForeignKey("advisor_threads.id", ondelete="CASCADE"), nullable=False
    )
    user_id = db.Column(
        db.String(64), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    role = db.Column(db.String(16), nullable=False)
    content = db.Column(db.Text, nullable=False)
    calculation_id = db.Column(
        db.String(64), db.ForeignKey("saved_calculations.id", ondelete="SET NULL"), nullable=True
    )
    created_at = db.Column(db.String(40), nullable=False, default=utc_now_iso)

    thread = db.relationship("ChatThread", back_populates="messages")
    user = db.relationship("User", back_populates="messages")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "threadId": self.thread_id,
            "role": self.role,
            "content": self.content,
            "calculationId": self.calculation_id,
            "timestamp": self.created_at,
        }


class TokenBlocklist(db.Model):
    __tablename__ = "token_blocklist"
    __table_args__ = (
        CheckConstraint("token_type IN ('access', 'refresh')", name="ck_token_type"),
        Index("idx_blocklist_jti", "jti"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    jti = db.Column(db.String(64), unique=True, nullable=False)
    token_type = db.Column(db.String(16), nullable=False)
    user_id = db.Column(
        db.String(64), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    expires_at = db.Column(db.String(40), nullable=False)
    revoked_at = db.Column(db.String(40), nullable=False, default=utc_now_iso)


class ReportExport(db.Model):
    __tablename__ = "report_exports"
    __table_args__ = (Index("idx_reports_user_created", "user_id", "created_at"),)

    id = db.Column(db.String(64), primary_key=True, default=lambda: new_id("rpt-"))
    user_id = db.Column(
        db.String(64), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    calculation_id = db.Column(
        db.String(64), db.ForeignKey("saved_calculations.id", ondelete="SET NULL"), nullable=True
    )
    financial_year = db.Column(db.String(16), nullable=False)
    file_name = db.Column(db.String(180), nullable=False)
    created_at = db.Column(db.String(40), nullable=False, default=utc_now_iso)

    user = db.relationship("User", back_populates="reports")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "calculationId": self.calculation_id,
            "financialYear": self.financial_year,
            "fileName": self.file_name,
            "createdAt": self.created_at,
        }
