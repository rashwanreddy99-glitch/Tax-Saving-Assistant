import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

// Shared Gemini client (server-side only; API key injected from runtime secrets)
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the server environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

// ---------- Deterministic FY 2025-26 (AY 2026-27) & FY 2024-25 Tax Engine ----------

type AgeCategory = "under60" | "senior60to79" | "superSenior80Plus";

interface IncomeInput {
  salary: number;
  houseProperty: number;
  business: number;
  capitalGains: number;
  otherIncome: number;
  interestIncome: number;
  stcg111A: number;
  ltcg112A: number;
  ltcg112: number;
  lottery115BB: number;
  vda115BBH: number;
}

interface DeductionInput {
  section80C: number;
  section80D: number;
  section80CCD1B: number;
  section80CCD2: number;
  section80E: number;
  section80G: number;
  hraExemption: number;
  homeLoanInterest: number;
  otherDeductions: number;
}

interface SlabRow {
  label: string;
  rate: number;
  taxableAmount: number;
  tax: number;
}

interface SpecialRateRow {
  key: string;
  section: string;
  label: string;
  rate: number;
  grossAmount: number;
  exemptionApplied: number;
  belAdjusted: number;
  taxableAmount: number;
  tax: number;
  surchargeCap: number | null;
  note?: string;
}

interface CalculationStep {
  step: number;
  label: string;
  detail: string;
  amount: number;
  kind: "base" | "deduction" | "subtotal" | "tax" | "relief" | "total";
}

interface AppliedDeduction {
  key: string;
  label: string;
  claimed: number;
  allowed: number;
  cap: number | null;
  note?: string;
}

interface RegimeResult {
  regime: "old" | "new";
  regimeName: string;
  grossTotalIncome: number;
  normalIncomeGross: number;
  specialRateIncomeGross: number;
  standardDeduction: number;
  totalDeductions: number;
  appliedDeductions: AppliedDeduction[];
  normalTaxableIncome: number;
  specialRateTaxableIncome: number;
  taxableIncome: number;
  slabBreakdown: SlabRow[];
  specialRateBreakdown: SpecialRateRow[];
  slabTax: number;
  specialRateTax: number;
  taxBeforeRebate: number;
  rebate87A: number;
  marginalReliefRebate: number;
  taxAfterRebate: number;
  surchargeRate: number;
  surcharge: number;
  marginalReliefSurcharge: number;
  cess: number;
  totalTaxPayable: number;
  effectiveTaxRate: number;
  calculationSteps: CalculationStep[];
}

const MAX_AMOUNT = 500_000_000;
const LTCG_112A_EXEMPTION = 125_000;
const STCG_111A_RATE = 20;
const LTCG_112A_RATE = 12.5;
const LTCG_112_RATE = 12.5;
const LOTTERY_115BB_RATE = 30;
const VDA_115BBH_RATE = 30;

function roundHalfUpInt(amount: number): number {
  return Math.floor(Math.abs(amount) + 0.5) * (amount < 0 ? -1 : 1);
}

function roundToNearestTen(amount: number): number {
  const safe = Math.max(0, amount);
  return Math.floor(safe / 10 + 0.5) * 10;
}

function parseValidatedNumber(
  raw: unknown,
  field: string,
  allowNegative = false,
  minValue = 0
): number {
  if (raw === undefined || raw === null || raw === "") return 0;
  if (typeof raw === "boolean") {
    throw new Error(`${field} must be a valid number.`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${field} must be a finite number.`);
  }
  if (!allowNegative && n < 0) {
    throw new Error(`${field} cannot be negative.`);
  }
  if (n < minValue || n > MAX_AMOUNT) {
    throw new Error(`${field} is outside the allowed range.`);
  }
  return Math.round(n * 100) / 100;
}

function sanitizeIncome(raw: Record<string, unknown>): IncomeInput {
  return {
    salary: parseValidatedNumber(raw?.salary, "salary"),
    houseProperty: parseValidatedNumber(raw?.houseProperty, "houseProperty", true, -5_000_000),
    business: parseValidatedNumber(raw?.business, "business"),
    capitalGains: parseValidatedNumber(raw?.capitalGains, "capitalGains"),
    otherIncome: parseValidatedNumber(raw?.otherIncome, "otherIncome"),
    interestIncome: parseValidatedNumber(raw?.interestIncome, "interestIncome"),
    stcg111A: parseValidatedNumber(raw?.stcg111A, "stcg111A"),
    ltcg112A: parseValidatedNumber(raw?.ltcg112A, "ltcg112A"),
    ltcg112: parseValidatedNumber(raw?.ltcg112, "ltcg112"),
    lottery115BB: parseValidatedNumber(raw?.lottery115BB, "lottery115BB"),
    vda115BBH: parseValidatedNumber(raw?.vda115BBH, "vda115BBH"),
  };
}

function sanitizeDeductions(raw: Record<string, unknown>, salary: number): DeductionInput {
  const cleaned: DeductionInput = {
    section80C: parseValidatedNumber(raw?.section80C, "section80C"),
    section80D: parseValidatedNumber(raw?.section80D, "section80D"),
    section80CCD1B: parseValidatedNumber(raw?.section80CCD1B, "section80CCD1B"),
    section80CCD2: parseValidatedNumber(raw?.section80CCD2, "section80CCD2"),
    section80E: parseValidatedNumber(raw?.section80E, "section80E"),
    section80G: parseValidatedNumber(raw?.section80G, "section80G"),
    hraExemption: parseValidatedNumber(raw?.hraExemption, "hraExemption"),
    homeLoanInterest: parseValidatedNumber(raw?.homeLoanInterest, "homeLoanInterest"),
    otherDeductions: parseValidatedNumber(raw?.otherDeductions, "otherDeductions"),
  };
  if (salary > 0 && cleaned.hraExemption > salary) {
    throw new Error("HRA exemption cannot exceed annual salary.");
  }
  return cleaned;
}

type SlabBracket = { min: number; max: number | null; rate: number; label: string };

function computeSlabs(
  taxableIncome: number,
  brackets: SlabBracket[]
): { breakdown: SlabRow[]; totalTax: number } {
  let totalTax = 0;
  const breakdown: SlabRow[] = [];

  for (const bracket of brackets) {
    if (taxableIncome <= bracket.min) {
      breakdown.push({ label: bracket.label, rate: bracket.rate, taxableAmount: 0, tax: 0 });
      continue;
    }
    const upper = bracket.max === null ? taxableIncome : Math.min(taxableIncome, bracket.max);
    const amountInSlab = Math.max(0, upper - bracket.min);
    const tax = amountInSlab * (bracket.rate / 100);
    totalTax += tax;
    breakdown.push({
      label: bracket.label,
      rate: bracket.rate,
      taxableAmount: roundHalfUpInt(amountInSlab),
      tax: roundHalfUpInt(tax),
    });
  }

  return { breakdown, totalTax: roundHalfUpInt(totalTax) };
}

function getOldBrackets(ageCategory: AgeCategory): { brackets: SlabBracket[]; bel: number } {
  if (ageCategory === "superSenior80Plus") {
    return {
      bel: 500_000,
      brackets: [
        { min: 0, max: 500_000, rate: 0, label: "Up to ₹5,00,000" },
        { min: 500_000, max: 1_000_000, rate: 20, label: "₹5,00,001 – ₹10,00,000" },
        { min: 1_000_000, max: null, rate: 30, label: "Above ₹10,00,000" },
      ],
    };
  }
  if (ageCategory === "senior60to79") {
    return {
      bel: 300_000,
      brackets: [
        { min: 0, max: 300_000, rate: 0, label: "Up to ₹3,00,000" },
        { min: 300_000, max: 500_000, rate: 5, label: "₹3,00,001 – ₹5,00,000" },
        { min: 500_000, max: 1_000_000, rate: 20, label: "₹5,00,001 – ₹10,00,000" },
        { min: 1_000_000, max: null, rate: 30, label: "Above ₹10,00,000" },
      ],
    };
  }
  return {
    bel: 250_000,
    brackets: [
      { min: 0, max: 250_000, rate: 0, label: "Up to ₹2,50,000" },
      { min: 250_000, max: 500_000, rate: 5, label: "₹2,50,001 – ₹5,00,000" },
      { min: 500_000, max: 1_000_000, rate: 20, label: "₹5,00,001 – ₹10,00,000" },
      { min: 1_000_000, max: null, rate: 30, label: "Above ₹10,00,000" },
    ],
  };
}

function getNewConfig(financialYear: string): {
  brackets: SlabBracket[];
  bel: number;
  rebateLimit: number;
  rebateMax: number;
} {
  if (financialYear === "2024-25") {
    return {
      bel: 300_000,
      rebateLimit: 700_000,
      rebateMax: 25_000,
      brackets: [
        { min: 0, max: 300_000, rate: 0, label: "Up to ₹3,00,000" },
        { min: 300_000, max: 700_000, rate: 5, label: "₹3,00,001 – ₹7,00,000" },
        { min: 700_000, max: 1_000_000, rate: 10, label: "₹7,00,001 – ₹10,00,000" },
        { min: 1_000_000, max: 1_200_000, rate: 15, label: "₹10,00,001 – ₹12,00,000" },
        { min: 1_200_000, max: 1_500_000, rate: 20, label: "₹12,00,001 – ₹15,00,000" },
        { min: 1_500_000, max: null, rate: 30, label: "Above ₹15,00,000" },
      ],
    };
  }
  return {
    bel: 400_000,
    rebateLimit: 1_200_000,
    rebateMax: 60_000,
    brackets: [
      { min: 0, max: 400_000, rate: 0, label: "Up to ₹4,00,000" },
      { min: 400_000, max: 800_000, rate: 5, label: "₹4,00,001 – ₹8,00,000" },
      { min: 800_000, max: 1_200_000, rate: 10, label: "₹8,00,001 – ₹12,00,000" },
      { min: 1_200_000, max: 1_600_000, rate: 15, label: "₹12,00,001 – ₹16,00,000" },
      { min: 1_600_000, max: 2_000_000, rate: 20, label: "₹16,00,001 – ₹20,00,000" },
      { min: 2_000_000, max: 2_400_000, rate: 25, label: "₹20,00,001 – ₹24,00,000" },
      { min: 2_400_000, max: null, rate: 30, label: "Above ₹24,00,000" },
    ],
  };
}

function computeSpecialRateTax(income: IncomeInput, normalTaxable: number, bel: number) {
  let unexhaustedBel = Math.max(0, bel - normalTaxable);

  const ltcg112AExemption = Math.min(income.ltcg112A, LTCG_112A_EXEMPTION);
  const ltcg112AAfterEx = Math.max(0, income.ltcg112A - ltcg112AExemption);

  const stcgBel = Math.min(income.stcg111A, unexhaustedBel);
  unexhaustedBel -= stcgBel;
  const stcgTaxable = Math.max(0, income.stcg111A - stcgBel);

  const ltcg112Bel = Math.min(income.ltcg112, unexhaustedBel);
  unexhaustedBel -= ltcg112Bel;
  const ltcg112Taxable = Math.max(0, income.ltcg112 - ltcg112Bel);

  const ltcg112ABel = Math.min(ltcg112AAfterEx, unexhaustedBel);
  const ltcg112ATaxable = Math.max(0, ltcg112AAfterEx - ltcg112ABel);

  const stcgTax = roundHalfUpInt(stcgTaxable * (STCG_111A_RATE / 100));
  const ltcg112ATax = roundHalfUpInt(ltcg112ATaxable * (LTCG_112A_RATE / 100));
  const ltcg112Tax = roundHalfUpInt(ltcg112Taxable * (LTCG_112_RATE / 100));
  const lotteryTax = roundHalfUpInt(income.lottery115BB * (LOTTERY_115BB_RATE / 100));
  const vdaTax = roundHalfUpInt(income.vda115BBH * (VDA_115BBH_RATE / 100));

  const rows: SpecialRateRow[] = [
    {
      key: "stcg111A",
      section: "Sec 111A",
      label: "Listed Equity STCG (STT paid)",
      rate: STCG_111A_RATE,
      grossAmount: roundHalfUpInt(income.stcg111A),
      exemptionApplied: 0,
      belAdjusted: roundHalfUpInt(stcgBel),
      taxableAmount: roundHalfUpInt(stcgTaxable),
      tax: stcgTax,
      surchargeCap: 15,
      note: "Flat 20% w.e.f. 23 Jul 2024; surcharge capped at 15%",
    },
    {
      key: "ltcg112A",
      section: "Sec 112A",
      label: "Listed Equity LTCG (STT paid)",
      rate: LTCG_112A_RATE,
      grossAmount: roundHalfUpInt(income.ltcg112A),
      exemptionApplied: roundHalfUpInt(ltcg112AExemption),
      belAdjusted: roundHalfUpInt(ltcg112ABel),
      taxableAmount: roundHalfUpInt(ltcg112ATaxable),
      tax: ltcg112ATax,
      surchargeCap: 15,
      note: "₹1,25,000 annual exemption; 12.5% above limit; surcharge capped at 15%",
    },
    {
      key: "ltcg112",
      section: "Sec 112",
      label: "Other Long-Term Capital Gains",
      rate: LTCG_112_RATE,
      grossAmount: roundHalfUpInt(income.ltcg112),
      exemptionApplied: 0,
      belAdjusted: roundHalfUpInt(ltcg112Bel),
      taxableAmount: roundHalfUpInt(ltcg112Taxable),
      tax: ltcg112Tax,
      surchargeCap: 15,
      note: "12.5% without indexation; surcharge capped at 15%",
    },
    {
      key: "lottery115BB",
      section: "Sec 115BB",
      label: "Lottery / Casual / Game Winnings",
      rate: LOTTERY_115BB_RATE,
      grossAmount: roundHalfUpInt(income.lottery115BB),
      exemptionApplied: 0,
      belAdjusted: 0,
      taxableAmount: roundHalfUpInt(income.lottery115BB),
      tax: lotteryTax,
      surchargeCap: null,
      note: "Flat 30%; no deductions, basic exemption shift, or 87A rebate",
    },
    {
      key: "vda115BBH",
      section: "Sec 115BBH",
      label: "Crypto / Virtual Digital Assets (VDA)",
      rate: VDA_115BBH_RATE,
      grossAmount: roundHalfUpInt(income.vda115BBH),
      exemptionApplied: 0,
      belAdjusted: 0,
      taxableAmount: roundHalfUpInt(income.vda115BBH),
      tax: vdaTax,
      surchargeCap: null,
      note: "Flat 30% on net gains; no deductions, loss set-off, or 87A rebate",
    },
  ];

  return {
    rows,
    cappedCgTax: stcgTax + ltcg112ATax + ltcg112Tax,
    uncappedSpecialTax: lotteryTax + vdaTax,
    totalTaxableSpecial: roundHalfUpInt(
      stcgTaxable + ltcg112ATaxable + ltcg112Taxable + income.lottery115BB + income.vda115BBH
    ),
    totalGrossSpecial: roundHalfUpInt(
      income.stcg111A + income.ltcg112A + income.ltcg112 + income.lottery115BB + income.vda115BBH
    ),
  };
}

function computeSurchargeWithCaps(
  totalTaxableIncome: number,
  normalTaxableIncome: number,
  normalTaxAfterRebate: number,
  cappedCgTax: number,
  uncappedSpecialTax: number,
  regime: "old" | "new",
  brackets: SlabBracket[],
  specialRows: SpecialRateRow[]
): { surcharge: number; marginalRelief: number; surchargeRate: number } {
  const totalBaseTax = normalTaxAfterRebate + cappedCgTax + uncappedSpecialTax;
  if (totalBaseTax <= 0 || totalTaxableIncome <= 5_000_000) {
    return { surcharge: 0, marginalRelief: 0, surchargeRate: 0 };
  }

  const thresholds =
    regime === "new"
      ? [
          { limit: 5_000_000, rate: 0.1 },
          { limit: 10_000_000, rate: 0.15 },
          { limit: 20_000_000, rate: 0.25 },
        ]
      : [
          { limit: 5_000_000, rate: 0.1 },
          { limit: 10_000_000, rate: 0.15 },
          { limit: 20_000_000, rate: 0.25 },
          { limit: 50_000_000, rate: 0.37 },
        ];

  let activeIdx = 0;
  thresholds.forEach((t, idx) => {
    if (totalTaxableIncome > t.limit) activeIdx = idx;
  });

  const { limit, rate: normalRate } = thresholds[activeIdx];
  const prevRate = activeIdx === 0 ? 0 : thresholds[activeIdx - 1].rate;
  const cgRate = Math.min(normalRate, 0.15);
  const prevCgRate = Math.min(prevRate, 0.15);

  const uncappedTax = normalTaxAfterRebate + uncappedSpecialTax;
  const rawSurcharge = uncappedTax * normalRate + cappedCgTax * cgRate;
  const totalWithSurcharge = totalBaseTax + rawSurcharge;

  const excess = Math.max(0, totalTaxableIncome - limit);
  let remExcess = excess;
  const adjNormal = Math.max(0, normalTaxableIncome - remExcess);
  remExcess = Math.max(0, remExcess - normalTaxableIncome);
  const boundaryNormalTax = computeSlabs(adjNormal, brackets).totalTax;

  const byKey = new Map(specialRows.map((r) => [r.key, r]));
  const reduceBucket = (key: string, ratePct: number) => {
    const amt = byKey.get(key)?.taxableAmount ?? 0;
    const reduced = Math.min(amt, remExcess);
    remExcess = Math.max(0, remExcess - reduced);
    return Math.max(0, amt - reduced) * (ratePct / 100);
  };

  const lotT = reduceBucket("lottery115BB", LOTTERY_115BB_RATE);
  const vdaT = reduceBucket("vda115BBH", VDA_115BBH_RATE);
  const stcgT = reduceBucket("stcg111A", STCG_111A_RATE);
  const ltcg112T = reduceBucket("ltcg112", LTCG_112_RATE);
  const ltcg112AT = reduceBucket("ltcg112A", LTCG_112A_RATE);

  const taxAtLimitWithSurcharge =
    (boundaryNormalTax + lotT + vdaT) * (1 + prevRate) +
    (stcgT + ltcg112T + ltcg112AT) * (1 + prevCgRate);
  const maxAllowed = taxAtLimitWithSurcharge + excess;
  const marginalRelief =
    totalWithSurcharge > maxAllowed ? roundHalfUpInt(totalWithSurcharge - maxAllowed) : 0;

  return {
    surcharge: Math.max(0, roundHalfUpInt(rawSurcharge - marginalRelief)),
    marginalRelief: Math.max(0, marginalRelief),
    surchargeRate: Number((normalRate * 100).toFixed(2)),
  };
}

function buildSteps(params: {
  normalGross: number;
  specialGross: number;
  grossTotal: number;
  standardDeduction: number;
  totalDeductions: number;
  normalTaxable: number;
  specialTaxable: number;
  totalTaxable: number;
  slabTax: number;
  specialTax: number;
  rebate87A: number;
  marginalReliefRebate: number;
  surcharge: number;
  marginalReliefSurcharge: number;
  surchargeRate: number;
  cess: number;
  totalTaxPayable: number;
}): CalculationStep[] {
  const steps: CalculationStep[] = [
    {
      step: 1,
      label: "Gross Total Income",
      detail:
        params.specialGross > 0
          ? `Normal income ₹${params.normalGross.toLocaleString("en-IN")} + special-rate income ₹${params.specialGross.toLocaleString("en-IN")}`
          : "Salary, house property, business, interest, and other income",
      amount: params.grossTotal,
      kind: "base",
    },
    {
      step: 2,
      label: "Less: Eligible Deductions & Exemptions",
      detail: `Includes ₹${params.standardDeduction.toLocaleString("en-IN")} standard deduction; applied only against normal slab income`,
      amount: -params.totalDeductions,
      kind: "deduction",
    },
    {
      step: 3,
      label: "Net Taxable Income (rounded u/s 288A)",
      detail:
        params.specialTaxable > 0
          ? `Normal slab income ₹${params.normalTaxable.toLocaleString("en-IN")} + special-rate taxable income ₹${params.specialTaxable.toLocaleString("en-IN")}`
          : "Rounded to the nearest multiple of ₹10",
      amount: params.totalTaxable,
      kind: "subtotal",
    },
    {
      step: 4,
      label: "Income Tax on Normal Slabs",
      detail: "Computed progressively using applicable slab rates",
      amount: params.slabTax,
      kind: "tax",
    },
  ];

  let next = 5;
  if (params.specialTax > 0) {
    steps.push({
      step: next++,
      label: "Add: Tax on Special-Rate Income",
      detail: "Sec 111A (20%), Sec 112A (12.5% > ₹1.25L), Sec 112 (12.5%), Sec 115BB / 115BBH (30%)",
      amount: params.specialTax,
      kind: "tax",
    });
  }

  const totalRebate = params.rebate87A + params.marginalReliefRebate;
  if (totalRebate > 0) {
    steps.push({
      step: next++,
      label: "Less: Rebate u/s 87A & Marginal Relief",
      detail:
        params.marginalReliefRebate > 0 && params.rebate87A === 0
          ? "Section 87A marginal relief capping slab tax to excess over threshold"
          : "Section 87A rebate on normal slab tax",
      amount: -totalRebate,
      kind: "relief",
    });
  }

  if (params.surcharge > 0 || params.marginalReliefSurcharge > 0) {
    steps.push({
      step: next++,
      label: "Add: Surcharge",
      detail: `Surcharge at ${params.surchargeRate}% (capital gains u/s 111A/112/112A capped at 15%)${
        params.marginalReliefSurcharge > 0
          ? `; includes ₹${params.marginalReliefSurcharge.toLocaleString("en-IN")} marginal relief`
          : ""
      }`,
      amount: params.surcharge,
      kind: "tax",
    });
  }

  steps.push({
    step: next++,
    label: "Add: Health & Education Cess (4%)",
    detail: "4% on total tax after rebate plus surcharge",
    amount: params.cess,
    kind: "tax",
  });
  steps.push({
    step: next,
    label: "Final Tax Payable (rounded u/s 288B)",
    detail: "Rounded to the nearest multiple of ₹10",
    amount: params.totalTaxPayable,
    kind: "total",
  });
  return steps;
}

function calculateOldRegime(
  income: IncomeInput,
  deductions: DeductionInput,
  ageCategory: AgeCategory
): RegimeResult {
  const normalGross = Math.max(
    0,
    income.salary +
      Math.max(income.houseProperty, -200_000) +
      income.business +
      income.capitalGains +
      income.otherIncome +
      income.interestIncome
  );

  const standardDeduction = Math.min(income.salary, 50_000);
  const hraAllowed = income.salary > 0 ? Math.min(deductions.hraExemption, income.salary) : 0;
  const sec80CAllowed = Math.min(deductions.section80C, 150_000);
  const cap80D = ageCategory === "under60" ? 75_000 : 100_000;
  const sec80DAllowed = Math.min(deductions.section80D, cap80D);
  const sec80CCD1BAllowed = Math.min(deductions.section80CCD1B, 50_000);
  const ccd2Cap = income.salary * 0.1;
  const sec80CCD2Allowed = income.salary > 0 ? Math.min(deductions.section80CCD2, ccd2Cap) : 0;
  const sec80EAllowed = deductions.section80E;
  const sec80GAllowed = deductions.section80G;
  const homeLoanAllowed = Math.min(deductions.homeLoanInterest, 200_000);
  const otherAllowed = deductions.otherDeductions;

  const appliedDeductions: AppliedDeduction[] = [
    {
      key: "standardDeduction",
      label: "Standard Deduction (Sec 16(ia))",
      claimed: income.salary > 0 ? 50_000 : 0,
      allowed: roundHalfUpInt(standardDeduction),
      cap: 50_000,
      note: "Applicable to salaried taxpayers & pensioners",
    },
    {
      key: "hraExemption",
      label: "HRA Exemption (Sec 10(13A))",
      claimed: roundHalfUpInt(deductions.hraExemption),
      allowed: roundHalfUpInt(hraAllowed),
      cap: null,
      note: income.salary > 0 ? "Actual eligible exemption" : "Requires salary income",
    },
    {
      key: "section80C",
      label: "Section 80C (PPF, ELSS, EPF, LIC)",
      claimed: roundHalfUpInt(deductions.section80C),
      allowed: roundHalfUpInt(sec80CAllowed),
      cap: 150_000,
      note: "Statutory ceiling ₹1,50,000",
    },
    {
      key: "section80D",
      label: "Section 80D (Health Insurance)",
      claimed: roundHalfUpInt(deductions.section80D),
      allowed: roundHalfUpInt(sec80DAllowed),
      cap: cap80D,
      note:
        ageCategory === "under60"
          ? "₹25,000 self/family + up to ₹50,000 senior parents"
          : "₹50,000 senior self + up to ₹50,000 senior parents",
    },
    {
      key: "section80CCD1B",
      label: "Section 80CCD(1B) (NPS Tier-1)",
      claimed: roundHalfUpInt(deductions.section80CCD1B),
      allowed: roundHalfUpInt(sec80CCD1BAllowed),
      cap: 50_000,
      note: "Additional ₹50,000 over Section 80C",
    },
    {
      key: "section80E",
      label: "Section 80E (Education Loan Interest)",
      claimed: roundHalfUpInt(deductions.section80E),
      allowed: roundHalfUpInt(sec80EAllowed),
      cap: null,
      note: "No upper ceiling on interest paid (up to 8 years)",
    },
    {
      key: "section80G",
      label: "Section 80G (Eligible Donations)",
      claimed: roundHalfUpInt(deductions.section80G),
      allowed: roundHalfUpInt(sec80GAllowed),
      cap: null,
      note: "Enter qualifying deductible portion",
    },
    {
      key: "homeLoanInterest",
      label: "Home Loan Interest (Sec 24(b))",
      claimed: roundHalfUpInt(deductions.homeLoanInterest),
      allowed: roundHalfUpInt(homeLoanAllowed),
      cap: 200_000,
      note: "Self-occupied property cap ₹2,00,000",
    },
    {
      key: "otherDeductions",
      label: "Other Deductions (80TTA/80TTB/etc.)",
      claimed: roundHalfUpInt(deductions.otherDeductions),
      allowed: roundHalfUpInt(otherAllowed),
      cap: null,
      note: "80TTA up to ₹10,000 (<60 yrs) or 80TTB up to ₹50,000 (60+ yrs)",
    },
  ];
  if (deductions.section80CCD2 > 0) {
    appliedDeductions.push({
      key: "section80CCD2",
      label: "Employer NPS (Sec 80CCD(2))",
      claimed: roundHalfUpInt(deductions.section80CCD2),
      allowed: roundHalfUpInt(sec80CCD2Allowed),
      cap: income.salary > 0 ? roundHalfUpInt(ccd2Cap) : 0,
      note: "Capped at 10% of salary (14% for govt employees)",
    });
  }

  const rawTotalDed =
    standardDeduction +
    hraAllowed +
    sec80CAllowed +
    sec80DAllowed +
    sec80CCD1BAllowed +
    sec80CCD2Allowed +
    sec80EAllowed +
    sec80GAllowed +
    homeLoanAllowed +
    otherAllowed;
  const effectiveDeductions = Math.min(normalGross, rawTotalDed);
  const normalTaxable = roundToNearestTen(Math.max(0, normalGross - effectiveDeductions));

  const { brackets, bel } = getOldBrackets(ageCategory);
  const { breakdown: slabBreakdown, totalTax: slabTax } = computeSlabs(normalTaxable, brackets);

  const special = computeSpecialRateTax(income, normalTaxable, bel);
  const specialTax = special.cappedCgTax + special.uncappedSpecialTax;
  const grossTotal = roundHalfUpInt(normalGross + special.totalGrossSpecial);
  const totalTaxable = roundToNearestTen(normalTaxable + special.totalTaxableSpecial);
  const taxBeforeRebate = slabTax + specialTax;

  let rebate87A = 0;
  if (totalTaxable <= 500_000) {
    const eligibleForRebate =
      slabTax +
      special.rows
        .filter((r) => r.key === "stcg111A" || r.key === "ltcg112")
        .reduce((sum, r) => sum + r.tax, 0);
    rebate87A = Math.min(eligibleForRebate, 12_500);
  }

  const normalTaxAfterRebate = Math.max(0, slabTax - Math.min(slabTax, rebate87A));
  const remRebate = Math.max(0, rebate87A - slabTax);
  const cappedCgAfterRebate = Math.max(0, special.cappedCgTax - remRebate);
  const taxAfterRebate = Math.max(0, taxBeforeRebate - rebate87A);

  const { surcharge, marginalRelief: marginalReliefSurcharge, surchargeRate } =
    computeSurchargeWithCaps(
      totalTaxable,
      normalTaxable,
      normalTaxAfterRebate,
      cappedCgAfterRebate,
      special.uncappedSpecialTax,
      "old",
      brackets,
      special.rows
    );

  const cess = roundHalfUpInt((taxAfterRebate + surcharge) * 0.04);
  const totalTaxPayable = roundToNearestTen(taxAfterRebate + surcharge + cess);
  const effectiveTaxRate =
    grossTotal > 0 ? Number(((totalTaxPayable / grossTotal) * 100).toFixed(2)) : 0;

  return {
    regime: "old",
    regimeName: "Old Tax Regime",
    grossTotalIncome: grossTotal,
    normalIncomeGross: roundHalfUpInt(normalGross),
    specialRateIncomeGross: special.totalGrossSpecial,
    standardDeduction: roundHalfUpInt(standardDeduction),
    totalDeductions: roundHalfUpInt(effectiveDeductions),
    appliedDeductions,
    normalTaxableIncome: normalTaxable,
    specialRateTaxableIncome: special.totalTaxableSpecial,
    taxableIncome: totalTaxable,
    slabBreakdown,
    specialRateBreakdown: special.rows,
    slabTax,
    specialRateTax: specialTax,
    taxBeforeRebate,
    rebate87A,
    marginalReliefRebate: 0,
    taxAfterRebate,
    surchargeRate,
    surcharge,
    marginalReliefSurcharge,
    cess,
    totalTaxPayable,
    effectiveTaxRate,
    calculationSteps: buildSteps({
      normalGross: roundHalfUpInt(normalGross),
      specialGross: special.totalGrossSpecial,
      grossTotal,
      standardDeduction: roundHalfUpInt(standardDeduction),
      totalDeductions: roundHalfUpInt(effectiveDeductions),
      normalTaxable,
      specialTaxable: special.totalTaxableSpecial,
      totalTaxable,
      slabTax,
      specialTax,
      rebate87A,
      marginalReliefRebate: 0,
      surcharge,
      marginalReliefSurcharge,
      surchargeRate,
      cess,
      totalTaxPayable,
    }),
  };
}

function calculateNewRegime(
  income: IncomeInput,
  deductions: DeductionInput,
  financialYear: string
): RegimeResult {
  const normalGross = Math.max(
    0,
    income.salary +
      Math.max(0, income.houseProperty) +
      income.business +
      income.capitalGains +
      income.otherIncome +
      income.interestIncome
  );

  const standardDeduction = Math.min(income.salary, 75_000);
  const ccd2Cap = income.salary * 0.14;
  const sec80CCD2Allowed = income.salary > 0 ? Math.min(deductions.section80CCD2, ccd2Cap) : 0;

  const appliedDeductions: AppliedDeduction[] = [
    {
      key: "standardDeduction",
      label: "Standard Deduction (Sec 16(ia))",
      claimed: income.salary > 0 ? 75_000 : 0,
      allowed: roundHalfUpInt(standardDeduction),
      cap: 75_000,
      note: `Enhanced ₹75,000 deduction under FY ${financialYear} New Regime`,
    },
    {
      key: "chapterVI",
      label: "Chapter VI-A & HRA Deductions",
      claimed: 0,
      allowed: 0,
      cap: 0,
      note: "Not eligible under New Tax Regime (Sec 115BAC)",
    },
  ];
  if (deductions.section80CCD2 > 0) {
    appliedDeductions.push({
      key: "section80CCD2",
      label: "Employer NPS (Sec 80CCD(2))",
      claimed: roundHalfUpInt(deductions.section80CCD2),
      allowed: roundHalfUpInt(sec80CCD2Allowed),
      cap: income.salary > 0 ? roundHalfUpInt(ccd2Cap) : 0,
      note: "Allowed under New Regime up to 14% of salary",
    });
  }

  const effectiveDeductions = Math.min(normalGross, standardDeduction + sec80CCD2Allowed);
  const normalTaxable = roundToNearestTen(Math.max(0, normalGross - effectiveDeductions));

  const { brackets, bel, rebateLimit, rebateMax } = getNewConfig(financialYear);
  const { breakdown: slabBreakdown, totalTax: slabTax } = computeSlabs(normalTaxable, brackets);

  const special = computeSpecialRateTax(income, normalTaxable, bel);
  const specialTax = special.cappedCgTax + special.uncappedSpecialTax;
  const grossTotal = roundHalfUpInt(normalGross + special.totalGrossSpecial);
  const totalTaxable = roundToNearestTen(normalTaxable + special.totalTaxableSpecial);
  const taxBeforeRebate = slabTax + specialTax;

  let rebate87A = 0;
  let marginalReliefRebate = 0;
  if (normalTaxable <= rebateLimit) {
    rebate87A = Math.min(slabTax, rebateMax);
  } else {
    const excess = normalTaxable - rebateLimit;
    if (slabTax > excess) {
      marginalReliefRebate = roundHalfUpInt(slabTax - excess);
    }
  }

  const normalTaxAfterRebate = Math.max(0, slabTax - rebate87A - marginalReliefRebate);
  const taxAfterRebate = normalTaxAfterRebate + specialTax;

  const { surcharge, marginalRelief: marginalReliefSurcharge, surchargeRate } =
    computeSurchargeWithCaps(
      totalTaxable,
      normalTaxable,
      normalTaxAfterRebate,
      special.cappedCgTax,
      special.uncappedSpecialTax,
      "new",
      brackets,
      special.rows
    );

  const cess = roundHalfUpInt((taxAfterRebate + surcharge) * 0.04);
  const totalTaxPayable = roundToNearestTen(taxAfterRebate + surcharge + cess);
  const effectiveTaxRate =
    grossTotal > 0 ? Number(((totalTaxPayable / grossTotal) * 100).toFixed(2)) : 0;

  return {
    regime: "new",
    regimeName: "New Tax Regime (u/s 115BAC)",
    grossTotalIncome: grossTotal,
    normalIncomeGross: roundHalfUpInt(normalGross),
    specialRateIncomeGross: special.totalGrossSpecial,
    standardDeduction: roundHalfUpInt(standardDeduction),
    totalDeductions: roundHalfUpInt(effectiveDeductions),
    appliedDeductions,
    normalTaxableIncome: normalTaxable,
    specialRateTaxableIncome: special.totalTaxableSpecial,
    taxableIncome: totalTaxable,
    slabBreakdown,
    specialRateBreakdown: special.rows,
    slabTax,
    specialRateTax: specialTax,
    taxBeforeRebate,
    rebate87A,
    marginalReliefRebate,
    taxAfterRebate,
    surchargeRate,
    surcharge,
    marginalReliefSurcharge,
    cess,
    totalTaxPayable,
    effectiveTaxRate,
    calculationSteps: buildSteps({
      normalGross: roundHalfUpInt(normalGross),
      specialGross: special.totalGrossSpecial,
      grossTotal,
      standardDeduction: roundHalfUpInt(standardDeduction),
      totalDeductions: roundHalfUpInt(effectiveDeductions),
      normalTaxable,
      specialTaxable: special.totalTaxableSpecial,
      totalTaxable,
      slabTax,
      specialTax,
      rebate87A,
      marginalReliefRebate,
      surcharge,
      marginalReliefSurcharge,
      surchargeRate,
      cess,
      totalTaxPayable,
    }),
  };
}

function buildRecommendation(
  oldResult: RegimeResult,
  newResult: RegimeResult,
  financialYear: string,
  ageCategory: AgeCategory
) {
  const difference = Math.abs(oldResult.totalTaxPayable - newResult.totalTaxPayable);
  const { rebateLimit, rebateMax } = getNewConfig(financialYear);
  let recommendedRegime: "old" | "new" | "equal" = "new";
  let headline = "";
  let rationale = "";

  if (oldResult.totalTaxPayable < newResult.totalTaxPayable) {
    recommendedRegime = "old";
    headline = `Old Tax Regime saves ₹${difference.toLocaleString("en-IN")}`;
    rationale = `Your total eligible exemptions and deductions of ₹${oldResult.totalDeductions.toLocaleString("en-IN")} outweigh the wider slab thresholds of the New Tax Regime for FY ${financialYear}.`;
  } else if (newResult.totalTaxPayable < oldResult.totalTaxPayable) {
    recommendedRegime = "new";
    headline = `New Tax Regime saves ₹${difference.toLocaleString("en-IN")}`;
    rationale =
      newResult.normalTaxableIncome <= rebateLimit
        ? `Under FY ${financialYear} rules, your normal slab income qualifies for the Section 87A rebate (up to ₹${rebateMax.toLocaleString("en-IN")}), lowering your New Tax Regime liability compared to the Old Regime.`
        : `The broader FY ${financialYear} slab structure and ₹75,000 standard deduction reduce your tax more effectively than your currently claimed Old Regime deductions of ₹${oldResult.totalDeductions.toLocaleString("en-IN")}.`;
  } else {
    recommendedRegime = "equal";
    headline = "Both regimes result in equal tax payable";
    rationale =
      "Both options produce the same final liability for your entered figures. The New Tax Regime typically involves simpler compliance without maintaining deduction proofs.";
  }

  const self80DCap = ageCategory === "under60" ? 25_000 : 50_000;
  const unused80C = Math.max(
    0,
    150_000 - (oldResult.appliedDeductions.find((d) => d.key === "section80C")?.allowed ?? 0)
  );
  const unused80CCD1B = Math.max(
    0,
    50_000 - (oldResult.appliedDeductions.find((d) => d.key === "section80CCD1B")?.allowed ?? 0)
  );
  const unused80D = Math.max(
    0,
    self80DCap -
      Math.min(
        self80DCap,
        oldResult.appliedDeductions.find((d) => d.key === "section80D")?.allowed ?? 0
      )
  );

  return {
    recommendedRegime,
    taxDifference: difference,
    headline,
    rationale,
    optimizationHeadroom: {
      unused80C,
      unused80CCD1B,
      unused80D,
    },
  };
}

// ---------- Express App ----------

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    engine: "deterministic-fy2025-26",
    financialYear: "2025-26",
    assessmentYear: "2026-27",
    advisorConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post("/api/tax/calculate", (req, res) => {
  try {
    const body = req.body ?? {};
    const financialYear = typeof body.financialYear === "string" ? body.financialYear : "2025-26";
    if (financialYear !== "2025-26" && financialYear !== "2024-25") {
      res.status(400).json({ error: `Unsupported financialYear '${financialYear}'.` });
      return;
    }
    const ageRaw = body.ageCategory;
    if (
      ageRaw !== undefined &&
      ageRaw !== "under60" &&
      ageRaw !== "senior60to79" &&
      ageRaw !== "superSenior80Plus"
    ) {
      res.status(400).json({ error: `Invalid ageCategory '${String(ageRaw)}'.` });
      return;
    }
    const ageCategory: AgeCategory = ageRaw ?? "under60";

    const income = sanitizeIncome(body.income ?? {});
    const deductions = sanitizeDeductions(body.deductions ?? {}, income.salary);

    const oldRegime = calculateOldRegime(income, deductions, ageCategory);
    const newRegime = calculateNewRegime(income, deductions, financialYear);
    const recommendation = buildRecommendation(oldRegime, newRegime, financialYear, ageCategory);

    const assessmentYear = financialYear === "2025-26" ? "2026-27" : "2025-26";
    const notes: string[] = [
      `Calculated deterministically using Indian Income Tax slabs for FY ${financialYear} (AY ${assessmentYear}) with Section 288A/288B rounding to the nearest ₹10.`,
    ];
    if (income.capitalGains > 0) {
      notes.push(
        "Unclassified 'Capital Gains' are estimated at normal slab rates. Use the dedicated STCG (Sec 111A), LTCG (Sec 112A), and LTCG (Sec 112) fields for exact special-rate taxation."
      );
    }
    if (newRegime.specialRateIncomeGross > 0) {
      notes.push(
        "Special-rate income (111A/112A/112/115BB/115BBH) is taxed separately: Chapter VI-A deductions do not apply, Sec 87A rebate excludes special-rate gains under the New Regime, and surcharge on capital gains (111A/112/112A) is capped at 15%."
      );
    }
    if (income.houseProperty < 0 && deductions.homeLoanInterest > 0) {
      notes.push(
        "Both a negative house property loss and Section 24(b) home loan interest were entered. Ensure they are not double-counted for the same self-occupied property."
      );
    }

    res.json({
      financialYear,
      assessmentYear,
      ageCategory,
      calculatedAt: new Date().toISOString(),
      income,
      deductions,
      oldRegime,
      newRegime,
      recommendation,
      notes,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unable to calculate tax for the provided input.";
    res.status(400).json({ error: msg });
  }
});

app.post("/api/advisor/chat", async (req, res) => {
  try {
    const body = req.body ?? {};
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message) {
      res.status(400).json({ error: "Please enter a question for the Tax Advisor." });
      return;
    }

    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const taxContext = body.taxContext ?? null;

    const ai = getGeminiClient();

    const contextSummary = taxContext
      ? JSON.stringify(
          {
            financialYear: taxContext.financialYear,
            assessmentYear: taxContext.assessmentYear,
            ageCategory: taxContext.ageCategory,
            income: taxContext.income,
            deductions: taxContext.deductions,
            oldRegimeSummary: {
              grossTotalIncome: taxContext.oldRegime?.grossTotalIncome,
              standardDeduction: taxContext.oldRegime?.standardDeduction,
              totalDeductions: taxContext.oldRegime?.totalDeductions,
              taxableIncome: taxContext.oldRegime?.taxableIncome,
              rebate87A: taxContext.oldRegime?.rebate87A,
              cess: taxContext.oldRegime?.cess,
              totalTaxPayable: taxContext.oldRegime?.totalTaxPayable,
              effectiveTaxRate: taxContext.oldRegime?.effectiveTaxRate,
            },
            newRegimeSummary: {
              grossTotalIncome: taxContext.newRegime?.grossTotalIncome,
              standardDeduction: taxContext.newRegime?.standardDeduction,
              taxableIncome: taxContext.newRegime?.taxableIncome,
              rebate87A: taxContext.newRegime?.rebate87A,
              marginalReliefRebate: taxContext.newRegime?.marginalReliefRebate,
              cess: taxContext.newRegime?.cess,
              totalTaxPayable: taxContext.newRegime?.totalTaxPayable,
              effectiveTaxRate: taxContext.newRegime?.effectiveTaxRate,
            },
            recommendedRegime: taxContext.recommendation?.recommendedRegime,
            taxDifference: taxContext.recommendation?.taxDifference,
            optimizationHeadroom: taxContext.recommendation?.optimizationHeadroom,
          },
          null,
          2
        )
      : "No tax calculation context submitted yet.";

    const systemInstruction = `You are a clear, knowledgeable Indian Income Tax Planning Advisor assisting taxpayers for Financial Year 2025-26 (Assessment Year 2026-27).

Critical rules:
1. Never invent, recalculate, or override numeric tax totals. Always reference the exact pre-calculated figures provided by the deterministic backend calculation engine below. If the user asks a "what-if" calculation that requires new slab math, explain conceptually how the deduction/income affects tax under Old vs New regime and instruct them to update the Income Details or Deductions form so the deterministic calculator computes the exact figure.
2. Explain Indian income tax rules (Sections 80C, 80D, 80CCD(1B), 80E, 80G, 24(b), HRA, 87A rebate, standard deduction ₹75,000 New / ₹50,000 Old, New Regime 115BAC slabs for FY 2025-26) in simple, structured, jargon-free language.
3. Personalise every answer to the taxpayer's actual figures and unused deduction headroom when available.
4. Keep responses concise (well-structured short paragraphs or bullet points, around 120–260 words unless the user asks for deep detail). Format currency in Indian notation (₹).
5. End briefly noting that this is educational planning guidance, not formal filing advice from a Chartered Accountant.

Deterministic backend calculation context:
${contextSummary}`;

    const formattedHistory = history
      .filter((h: { role?: string; content?: string }) => h && typeof h.content === "string")
      .map((h: { role: string; content: string }) => {
        if (h.role === "assistant") {
          return {
            type: "model_output" as const,
            content: [{ type: "text" as const, text: h.content }],
          };
        }
        return {
          type: "user_input" as const,
          content: [{ type: "text" as const, text: h.content }],
        };
      });

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: systemInstruction,
      input: [
        ...formattedHistory,
        {
          type: "user_input",
          content: [{ type: "text", text: message }],
        },
      ],
      generation_config: { thinking_level: "low" },
      store: false,
    });

    const reply =
      interaction.output_text?.trim() ||
      "I could not generate a response for that question. Please try rephrasing it.";

    res.json({ reply });
  } catch (err: unknown) {
    console.error("Advisor API error:", err);
    const errMsg = err instanceof Error ? err.message : "";
    const isConfigError = errMsg.includes("GEMINI_API_KEY") || errMsg.includes("API_KEY_INVALID");
    res.status(isConfigError ? 503 : 502).json({
      error: isConfigError
        ? "AI Tax Advisor requires a configured GEMINI_API_KEY on the server. Please check Settings > Secrets."
        : "AI Tax Advisor service is temporarily unavailable. Please try again shortly.",
    });
  }
});

// Mount Vite dev server or serve built production assets
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.resolve(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Tax Saving Assistant server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
