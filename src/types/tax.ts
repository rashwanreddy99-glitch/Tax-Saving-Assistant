export type PageId =
  | "landing"
  | "dashboard"
  | "income"
  | "deductions"
  | "calculator"
  | "comparison"
  | "advisor"
  | "reports"
  | "profile"
  | "settings";

export type AgeCategory = "under60" | "senior60to79" | "superSenior80Plus";

export type EmploymentType = "salaried" | "self_employed" | "business" | "retired";

export interface IncomeDetails {
  salary: number;
  houseProperty: number;
  business: number;
  capitalGains: number;
  otherIncome: number;
  interestIncome: number;
  stcg111A?: number;
  ltcg112A?: number;
  ltcg112?: number;
  lottery115BB?: number;
  vda115BBH?: number;
}

export interface DeductionDetails {
  section80C: number;
  section80D: number;
  section80CCD1B: number;
  section80CCD2?: number;
  section80E: number;
  section80G: number;
  hraExemption: number;
  homeLoanInterest: number;
  otherDeductions: number;
}

export interface SlabRow {
  label: string;
  rate: number;
  taxableAmount: number;
  tax: number;
}

export interface SpecialRateRow {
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

export interface CalculationStep {
  step: number;
  label: string;
  detail: string;
  amount: number;
  kind: "base" | "deduction" | "subtotal" | "tax" | "relief" | "total";
}

export interface AppliedDeduction {
  key: string;
  label: string;
  claimed: number;
  allowed: number;
  cap: number | null;
  note?: string;
}

export interface RegimeResult {
  regime: "old" | "new";
  regimeName: string;
  grossTotalIncome: number;
  normalIncomeGross?: number;
  specialRateIncomeGross?: number;
  standardDeduction: number;
  totalDeductions: number;
  appliedDeductions: AppliedDeduction[];
  normalTaxableIncome?: number;
  specialRateTaxableIncome?: number;
  taxableIncome: number;
  slabBreakdown: SlabRow[];
  specialRateBreakdown?: SpecialRateRow[];
  slabTax?: number;
  specialRateTax?: number;
  taxBeforeRebate: number;
  rebate87A: number;
  marginalReliefRebate: number;
  taxAfterRebate: number;
  surchargeRate?: number;
  surcharge: number;
  marginalReliefSurcharge: number;
  cess: number;
  totalTaxPayable: number;
  effectiveTaxRate: number;
  calculationSteps?: CalculationStep[];
}

export interface TaxRecommendation {
  recommendedRegime: "old" | "new" | "equal";
  taxDifference: number;
  headline: string;
  rationale: string;
  optimizationHeadroom: {
    unused80C: number;
    unused80CCD1B: number;
    unused80D: number;
  };
}

export interface TaxCalculationResult {
  financialYear: string;
  assessmentYear: string;
  ageCategory: AgeCategory;
  calculatedAt: string;
  income: IncomeDetails;
  deductions: DeductionDetails;
  oldRegime: RegimeResult;
  newRegime: RegimeResult;
  recommendation: TaxRecommendation;
  notes: string[];
}

export type Gender = "male" | "female" | "non_binary" | "prefer_not_to_say" | "";

export interface UserProfile {
  fullName: string;
  email: string;
  phone: string;
  username?: string;
  dateOfBirth?: string;
  gender?: Gender;
  address?: string;
  bio?: string;
  avatarUrl?: string;
  panMasked: string;
  city: string;
  ageCategory: AgeCategory;
  employmentType: EmploymentType;
  financialYear: string;
  isDemoData: boolean;
  passwordUpdatedAt?: string | null;
}

export interface SavedCalculation {
  id: string;
  label: string;
  savedAt: string;
  result: TaxCalculationResult;
}

export interface AdvisorMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface AdvisorThread {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: AdvisorMessage[];
}

export type RecommendationCategory = "regime" | "deduction" | "investment" | "compliance" | "general";

export interface AIRecommendation {
  id: string;
  calculationId: string | null;
  financialYear: string;
  category: RecommendationCategory;
  title: string;
  description: string;
  estimatedSavings: number;
  isApplied: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReportExportRecord {
  id: string;
  calculationId: string | null;
  financialYear: string;
  fileName: string;
  createdAt: string;
}
