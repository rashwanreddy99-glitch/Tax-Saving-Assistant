import { DeductionDetails, IncomeDetails, UserProfile } from "../types/tax";

export const DEMO_PROFILE: UserProfile = {
  fullName: "Aarav Kulkarni",
  email: "aarav.kulkarni@example.in",
  phone: "+91 98450 21490",
  username: "aarav.kulkarni",
  dateOfBirth: "1994-05-14",
  gender: "male",
  address: "14, 100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038",
  bio: "Product engineer based in Bengaluru focused on disciplined long-term investing, NPS planning, and comparing FY 2025-26 tax regimes.",
  panMasked: "ABCPK****F",
  city: "Bengaluru",
  ageCategory: "under60",
  employmentType: "salaried",
  financialYear: "2025-26",
  isDemoData: true,
};

export const DEMO_INCOME: IncomeDetails = {
  salary: 1450000,
  houseProperty: 0,
  business: 0,
  capitalGains: 85000,
  otherIncome: 25000,
  interestIncome: 42000,
  stcg111A: 0,
  ltcg112A: 0,
  ltcg112: 0,
  lottery115BB: 0,
  vda115BBH: 0,
};

export const DEMO_DEDUCTIONS: DeductionDetails = {
  section80C: 120000,
  section80D: 25000,
  section80CCD1B: 50000,
  section80CCD2: 0,
  section80E: 0,
  section80G: 15000,
  hraExemption: 180000,
  homeLoanInterest: 145000,
  otherDeductions: 10000,
};

export const EMPTY_INCOME: IncomeDetails = {
  salary: 0,
  houseProperty: 0,
  business: 0,
  capitalGains: 0,
  otherIncome: 0,
  interestIncome: 0,
  stcg111A: 0,
  ltcg112A: 0,
  ltcg112: 0,
  lottery115BB: 0,
  vda115BBH: 0,
};

export const EMPTY_DEDUCTIONS: DeductionDetails = {
  section80C: 0,
  section80D: 0,
  section80CCD1B: 0,
  section80CCD2: 0,
  section80E: 0,
  section80G: 0,
  hraExemption: 0,
  homeLoanInterest: 0,
  otherDeductions: 0,
};

export const STORAGE_KEYS = {
  profile: "tsa_profile_v1",
  income: "tsa_income_v1",
  deductions: "tsa_deductions_v1",
  savedCalculations: "tsa_saved_calcs_v1",
  advisorMessages: "tsa_advisor_messages_v1",
  authenticated: "tsa_session_active_v1",
  hasSeeded: "tsa_seeded_demo_v1",
} as const;

export const DEDUCTION_METADATA: Array<{
  key: keyof DeductionDetails;
  label: string;
  sectionCode: string;
  description: string;
  capNote: string;
  maxHint: number | null;
}> = [
  {
    key: "section80C",
    label: "Section 80C Investments",
    sectionCode: "80C",
    description: "EPF, PPF, ELSS mutual funds, life insurance premiums, NSC, tuition fees, and 5-year tax-saver FDs.",
    capNote: "Statutory cap: ₹1,50,000",
    maxHint: 150000,
  },
  {
    key: "section80D",
    label: "Health Insurance & Preventive Check-up",
    sectionCode: "80D",
    description: "Medical insurance premiums for self, spouse, children, and parents under Old Tax Regime.",
    capNote: "Up to ₹75,000 (₹1,00,000 if senior)",
    maxHint: 100000,
  },
  {
    key: "section80CCD1B",
    label: "National Pension System (NPS)",
    sectionCode: "80CCD(1B)",
    description: "Voluntary Tier-1 NPS contribution over and above the Section 80C ceiling.",
    capNote: "Statutory cap: ₹50,000",
    maxHint: 50000,
  },
  {
    key: "section80E",
    label: "Education Loan Interest",
    sectionCode: "80E",
    description: "Interest paid on a loan taken for higher education of self, spouse, or children (for up to 8 years).",
    capNote: "No upper limit on interest",
    maxHint: null,
  },
  {
    key: "section80G",
    label: "Donations to Approved Funds",
    sectionCode: "80G",
    description: "Enter the qualifying deductible portion (50% or 100%) donated to notified charitable institutions.",
    capNote: "Subject to qualifying limits",
    maxHint: null,
  },
  {
    key: "hraExemption",
    label: "House Rent Allowance (HRA)",
    sectionCode: "10(13A)",
    description: "Eligible exempt portion of HRA based on actual rent paid, basic salary, and metro/non-metro status.",
    capNote: "Applicable to salaried employees",
    maxHint: null,
  },
  {
    key: "homeLoanInterest",
    label: "Home Loan Interest",
    sectionCode: "24(b)",
    description: "Annual interest paid on housing loan for a self-occupied residential property.",
    capNote: "Statutory cap: ₹2,00,000",
    maxHint: 200000,
  },
  {
    key: "otherDeductions",
    label: "Other Eligible Deductions",
    sectionCode: "Other",
    description: "Savings account interest (80TTA up to ₹10,000 / 80TTB up to ₹50,000), EV loan interest, etc.",
    capNote: "Per applicable section rules",
    maxHint: null,
  },
];

export const INCOME_METADATA: Array<{
  key: keyof IncomeDetails;
  label: string;
  description: string;
  allowNegative?: boolean;
}> = [
  {
    key: "salary",
    label: "Annual Salary Income",
    description: "Gross annual salary before standard deduction (basic, allowances, bonus, perquisites).",
  },
  {
    key: "houseProperty",
    label: "Income from House Property",
    description: "Net annual rental income received after 30% standard deduction (enter negative value for loss up to -₹2,00,000).",
    allowNegative: true,
  },
  {
    key: "business",
    label: "Business / Professional Income",
    description: "Net taxable profit from freelancing, consultancy, or business operations.",
  },
  {
    key: "capitalGains",
    label: "Capital Gains",
    description: "Net gains from sale of equities, mutual funds, property, or other capital assets during the year.",
  },
  {
    key: "interestIncome",
    label: "Interest Income",
    description: "Interest earned from savings accounts, fixed deposits, recurring deposits, and bonds.",
  },
  {
    key: "otherIncome",
    label: "Other Sources of Income",
    description: "Dividends, family pension, gifts exceeding threshold, or miscellaneous taxable receipts.",
  },
];
