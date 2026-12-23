"""Comprehensive unit tests for the FY 2025-26 & FY 2024-25 Indian Income Tax Engine."""

from __future__ import annotations

import importlib.util
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _load_module(name: str, relative_path: str):
    spec = importlib.util.spec_from_file_location(name, BACKEND_DIR / relative_path)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


tax_engine = _load_module("tax_engine_test_mod", "app/services/tax_engine.py")
schemas = _load_module("schemas_test_mod", "app/schemas.py")

calculate_tax = tax_engine.calculate_tax
generate_structured_recommendations = tax_engine.generate_structured_recommendations
ValidationError = schemas.ValidationError


def _income(**overrides) -> dict[str, float]:
    base = {
        "salary": 0.0,
        "houseProperty": 0.0,
        "business": 0.0,
        "capitalGains": 0.0,
        "otherIncome": 0.0,
        "interestIncome": 0.0,
        "stcg111A": 0.0,
        "ltcg112A": 0.0,
        "ltcg112": 0.0,
        "lottery115BB": 0.0,
        "vda115BBH": 0.0,
    }
    base.update(overrides)
    return base


def _deductions(**overrides) -> dict[str, float]:
    base = {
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
    base.update(overrides)
    return base


class TestFY2025NewRegime(unittest.TestCase):
    def test_zero_income_returns_zero_tax(self):
        res = calculate_tax("2025-26", "under60", _income(), _deductions())
        self.assertEqual(res["oldRegime"]["totalTaxPayable"], 0)
        self.assertEqual(res["newRegime"]["totalTaxPayable"], 0)
        self.assertEqual(res["recommendation"]["recommendedRegime"], "equal")

    def test_salaried_12_75L_is_tax_free_under_new_regime(self):
        res = calculate_tax("2025-26", "under60", _income(salary=1_275_000), _deductions())
        new_r = res["newRegime"]
        self.assertEqual(new_r["standardDeduction"], 75_000)
        self.assertEqual(new_r["taxableIncome"], 1_200_000)
        self.assertEqual(new_r["slabTax"], 60_000)  # 4L*0 + 4L*5% (20k) + 4L*10% (40k)
        self.assertEqual(new_r["rebate87A"], 60_000)
        self.assertEqual(new_r["totalTaxPayable"], 0)
        self.assertEqual(res["recommendation"]["recommendedRegime"], "new")

    def test_marginal_relief_just_above_12L_taxable(self):
        # Worked example: taxable 12,50,000 -> slab tax 67,500 -> capped at excess 50,000 + 4% cess = 52,000
        res = calculate_tax("2025-26", "under60", _income(business=1_250_000), _deductions())
        new_r = res["newRegime"]
        self.assertEqual(new_r["slabTax"], 67_500)
        self.assertEqual(new_r["marginalReliefRebate"], 17_500)
        self.assertEqual(new_r["taxAfterRebate"], 50_000)
        self.assertEqual(new_r["cess"], 2_000)
        self.assertEqual(new_r["totalTaxPayable"], 52_000)

    def test_24L_plus_slab_math(self):
        # Taxable = 30,00,000
        # 0-4L: 0, 4-8L: 20k, 8-12L: 40k, 12-16L: 60k, 16-20L: 80k, 20-24L: 100k, 24-30L: 180k -> 4,80,000
        res = calculate_tax("2025-26", "under60", _income(business=3_000_000), _deductions())
        new_r = res["newRegime"]
        self.assertEqual(new_r["slabTax"], 480_000)
        self.assertEqual(new_r["rebate87A"], 0)
        self.assertEqual(new_r["cess"], 19_200)
        self.assertEqual(new_r["totalTaxPayable"], 499_200)

    def test_employer_nps_80ccd2_allowed_in_new_regime_capped_at_14_percent(self):
        res = calculate_tax(
            "2025-26",
            "under60",
            _income(salary=2_000_000),
            _deductions(section80CCD2=350_000),  # 14% of 20L = 2,80,000
        )
        new_r = res["newRegime"]
        old_r = res["oldRegime"]
        self.assertEqual(new_r["totalDeductions"], 75_000 + 280_000)
        self.assertEqual(old_r["totalDeductions"], 50_000 + 200_000)  # 10% old cap

    def test_fy2024_25_new_regime_remains_supported(self):
        res = calculate_tax("2024-25", "under60", _income(salary=775_000), _deductions())
        self.assertEqual(res["assessmentYear"], "2025-26")
        self.assertEqual(res["newRegime"]["taxableIncome"], 700_000)
        self.assertEqual(res["newRegime"]["totalTaxPayable"], 0)


class TestOldRegimeAndDeductions(unittest.TestCase):
    def test_age_categories_change_basic_exemption(self):
        inc = _income(business=550_000)
        under60 = calculate_tax("2025-26", "under60", inc, _deductions())["oldRegime"]
        senior = calculate_tax("2025-26", "senior60to79", inc, _deductions())["oldRegime"]
        super_sr = calculate_tax("2025-26", "superSenior80Plus", inc, _deductions())["oldRegime"]

        # Under 60: 2.5-5L (12,500) + 5-5.5L (10,000) = 22,500
        self.assertEqual(under60["slabTax"], 22_500)
        # Senior 60-79: 3-5L (10,000) + 5-5.5L (10,000) = 20,000
        self.assertEqual(senior["slabTax"], 20_000)
        # Super senior 80+: 5-5.5L (10,000)
        self.assertEqual(super_sr["slabTax"], 10_000)

    def test_old_regime_caps_80c_80d_80ccd1b_24b_and_hra(self):
        res = calculate_tax(
            "2025-26",
            "under60",
            _income(salary=2_000_000),
            _deductions(
                section80C=300_000,
                section80D=120_000,
                section80CCD1B=90_000,
                homeLoanInterest=350_000,
                hraExemption=100_000,
            ),
        )
        old_r = res["oldRegime"]
        allowed = {d["key"]: d["allowed"] for d in old_r["appliedDeductions"]}
        self.assertEqual(allowed["standardDeduction"], 50_000)
        self.assertEqual(allowed["section80C"], 150_000)
        self.assertEqual(allowed["section80D"], 75_000)
        self.assertEqual(allowed["section80CCD1B"], 50_000)
        self.assertEqual(allowed["homeLoanInterest"], 200_000)
        self.assertEqual(allowed["hraExemption"], 100_000)

    def test_hra_is_zero_when_salary_is_zero(self):
        res = calculate_tax(
            "2025-26",
            "under60",
            _income(business=1_000_000),
            _deductions(hraExemption=100_000),
        )
        allowed = {d["key"]: d["allowed"] for d in res["oldRegime"]["appliedDeductions"]}
        self.assertEqual(allowed["hraExemption"], 0)
        self.assertEqual(allowed["standardDeduction"], 0)

    def test_old_regime_wins_when_deductions_are_large(self):
        res = calculate_tax(
            "2025-26",
            "under60",
            _income(salary=1_600_000),
            _deductions(
                section80C=150_000,
                section80D=75_000,
                section80CCD1B=50_000,
                hraExemption=300_000,
                homeLoanInterest=200_000,
            ),
        )
        self.assertEqual(res["recommendation"]["recommendedRegime"], "old")
        self.assertGreater(res["recommendation"]["taxDifference"], 0)

    def test_house_property_loss_cap_differs_old_vs_new(self):
        res = calculate_tax(
            "2025-26",
            "under60",
            _income(salary=1_000_000, houseProperty=-350_000),
            _deductions(),
        )
        self.assertEqual(res["oldRegime"]["grossTotalIncome"], 800_000)  # capped at -2L
        self.assertEqual(res["newRegime"]["grossTotalIncome"], 1_000_000)  # loss disallowed


class TestSpecialRateIncome(unittest.TestCase):
    def test_87a_rebate_does_not_reduce_stcg_111a_or_ltcg_112a(self):
        # Normal slab income 11,50,000 gets 87A rebate -> ₹0 slab tax
        # STCG 111A = 2,00,000 @ 20% = 40,000
        # LTCG 112A = 2,25,000 -> 1,25,000 exempt -> 1,00,000 @ 12.5% = 12,500
        res = calculate_tax(
            "2025-26",
            "under60",
            _income(business=1_150_000, stcg111A=200_000, ltcg112A=225_000),
            _deductions(),
        )
        new_r = res["newRegime"]
        self.assertEqual(new_r["normalTaxableIncome"], 1_150_000)
        self.assertEqual(new_r["rebate87A"], 55_000)  # 4-8L:20k + 8-11.5L:35k
        self.assertEqual(new_r["specialRateTax"], 52_500)  # 40,000 + 12,500
        self.assertEqual(new_r["taxAfterRebate"], 52_500)
        self.assertEqual(new_r["cess"], 2_100)
        self.assertEqual(new_r["totalTaxPayable"], 54_600)

    def test_chapter_via_does_not_reduce_special_rate_income(self):
        res = calculate_tax(
            "2025-26",
            "under60",
            _income(business=100_000, vda115BBH=500_000),
            _deductions(section80C=150_000),
        )
        old_r = res["oldRegime"]
        # 80C reduces normal income from 1L to 0, NEVER touches VDA 5L
        self.assertEqual(old_r["normalTaxableIncome"], 0)
        self.assertEqual(old_r["specialRateTax"], 150_000)  # 5L * 30%
        self.assertEqual(old_r["totalTaxPayable"], 156_000)  # + 4% cess

    def test_unexhausted_bel_shifts_to_111a_but_not_115bb_or_115bbh(self):
        res = calculate_tax(
            "2025-26",
            "under60",
            _income(business=200_000, stcg111A=300_000, lottery115BB=100_000),
            _deductions(),
        )
        new_r = res["newRegime"]
        # New FY 25-26 BEL = 4L; normal = 2L -> unexhausted BEL = 2L
        # STCG 3L - 2L BEL = 1L @ 20% = 20,000
        # Lottery 1L @ 30% = 30,000 (no BEL shift!)
        sr = {r["key"]: r for r in new_r["specialRateBreakdown"]}
        self.assertEqual(sr["stcg111A"]["belAdjusted"], 200_000)
        self.assertEqual(sr["stcg111A"]["tax"], 20_000)
        self.assertEqual(sr["lottery115BB"]["belAdjusted"], 0)
        self.assertEqual(sr["lottery115BB"]["tax"], 30_000)
        self.assertEqual(new_r["specialRateTax"], 50_000)


class TestSurchargeAndMarginalRelief(unittest.TestCase):
    def test_surcharge_marginal_relief_at_50L_boundary(self):
        at_50 = calculate_tax("2025-26", "under60", _income(business=5_000_000), _deductions())["newRegime"]
        at_50_5 = calculate_tax("2025-26", "under60", _income(business=5_050_000), _deductions())["newRegime"]
        self.assertEqual(at_50["surcharge"], 0)
        self.assertGreater(at_50_5["marginalReliefSurcharge"], 0)
        # Incremental tax + surcharge cannot exceed ₹50,000 extra income
        self.assertLessEqual(
            (at_50_5["taxAfterRebate"] + at_50_5["surcharge"]) - at_50["taxAfterRebate"],
            50_000,
        )

    def test_capital_gains_surcharge_capped_at_15_percent_above_2cr(self):
        res = calculate_tax(
            "2025-26",
            "under60",
            _income(business=10_000_000, ltcg112A=15_125_000),  # total > 2.5 Cr
            _deductions(),
        )
        new_r = res["newRegime"]
        self.assertEqual(new_r["surchargeRate"], 25.0)
        # Normal slab tax on 1 Cr = 25,80,000 -> @ 25% surcharge = 6,45,000
        # LTCG taxable = 1.5 Cr @ 12.5% = 18,75,000 -> @ capped 15% surcharge = 2,81,250
        expected_surcharge = round(new_r["slabTax"] * 0.25 + new_r["specialRateTax"] * 0.15)
        self.assertEqual(new_r["surcharge"], expected_surcharge)

    def test_old_regime_37_percent_vs_new_regime_25_percent_above_5cr(self):
        res = calculate_tax("2025-26", "under60", _income(business=60_000_000), _deductions())
        self.assertEqual(res["oldRegime"]["surchargeRate"], 37.0)
        self.assertEqual(res["newRegime"]["surchargeRate"], 25.0)
        self.assertEqual(res["recommendation"]["recommendedRegime"], "new")


class TestBreakdownRecommendationsAndValidation(unittest.TestCase):
    def test_calculation_steps_and_recommendations_populated(self):
        res = calculate_tax(
            "2025-26",
            "under60",
            _income(salary=1_450_000, capitalGains=85_000, interestIncome=42_000),
            _deductions(section80C=120_000, section80D=25_000),
        )
        self.assertGreaterEqual(len(res["newRegime"]["calculationSteps"]), 5)
        self.assertEqual(
            res["newRegime"]["calculationSteps"][-1]["amount"],
            res["newRegime"]["totalTaxPayable"],
        )
        recs = generate_structured_recommendations(res)
        self.assertTrue(any(r["category"] == "compliance" for r in recs))

    def test_invalid_inputs_rejected_by_schemas(self):
        for payload, fn in [
            ({"salary": -1}, schemas.validate_income),
            ({"stcg111A": -500}, schemas.validate_income),
            ({"vda115BBH": True}, schemas.validate_income),
            ({"lottery115BB": float("inf")}, schemas.validate_income),
            ({"ltcg112A": "not-a-number"}, schemas.validate_income),
            ({"section80CCD2": -100}, lambda d: schemas.validate_deductions(d, salary=100_000)),
            ({"hraExemption": 200_000}, lambda d: schemas.validate_deductions(d, salary=100_000)),
        ]:
            with self.assertRaises(ValidationError):
                fn(payload)

        with self.assertRaises(ValidationError):
            schemas.validate_financial_year("2020-21")

        with self.assertRaises(ValidationError):
            schemas.validate_age_category("invalid")


if __name__ == "__main__":
    unittest.main()
