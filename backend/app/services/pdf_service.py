"""ReportLab PDF tax summary generator with safe XML escaping."""

from __future__ import annotations

import io
import re
from datetime import datetime
from typing import Any
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

NAVY = colors.HexColor("#0A1628")
ROYAL = colors.HexColor("#2563EB")
SKY = colors.HexColor("#EFF6FF")
SLATE = colors.HexColor("#475E7A")
BORDER = colors.HexColor("#DCE7F4")


def _pdf_inr(value: float | int) -> str:
    return f"INR {int(round(float(value or 0))):,}"


def _safe_text(value: Any) -> str:
    return escape(str(value or "").replace("₹", "INR "))


def make_safe_filename(full_name: str, financial_year: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", (full_name or "taxpayer").lower()).strip("_") or "taxpayer"
    fy_clean = re.sub(r"[^0-9-]+", "", financial_year or "2025-26")
    return f"tax_report_{slug[:48]}_FY{fy_clean}.pdf"


def build_tax_report_pdf(profile: dict[str, Any], result: dict[str, Any]) -> bytes:
    """Render an executive tax summary & regime comparison PDF into bytes."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36,
        title="Tax Saving Assistant Summary Report",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TitleWhite",
        parent=styles["Heading1"],
        fontSize=17,
        leading=21,
        textColor=colors.white,
    )
    subtitle_style = ParagraphStyle(
        "SubtitleSky",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#BFDBFE"),
    )
    h2_style = ParagraphStyle(
        "H2Navy",
        parent=styles["Heading2"],
        fontSize=12,
        leading=16,
        textColor=NAVY,
        spaceBefore=14,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "BodySlate",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=SLATE,
    )
    rec_style = ParagraphStyle(
        "RecBlue",
        parent=styles["Normal"],
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#1E40AF"),
    )

    story: list[Any] = []

    # Header band
    header_table = Table(
        [
            [
                [
                    Paragraph("Tax Saving Assistant", title_style),
                    Paragraph(
                        _safe_text(
                            f"Income Tax Summary & Regime Comparison  |  "
                            f"FY {result['financialYear']} (AY {result['assessmentYear']})"
                        ),
                        subtitle_style,
                    ),
                ]
            ]
        ],
        colWidths=[doc.width],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("TOPPADDING", (0, 0), (-1, -1), 16),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 16),
                ("LEFTPADDING", (0, 0), (-1, -1), 18),
                ("RIGHTPADDING", (0, 0), (-1, -1), 18),
            ]
        )
    )
    story.append(header_table)
    story.append(Spacer(1, 14))

    # Taxpayer Profile
    story.append(Paragraph("Taxpayer Profile", h2_style))
    profile_rows = [
        ["Name", _safe_text(profile.get("fullName") or "—"), "Masked PAN", _safe_text(profile.get("panMasked") or "Not provided")],
        ["Email", _safe_text(profile.get("email") or "—"), "Age Category", _safe_text(result.get("ageCategory"))],
        ["Employment", _safe_text(profile.get("employmentType") or "salaried"), "City", _safe_text(profile.get("city") or "—")],
        ["Generated On", datetime.now().strftime("%d %b %Y"), "Financial Year", _safe_text(result.get("financialYear"))],
    ]
    prof_table = Table(profile_rows, colWidths=[90, 170, 90, doc.width - 350])
    prof_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("BACKGROUND", (0, 0), (0, -1), SKY),
                ("BACKGROUND", (2, 0), (2, -1), SKY),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("TEXTCOLOR", (0, 0), (-1, -1), NAVY),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(prof_table)
    story.append(Spacer(1, 12))

    # Recommendation Callout
    rec = result["recommendation"]
    rec_table = Table(
        [
            [
                [
                    Paragraph(f"<b>Recommendation:</b> {_safe_text(rec['headline'])}", rec_style),
                    Spacer(1, 3),
                    Paragraph(_safe_text(rec["rationale"]), body_style),
                ]
            ]
        ],
        colWidths=[doc.width],
    )
    rec_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), SKY),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#93C5FD")),
                ("PADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(rec_table)

    # Regime Comparison
    old_r = result["oldRegime"]
    new_r = result["newRegime"]
    story.append(Paragraph("Old vs New Tax Regime Comparison", h2_style))
    comp_rows = [
        ["Particulars", "Old Tax Regime", "New Tax Regime (115BAC)"],
        ["Gross Total Income", _pdf_inr(old_r["grossTotalIncome"]), _pdf_inr(new_r["grossTotalIncome"])],
        ["Standard Deduction", _pdf_inr(old_r["standardDeduction"]), _pdf_inr(new_r["standardDeduction"])],
        ["Total Allowed Deductions", _pdf_inr(old_r["totalDeductions"]), _pdf_inr(new_r["totalDeductions"])],
        ["Net Taxable Income", _pdf_inr(old_r["taxableIncome"]), _pdf_inr(new_r["taxableIncome"])],
        ["Tax on Normal Slabs", _pdf_inr(old_r.get("slabTax", old_r["taxBeforeRebate"])), _pdf_inr(new_r.get("slabTax", new_r["taxBeforeRebate"]))],
        ["Special-Rate Income Tax", _pdf_inr(old_r.get("specialRateTax", 0)), _pdf_inr(new_r.get("specialRateTax", 0))],
        [
            "Rebate u/s 87A (+ relief)",
            _pdf_inr(old_r["rebate87A"] + old_r["marginalReliefRebate"]),
            _pdf_inr(new_r["rebate87A"] + new_r["marginalReliefRebate"]),
        ],
        ["Surcharge (net of relief)", _pdf_inr(old_r["surcharge"]), _pdf_inr(new_r["surcharge"])],
        ["Health & Education Cess (4%)", _pdf_inr(old_r["cess"]), _pdf_inr(new_r["cess"])],
        ["Final Tax Payable", _pdf_inr(old_r["totalTaxPayable"]), _pdf_inr(new_r["totalTaxPayable"])],
        ["Effective Tax Rate", f"{old_r['effectiveTaxRate']}%", f"{new_r['effectiveTaxRate']}%"],
    ]
    comp_table = Table(comp_rows, colWidths=[doc.width - 280, 140, 140])
    comp_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTNAME", (0, -2), (-1, -2), "Helvetica-Bold"),
                ("BACKGROUND", (0, -2), (-1, -2), SKY),
                ("ROWBACKGROUNDS", (0, 1), (-1, -3), [colors.white, colors.HexColor("#F8FAFD")]),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(comp_table)

    # Income Breakdown Table (Normal + Special-Rate)
    inc = result.get("income") or {}
    story.append(Paragraph("Complete Income Breakdown", h2_style))
    inc_rows = [
        ["Income Head", "Tax Treatment", "Amount"],
        ["Annual Salary Income", "Normal Slab Rate", _pdf_inr(inc.get("salary", 0))],
        ["House Property Income", "Normal Slab Rate", _pdf_inr(inc.get("houseProperty", 0))],
        ["Business / Professional Income", "Normal Slab Rate", _pdf_inr(inc.get("business", 0))],
        ["Unclassified Capital Gains", "Normal Slab Rate", _pdf_inr(inc.get("capitalGains", 0))],
        ["Interest Income", "Normal Slab Rate", _pdf_inr(inc.get("interestIncome", 0))],
        ["Other Income", "Normal Slab Rate", _pdf_inr(inc.get("otherIncome", 0))],
        ["STCG u/s 111A (Listed Equity)", "Special Rate (20%)", _pdf_inr(inc.get("stcg111A", 0))],
        ["LTCG u/s 112A (> INR 1.25L)", "Special Rate (12.5%)", _pdf_inr(inc.get("ltcg112A", 0))],
        ["Other LTCG u/s 112", "Special Rate (12.5%)", _pdf_inr(inc.get("ltcg112", 0))],
        ["Lottery & Winnings u/s 115BB", "Special Rate (30%)", _pdf_inr(inc.get("lottery115BB", 0))],
        ["Virtual Digital Assets u/s 115BBH", "Special Rate (30%)", _pdf_inr(inc.get("vda115BBH", 0))],
        ["Gross Total Income", "Normal + Special Rate", _pdf_inr(new_r["grossTotalIncome"])],
    ]
    inc_table = Table(inc_rows, colWidths=[doc.width - 250, 140, 110])
    inc_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), ROYAL),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
                ("BACKGROUND", (0, -1), (-1, -1), SKY),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("ALIGN", (2, 0), (2, -1), "RIGHT"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("PADDING", (0, 0), (-1, -1), 5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -2), [colors.white, colors.HexColor("#F8FAFD")]),
            ]
        )
    )
    story.append(inc_table)

    # Old Regime Deductions
    story.append(Paragraph("Old Regime Deduction Breakdown (incl. Sec 80CCD(2))", h2_style))
    ded_rows = [["Section", "Claimed", "Allowed", "Note"]]
    old_deds = list(old_r.get("appliedDeductions") or [])
    if not any(d.get("key") == "section80CCD2" for d in old_deds):
        old_deds.append(
            {
                "label": "Employer NPS (Sec 80CCD(2))",
                "claimed": (result.get("deductions") or {}).get("section80CCD2", 0),
                "allowed": 0,
                "note": "Up to 10% of salary (Old) / 14% (New)",
            }
        )
    for d in old_deds:
        ded_rows.append(
            [
                _safe_text(d["label"]),
                _pdf_inr(d["claimed"]),
                _pdf_inr(d["allowed"]),
                _safe_text(d.get("note") or "—"),
            ]
        )
    ded_table = Table(ded_rows, colWidths=[190, 80, 80, doc.width - 350])
    ded_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), ROYAL),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("ALIGN", (1, 0), (2, -1), "RIGHT"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("PADDING", (0, 0), (-1, -1), 5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFD")]),
            ]
        )
    )
    story.append(ded_table)

    # New Regime Eligible Deductions
    new_80ccd2 = next(
        (d for d in (new_r.get("appliedDeductions") or []) if d.get("key") == "section80CCD2"),
        None,
    )
    story.append(Paragraph("New Regime Eligible Deductions (u/s 115BAC)", h2_style))
    new_ded_rows = [
        ["Section", "Claimed", "Allowed", "Note"],
        [
            "Standard Deduction (Sec 16(ia))",
            _pdf_inr(new_r.get("standardDeduction", 0)),
            _pdf_inr(new_r.get("standardDeduction", 0)),
            _safe_text(f"FY {result['financialYear']} salaried deduction"),
        ],
        [
            "Employer NPS (Sec 80CCD(2))",
            _pdf_inr(new_80ccd2["claimed"] if new_80ccd2 else (result.get("deductions") or {}).get("section80CCD2", 0)),
            _pdf_inr(new_80ccd2["allowed"] if new_80ccd2 else 0),
            "Allowed under New Regime up to 14% of salary",
        ],
    ]
    new_ded_table = Table(new_ded_rows, colWidths=[190, 80, 80, doc.width - 350])
    new_ded_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("ALIGN", (1, 0), (2, -1), "RIGHT"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("PADDING", (0, 0), (-1, -1), 5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFD")]),
            ]
        )
    )
    story.append(new_ded_table)

    # Special-Rate Tax Breakdown (if any)
    active_special = [
        row for row in (new_r.get("specialRateBreakdown") or []) if float(row.get("grossAmount", 0)) > 0
    ]
    if active_special:
        story.append(Paragraph("Special-Rate Income Tax Calculation", h2_style))
        sp_rows = [["Income Head", "Rate", "Gross", "Exempt/BEL", "Taxable", "Tax"]]
        for row in active_special:
            exempt_bel = float(row.get("exemptionApplied", 0)) + float(row.get("belAdjusted", 0))
            sp_rows.append(
                [
                    _safe_text(f"{row['label']} ({row['section']})"),
                    f"{row['rate']}%",
                    _pdf_inr(row.get("grossAmount", 0)),
                    _pdf_inr(exempt_bel),
                    _pdf_inr(row.get("taxableAmount", 0)),
                    _pdf_inr(row.get("tax", 0)),
                ]
            )
        sp_table = Table(sp_rows, colWidths=[doc.width - 330, 45, 72, 70, 72, 71])
        sp_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                    ("PADDING", (0, 0), (-1, -1), 4.5),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFD")]),
                ]
            )
        )
        story.append(sp_table)

    # Tax-Saving Recommendations
    story.append(Paragraph("Tax-Saving Recommendations & Headroom", h2_style))
    headroom = rec.get("optimizationHeadroom") or {}
    rec_rows = [["Recommendation", "Details"]]
    rec_rows.append(["Optimal Regime", _safe_text(rec.get("headline", ""))])
    if float(headroom.get("unused80C", 0)) > 0:
        rec_rows.append(
            [
                "Section 80C Headroom",
                _safe_text(f"INR {int(headroom['unused80C']):,} eligible room remaining under Old Regime (PPF, ELSS, EPF, NSC)."),
            ]
        )
    if float(headroom.get("unused80CCD1B", 0)) > 0:
        rec_rows.append(
            [
                "Section 80CCD(1B) NPS",
                _safe_text(f"INR {int(headroom['unused80CCD1B']):,} additional Tier-1 NPS room over Section 80C."),
            ]
        )
    if float(headroom.get("unused80D", 0)) > 0:
        rec_rows.append(
            [
                "Section 80D Health Cover",
                _safe_text(f"INR {int(headroom['unused80D']):,} self/family health insurance headroom remaining."),
            ]
        )
    rec_items_table = Table(rec_rows, colWidths=[150, doc.width - 150])
    rec_items_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), ROYAL),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("PADDING", (0, 0), (-1, -1), 5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFD")]),
            ]
        )
    )
    story.append(rec_items_table)

    # Disclaimer
    story.append(Spacer(1, 16))
    story.append(
        Paragraph(
            _safe_text(
                f"Disclaimer: Generated by Tax Saving Assistant for educational tax planning "
                f"(FY {result['financialYear']} / AY {result['assessmentYear']}). "
                "Special-rate incomes (111A, 112A, 112, 115BB, 115BBH) use statutory flat rates. "
                "Consult a qualified Chartered Accountant before filing your Income Tax Return."
            ),
            ParagraphStyle("Disc", parent=styles["Normal"], fontSize=7.5, textColor=colors.HexColor("#64748B")),
        )
    )

    doc.build(story)
    return buffer.getvalue()
