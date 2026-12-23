"""Deterministic Indian Income Tax Calculation Engine (FY 2025-26 & FY 2024-25).

Implements Finance Act 2025 (AY 2026-27) and Finance (No. 2) Act 2024 (AY 2025-26)
provisions for resident individual taxpayers without relying on any LLM.
"""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

# Statutory caps & special-rate constants (Income-tax Act, 1961 — FY 2025-26 / AY 2026-27)
STD_DEDUCTION_OLD = 50_000          # Sec 16(ia)
STD_DEDUCTION_NEW = 75_000          # Sec 16(ia) proviso for Sec 115BAC(1A)
SEC_80C_CAP = 150_000               # Sec 80C / 80CCE
SEC_80CCD1B_CAP = 50_000            # Sec 80CCD(1B) NPS Tier-1 additional
SEC_80CCD2_RATE_OLD = 0.10          # Conservative private-sector cap (14% for govt)
SEC_80CCD2_RATE_NEW = 0.14          # Finance (No. 2) Act 2024: 14% for all employees u/s 115BAC
SEC_80D_SELF_UNDER60 = 25_000
SEC_80D_SELF_SENIOR = 50_000
SEC_80D_COMBINED_UNDER60 = 75_000   # ₹25k self + ₹50k senior parents
SEC_80D_COMBINED_SENIOR = 100_000   # ₹50k senior self + ₹50k senior parents
SEC_24B_SELF_OCCUPIED_CAP = 200_000
HOUSE_PROPERTY_LOSS_SETOFF_CAP = -200_000  # Sec 71(3A)

LTCG_112A_EXEMPTION = 125_000       # Sec 112A annual exemption (w.e.f. 23 Jul 2024)
STCG_111A_RATE = 20.0               # Sec 111A listed equity / equity MF (w.e.f. 23 Jul 2024)
LTCG_112A_RATE = 12.5               # Sec 112A listed equity / equity MF (w.e.f. 23 Jul 2024)
LTCG_112_RATE = 12.5                # Sec 112 other long-term capital gains
LOTTERY_115BB_RATE = 30.0           # Sec 115BB casual winnings
VDA_115BBH_RATE = 30.0              # Sec 115BBH virtual digital assets (crypto/NFTs)
CESS_RATE = 0.04                    # Health & Education Cess (4%)

OLD_REBATE_LIMIT = 500_000
OLD_REBATE_MAX = 12_500


def _round_half_up_int(amount: float | Decimal) -> int:
    """Standard half-up rounding to nearest rupee."""
    return int(Decimal(str(amount)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def _round_to_ten(amount: float | Decimal) -> int:
    """Round to the nearest multiple of ₹10 (half-up) per Sections 288A & 288B."""
    val = Decimal(str(max(0.0, float(amount))))
    return int((val / Decimal("10")).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * Decimal("10"))


def _compute_slabs(
    taxable_income: float, brackets: list[tuple[float, float | None, float, str]]
) -> tuple[list[dict[str, Any]], int]:
    total_tax = 0.0
    breakdown: list[dict[str, Any]] = []

    for low, high, rate, label in brackets:
        if taxable_income <= low:
            breakdown.append(
                {"label": label, "rate": rate, "taxableAmount": 0, "tax": 0}
            )
            continue
        upper = taxable_income if high is None else min(taxable_income, high)
        amount_in_slab = max(0.0, upper - low)
        tax = amount_in_slab * (rate / 100.0)
        total_tax += tax
        breakdown.append(
            {
                "label": label,
                "rate": rate,
                "taxableAmount": _round_half_up_int(amount_in_slab),
                "tax": _round_half_up_int(tax),
            }
        )

    return breakdown, _round_half_up_int(total_tax)


def _old_regime_brackets(age_category: str) -> tuple[list[tuple[float, float | None, float, str]], int]:
    """Return (slabs, basic_exemption_limit) for Old Tax Regime."""
    if age_category == "superSenior80Plus":
        return (
            [
                (0, 500_000, 0, "Up to ₹5,00,000"),
                (500_000, 1_000_000, 20, "₹5,00,001 – ₹10,00,000"),
                (1_000_000, None, 30, "Above ₹10,00,000"),
            ],
            500_000,
        )
    if age_category == "senior60to79":
        return (
            [
                (0, 300_000, 0, "Up to ₹3,00,000"),
                (300_000, 500_000, 5, "₹3,00,001 – ₹5,00,000"),
                (500_000, 1_000_000, 20, "₹5,00,001 – ₹10,00,000"),
                (1_000_000, None, 30, "Above ₹10,00,000"),
            ],
            300_000,
        )
    return (
        [
            (0, 250_000, 0, "Up to ₹2,50,000"),
            (250_000, 500_000, 5, "₹2,50,001 – ₹5,00,000"),
            (500_000, 1_000_000, 20, "₹5,00,001 – ₹10,00,000"),
            (1_000_000, None, 30, "Above ₹10,00,000"),
        ],
        250_000,
    )


def _new_regime_config(
    financial_year: str,
) -> tuple[list[tuple[float, float | None, float, str]], int, int, int]:
    """Return (slabs, basic_exemption_limit, rebate_income_limit, rebate_max_amount)."""
    if financial_year == "2024-25":
        return (
            [
                (0, 300_000, 0, "Up to ₹3,00,000"),
                (300_000, 700_000, 5, "₹3,00,001 – ₹7,00,000"),
                (700_000, 1_000_000, 10, "₹7,00,001 – ₹10,00,000"),
                (1_000_000, 1_200_000, 15, "₹10,00,001 – ₹12,00,000"),
                (1_200_000, 1_500_000, 20, "₹12,00,001 – ₹15,00,000"),
                (1_500_000, None, 30, "Above ₹15,00,000"),
            ],
            300_000,
            700_000,
            25_000,
        )

    # Default: FY 2025-26 (AY 2026-27) Finance Act 2025 slabs under Sec 115BAC(1A)
    return (
        [
            (0, 400_000, 0, "Up to ₹4,00,000"),
            (400_000, 800_000, 5, "₹4,00,001 – ₹8,00,000"),
            (800_000, 1_200_000, 10, "₹8,00,001 – ₹12,00,000"),
            (1_200_000, 1_600_000, 15, "₹12,00,001 – ₹16,00,000"),
            (1_600_000, 2_000_000, 20, "₹16,00,001 – ₹20,00,000"),
            (2_000_000, 2_400_000, 25, "₹20,00,001 – ₹24,00,000"),
            (2_400_000, None, 30, "Above ₹24,00,000"),
        ],
        400_000,
        1_200_000,
        60_000,
    )


def _extract_special_income(income: dict[str, float]) -> dict[str, float]:
    return {
        "stcg111A": float(income.get("stcg111A", 0.0) or 0.0),
        "ltcg112A": float(income.get("ltcg112A", 0.0) or 0.0),
        "ltcg112": float(income.get("ltcg112", 0.0) or 0.0),
        "lottery115BB": float(income.get("lottery115BB", 0.0) or 0.0),
        "vda115BBH": float(income.get("vda115BBH", 0.0) or 0.0),
    }


def _compute_special_rate_tax(
    special: dict[str, float],
    normal_taxable: float,
    basic_exemption_limit: float,
) -> tuple[list[dict[str, Any]], int, int, int, int]:
    """Compute special-rate tax separately with resident BEL shift and ₹1.25L 112A exemption.

    Returns:
        (breakdown_rows, capped_15pct_cg_tax, uncapped_casual_vda_tax, total_taxable_special, total_gross_special)
    """
    unexhausted_bel = max(0.0, basic_exemption_limit - normal_taxable)

    # First apply ₹1,25,000 statutory annual exemption to Sec 112A LTCG
    ltcg112a_exemption = min(special["ltcg112A"], LTCG_112A_EXEMPTION)
    ltcg112a_after_ex = max(0.0, special["ltcg112A"] - ltcg112a_exemption)

    # Shift unexhausted basic exemption limit in the taxpayer's most beneficial rate order:
    # STCG 111A (20%) -> LTCG 112 (12.5%) -> LTCG 112A (12.5%).
    # Never applicable against Sec 115BB (lottery) or Sec 115BBH (VDA).
    stcg_bel = min(special["stcg111A"], unexhausted_bel)
    unexhausted_bel -= stcg_bel
    stcg_taxable = max(0.0, special["stcg111A"] - stcg_bel)

    ltcg112_bel = min(special["ltcg112"], unexhausted_bel)
    unexhausted_bel -= ltcg112_bel
    ltcg112_taxable = max(0.0, special["ltcg112"] - ltcg112_bel)

    ltcg112a_bel = min(ltcg112a_after_ex, unexhausted_bel)
    ltcg112a_taxable = max(0.0, ltcg112a_after_ex - ltcg112a_bel)

    stcg_tax = _round_half_up_int(stcg_taxable * (STCG_111A_RATE / 100.0))
    ltcg112a_tax = _round_half_up_int(ltcg112a_taxable * (LTCG_112A_RATE / 100.0))
    ltcg112_tax = _round_half_up_int(ltcg112_taxable * (LTCG_112_RATE / 100.0))
    lottery_tax = _round_half_up_int(special["lottery115BB"] * (LOTTERY_115BB_RATE / 100.0))
    vda_tax = _round_half_up_int(special["vda115BBH"] * (VDA_115BBH_RATE / 100.0))

    rows: list[dict[str, Any]] = [
        {
            "key": "stcg111A",
            "section": "Sec 111A",
            "label": "Listed Equity STCG (STT paid)",
            "rate": STCG_111A_RATE,
            "grossAmount": _round_half_up_int(special["stcg111A"]),
            "exemptionApplied": 0,
            "belAdjusted": _round_half_up_int(stcg_bel),
            "taxableAmount": _round_half_up_int(stcg_taxable),
            "tax": stcg_tax,
            "surchargeCap": 15,
            "note": "Flat 20% w.e.f. 23 Jul 2024; surcharge capped at 15%",
        },
        {
            "key": "ltcg112A",
            "section": "Sec 112A",
            "label": "Listed Equity LTCG (STT paid)",
            "rate": LTCG_112A_RATE,
            "grossAmount": _round_half_up_int(special["ltcg112A"]),
            "exemptionApplied": _round_half_up_int(ltcg112a_exemption),
            "belAdjusted": _round_half_up_int(ltcg112a_bel),
            "taxableAmount": _round_half_up_int(ltcg112a_taxable),
            "tax": ltcg112a_tax,
            "surchargeCap": 15,
            "note": "₹1,25,000 annual exemption; 12.5% above limit; surcharge capped at 15%",
        },
        {
            "key": "ltcg112",
            "section": "Sec 112",
            "label": "Other Long-Term Capital Gains",
            "rate": LTCG_112_RATE,
            "grossAmount": _round_half_up_int(special["ltcg112"]),
            "exemptionApplied": 0,
            "belAdjusted": _round_half_up_int(ltcg112_bel),
            "taxableAmount": _round_half_up_int(ltcg112_taxable),
            "tax": ltcg112_tax,
            "surchargeCap": 15,
            "note": "12.5% without indexation; surcharge capped at 15%",
        },
        {
            "key": "lottery115BB",
            "section": "Sec 115BB",
            "label": "Lottery / Casual / Game Winnings",
            "rate": LOTTERY_115BB_RATE,
            "grossAmount": _round_half_up_int(special["lottery115BB"]),
            "exemptionApplied": 0,
            "belAdjusted": 0,
            "taxableAmount": _round_half_up_int(special["lottery115BB"]),
            "tax": lottery_tax,
            "surchargeCap": None,
            "note": "Flat 30%; no deductions, basic exemption shift, or 87A rebate",
        },
        {
            "key": "vda115BBH",
            "section": "Sec 115BBH",
            "label": "Crypto / Virtual Digital Assets (VDA)",
            "rate": VDA_115BBH_RATE,
            "grossAmount": _round_half_up_int(special["vda115BBH"]),
            "exemptionApplied": 0,
            "belAdjusted": 0,
            "taxableAmount": _round_half_up_int(special["vda115BBH"]),
            "tax": vda_tax,
            "surchargeCap": None,
            "note": "Flat 30% on net gains; no deductions, loss set-off, or 87A rebate",
        },
    ]

    capped_cg_tax = stcg_tax + ltcg112a_tax + ltcg112_tax
    uncapped_special_tax = lottery_tax + vda_tax
    total_taxable_special = _round_half_up_int(
        stcg_taxable + ltcg112a_taxable + ltcg112_taxable + special["lottery115BB"] + special["vda115BBH"]
    )
    total_gross_special = _round_half_up_int(sum(special.values()))
    return rows, capped_cg_tax, uncapped_special_tax, total_taxable_special, total_gross_special


def _compute_surcharge_with_caps(
    total_taxable_income: float,
    normal_taxable_income: float,
    normal_tax_after_rebate: int,
    capped_cg_tax: int,
    uncapped_special_tax: int,
    regime: str,
    brackets: list[tuple[float, float | None, float, str]],
    special_rows: list[dict[str, Any]],
) -> tuple[int, int, float]:
    """Compute surcharge separating 15%-capped capital gains from uncapped income,
    with exact threshold-boundary marginal relief.

    Returns: (surcharge, marginal_relief, applied_normal_surcharge_percent)
    """
    total_base_tax = normal_tax_after_rebate + capped_cg_tax + uncapped_special_tax
    if total_base_tax <= 0 or total_taxable_income <= 5_000_000:
        return 0, 0, 0.0

    thresholds = (
        [(5_000_000, 0.10), (10_000_000, 0.15), (20_000_000, 0.25)]
        if regime == "new"
        else [(5_000_000, 0.10), (10_000_000, 0.15), (20_000_000, 0.25), (50_000_000, 0.37)]
    )

    active_idx = 0
    for idx, (limit, _) in enumerate(thresholds):
        if total_taxable_income > limit:
            active_idx = idx

    limit, normal_rate = thresholds[active_idx]
    prev_rate = 0.0 if active_idx == 0 else thresholds[active_idx - 1][1]
    cg_rate = min(normal_rate, 0.15)
    prev_cg_rate = min(prev_rate, 0.15)

    uncapped_tax = normal_tax_after_rebate + uncapped_special_tax
    raw_surcharge = (uncapped_tax * normal_rate) + (capped_cg_tax * cg_rate)
    total_with_surcharge = total_base_tax + raw_surcharge

    # Recompute exact tax at the surcharge boundary by removing excess income from
    # the highest marginal source (normal slab -> uncapped special -> capped capital gains)
    excess = max(0.0, total_taxable_income - limit)
    rem_excess = excess

    adj_normal = max(0.0, normal_taxable_income - rem_excess)
    rem_excess = max(0.0, rem_excess - normal_taxable_income)
    _, boundary_normal_tax = _compute_slabs(adj_normal, brackets)

    # Remove remaining excess from uncapped special (30%) first, then capped CG (20%, then 12.5%)
    special_by_key = {r["key"]: r for r in special_rows}

    def _reduce_bucket(key: str, rate_pct: float, remaining: float) -> tuple[float, float]:
        amt = float(special_by_key[key]["taxableAmount"])
        reduced = min(amt, remaining)
        kept = max(0.0, amt - reduced)
        return kept * (rate_pct / 100.0), max(0.0, remaining - reduced)

    lot_t, rem_excess = _reduce_bucket("lottery115BB", LOTTERY_115BB_RATE, rem_excess)
    vda_t, rem_excess = _reduce_bucket("vda115BBH", VDA_115BBH_RATE, rem_excess)
    stcg_t, rem_excess = _reduce_bucket("stcg111A", STCG_111A_RATE, rem_excess)
    ltcg112_t, rem_excess = _reduce_bucket("ltcg112", LTCG_112_RATE, rem_excess)
    ltcg112a_t, _ = _reduce_bucket("ltcg112A", LTCG_112A_RATE, rem_excess)

    boundary_uncapped_tax = boundary_normal_tax + lot_t + vda_t
    boundary_capped_tax = stcg_t + ltcg112_t + ltcg112a_t
    tax_at_limit_with_surcharge = (
        boundary_uncapped_tax * (1.0 + prev_rate)
        + boundary_capped_tax * (1.0 + prev_cg_rate)
    )
    max_allowed = tax_at_limit_with_surcharge + excess

    marginal_relief = 0
    if total_with_surcharge > max_allowed:
        marginal_relief = _round_half_up_int(total_with_surcharge - max_allowed)

    surcharge = max(0, _round_half_up_int(raw_surcharge - marginal_relief))
    return surcharge, max(0, marginal_relief), round(normal_rate * 100, 2)


def _build_steps(
    *,
    normal_gross: int,
    special_gross: int,
    gross_total: int,
    standard_deduction: int,
    total_deductions: int,
    normal_taxable: int,
    special_taxable: int,
    total_taxable: int,
    slab_tax: int,
    special_tax: int,
    rebate_87a: int,
    marginal_relief_rebate: int,
    surcharge: int,
    marginal_relief_surcharge: int,
    surcharge_rate: float,
    cess: int,
    total_tax_payable: int,
) -> list[dict[str, Any]]:
    steps: list[dict[str, Any]] = [
        {
            "step": 1,
            "label": "Gross Total Income",
            "detail": (
                f"Normal income ₹{normal_gross:,.0f} + special-rate income ₹{special_gross:,.0f}"
                if special_gross > 0
                else "Salary, house property, business, interest, and other income"
            ),
            "amount": gross_total,
            "kind": "base",
        },
        {
            "step": 2,
            "label": "Less: Eligible Deductions & Exemptions",
            "detail": (
                f"Includes ₹{standard_deduction:,.0f} standard deduction; applied only against normal slab income"
            ),
            "amount": -total_deductions,
            "kind": "deduction",
        },
        {
            "step": 3,
            "label": "Net Taxable Income (rounded u/s 288A)",
            "detail": (
                f"Normal slab income ₹{normal_taxable:,.0f} + special-rate taxable income ₹{special_taxable:,.0f}"
                if special_taxable > 0
                else "Rounded to the nearest multiple of ₹10"
            ),
            "amount": total_taxable,
            "kind": "subtotal",
        },
        {
            "step": 4,
            "label": "Income Tax on Normal Slabs",
            "detail": "Computed progressively using applicable slab rates",
            "amount": slab_tax,
            "kind": "tax",
        },
    ]

    next_step = 5
    if special_tax > 0:
        steps.append(
            {
                "step": next_step,
                "label": "Add: Tax on Special-Rate Income",
                "detail": "Sec 111A (20%), Sec 112A (12.5% > ₹1.25L), Sec 112 (12.5%), Sec 115BB / 115BBH (30%)",
                "amount": special_tax,
                "kind": "tax",
            }
        )
        next_step += 1

    total_rebate = rebate_87a + marginal_relief_rebate
    if total_rebate > 0:
        detail = "Section 87A rebate on normal slab tax"
        if marginal_relief_rebate > 0 and rebate_87a == 0:
            detail = "Section 87A marginal relief capping slab tax to excess over threshold"
        steps.append(
            {
                "step": next_step,
                "label": "Less: Rebate u/s 87A & Marginal Relief",
                "detail": detail,
                "amount": -total_rebate,
                "kind": "relief",
            }
        )
        next_step += 1

    if surcharge > 0 or marginal_relief_surcharge > 0:
        detail = f"Surcharge at {surcharge_rate:g}% (capital gains u/s 111A/112/112A capped at 15%)"
        if marginal_relief_surcharge > 0:
            detail += f"; includes ₹{marginal_relief_surcharge:,.0f} marginal relief"
        steps.append(
            {
                "step": next_step,
                "label": "Add: Surcharge",
                "detail": detail,
                "amount": surcharge,
                "kind": "tax",
            }
        )
        next_step += 1

    steps.append(
        {
            "step": next_step,
            "label": "Add: Health & Education Cess (4%)",
            "detail": "4% on total tax after rebate plus surcharge",
            "amount": cess,
            "kind": "tax",
        }
    )
    steps.append(
        {
            "step": next_step + 1,
            "label": "Final Tax Payable (rounded u/s 288B)",
            "detail": "Rounded to the nearest multiple of ₹10",
            "amount": total_tax_payable,
            "kind": "total",
        }
    )
    return steps


def _calculate_old_regime(
    income: dict[str, float],
    deductions: dict[str, float],
    age_category: str,
) -> dict[str, Any]:
    special = _extract_special_income(income)
    normal_gross = max(
        0.0,
        income["salary"]
        + max(income["houseProperty"], HOUSE_PROPERTY_LOSS_SETOFF_CAP)
        + income["business"]
        + income["capitalGains"]
        + income["otherIncome"]
        + income["interestIncome"],
    )

    std_ded = min(income["salary"], STD_DEDUCTION_OLD)
    hra_allowed = min(deductions["hraExemption"], income["salary"]) if income["salary"] > 0 else 0.0
    sec_80c = min(deductions["section80C"], SEC_80C_CAP)
    cap_80d = SEC_80D_COMBINED_UNDER60 if age_category == "under60" else SEC_80D_COMBINED_SENIOR
    sec_80d = min(deductions["section80D"], cap_80d)
    sec_80ccd1b = min(deductions["section80CCD1B"], SEC_80CCD1B_CAP)
    ccd2_claimed = float(deductions.get("section80CCD2", 0.0) or 0.0)
    ccd2_cap = income["salary"] * SEC_80CCD2_RATE_OLD
    sec_80ccd2 = min(ccd2_claimed, ccd2_cap) if income["salary"] > 0 else 0.0
    sec_80e = deductions["section80E"]
    sec_80g = deductions["section80G"]
    home_loan = min(deductions["homeLoanInterest"], SEC_24B_SELF_OCCUPIED_CAP)
    other = deductions["otherDeductions"]

    applied: list[dict[str, Any]] = [
        {
            "key": "standardDeduction",
            "label": "Standard Deduction (Sec 16(ia))",
            "claimed": STD_DEDUCTION_OLD if income["salary"] > 0 else 0,
            "allowed": _round_half_up_int(std_ded),
            "cap": STD_DEDUCTION_OLD,
            "note": "Applicable to salaried taxpayers & pensioners",
        },
        {
            "key": "hraExemption",
            "label": "HRA Exemption (Sec 10(13A))",
            "claimed": _round_half_up_int(deductions["hraExemption"]),
            "allowed": _round_half_up_int(hra_allowed),
            "cap": None,
            "note": "Actual eligible exemption" if income["salary"] > 0 else "Requires salary income",
        },
        {
            "key": "section80C",
            "label": "Section 80C (PPF, ELSS, EPF, LIC)",
            "claimed": _round_half_up_int(deductions["section80C"]),
            "allowed": _round_half_up_int(sec_80c),
            "cap": SEC_80C_CAP,
            "note": "Statutory ceiling ₹1,50,000",
        },
        {
            "key": "section80D",
            "label": "Section 80D (Health Insurance)",
            "claimed": _round_half_up_int(deductions["section80D"]),
            "allowed": _round_half_up_int(sec_80d),
            "cap": cap_80d,
            "note": (
                "₹25,000 self/family + up to ₹50,000 senior parents"
                if age_category == "under60"
                else "₹50,000 senior self + up to ₹50,000 senior parents"
            ),
        },
        {
            "key": "section80CCD1B",
            "label": "Section 80CCD(1B) (NPS Tier-1)",
            "claimed": _round_half_up_int(deductions["section80CCD1B"]),
            "allowed": _round_half_up_int(sec_80ccd1b),
            "cap": SEC_80CCD1B_CAP,
            "note": "Additional ₹50,000 over Section 80C",
        },
        {
            "key": "section80E",
            "label": "Section 80E (Education Loan Interest)",
            "claimed": _round_half_up_int(deductions["section80E"]),
            "allowed": _round_half_up_int(sec_80e),
            "cap": None,
            "note": "No upper ceiling on interest paid (up to 8 years)",
        },
        {
            "key": "section80G",
            "label": "Section 80G (Eligible Donations)",
            "claimed": _round_half_up_int(deductions["section80G"]),
            "allowed": _round_half_up_int(sec_80g),
            "cap": None,
            "note": "Enter qualifying deductible portion",
        },
        {
            "key": "homeLoanInterest",
            "label": "Home Loan Interest (Sec 24(b))",
            "claimed": _round_half_up_int(deductions["homeLoanInterest"]),
            "allowed": _round_half_up_int(home_loan),
            "cap": SEC_24B_SELF_OCCUPIED_CAP,
            "note": "Self-occupied property cap ₹2,00,000",
        },
        {
            "key": "otherDeductions",
            "label": "Other Deductions (80TTA/80TTB/etc.)",
            "claimed": _round_half_up_int(deductions["otherDeductions"]),
            "allowed": _round_half_up_int(other),
            "cap": None,
            "note": "80TTA up to ₹10,000 (<60 yrs) or 80TTB up to ₹50,000 (60+ yrs)",
        },
    ]

    if ccd2_claimed > 0:
        applied.append(
            {
                "key": "section80CCD2",
                "label": "Employer NPS (Sec 80CCD(2))",
                "claimed": _round_half_up_int(ccd2_claimed),
                "allowed": _round_half_up_int(sec_80ccd2),
                "cap": _round_half_up_int(ccd2_cap) if income["salary"] > 0 else 0,
                "note": "Capped at 10% of salary (14% for govt employees)",
            }
        )

    raw_deductions_total = (
        std_ded
        + hra_allowed
        + sec_80c
        + sec_80d
        + sec_80ccd1b
        + sec_80ccd2
        + sec_80e
        + sec_80g
        + home_loan
        + other
    )
    # Chapter VI-A & standard deduction apply strictly against normal slab income
    effective_deductions = min(normal_gross, raw_deductions_total)
    normal_taxable = _round_to_ten(max(0.0, normal_gross - effective_deductions))

    brackets, bel = _old_regime_brackets(age_category)
    slab_breakdown, slab_tax = _compute_slabs(normal_taxable, brackets)

    special_rows, capped_cg_tax, uncapped_special_tax, special_taxable, special_gross = (
        _compute_special_rate_tax(special, normal_taxable, bel)
    )
    special_tax = capped_cg_tax + uncapped_special_tax
    gross_total = _round_half_up_int(normal_gross + special_gross)
    total_taxable = _round_to_ten(normal_taxable + special_taxable)
    tax_before_rebate = slab_tax + special_tax

    # Old Regime Sec 87A: eligible if total taxable income <= ₹5,00,000; max ₹12,500;
    # cannot be claimed against LTCG 112A (Sec 112A(6)), 115BB, or 115BBH.
    rebate_87a = 0
    if total_taxable <= OLD_REBATE_LIMIT:
        eligible_for_rebate = slab_tax + sum(
            r["tax"] for r in special_rows if r["key"] in ("stcg111A", "ltcg112")
        )
        rebate_87a = min(eligible_for_rebate, OLD_REBATE_MAX)

    normal_tax_after_rebate = max(0, slab_tax - min(slab_tax, rebate_87a))
    remaining_rebate = max(0, rebate_87a - slab_tax)
    capped_cg_after_rebate = max(0, capped_cg_tax - remaining_rebate)
    tax_after_rebate = max(0, tax_before_rebate - rebate_87a)

    surcharge, marginal_relief_surcharge, surcharge_rate = _compute_surcharge_with_caps(
        total_taxable_income=total_taxable,
        normal_taxable_income=normal_taxable,
        normal_tax_after_rebate=normal_tax_after_rebate,
        capped_cg_tax=capped_cg_after_rebate,
        uncapped_special_tax=uncapped_special_tax,
        regime="old",
        brackets=brackets,
        special_rows=special_rows,
    )

    cess = _round_half_up_int((tax_after_rebate + surcharge) * CESS_RATE)
    total_tax = _round_to_ten(tax_after_rebate + surcharge + cess)
    effective_rate = round((total_tax / gross_total) * 100, 2) if gross_total > 0 else 0.0

    steps = _build_steps(
        normal_gross=_round_half_up_int(normal_gross),
        special_gross=special_gross,
        gross_total=gross_total,
        standard_deduction=_round_half_up_int(std_ded),
        total_deductions=_round_half_up_int(effective_deductions),
        normal_taxable=normal_taxable,
        special_taxable=special_taxable,
        total_taxable=total_taxable,
        slab_tax=slab_tax,
        special_tax=special_tax,
        rebate_87a=rebate_87a,
        marginal_relief_rebate=0,
        surcharge=surcharge,
        marginal_relief_surcharge=marginal_relief_surcharge,
        surcharge_rate=surcharge_rate,
        cess=cess,
        total_tax_payable=total_tax,
    )

    return {
        "regime": "old",
        "regimeName": "Old Tax Regime",
        "grossTotalIncome": gross_total,
        "normalIncomeGross": _round_half_up_int(normal_gross),
        "specialRateIncomeGross": special_gross,
        "standardDeduction": _round_half_up_int(std_ded),
        "totalDeductions": _round_half_up_int(effective_deductions),
        "appliedDeductions": applied,
        "normalTaxableIncome": normal_taxable,
        "specialRateTaxableIncome": special_taxable,
        "taxableIncome": total_taxable,
        "slabBreakdown": slab_breakdown,
        "specialRateBreakdown": special_rows,
        "slabTax": slab_tax,
        "specialRateTax": special_tax,
        "taxBeforeRebate": tax_before_rebate,
        "rebate87A": rebate_87a,
        "marginalReliefRebate": 0,
        "taxAfterRebate": tax_after_rebate,
        "surchargeRate": surcharge_rate,
        "surcharge": surcharge,
        "marginalReliefSurcharge": marginal_relief_surcharge,
        "cess": cess,
        "totalTaxPayable": total_tax,
        "effectiveTaxRate": effective_rate,
        "calculationSteps": steps,
    }


def _calculate_new_regime(
    income: dict[str, float],
    deductions: dict[str, float],
    financial_year: str,
) -> dict[str, Any]:
    special = _extract_special_income(income)
    # Under Sec 115BAC, self-occupied house property loss cannot be set off against other heads
    normal_gross = max(
        0.0,
        income["salary"]
        + max(0.0, income["houseProperty"])
        + income["business"]
        + income["capitalGains"]
        + income["otherIncome"]
        + income["interestIncome"],
    )

    std_ded = min(income["salary"], STD_DEDUCTION_NEW)
    ccd2_claimed = float(deductions.get("section80CCD2", 0.0) or 0.0)
    ccd2_cap = income["salary"] * SEC_80CCD2_RATE_NEW
    sec_80ccd2 = min(ccd2_claimed, ccd2_cap) if income["salary"] > 0 else 0.0

    applied: list[dict[str, Any]] = [
        {
            "key": "standardDeduction",
            "label": "Standard Deduction (Sec 16(ia))",
            "claimed": STD_DEDUCTION_NEW if income["salary"] > 0 else 0,
            "allowed": _round_half_up_int(std_ded),
            "cap": STD_DEDUCTION_NEW,
            "note": f"Enhanced ₹75,000 deduction under FY {financial_year} New Regime",
        },
        {
            "key": "chapterVI",
            "label": "Chapter VI-A & HRA Deductions",
            "claimed": 0,
            "allowed": 0,
            "cap": 0,
            "note": "Not eligible under New Tax Regime (Sec 115BAC)",
        },
    ]

    if ccd2_claimed > 0:
        applied.append(
            {
                "key": "section80CCD2",
                "label": "Employer NPS (Sec 80CCD(2))",
                "claimed": _round_half_up_int(ccd2_claimed),
                "allowed": _round_half_up_int(sec_80ccd2),
                "cap": _round_half_up_int(ccd2_cap) if income["salary"] > 0 else 0,
                "note": "Allowed under New Regime up to 14% of salary",
            }
        )

    raw_deductions_total = std_ded + sec_80ccd2
    effective_deductions = min(normal_gross, raw_deductions_total)
    normal_taxable = _round_to_ten(max(0.0, normal_gross - effective_deductions))

    brackets, bel, rebate_limit, rebate_max = _new_regime_config(financial_year)
    slab_breakdown, slab_tax = _compute_slabs(normal_taxable, brackets)

    special_rows, capped_cg_tax, uncapped_special_tax, special_taxable, special_gross = (
        _compute_special_rate_tax(special, normal_taxable, bel)
    )
    special_tax = capped_cg_tax + uncapped_special_tax
    gross_total = _round_half_up_int(normal_gross + special_gross)
    total_taxable = _round_to_ten(normal_taxable + special_taxable)
    tax_before_rebate = slab_tax + special_tax

    # Finance Act 2025: Sec 87A rebate & marginal relief apply strictly to normal slab income
    # (never against special-rate incomes u/s 111A, 112, 112A, 115BB, 115BBH).
    rebate_87a = 0
    marginal_relief_rebate = 0
    if normal_taxable <= rebate_limit:
        rebate_87a = min(slab_tax, rebate_max)
    else:
        excess = normal_taxable - rebate_limit
        if slab_tax > excess:
            marginal_relief_rebate = _round_half_up_int(slab_tax - excess)

    normal_tax_after_rebate = max(0, slab_tax - rebate_87a - marginal_relief_rebate)
    tax_after_rebate = normal_tax_after_rebate + special_tax

    surcharge, marginal_relief_surcharge, surcharge_rate = _compute_surcharge_with_caps(
        total_taxable_income=total_taxable,
        normal_taxable_income=normal_taxable,
        normal_tax_after_rebate=normal_tax_after_rebate,
        capped_cg_tax=capped_cg_tax,
        uncapped_special_tax=uncapped_special_tax,
        regime="new",
        brackets=brackets,
        special_rows=special_rows,
    )

    cess = _round_half_up_int((tax_after_rebate + surcharge) * CESS_RATE)
    total_tax = _round_to_ten(tax_after_rebate + surcharge + cess)
    effective_rate = round((total_tax / gross_total) * 100, 2) if gross_total > 0 else 0.0

    steps = _build_steps(
        normal_gross=_round_half_up_int(normal_gross),
        special_gross=special_gross,
        gross_total=gross_total,
        standard_deduction=_round_half_up_int(std_ded),
        total_deductions=_round_half_up_int(effective_deductions),
        normal_taxable=normal_taxable,
        special_taxable=special_taxable,
        total_taxable=total_taxable,
        slab_tax=slab_tax,
        special_tax=special_tax,
        rebate_87a=rebate_87a,
        marginal_relief_rebate=marginal_relief_rebate,
        surcharge=surcharge,
        marginal_relief_surcharge=marginal_relief_surcharge,
        surcharge_rate=surcharge_rate,
        cess=cess,
        total_tax_payable=total_tax,
    )

    return {
        "regime": "new",
        "regimeName": "New Tax Regime (u/s 115BAC)",
        "grossTotalIncome": gross_total,
        "normalIncomeGross": _round_half_up_int(normal_gross),
        "specialRateIncomeGross": special_gross,
        "standardDeduction": _round_half_up_int(std_ded),
        "totalDeductions": _round_half_up_int(effective_deductions),
        "appliedDeductions": applied,
        "normalTaxableIncome": normal_taxable,
        "specialRateTaxableIncome": special_taxable,
        "taxableIncome": total_taxable,
        "slabBreakdown": slab_breakdown,
        "specialRateBreakdown": special_rows,
        "slabTax": slab_tax,
        "specialRateTax": special_tax,
        "taxBeforeRebate": tax_before_rebate,
        "rebate87A": rebate_87a,
        "marginalReliefRebate": marginal_relief_rebate,
        "taxAfterRebate": tax_after_rebate,
        "surchargeRate": surcharge_rate,
        "surcharge": surcharge,
        "marginalReliefSurcharge": marginal_relief_surcharge,
        "cess": cess,
        "totalTaxPayable": total_tax,
        "effectiveTaxRate": effective_rate,
        "calculationSteps": steps,
    }


def _find_allowed(regime_result: dict[str, Any], key: str) -> float:
    for item in regime_result.get("appliedDeductions", []):
        if item.get("key") == key:
            return float(item.get("allowed", 0))
    return 0.0


def calculate_tax(
    financial_year: str,
    age_category: str,
    income: dict[str, float],
    deductions: dict[str, float],
) -> dict[str, Any]:
    """Run deterministic tax comparison returning a complete structured JSON contract."""
    # Ensure optional keys exist with clean float defaults
    norm_income = {
        "salary": float(income.get("salary", 0.0) or 0.0),
        "houseProperty": float(income.get("houseProperty", 0.0) or 0.0),
        "business": float(income.get("business", 0.0) or 0.0),
        "capitalGains": float(income.get("capitalGains", 0.0) or 0.0),
        "otherIncome": float(income.get("otherIncome", 0.0) or 0.0),
        "interestIncome": float(income.get("interestIncome", 0.0) or 0.0),
        "stcg111A": float(income.get("stcg111A", 0.0) or 0.0),
        "ltcg112A": float(income.get("ltcg112A", 0.0) or 0.0),
        "ltcg112": float(income.get("ltcg112", 0.0) or 0.0),
        "lottery115BB": float(income.get("lottery115BB", 0.0) or 0.0),
        "vda115BBH": float(income.get("vda115BBH", 0.0) or 0.0),
    }
    norm_deductions = {
        "section80C": float(deductions.get("section80C", 0.0) or 0.0),
        "section80D": float(deductions.get("section80D", 0.0) or 0.0),
        "section80CCD1B": float(deductions.get("section80CCD1B", 0.0) or 0.0),
        "section80CCD2": float(deductions.get("section80CCD2", 0.0) or 0.0),
        "section80E": float(deductions.get("section80E", 0.0) or 0.0),
        "section80G": float(deductions.get("section80G", 0.0) or 0.0),
        "hraExemption": float(deductions.get("hraExemption", 0.0) or 0.0),
        "homeLoanInterest": float(deductions.get("homeLoanInterest", 0.0) or 0.0),
        "otherDeductions": float(deductions.get("otherDeductions", 0.0) or 0.0),
    }

    old_res = _calculate_old_regime(norm_income, norm_deductions, age_category)
    new_res = _calculate_new_regime(norm_income, norm_deductions, financial_year)

    diff = abs(old_res["totalTaxPayable"] - new_res["totalTaxPayable"])
    _, _, rebate_limit, rebate_max = _new_regime_config(financial_year)

    if old_res["totalTaxPayable"] < new_res["totalTaxPayable"]:
        rec_regime = "old"
        headline = f"Old Tax Regime saves ₹{diff:,.0f}"
        rationale = (
            f"Your total eligible exemptions and deductions of ₹{old_res['totalDeductions']:,.0f} "
            f"outweigh the wider slab thresholds of the New Tax Regime for FY {financial_year}."
        )
    elif new_res["totalTaxPayable"] < old_res["totalTaxPayable"]:
        rec_regime = "new"
        headline = f"New Tax Regime saves ₹{diff:,.0f}"
        if new_res["normalTaxableIncome"] <= rebate_limit:
            rationale = (
                f"Under FY {financial_year} rules, your normal slab income qualifies for the Section 87A "
                f"rebate (up to ₹{rebate_max:,.0f}), lowering your New Tax Regime liability."
            )
        else:
            rationale = (
                f"The broader FY {financial_year} slab structure and ₹75,000 standard deduction "
                f"reduce your tax more effectively than your Old Regime deductions of ₹{old_res['totalDeductions']:,.0f}."
            )
    else:
        rec_regime = "equal"
        headline = "Both regimes result in equal tax payable"
        rationale = (
            "Both options yield the same tax liability for your entered figures. The New Tax Regime "
            "usually involves simpler compliance with fewer investment proofs."
        )

    self_80d_cap = SEC_80D_SELF_UNDER60 if age_category == "under60" else SEC_80D_SELF_SENIOR
    unused_80c = max(0, _round_half_up_int(SEC_80C_CAP - _find_allowed(old_res, "section80C")))
    unused_80ccd1b = max(0, _round_half_up_int(SEC_80CCD1B_CAP - _find_allowed(old_res, "section80CCD1B")))
    unused_80d = max(0, _round_half_up_int(self_80d_cap - min(self_80d_cap, _find_allowed(old_res, "section80D"))))

    ay = "2026-27" if financial_year == "2025-26" else "2025-26"
    notes = [
        f"Calculated deterministically using Indian Income Tax slabs for FY {financial_year} (AY {ay}) "
        f"with Section 288A/288B rounding to the nearest ₹10."
    ]
    if norm_income["capitalGains"] > 0:
        notes.append(
            "Unclassified 'Capital Gains' are estimated at normal slab rates. Use the dedicated "
            "STCG (Sec 111A), LTCG (Sec 112A), and LTCG (Sec 112) fields for exact special-rate taxation."
        )
    if new_res["specialRateIncomeGross"] > 0:
        notes.append(
            "Special-rate income (111A/112A/112/115BB/115BBH) is taxed separately: Chapter VI-A deductions "
            "do not apply, Sec 87A rebate excludes special-rate gains under the New Regime, and surcharge "
            "on capital gains (111A/112/112A) is capped at 15%."
        )
    if norm_income["houseProperty"] < 0 and norm_deductions["homeLoanInterest"] > 0:
        notes.append(
            "Both a negative house property loss and Section 24(b) home loan interest were entered. "
            "Ensure they are not double-counted for the same self-occupied property."
        )

    return {
        "financialYear": financial_year,
        "assessmentYear": ay,
        "ageCategory": age_category,
        "calculatedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "income": norm_income,
        "deductions": norm_deductions,
        "oldRegime": old_res,
        "newRegime": new_res,
        "recommendation": {
            "recommendedRegime": rec_regime,
            "taxDifference": diff,
            "headline": headline,
            "rationale": rationale,
            "optimizationHeadroom": {
                "unused80C": unused_80c,
                "unused80CCD1B": unused_80ccd1b,
                "unused80D": unused_80d,
            },
        },
        "notes": notes,
    }


def generate_structured_recommendations(calc_result: dict[str, Any]) -> list[dict[str, Any]]:
    """Derive deterministic, actionable tax-saving recommendations from a verified calculation."""
    rec = calc_result["recommendation"]
    headroom = rec["optimizationHeadroom"]
    fy = calc_result["financialYear"]
    items: list[dict[str, Any]] = []

    if rec["taxDifference"] > 0:
        winner = "Old Tax Regime" if rec["recommendedRegime"] == "old" else "New Tax Regime"
        items.append(
            {
                "financialYear": fy,
                "category": "regime",
                "title": f"Opt for the {winner}",
                "description": rec["rationale"],
                "estimatedSavings": float(rec["taxDifference"]),
            }
        )

    if headroom["unused80C"] > 0:
        items.append(
            {
                "financialYear": fy,
                "category": "deduction",
                "title": f"Utilise remaining ₹{headroom['unused80C']:,.0f} under Section 80C",
                "description": (
                    "If considering the Old Tax Regime, eligible investments in PPF, ELSS mutual funds, "
                    "EPF, NSC, or 5-year tax-saver FDs can fill your remaining 80C limit."
                ),
                "estimatedSavings": round(headroom["unused80C"] * 0.20, 0),
            }
        )

    if headroom["unused80CCD1B"] > 0:
        items.append(
            {
                "financialYear": fy,
                "category": "investment",
                "title": f"Explore ₹{headroom['unused80CCD1B']:,.0f} additional NPS deduction u/s 80CCD(1B)",
                "description": (
                    "Voluntary Tier-1 NPS contributions offer an extra ₹50,000 deduction above Section 80C "
                    "under the Old Tax Regime."
                ),
                "estimatedSavings": round(headroom["unused80CCD1B"] * 0.20, 0),
            }
        )

    if headroom["unused80D"] > 0:
        items.append(
            {
                "financialYear": fy,
                "category": "deduction",
                "title": f"Review ₹{headroom['unused80D']:,.0f} Section 80D health cover headroom",
                "description": (
                    "Medical insurance premiums and preventive health check-ups can qualify under "
                    "Section 80D in the Old Tax Regime."
                ),
                "estimatedSavings": round(headroom["unused80D"] * 0.20, 0),
            }
        )

    if calc_result["income"].get("capitalGains", 0) > 0:
        items.append(
            {
                "financialYear": fy,
                "category": "compliance",
                "title": "Classify capital gains by holding period",
                "description": (
                    "Separate listed equity STCG (Sec 111A @ 20%), LTCG (Sec 112A @ 12.5% above ₹1.25L), "
                    "and other LTCG (Sec 112 @ 12.5%) for exact special-rate calculation."
                ),
                "estimatedSavings": 0.0,
            }
        )

    return items
