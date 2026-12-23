"""Input validation and sanitization helpers mirroring the React frontend rules."""

from __future__ import annotations

import math
import re
from datetime import date, datetime
from typing import Any

MAX_REASONABLE_AMOUNT = 500_000_000  # ₹50 Crore safety ceiling
MIN_HOUSE_PROPERTY = -5_000_000

VALID_AGE_CATEGORIES = {"under60", "senior60to79", "superSenior80Plus"}
VALID_EMPLOYMENT_TYPES = {"salaried", "self_employed", "business", "retired"}
VALID_GENDERS = {"", "male", "female", "non_binary", "prefer_not_to_say"}
VALID_FINANCIAL_YEARS = {"2025-26", "2024-25"}
VALID_REC_CATEGORIES = {"regime", "deduction", "investment", "compliance", "general"}
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
USERNAME_RE = re.compile(r"^[a-zA-Z0-9._-]+$")
DATA_IMAGE_RE = re.compile(r"^data:image/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$")


class ValidationError(ValueError):
    """Raised when an incoming JSON payload fails validation."""

    def __init__(self, message: str, field_errors: dict[str, str] | None = None):
        super().__init__(message)
        self.message = message
        self.field_errors = field_errors or {}


def _as_dict(value: Any, label: str = "Request body") -> dict[str, Any]:
    if not isinstance(value, dict):
        raise ValidationError(f"{label} must be a valid JSON object.")
    return value


def _parse_number(
    raw: Any,
    field: str,
    *,
    allow_negative: bool = False,
    min_value: float = 0.0,
    max_value: float = MAX_REASONABLE_AMOUNT,
) -> float:
    if raw is None or raw == "":
        return 0.0
    if isinstance(raw, bool):
        raise ValidationError(f"{field} must be a number.", {field: "Invalid numeric value."})
    try:
        num = float(raw)
    except (TypeError, ValueError) as exc:
        raise ValidationError(f"{field} must be a valid number.", {field: "Invalid numeric value."}) from exc
    if not math.isfinite(num):
        raise ValidationError(f"{field} must be a finite number.", {field: "Invalid numeric value."})
    if not allow_negative and num < 0:
        raise ValidationError(
            f"{field} cannot be negative.", {field: "Amount cannot be negative."}
        )
    if num < min_value or num > max_value:
        raise ValidationError(
            f"{field} must be between {int(min_value)} and {int(max_value)}.",
            {field: "Amount is outside the allowed range."},
        )
    return round(num, 2)


def validate_financial_year(raw: Any, default: str = "2025-26") -> str:
    fy = str(raw or default).strip()
    if fy not in VALID_FINANCIAL_YEARS:
        raise ValidationError(
            f"Unsupported financialYear '{fy}'. Supported: {', '.join(sorted(VALID_FINANCIAL_YEARS))}.",
            {"financialYear": "Unsupported financial year."},
        )
    return fy


def validate_age_category(raw: Any, default: str = "under60") -> str:
    age = str(raw or default).strip()
    if age not in VALID_AGE_CATEGORIES:
        raise ValidationError(
            f"Invalid ageCategory '{age}'.",
            {"ageCategory": "Must be under60, senior60to79, or superSenior80Plus."},
        )
    return age


def validate_income(raw: Any) -> dict[str, float]:
    data = _as_dict(raw, "income")
    errors: dict[str, str] = {}
    cleaned: dict[str, float] = {}

    fields = [
        ("salary", False, 0.0),
        ("houseProperty", True, MIN_HOUSE_PROPERTY),
        ("business", False, 0.0),
        ("capitalGains", False, 0.0),
        ("interestIncome", False, 0.0),
        ("otherIncome", False, 0.0),
        ("stcg111A", False, 0.0),
        ("ltcg112A", False, 0.0),
        ("ltcg112", False, 0.0),
        ("lottery115BB", False, 0.0),
        ("vda115BBH", False, 0.0),
    ]
    for key, allow_neg, min_val in fields:
        try:
            cleaned[key] = _parse_number(
                data.get(key, 0),
                key,
                allow_negative=allow_neg,
                min_value=min_val,
                max_value=MAX_REASONABLE_AMOUNT,
            )
        except ValidationError as err:
            errors[f"income.{key}"] = err.message

    if errors:
        raise ValidationError(next(iter(errors.values())), errors)
    return cleaned


def validate_deductions(raw: Any, salary: float = 0.0) -> dict[str, float]:
    data = _as_dict(raw, "deductions")
    errors: dict[str, str] = {}
    cleaned: dict[str, float] = {}

    keys = [
        "section80C",
        "section80D",
        "section80CCD1B",
        "section80CCD2",
        "section80E",
        "section80G",
        "hraExemption",
        "homeLoanInterest",
        "otherDeductions",
    ]
    for key in keys:
        try:
            cleaned[key] = _parse_number(
                data.get(key, 0),
                key,
                allow_negative=False,
                min_value=0.0,
                max_value=MAX_REASONABLE_AMOUNT,
            )
        except ValidationError as err:
            errors[f"deductions.{key}"] = err.message

    if "deductions.hraExemption" not in errors and salary > 0 and cleaned.get("hraExemption", 0) > salary:
        errors["deductions.hraExemption"] = "HRA exemption cannot exceed annual salary."

    if errors:
        raise ValidationError(next(iter(errors.values())), errors)
    return cleaned


def validate_register(raw: Any) -> dict[str, Any]:
    data = _as_dict(raw)
    errors: dict[str, str] = {}

    full_name = str(data.get("fullName", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    username = str(data.get("username", "")).strip() or None
    load_demo = bool(data.get("loadDemo", False))

    if len(full_name) < 2 or len(full_name) > 120:
        errors["fullName"] = "Full name must be between 2 and 120 characters."
    if not email or not EMAIL_RE.match(email):
        errors["email"] = "Please enter a valid email address."
    if len(password) < 6 or len(password) > 128:
        errors["password"] = "Password must be between 6 and 128 characters."
    if username is not None:
        if len(username) < 3 or len(username) > 30 or not USERNAME_RE.match(username):
            errors["username"] = "Username must be 3–30 chars (letters, digits, ., _, -)."

    if errors:
        raise ValidationError(next(iter(errors.values())), errors)

    return {
        "fullName": full_name,
        "email": email,
        "password": password,
        "username": username,
        "loadDemo": load_demo,
    }


def validate_login(raw: Any) -> dict[str, str]:
    data = _as_dict(raw)
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    if not email or not EMAIL_RE.match(email):
        raise ValidationError("Please enter a valid email address.", {"email": "Invalid email."})
    if not password:
        raise ValidationError("Password is required.", {"password": "Password is required."})
    return {"email": email, "password": password}


def validate_password_change(raw: Any) -> dict[str, str]:
    data = _as_dict(raw)
    current_password = str(data.get("currentPassword", ""))
    new_password = str(data.get("newPassword", ""))
    errors: dict[str, str] = {}

    if not current_password:
        errors["currentPassword"] = "Enter your current password."
    if len(new_password) < 8 or len(new_password) > 128:
        errors["newPassword"] = "New password must be between 8 and 128 characters."
    elif current_password and new_password == current_password:
        errors["newPassword"] = "New password must be different from your current password."
    else:
        checks = (
            any(c.isupper() for c in new_password)
            + any(c.islower() for c in new_password)
            + any(not c.isalpha() for c in new_password)
        )
        if checks < 3:
            errors["newPassword"] = "Include uppercase, lowercase, and a number or symbol."

    if errors:
        raise ValidationError(next(iter(errors.values())), errors)

    return {"currentPassword": current_password, "newPassword": new_password}


def validate_profile_update(raw: Any) -> dict[str, Any]:
    data = _as_dict(raw)
    errors: dict[str, str] = {}

    full_name = str(data.get("fullName", "")).strip()
    if len(full_name) < 2 or len(full_name) > 120:
        errors["fullName"] = "Full name must be between 2 and 120 characters."

    email = str(data.get("email", "")).strip().lower()
    if email and not EMAIL_RE.match(email):
        errors["email"] = "Please enter a valid email address."

    phone = str(data.get("phone", "")).strip()
    if phone:
        digits = re.sub(r"\D", "", phone)
        if len(digits) < 8 or len(phone) > 20:
            errors["phone"] = "Enter a valid phone number (at least 8 digits)."

    username = str(data.get("username", "")).strip()
    if username:
        if len(username) < 3 or len(username) > 30 or not USERNAME_RE.match(username):
            errors["username"] = "Username must be 3–30 chars (letters, digits, ., _, -)."

    dob_raw = str(data.get("dateOfBirth", "")).strip()
    if dob_raw:
        try:
            dob = datetime.strptime(dob_raw, "%Y-%m-%d").date()
            if dob > date.today():
                errors["dateOfBirth"] = "Date of birth cannot be in the future."
            elif dob.year < 1900:
                errors["dateOfBirth"] = "Please enter a realistic birth year."
        except ValueError:
            errors["dateOfBirth"] = "Date of birth must use YYYY-MM-DD format."

    gender = str(data.get("gender", "")).strip()
    if gender not in VALID_GENDERS:
        errors["gender"] = "Invalid gender selection."

    address = str(data.get("address", "")).strip()
    if len(address) > 240:
        errors["address"] = "Address must be 240 characters or fewer."

    city = str(data.get("city", "")).strip()
    if len(city) > 100:
        errors["city"] = "City must be 100 characters or fewer."

    bio = str(data.get("bio", "")).strip()
    if len(bio) > 300:
        errors["bio"] = "Bio must be 300 characters or fewer."

    avatar_url = str(data.get("avatarUrl", "")).strip()
    if avatar_url:
        # Allow safe base64 image data URLs (bounded size) or https/http URLs only
        is_data_img = bool(DATA_IMAGE_RE.match(avatar_url)) and len(avatar_url) <= 600_000
        is_http_img = avatar_url.startswith(("https://", "http://")) and len(avatar_url) <= 500
        is_relative_asset = avatar_url.startswith("/src/assets/") and ".." not in avatar_url
        if not (is_data_img or is_http_img or is_relative_asset):
            errors["avatarUrl"] = "Avatar must be a valid image data URI or HTTP(S) URL."

    pan_masked = str(data.get("panMasked", "")).strip().upper()
    if pan_masked and (len(pan_masked) < 5 or len(pan_masked) > 12):
        errors["panMasked"] = "Enter a valid masked PAN reference (e.g., ABCPK****F)."

    age_category = str(data.get("ageCategory", "under60")).strip()
    if age_category not in VALID_AGE_CATEGORIES:
        errors["ageCategory"] = "Invalid age category."

    employment_type = str(data.get("employmentType", "salaried")).strip()
    if employment_type not in VALID_EMPLOYMENT_TYPES:
        errors["employmentType"] = "Invalid employment type."

    financial_year = str(data.get("financialYear", "2025-26")).strip()
    if financial_year not in VALID_FINANCIAL_YEARS:
        errors["financialYear"] = "Unsupported financial year."

    if errors:
        raise ValidationError(next(iter(errors.values())), errors)

    return {
        "fullName": full_name,
        "email": email,
        "phone": phone,
        "username": username,
        "dateOfBirth": dob_raw,
        "gender": gender,
        "address": address,
        "city": city,
        "bio": bio,
        "avatarUrl": avatar_url,
        "panMasked": pan_masked,
        "ageCategory": age_category,
        "employmentType": employment_type,
        "financialYear": financial_year,
        "isDemoData": bool(data.get("isDemoData", False)),
    }


def validate_recommendation(raw: Any, partial: bool = False) -> dict[str, Any]:
    data = _as_dict(raw)
    errors: dict[str, str] = {}
    out: dict[str, Any] = {}

    if not partial or "title" in data:
        title = str(data.get("title", "")).strip()
        if len(title) < 2 or len(title) > 180:
            errors["title"] = "Title must be between 2 and 180 characters."
        else:
            out["title"] = title

    if not partial or "description" in data:
        desc = str(data.get("description", "")).strip()
        if len(desc) < 2 or len(desc) > 2000:
            errors["description"] = "Description must be between 2 and 2000 characters."
        else:
            out["description"] = desc

    if "category" in data or not partial:
        category = str(data.get("category", "general")).strip()
        if category not in VALID_REC_CATEGORIES:
            errors["category"] = "Invalid recommendation category."
        else:
            out["category"] = category

    if "financialYear" in data or not partial:
        try:
            out["financialYear"] = validate_financial_year(data.get("financialYear", "2025-26"))
        except ValidationError as err:
            errors["financialYear"] = err.message

    if "estimatedSavings" in data or not partial:
        try:
            out["estimatedSavings"] = _parse_number(
                data.get("estimatedSavings", 0), "estimatedSavings", allow_negative=False
            )
        except ValidationError as err:
            errors["estimatedSavings"] = err.message

    if "isApplied" in data:
        out["isApplied"] = bool(data.get("isApplied"))

    if "calculationId" in data:
        calc_id = data.get("calculationId")
        out["calculationId"] = str(calc_id).strip() if calc_id else None

    if errors:
        raise ValidationError(next(iter(errors.values())), errors)
    return out
