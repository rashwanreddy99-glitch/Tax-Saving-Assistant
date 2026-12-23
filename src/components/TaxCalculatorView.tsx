import React, { useState } from "react";
import {
  Briefcase,
  Building2,
  TrendingUp,
  Coins,
  ShieldCheck,
  BookmarkPlus,
  Download,
  Calculator,
  ChevronDown,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { useTax } from "../context/TaxContext";
import { AgeCategory, RegimeResult } from "../types/tax";
import { formatINR } from "../utils/format";
import { hasErrors, validateDeductions, validateIncome } from "../utils/validation";
import { CurrencyField } from "./CurrencyField";
import { SummaryPanelSkeleton } from "./Skeletons";
import {
  AnimatedNumber,
  CollapsiblePanel,
  ExportStatusButton,
  RevealBlock,
} from "./MotionPrimitives";

const SectionHeading: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
}> = ({ icon: Icon, title, subtitle }) => (
  <div className="flex items-center gap-3 pb-4 border-b border-[#EEF3F9]">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
      <Icon className="h-4.5 w-4.5" />
    </span>
    <div>
      <h2 className="font-display text-sm font-bold text-[#0A1628]">{title}</h2>
      <p className="text-xs text-[#5B6E87]">{subtitle}</p>
    </div>
  </div>
);

export const TaxCalculatorView: React.FC = () => {
  const {
    profile,
    income,
    deductions,
    taxResult,
    isCalculating,
    calcError,
    hasUnsavedCalcChanges,
    updateIncomeDraftLive,
    updateDeductionsDraftLive,
    updateAgeCategory,
    runTaxCalculation,
    saveSnapshot,
    exportReportPdf,
    setActivePage,
    pushToast,
  } = useTax();

  const [summaryMode, setSummaryMode] = useState<"recommended" | "old" | "new">("recommended");
  const [showSlabs, setShowSlabs] = useState(true);
  const [showSpecialInputs, setShowSpecialInputs] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState("");

  const incomeErrors = validateIncome(income);
  const { errors: dedErrors, warnings: dedWarnings } = validateDeductions(
    deductions,
    income.salary,
    profile.ageCategory
  );
  const canCalculate = !hasErrors(incomeErrors) && !hasErrors(dedErrors);

  const activeRegime: RegimeResult | null = !taxResult
    ? null
    : summaryMode === "old"
      ? taxResult.oldRegime
      : summaryMode === "new"
        ? taxResult.newRegime
        : taxResult.recommendation.recommendedRegime === "old"
          ? taxResult.oldRegime
          : taxResult.newRegime;

  const handleCalculate = () => {
    if (!canCalculate) {
      pushToast("Please resolve validation errors before calculating tax.", "error");
      return;
    }
    void runTaxCalculation();
  };

  const handleSave = async () => {
    if (!taxResult) return;
    const label =
      snapshotLabel.trim() ||
      `FY ${taxResult.financialYear} (${formatINR(taxResult.newRegime.grossTotalIncome)})`;
    try {
      await saveSnapshot(label);
      setSnapshotLabel("");
    } catch {
      // TaxContext displays the error toast; retain the typed label for retry.
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-12 items-start">
      {/* Left Column: Structured Income & Deduction Forms */}
      <div className="space-y-5 xl:col-span-7">
        {/* Calculator Header & Primary Calculate Trigger */}
        <div className="fintech-card p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="font-display text-lg font-bold text-[#0A1628]">
                FY {profile.financialYear} Income Tax Calculator
              </h1>
              <p className="text-xs text-[#5B6E87]">
                Enter your figures and click Calculate Tax to fetch verified backend results.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <select
                aria-label="Taxpayer age category"
                value={profile.ageCategory}
                onChange={(e) => updateAgeCategory(e.target.value as AgeCategory)}
                className="rounded-xl border border-[#CBDCEE] bg-[#F8FBFF] px-3 py-2 text-xs font-semibold text-[#0A1628] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              >
                <option value="under60">Age: Below 60 yrs</option>
                <option value="senior60to79">Senior (60–79 yrs)</option>
                <option value="superSenior80Plus">Super Senior (80+ yrs)</option>
              </select>
              <button
                type="button"
                onClick={handleCalculate}
                disabled={isCalculating || !canCalculate}
                className="btn-motion inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-[#1D4ED8] hover:shadow-md hover:shadow-blue-600/25 disabled:opacity-55 cursor-pointer"
              >
                {isCalculating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Calculator className="h-3.5 w-3.5" />
                )}
                <span>{isCalculating ? "Calculating…" : "Calculate Tax"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Section 1: Salary Income */}
        <section className="fintech-card p-5 sm:p-6 space-y-4">
          <SectionHeading
            icon={Briefcase}
            title="Salary Income"
            subtitle="Gross annual salary before standard deduction (₹75K New / ₹50K Old)"
          />
          <CurrencyField
            id="calc-salary"
            label="Gross Annual Salary"
            tooltip="Include basic pay, special allowances, bonus, and taxable perquisites as reported on Form 16."
            value={income.salary}
            errorText={incomeErrors.salary}
            onChange={(val) => updateIncomeDraftLive({ ...income, salary: val })}
          />
        </section>

        {/* Section 2: House Property */}
        <section className="fintech-card p-5 sm:p-6 space-y-4">
          <SectionHeading
            icon={Building2}
            title="House Property"
            subtitle="Net annual rental income or loss (self-occupied loss capped at -₹2L in Old Regime)"
          />
          <CurrencyField
            id="calc-house-property"
            label="Income / Loss from House Property"
            tooltip="Enter a positive value for net rental income or a negative value for loss. Loss set-off is allowed only in the Old Tax Regime."
            allowNegative
            minAllowed={-200000}
            value={income.houseProperty}
            errorText={incomeErrors.houseProperty}
            onChange={(val) => updateIncomeDraftLive({ ...income, houseProperty: val })}
          />
        </section>

        {/* Section 3: Business & Capital Gains */}
        <section className="fintech-card p-5 sm:p-6 space-y-4">
          <SectionHeading
            icon={TrendingUp}
            title="Business & Capital Gains"
            subtitle="Freelance/business profits and net capital gains realised this year"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <CurrencyField
              id="calc-business"
              label="Business / Freelance Profit"
              tooltip="Net taxable income from business or profession after allowable expenses."
              value={income.business}
              errorText={incomeErrors.business}
              onChange={(val) => updateIncomeDraftLive({ ...income, business: val })}
            />
            <CurrencyField
              id="calc-capital-gains"
              label="Unclassified Capital Gains"
              tooltip="Estimated at normal slab rates if left here. Use the Special-Rate section below for exact STCG (111A) / LTCG (112A, 112) rules."
              value={income.capitalGains}
              errorText={incomeErrors.capitalGains}
              onChange={(val) => updateIncomeDraftLive({ ...income, capitalGains: val })}
            />
          </div>

          <div className="border-t border-[#EEF3F9] pt-3">
            <button
              type="button"
              aria-expanded={showSpecialInputs}
              onClick={() => setShowSpecialInputs((s) => !s)}
              className="flex w-full items-center justify-between text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer"
            >
              <span>Special-Rate Income (STCG 111A, LTCG 112A/112, Lottery 115BB, Crypto 115BBH)</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                  showSpecialInputs ? "rotate-180" : ""
                }`}
              />
            </button>
            <CollapsiblePanel isOpen={showSpecialInputs}>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 pb-1">
                <CurrencyField
                  id="calc-stcg-111a"
                  label="STCG u/s 111A (20%)"
                  tooltip="Short-term capital gains on listed equity / equity mutual funds (STT paid). Taxed flat at 20%."
                  value={income.stcg111A ?? 0}
                  errorText={incomeErrors.stcg111A}
                  onChange={(val) => updateIncomeDraftLive({ ...income, stcg111A: val })}
                />
                <CurrencyField
                  id="calc-ltcg-112a"
                  label="LTCG u/s 112A (12.5% > ₹1.25L)"
                  tooltip="Long-term capital gains on listed equity / equity mutual funds (STT paid). First ₹1,25,000 is exempt."
                  value={income.ltcg112A ?? 0}
                  errorText={incomeErrors.ltcg112A}
                  onChange={(val) => updateIncomeDraftLive({ ...income, ltcg112A: val })}
                />
                <CurrencyField
                  id="calc-ltcg-112"
                  label="Other LTCG u/s 112 (12.5%)"
                  tooltip="Long-term gains on property, unlisted shares, gold, etc. Taxed at 12.5% (without indexation)."
                  value={income.ltcg112 ?? 0}
                  errorText={incomeErrors.ltcg112}
                  onChange={(val) => updateIncomeDraftLive({ ...income, ltcg112: val })}
                />
                <CurrencyField
                  id="calc-lottery-115bb"
                  label="Lottery / Winnings u/s 115BB (30%)"
                  tooltip="Winnings from lotteries, game shows, betting, or card games. Flat 30% with no deductions or 87A rebate."
                  value={income.lottery115BB ?? 0}
                  errorText={incomeErrors.lottery115BB}
                  onChange={(val) => updateIncomeDraftLive({ ...income, lottery115BB: val })}
                />
                <CurrencyField
                  id="calc-vda-115bbh"
                  label="Crypto / VDA Gains u/s 115BBH (30%)"
                  tooltip="Net gains from virtual digital assets (crypto/NFTs). Flat 30% with no deductions or loss set-off."
                  value={income.vda115BBH ?? 0}
                  errorText={incomeErrors.vda115BBH}
                  onChange={(val) => updateIncomeDraftLive({ ...income, vda115BBH: val })}
                />
              </div>
            </CollapsiblePanel>
          </div>
        </section>

        {/* Section 4: Interest & Other Income */}
        <section className="fintech-card p-5 sm:p-6 space-y-4">
          <SectionHeading
            icon={Coins}
            title="Interest & Other Income"
            subtitle="Savings, FD/RD interest, dividends, and miscellaneous receipts"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <CurrencyField
              id="calc-interest"
              label="Interest Income"
              tooltip="Combined interest earned from savings bank accounts, FDs, RDs, and bonds."
              value={income.interestIncome}
              errorText={incomeErrors.interestIncome}
              onChange={(val) => updateIncomeDraftLive({ ...income, interestIncome: val })}
            />
            <CurrencyField
              id="calc-other-income"
              label="Other Income"
              tooltip="Dividends, family pension, and other taxable receipts."
              value={income.otherIncome}
              errorText={incomeErrors.otherIncome}
              onChange={(val) => updateIncomeDraftLive({ ...income, otherIncome: val })}
            />
          </div>
        </section>

        {/* Section 5: Deductions */}
        <section className="fintech-card p-5 sm:p-6 space-y-4">
          <SectionHeading
            icon={ShieldCheck}
            title="Eligible Deductions (Old Tax Regime)"
            subtitle="Synchronised with your Deductions page; caps enforced by the backend"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <CurrencyField
              id="calc-80c"
              label="Section 80C"
              tooltip="EPF, PPF, ELSS, LIC, NSC, tuition fees. Max ₹1,50,000."
              capHint={150000}
              value={deductions.section80C}
              errorText={dedErrors.section80C}
              warningText={dedWarnings.section80C}
              onChange={(val) => updateDeductionsDraftLive({ ...deductions, section80C: val })}
            />
            <CurrencyField
              id="calc-80d"
              label="Section 80D (Health)"
              tooltip="Health insurance premiums for self, family, and parents."
              capHint={profile.ageCategory === "under60" ? 75000 : 100000}
              value={deductions.section80D}
              errorText={dedErrors.section80D}
              warningText={dedWarnings.section80D}
              onChange={(val) => updateDeductionsDraftLive({ ...deductions, section80D: val })}
            />
            <CurrencyField
              id="calc-80ccd1b"
              label="Section 80CCD(1B) (NPS)"
              tooltip="Extra voluntary Tier-1 NPS contribution over and above 80C. Max ₹50,000 (Old Regime only)."
              capHint={50000}
              value={deductions.section80CCD1B}
              errorText={dedErrors.section80CCD1B}
              warningText={dedWarnings.section80CCD1B}
              onChange={(val) =>
                updateDeductionsDraftLive({ ...deductions, section80CCD1B: val })
              }
            />
            <CurrencyField
              id="calc-80ccd2"
              label="Employer NPS u/s 80CCD(2)"
              tooltip="Allowed in BOTH regimes: up to 14% of salary under New Regime (10% private / 14% govt under Old Regime)."
              value={deductions.section80CCD2 ?? 0}
              errorText={dedErrors.section80CCD2}
              warningText={dedWarnings.section80CCD2}
              onChange={(val) =>
                updateDeductionsDraftLive({ ...deductions, section80CCD2: val })
              }
            />
            <CurrencyField
              id="calc-hra"
              label="HRA Exemption"
              tooltip="Eligible exempt House Rent Allowance for salaried employees."
              value={deductions.hraExemption}
              errorText={dedErrors.hraExemption}
              warningText={dedWarnings.hraExemption}
              onChange={(val) => updateDeductionsDraftLive({ ...deductions, hraExemption: val })}
            />
            <CurrencyField
              id="calc-home-loan"
              label="Home Loan Interest (24b)"
              tooltip="Interest on self-occupied housing loan. Max ₹2,00,000."
              capHint={200000}
              value={deductions.homeLoanInterest}
              errorText={dedErrors.homeLoanInterest}
              warningText={dedWarnings.homeLoanInterest}
              onChange={(val) =>
                updateDeductionsDraftLive({ ...deductions, homeLoanInterest: val })
              }
            />
            <CurrencyField
              id="calc-80e"
              label="Education Loan (80E)"
              tooltip="Interest paid on higher education loan with no upper ceiling."
              value={deductions.section80E}
              errorText={dedErrors.section80E}
              onChange={(val) => updateDeductionsDraftLive({ ...deductions, section80E: val })}
            />
            <CurrencyField
              id="calc-80g"
              label="Donations (80G)"
              tooltip="Enter the qualifying deductible donation amount."
              value={deductions.section80G}
              errorText={dedErrors.section80G}
              onChange={(val) => updateDeductionsDraftLive({ ...deductions, section80G: val })}
            />
            <CurrencyField
              id="calc-other-ded"
              label="Other Deductions"
              tooltip="80TTA/80TTB savings interest deduction, 80EEB, etc."
              value={deductions.otherDeductions}
              errorText={dedErrors.otherDeductions}
              onChange={(val) =>
                updateDeductionsDraftLive({ ...deductions, otherDeductions: val })
              }
            />
          </div>
        </section>
      </div>

      {/* Right Column: Sticky Verified Tax Summary Panel */}
      <aside className="xl:col-span-5 xl:sticky xl:top-20 space-y-4">
        <RevealBlock delayMs={80}>
        <div
          key={taxResult ? `${taxResult.oldRegime.totalTaxPayable}-${taxResult.newRegime.totalTaxPayable}-${summaryMode}` : "empty"}
          className={`fintech-card overflow-hidden ${taxResult ? "animate-result-pulse" : ""}`}
        >
          <div className="animate-gradient-slow bg-gradient-to-br from-[#0A1628] via-[#112A4E] to-[#17335D] p-6 text-white">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#93C5FD]">Verified Tax Summary</p>
              <span className="text-[11px] text-[#BDD0E8]">Backend Engine</span>
            </div>

            {taxResult && (
              <div className="mt-4 grid grid-cols-3 rounded-xl bg-white/10 p-1 text-xs font-medium">
                {[
                  { id: "recommended", label: "Optimal" },
                  { id: "old", label: "Old Regime" },
                  { id: "new", label: "New Regime" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSummaryMode(tab.id as "recommended" | "old" | "new")}
                    className={`rounded-lg py-1.5 transition-all duration-200 cursor-pointer ${
                      summaryMode === tab.id
                        ? "bg-white text-[#0A1628] font-semibold shadow-sm"
                        : "text-[#BDD0E8] hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {isCalculating ? (
              <p className="mt-5 text-sm text-[#BDD0E8] flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Fetching verified results from API…</span>
              </p>
            ) : activeRegime ? (
              <div className="mt-5 animate-fade-in">
                <p className="text-xs text-[#BDD0E8]">{activeRegime.regimeName}</p>
                <p className="mt-1 font-mono text-3xl font-bold tracking-tight tabular-nums">
                  <AnimatedNumber value={activeRegime.totalTaxPayable} formatter={formatINR} duration={520} />
                </p>
                <p className="mt-1 text-xs text-[#93C5FD] tabular-nums">
                  Effective rate {activeRegime.effectiveTaxRate}% · Est.{" "}
                  {formatINR(activeRegime.totalTaxPayable / 12)}/month
                </p>
              </div>
            ) : (
              <div className="mt-5">
                <p className="font-display text-lg font-bold text-white">No verified result yet</p>
                <p className="mt-1 text-xs text-[#BDD0E8]">
                  Enter your income and click Calculate Tax to run the backend engine.
                </p>
              </div>
            )}
          </div>

          <div className="p-6">
            {calcError && (
              <div className="animate-field-error mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="flex-1">
                  <p>{calcError}</p>
                  <button
                    type="button"
                    onClick={handleCalculate}
                    className="mt-1.5 font-semibold underline cursor-pointer"
                  >
                    Retry calculation
                  </button>
                </div>
              </div>
            )}

            {hasUnsavedCalcChanges && taxResult && !isCalculating && (
              <div className="animate-field-error mb-4 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                <span>Inputs modified since last calculation.</span>
                <button
                  type="button"
                  onClick={handleCalculate}
                  className="font-semibold underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Recalculate
                </button>
              </div>
            )}

            {isCalculating ? (
              <SummaryPanelSkeleton />
            ) : !activeRegime ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#2563EB]">
                  <Calculator className="h-6 w-6" />
                </span>
                <p className="mt-4 text-sm font-semibold text-[#0A1628]">
                  Awaiting backend calculation
                </p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#5B6E87]">
                  Tax totals are never fabricated in the browser. Fill in at least one income
                  source and run the deterministic API calculation.
                </p>
                <button
                  type="button"
                  onClick={handleCalculate}
                  disabled={!canCalculate}
                  className="mt-5 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                >
                  Calculate Tax Now
                </button>
              </div>
            ) : (
              <>
                <dl className="divide-y divide-[#EEF3F9] text-sm">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#5B6E87]">Gross Total Income</dt>
                    <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                      {formatINR(activeRegime.grossTotalIncome)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#5B6E87]">Standard Deduction</dt>
                    <dd className="font-mono font-medium text-emerald-700 tabular-nums">
                      -{formatINR(activeRegime.standardDeduction)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#5B6E87]">Total Allowed Deductions</dt>
                    <dd className="font-mono font-medium text-emerald-700 tabular-nums">
                      -{formatINR(activeRegime.totalDeductions)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5 font-semibold">
                    <dt className="text-[#0A1628]">Net Taxable Income</dt>
                    <dd className="font-mono text-[#0A1628] tabular-nums">
                      {formatINR(activeRegime.taxableIncome)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#5B6E87]">Tax on Normal Slabs</dt>
                    <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                      {formatINR(activeRegime.slabTax ?? activeRegime.taxBeforeRebate)}
                    </dd>
                  </div>
                  {(activeRegime.specialRateTax ?? 0) > 0 && (
                    <div className="flex justify-between py-2.5">
                      <dt className="text-[#5B6E87]">Special-Rate Income Tax</dt>
                      <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                        +{formatINR(activeRegime.specialRateTax ?? 0)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#5B6E87]">Rebate u/s 87A &amp; Relief</dt>
                    <dd className="font-mono font-medium text-emerald-700 tabular-nums">
                      -{formatINR(activeRegime.rebate87A + activeRegime.marginalReliefRebate)}
                    </dd>
                  </div>
                  {activeRegime.surcharge > 0 && (
                    <div className="flex justify-between py-2.5">
                      <dt className="text-[#5B6E87]">
                        Surcharge{activeRegime.surchargeRate ? ` (${activeRegime.surchargeRate}%)` : ""}
                      </dt>
                      <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                        +{formatINR(activeRegime.surcharge)}
                      </dd>
                    </div>
                  )}
                  {activeRegime.marginalReliefSurcharge > 0 && (
                    <div className="flex justify-between py-2.5">
                      <dt className="text-[#5B6E87]">Surcharge Marginal Relief</dt>
                      <dd className="font-mono font-medium text-emerald-700 tabular-nums">
                        -{formatINR(activeRegime.marginalReliefSurcharge)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#5B6E87]">Health & Education Cess (4%)</dt>
                    <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                      +{formatINR(activeRegime.cess)}
                    </dd>
                  </div>
                  <div className="flex justify-between pt-3 font-bold">
                    <dt className="text-[#0A1628]">Final Tax Payable</dt>
                    <dd className="font-mono text-[#2563EB] tabular-nums">
                      {formatINR(activeRegime.totalTaxPayable)}
                    </dd>
                  </div>
                </dl>

                {taxResult && (
                  <div className="mt-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs">
                    <p className="font-semibold text-[#1E40AF]">
                      {taxResult.recommendation.headline}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActivePage("comparison")}
                      className="mt-1 font-semibold text-[#2563EB] hover:underline cursor-pointer"
                    >
                      View full Old vs New comparison
                    </button>
                  </div>
                )}

                <div className="mt-5 border-t border-[#EEF3F9] pt-4">
                  <button
                    type="button"
                    aria-expanded={showSlabs}
                    onClick={() => setShowSlabs((s) => !s)}
                    className="flex w-full items-center justify-between text-xs font-semibold text-[#0A1628] hover:text-[#2563EB] transition-colors cursor-pointer"
                  >
                    <span>Slab-wise Breakdown</span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#64748B] transition-transform duration-200 ${
                        showSlabs ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <CollapsiblePanel isOpen={showSlabs}>
                    <div className="mt-3 overflow-x-auto rounded-xl border border-[#E2EBF5]">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-[#F8FAFD] text-[#5B6E87]">
                          <tr>
                            <th className="px-3 py-2 font-semibold">Slab</th>
                            <th className="px-2 py-2 text-right font-semibold">Rate</th>
                            <th className="px-3 py-2 text-right font-semibold">Tax</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF3F9]">
                          {activeRegime.slabBreakdown.map((row) => (
                            <tr key={row.label} className="hover:bg-[#F8FBFF] transition-colors">
                              <td className="px-3 py-2 text-[#0A1628] whitespace-nowrap">
                                {row.label}
                              </td>
                              <td className="px-2 py-2 text-right font-mono text-[#5B6E87] tabular-nums">
                                {row.rate}%
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-medium text-[#0A1628] tabular-nums">
                                {formatINR(row.tax)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CollapsiblePanel>
                </div>

                {activeRegime.specialRateBreakdown &&
                  activeRegime.specialRateBreakdown.some((r) => r.grossAmount > 0) && (
                    <div className="mt-4 border-t border-[#EEF3F9] pt-4">
                      <p className="text-xs font-semibold text-[#0A1628]">
                        Special-Rate Income Breakdown
                      </p>
                      <div className="mt-2.5 overflow-x-auto rounded-xl border border-[#E2EBF5]">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-[#F8FAFD] text-[#5B6E87]">
                            <tr>
                              <th className="px-3 py-2 font-semibold">Section</th>
                              <th className="px-2 py-2 text-right font-semibold">Taxable</th>
                              <th className="px-2 py-2 text-right font-semibold">Rate</th>
                              <th className="px-3 py-2 text-right font-semibold">Tax</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF3F9]">
                            {activeRegime.specialRateBreakdown
                              .filter((row) => row.grossAmount > 0)
                              .map((row) => (
                                <tr key={row.key}>
                                  <td className="px-3 py-2 text-[#0A1628] whitespace-nowrap">
                                    {row.section}
                                  </td>
                                  <td className="px-2 py-2 text-right font-mono text-[#5B6E87] tabular-nums">
                                    {formatINR(row.taxableAmount)}
                                  </td>
                                  <td className="px-2 py-2 text-right font-mono text-[#5B6E87] tabular-nums">
                                    {row.rate}%
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono font-medium text-[#0A1628] tabular-nums">
                                    {formatINR(row.tax)}
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                {activeRegime.calculationSteps && activeRegime.calculationSteps.length > 0 && (
                  <div className="mt-4 border-t border-[#EEF3F9] pt-4">
                    <button
                      type="button"
                      aria-expanded={showSteps}
                      onClick={() => setShowSteps((s) => !s)}
                      className="flex w-full items-center justify-between text-xs font-semibold text-[#0A1628] hover:text-[#2563EB] transition-colors cursor-pointer"
                    >
                      <span>Step-by-Step Calculation Trace</span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#64748B] transition-transform duration-200 ${
                          showSteps ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    <CollapsiblePanel isOpen={showSteps}>
                      <ol className="mt-3 space-y-2 text-[11px]">
                        {activeRegime.calculationSteps.map((s) => (
                          <li
                            key={s.step}
                            className={`flex items-start justify-between gap-3 rounded-lg px-3 py-2 transition-colors ${
                              s.kind === "total"
                                ? "bg-[#EFF6FF] font-semibold text-[#0A1628]"
                                : "bg-[#F8FAFD] text-[#3B5575]"
                            }`}
                          >
                            <div>
                              <p className="font-medium text-[#0A1628]">
                                {s.step}. {s.label}
                              </p>
                              <p className="text-[10px] text-[#64748B]">{s.detail}</p>
                            </div>
                            <span
                              className={`font-mono shrink-0 tabular-nums ${
                                s.amount < 0 ? "text-emerald-700" : "text-[#0A1628]"
                              }`}
                            >
                              {s.amount < 0 ? `-${formatINR(Math.abs(s.amount))}` : formatINR(s.amount)}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </CollapsiblePanel>
                  </div>
                )}

                <div className="mt-5 space-y-2.5 border-t border-[#EEF3F9] pt-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={snapshotLabel}
                      onChange={(e) => setSnapshotLabel(e.target.value)}
                      placeholder="Snapshot label (optional)"
                      className="flex-1 rounded-xl border border-[#D4E2F1] bg-[#F8FBFF] px-3 py-2 text-xs text-[#0A1628] placeholder:text-[#8CA2BC] focus:border-[#2563EB] focus:bg-white focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={handleSave}
                      className="btn-motion inline-flex items-center gap-1.5 rounded-xl bg-[#0A1628] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162C4E] shrink-0 cursor-pointer"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                  <ExportStatusButton
                    onClick={() => exportReportPdf()}
                    idleLabel="Export PDF Summary"
                    loadingLabel="Generating PDF…"
                    successLabel="PDF Downloaded"
                    successIconClassName="text-emerald-600"
                    idleIcon={<Download className="h-3.5 w-3.5 text-[#2563EB]" />}
                    className="w-full rounded-xl border border-[#CBDCEE] bg-white py-2.5 text-xs font-semibold text-[#0A1628] hover:bg-[#F5F8FC]"
                  />
                </div>
              </>
            )}
          </div>
        </div>
        </RevealBlock>
      </aside>
    </div>
  );
};
