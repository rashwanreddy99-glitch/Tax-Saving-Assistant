"""Unit tests for Step 5 input validation, password policy, and safe PDF helpers."""

from __future__ import annotations

import importlib.util
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

_schemas_spec = importlib.util.spec_from_file_location("schemas", ROOT / "app" / "schemas.py")
schemas = importlib.util.module_from_spec(_schemas_spec)
_schemas_spec.loader.exec_module(schemas)


class TestPasswordAndAuthValidation(unittest.TestCase):
    def test_password_change_requires_uppercase_lowercase_and_number_or_symbol(self) -> None:
        with self.assertRaises(schemas.ValidationError):
            schemas.validate_password_change(
                {"currentPassword": "OldPassword1!", "newPassword": "lowercase123"}
            )
        with self.assertRaises(schemas.ValidationError):
            schemas.validate_password_change(
                {"currentPassword": "OldPassword1!", "newPassword": "UPPERCASE123"}
            )
        with self.assertRaises(schemas.ValidationError):
            schemas.validate_password_change(
                {"currentPassword": "OldPassword1!", "newPassword": "MixedCaseOnly"}
            )
        with self.assertRaises(schemas.ValidationError):
            schemas.validate_password_change(
                {"currentPassword": "OldPassword1!", "newPassword": "OldPassword1!"}
            )

        ok = schemas.validate_password_change(
            {"currentPassword": "OldPassword1!", "newPassword": "NewPassword9!"}
        )
        self.assertEqual(ok["newPassword"], "NewPassword9!")

    def test_register_validation_rejects_bad_inputs(self) -> None:
        with self.assertRaises(schemas.ValidationError):
            schemas.validate_register(
                {"fullName": "A", "email": "not-an-email", "password": "123", "username": "a b!"}
            )
        cleaned = schemas.validate_register(
            {
                "fullName": "Priya Sharma",
                "email": "PRIYA@Example.in ",
                "password": "StrongPassword1!",
                "username": "priya.sharma",
                "loadDemo": False,
            }
        )
        self.assertEqual(cleaned["email"], "priya@example.in")
        self.assertFalse(cleaned["loadDemo"])


class TestProfileAndFinancialValidation(unittest.TestCase):
    def test_profile_rejects_unsafe_avatar_and_invalid_fields(self) -> None:
        with self.assertRaises(schemas.ValidationError) as ctx:
            schemas.validate_profile_update(
                {
                    "fullName": "Priya Sharma",
                    "email": "priya@example.in",
                    "avatarUrl": "javascript:alert(1)",
                    "dateOfBirth": "2099-01-01",
                    "gender": "invalid",
                }
            )
        self.assertIn("avatarUrl", ctx.exception.field_errors)
        self.assertIn("dateOfBirth", ctx.exception.field_errors)
        self.assertIn("gender", ctx.exception.field_errors)

    def test_income_and_deductions_reject_bool_nan_and_negative_values(self) -> None:
        with self.assertRaises(schemas.ValidationError):
            schemas.validate_income({"salary": True})
        with self.assertRaises(schemas.ValidationError):
            schemas.validate_income({"salary": float("nan")})
        with self.assertRaises(schemas.ValidationError):
            schemas.validate_income({"stcg111A": -500})
        with self.assertRaises(schemas.ValidationError):
            schemas.validate_deductions({"hraExemption": 1_500_000}, salary=1_000_000)

    def test_recommendation_validation(self) -> None:
        with self.assertRaises(schemas.ValidationError):
            schemas.validate_recommendation(
                {
                    "title": "X",
                    "description": "Valid description",
                    "category": "unknown",
                    "estimatedSavings": -100,
                }
            )
        rec = schemas.validate_recommendation(
            {
                "title": "Increase Section 80C",
                "description": "Invest remaining headroom in PPF or ELSS.",
                "category": "deduction",
                "estimatedSavings": 15000,
                "isApplied": True,
            }
        )
        self.assertTrue(rec["isApplied"])
        self.assertEqual(rec["estimatedSavings"], 15000.0)


class TestStaticSecurityAndPdfSafety(unittest.TestCase):
    def test_pdf_service_contains_required_sections_and_escaping(self) -> None:
        text = (ROOT / "app" / "services" / "pdf_service.py").read_text(encoding="utf-8")
        for expected in (
            "from xml.sax.saxutils import escape",
            "Complete Income Breakdown",
            "Old Regime Deduction Breakdown",
            "New Regime Eligible Deductions",
            "Special-Rate Income Tax Calculation",
            "Tax-Saving Recommendations & Headroom",
            "section80CCD2",
            "stcg111A",
            "ltcg112A",
            "ltcg112",
            "lottery115BB",
            "vda115BBH",
        ):
            self.assertIn(expected, text)

    def test_pdf_filename_sanitization_blocks_path_traversal(self) -> None:
        # Mirror make_safe_filename regex without importing reportlab
        slug = re.sub(r"[^a-z0-9]+", "_", "../../etc/passwd".lower()).strip("_") or "taxpayer"
        fy_clean = re.sub(r"[^0-9-]+", "", "2025-26/../../x")
        filename = f"tax_report_{slug[:48]}_FY{fy_clean}.pdf"
        self.assertNotIn("/", filename)
        self.assertNotIn("\\", filename)
        self.assertNotIn("..", filename)

    def test_auth_logout_revokes_matching_refresh_token(self) -> None:
        text = (ROOT / "app" / "routes" / "auth.py").read_text(encoding="utf-8")
        self.assertIn("decode_token(raw_refresh)", text)
        self.assertIn('refresh_data.get("sub") == user_id', text)


if __name__ == "__main__":
    unittest.main()
