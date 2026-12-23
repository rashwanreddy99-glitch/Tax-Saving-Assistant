import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { AppliedDeduction, TaxCalculationResult, UserProfile } from "../types/tax";
import { getAgeCategoryLabel, getEmploymentLabel } from "./format";
import { getGrossIncomeTotal, getNormalIncomeTotal, getSpecialRateIncomeTotal } from "./incomeTotals";

function pdfINR(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `INR ${Math.round(safe).toLocaleString("en-IN")}`;
}

function getLastAutoTableY(doc: jsPDF, fallback: number): number {
  return (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? fallback;
}

function findDeduction(list: AppliedDeduction[], key: string): AppliedDeduction | undefined {
  return list.find((item) => item.key === key);
}

/**
 * Builds the executive PDF tax summary report.
 * Separated from `doc.save(...)` so automated checks can inspect generated PDF contents directly.
 */
export function buildTaxReportDocument(profile: UserProfile, result: TaxCalculationResult): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const oldR = result.oldRegime;
  const newR = result.newRegime;
  const normalGross = getNormalIncomeTotal(result.income);
  const specialGross = getSpecialRateIncomeTotal(result.income);
  const grossTotal = getGrossIncomeTotal(result.income);

  const oldSlabTax = oldR.slabTax ?? Math.max(0, oldR.taxBeforeRebate - (oldR.specialRateTax ?? 0));
  const newSlabTax = newR.slabTax ?? Math.max(0, newR.taxBeforeRebate - (newR.specialRateTax ?? 0));
  const oldSpecialTax = oldR.specialRateTax ?? 0;
  const newSpecialTax = newR.specialRateTax ?? 0;

  const ensureSpace = (needed: number, currentY: number): number => {
    if (currentY + needed > pageHeight - 48) {
      doc.addPage();
      return 44;
    }
    return currentY;
  };

  // Header band
  doc.setFillColor(10, 22, 40);
  doc.rect(0, 0, pageWidth, 88, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Tax Saving Assistant", 40, 38);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(191, 219, 254);
  doc.text(
    `Income Tax Summary & Regime Comparison Report  |  FY ${result.financialYear} (AY ${result.assessmentYear})`,
    40,
    58
  );

  // Taxpayer Profile
  doc.setTextColor(10, 22, 40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Taxpayer Profile", 40, 114);

  autoTable(doc, {
    startY: 122,
    theme: "grid",
    headStyles: { fillColor: [234, 242, 251], textColor: [10, 22, 40], fontStyle: "bold" },
    styles: { fontSize: 8.8, cellPadding: 5.5, textColor: [30, 41, 59] },
    body: [
      ["Name", profile.fullName, "PAN (Masked)", profile.panMasked || "Not provided"],
      ["Email", profile.email, "Age Category", getAgeCategoryLabel(result.ageCategory)],
      ["Employment", getEmploymentLabel(profile.employmentType), "City", profile.city || "—"],
      [
        "Data Source",
        profile.isDemoData ? "Editable sample demo figures" : "User-entered figures",
        "Generated On",
        new Date().toLocaleDateString("en-IN"),
      ],
    ],
    columnStyles: {
      0: { fontStyle: "bold", fillColor: [248, 251, 255], cellWidth: 95 },
      2: { fontStyle: "bold", fillColor: [248, 251, 255], cellWidth: 95 },
    },
  });

  // Recommendation Box
  const afterProfileY = getLastAutoTableY(doc, 220);
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.roundedRect(40, afterProfileY + 12, pageWidth - 80, 54, 6, 6, "FD");
  doc.setTextColor(29, 78, 216);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(
    `Recommendation: ${result.recommendation.headline.replaceAll("₹", "INR ")}`,
    54,
    afterProfileY + 32
  );
  doc.setTextColor(44, 71, 106);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  const wrappedRationale = doc.splitTextToSize(
    result.recommendation.rationale.replaceAll("₹", "INR "),
    pageWidth - 108
  );
  doc.text(wrappedRationale.slice(0, 2), 54, afterProfileY + 47);

  // Regime Comparison Table
  doc.setTextColor(10, 22, 40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Old vs New Tax Regime Comparison", 40, afterProfileY + 90);

  const comparisonBody: Array<[string, string, string]> = [
    ["Normal Income (Gross)", pdfINR(oldR.normalIncomeGross ?? normalGross), pdfINR(newR.normalIncomeGross ?? normalGross)],
    ["Special-Rate Income (Gross)", pdfINR(oldR.specialRateIncomeGross ?? specialGross), pdfINR(newR.specialRateIncomeGross ?? specialGross)],
    ["Gross Total Income", pdfINR(oldR.grossTotalIncome), pdfINR(newR.grossTotalIncome)],
    ["Standard Deduction", pdfINR(oldR.standardDeduction), pdfINR(newR.standardDeduction)],
    ["Total Allowed Deductions", pdfINR(oldR.totalDeductions), pdfINR(newR.totalDeductions)],
    ["Net Taxable Income", pdfINR(oldR.taxableIncome), pdfINR(newR.taxableIncome)],
    ["Tax on Normal Slabs", pdfINR(oldSlabTax), pdfINR(newSlabTax)],
    ["Tax on Special-Rate Income", pdfINR(oldSpecialTax), pdfINR(newSpecialTax)],
    ["Total Tax Before Rebate", pdfINR(oldR.taxBeforeRebate), pdfINR(newR.taxBeforeRebate)],
    ["Rebate u/s 87A", pdfINR(oldR.rebate87A), pdfINR(newR.rebate87A)],
    ["Marginal Relief (u/s 87A)", pdfINR(oldR.marginalReliefRebate), pdfINR(newR.marginalReliefRebate)],
    ["Tax After Rebate", pdfINR(oldR.taxAfterRebate), pdfINR(newR.taxAfterRebate)],
    [
      "Surcharge",
      `${pdfINR(oldR.surcharge)}${(oldR.surchargeRate ?? 0) > 0 ? ` (${oldR.surchargeRate}%)` : ""}`,
      `${pdfINR(newR.surcharge)}${(newR.surchargeRate ?? 0) > 0 ? ` (${newR.surchargeRate}%)` : ""}`,
    ],
  ];

  if (oldR.marginalReliefSurcharge > 0 || newR.marginalReliefSurcharge > 0) {
    comparisonBody.push([
      "Surcharge Marginal Relief",
      pdfINR(oldR.marginalReliefSurcharge),
      pdfINR(newR.marginalReliefSurcharge),
    ]);
  }

  comparisonBody.push(
    ["Health & Education Cess (4%)", pdfINR(oldR.cess), pdfINR(newR.cess)],
    ["Final Tax Payable", pdfINR(oldR.totalTaxPayable), pdfINR(newR.totalTaxPayable)],
    ["Effective Tax Rate", `${oldR.effectiveTaxRate}%`, `${newR.effectiveTaxRate}%`]
  );

  autoTable(doc, {
    startY: afterProfileY + 98,
    theme: "striped",
    head: [["Particulars", "Old Tax Regime", "New Tax Regime (u/s 115BAC)"]],
    headStyles: { fillColor: [10, 22, 40], textColor: [255, 255, 255], fontSize: 9.2 },
    styles: { fontSize: 8.6, cellPadding: 4.8 },
    columnStyles: {
      1: { halign: "right" },
      2: { halign: "right" },
    },
    didParseCell: (hookData) => {
      if (hookData.section === "body" && hookData.row.raw && Array.isArray(hookData.row.raw)) {
        const label = String(hookData.row.raw[0]);
        if (label === "Final Tax Payable" || label === "Gross Total Income") {
          hookData.cell.styles.fontStyle = "bold";
        }
      }
    },
    body: comparisonBody,
  });

  // Income Breakdown Table (Normal + Special-Rate)
  let nextY = ensureSpace(210, getLastAutoTableY(doc, 460) + 22);
  doc.setTextColor(10, 22, 40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Complete Income Breakdown", 40, nextY);

  autoTable(doc, {
    startY: nextY + 8,
    theme: "grid",
    head: [["Income Head", "Tax Treatment", "Amount"]],
    headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 4.8 },
    columnStyles: { 2: { halign: "right" } },
    body: [
      ["Annual Salary Income", "Normal Slab Rate", pdfINR(result.income.salary)],
      ["Income from House Property", "Normal Slab Rate", pdfINR(result.income.houseProperty)],
      ["Business / Professional Income", "Normal Slab Rate", pdfINR(result.income.business)],
      ["Unclassified Capital Gains", "Normal Slab Rate", pdfINR(result.income.capitalGains)],
      ["Interest Income", "Normal Slab Rate", pdfINR(result.income.interestIncome)],
      ["Other Sources of Income", "Normal Slab Rate", pdfINR(result.income.otherIncome)],
      ["STCG u/s 111A (Listed Equity)", "Special Rate (20%)", pdfINR(result.income.stcg111A ?? 0)],
      ["LTCG u/s 112A (Listed Equity > INR 1.25L)", "Special Rate (12.5%)", pdfINR(result.income.ltcg112A ?? 0)],
      ["Other LTCG u/s 112", "Special Rate (12.5%)", pdfINR(result.income.ltcg112 ?? 0)],
      ["Lottery & Winnings u/s 115BB", "Special Rate (30%)", pdfINR(result.income.lottery115BB ?? 0)],
      ["Virtual Digital Assets (VDA) u/s 115BBH", "Special Rate (30%)", pdfINR(result.income.vda115BBH ?? 0)],
      ["Total Gross Income", "Normal + Special Rate", pdfINR(grossTotal)],
    ],
    didParseCell: (hookData) => {
      if (hookData.section === "body" && hookData.row.index === 11) {
        hookData.cell.styles.fontStyle = "bold";
        hookData.cell.styles.fillColor = [239, 246, 255];
      }
    },
  });

  // Page 2+ for Deductions, Special-Rate Breakdown & Slabs
  doc.addPage();
  let cursorY = 48;

  // Ensure Section 80CCD(2) is explicitly listed in deduction details even when 0
  const oldDeductionRows = [...oldR.appliedDeductions];
  if (!findDeduction(oldDeductionRows, "section80CCD2")) {
    oldDeductionRows.push({
      key: "section80CCD2",
      label: "Employer NPS (Sec 80CCD(2))",
      claimed: result.deductions.section80CCD2 ?? 0,
      allowed: 0,
      cap: null,
      note: "Up to 10% of salary (Old) / 14% of salary (New)",
    });
  }

  doc.setTextColor(10, 22, 40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Old Regime Deduction Details (incl. Sec 80CCD(2))", 40, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    theme: "striped",
    head: [["Deduction Section", "Claimed", "Allowed", "Notes"]],
    headStyles: { fillColor: [10, 22, 40], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.3, cellPadding: 4.5 },
    columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } },
    body: oldDeductionRows.map((d) => [
      d.label,
      pdfINR(d.claimed),
      pdfINR(d.allowed),
      (d.note ?? "—").replaceAll("₹", "INR "),
    ]),
  });

  // New Regime Deduction Summary (explicitly showing Standard Deduction + Sec 80CCD(2))
  const new80CCD2 = findDeduction(newR.appliedDeductions, "section80CCD2");
  cursorY = ensureSpace(95, getLastAutoTableY(doc, 260) + 22);
  doc.setTextColor(10, 22, 40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("New Regime Eligible Deductions (u/s 115BAC)", 40, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    theme: "grid",
    head: [["Deduction Section", "Claimed", "Allowed", "Notes"]],
    headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.3, cellPadding: 4.5 },
    columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } },
    body: [
      [
        "Standard Deduction (Salaried)",
        pdfINR(newR.standardDeduction),
        pdfINR(newR.standardDeduction),
        `FY ${result.financialYear} salaried deduction u/s 16(ia)`,
      ],
      [
        "Employer NPS (Sec 80CCD(2))",
        pdfINR(new80CCD2?.claimed ?? result.deductions.section80CCD2 ?? 0),
        pdfINR(new80CCD2?.allowed ?? 0),
        "Allowed under New Regime up to 14% of salary",
      ],
    ],
  });

  // Special-Rate Income Tax Calculation Breakdown (when any special-rate income exists)
  const specialRows = newR.specialRateBreakdown ?? oldR.specialRateBreakdown ?? [];
  const activeSpecialRows = specialRows.filter((row) => row.grossAmount > 0);
  if (activeSpecialRows.length > 0) {
    cursorY = ensureSpace(130, getLastAutoTableY(doc, 380) + 22);
    doc.setTextColor(10, 22, 40);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Special-Rate Income Tax Calculation", 40, cursorY);

    autoTable(doc, {
      startY: cursorY + 8,
      theme: "grid",
      head: [["Income Head", "Rate", "Gross", "Exemption", "BEL Shift", "Taxable", "Tax"]],
      headStyles: { fillColor: [10, 22, 40], textColor: [255, 255, 255], fontSize: 8.3 },
      styles: { fontSize: 8, cellPadding: 4 },
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
        5: { halign: "right" },
        6: { halign: "right" },
      },
      body: activeSpecialRows.map((row) => [
        `${row.label} (${row.section})`,
        `${row.rate}%`,
        pdfINR(row.grossAmount),
        pdfINR(row.exemptionApplied),
        pdfINR(row.belAdjusted),
        pdfINR(row.taxableAmount),
        pdfINR(row.tax),
      ]),
    });
  }

  // New Tax Regime Slab Breakdown
  cursorY = ensureSpace(180, getLastAutoTableY(doc, 460) + 22);
  doc.setTextColor(10, 22, 40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`New Tax Regime Slab Breakdown (FY ${result.financialYear} u/s 115BAC)`, 40, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    theme: "grid",
    head: [["Slab Range", "Rate", "Taxable in Slab", "Tax"]],
    headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.4, cellPadding: 4.5 },
    columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
    body: newR.slabBreakdown.map((s) => [
      s.label.replaceAll("₹", "INR "),
      `${s.rate}%`,
      pdfINR(s.taxableAmount),
      pdfINR(s.tax),
    ]),
  });

  // Tax-Saving Recommendations & Headroom
  const headroom = result.recommendation.optimizationHeadroom;
  const recBody: Array<[string, string]> = [
    ["Optimal Regime", result.recommendation.headline.replaceAll("₹", "INR ")],
  ];
  if (headroom.unused80C > 0) {
    recBody.push([
      "Section 80C Headroom",
      `${pdfINR(headroom.unused80C)} remaining under Old Regime (PPF, ELSS, EPF, NSC, tax-saver FD).`,
    ]);
  }
  if (headroom.unused80CCD1B > 0) {
    recBody.push([
      "Section 80CCD(1B) NPS",
      `${pdfINR(headroom.unused80CCD1B)} additional Tier-1 NPS room over Section 80C (Old Regime).`,
    ]);
  }
  if (headroom.unused80D > 0) {
    recBody.push([
      "Section 80D Health Cover",
      `${pdfINR(headroom.unused80D)} eligible self/family health insurance headroom remaining.`,
    ]);
  }

  cursorY = ensureSpace(110, getLastAutoTableY(doc, 580) + 22);
  doc.setTextColor(10, 22, 40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Tax-Saving Recommendations & Headroom", 40, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    theme: "striped",
    head: [["Recommendation", "Details"]],
    headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.3, cellPadding: 4.5 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 165 } },
    body: recBody,
  });

  // Footer disclaimer (dynamically matches result FY/AY and actual special-rate engine)
  const afterRecY = getLastAutoTableY(doc, 650);
  const disclaimerY = ensureSpace(46, afterRecY + 24);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Disclaimer: Generated by Tax Saving Assistant for educational tax planning (FY ${result.financialYear} / AY ${result.assessmentYear}).`,
    40,
    disclaimerY
  );
  doc.text(
    "Special-rate incomes (STCG 111A, LTCG 112A/112, Lottery 115BB, VDA 115BBH) are computed at statutory flat rates. Consult a Chartered Accountant before filing ITR.",
    40,
    disclaimerY + 12
  );

  return doc;
}

export function generateTaxReportPDF(profile: UserProfile, result: TaxCalculationResult): void {
  const doc = buildTaxReportDocument(profile, result);
  const safeName = profile.fullName.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "taxpayer";
  doc.save(`tax_report_${safeName}_FY${result.financialYear}.pdf`);
}
