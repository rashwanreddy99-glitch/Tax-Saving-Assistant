import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  RotateCcw,
  Landmark,
  HeartPulse,
  PiggyBank,
  GraduationCap,
  HeartHandshake,
  Home,
  Building,
  Sparkles,
  Pencil,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { useTax } from "../context/TaxContext";
import { DeductionDetails } from "../types/tax";
import { CurrencyField } from "./CurrencyField";
import { formatINR } from "../utils/format";
import { hasErrors, validateDeductions } from "../utils/validation";
import { AnimatedNumber, RevealBlock } from "./MotionPrimitives";

export const DeductionsView: React.FC = () => {
  const {
    deductions,
    income,
    profile,
    taxResult,
    saveDeductions,
    resetDeductions,
    setActivePage,
    pushToast,
  } = useTax();

  const [draft, setDraft] = useState<DeductionDetails>(deductions);
  const [isEditing, setIsEditing] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDraft(deductions);
  }, [deductions]);

  const { errors, warnings } = validateDeductions(draft, income.salary, profile.ageCategory);
  const totalClaimed = Object.values(draft).reduce((sum, v) => sum + (v || 0), 0);
  const max80D = profile.ageCategory === "under60" ? 75000 : 100000;
  const max80CCD2New = income.salary > 0 ? Math.round(income.salary * 0.14) : 0;
  const max80CCD2Old = income.salary > 0 ? Math.round(income.salary * 0.10) : 0;
  const isDirty = JSON.stringify(draft) !== JSON.stringify(deductions);

  const handleField = (key: keyof DeductionDetails, val: number) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasErrors(errors)) {
      pushToast("Please fix the highlighted deduction errors before saving.", "error");
      return;
    }
    setIsSaving(true);
    try {
      await saveDeductions(draft);
      setIsEditing(false);
    } catch {
      // TaxContext displays the error toast; remain in edit mode so user can retry.
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setDraft(deductions);
    setIsEditing(false);
  };

  const handleReset = async () => {
    setIsSaving(true);
    try {
      await resetDeductions();
      setIsEditing(true);
    } catch {
      // TaxContext displays the error toast.
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-6 xl:grid-cols-12 items-start">
      <RevealBlock delayMs={0} className="space-y-5 xl:col-span-8">
        <div className="fintech-card p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A1628]">
                Eligible Deductions & Exemptions
              </h1>
              <p className="mt-1 text-sm text-[#5B6E87]">
                Chapter VI-A deductions and HRA apply under the Old Tax Regime. Saved values stay
                synchronised directly with the Tax Calculator.
              </p>
            </div>
            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBDCEE] bg-white px-4 py-2 text-xs font-semibold text-[#0A1628] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors shrink-0 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Deductions</span>
              </button>
            )}
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <CurrencyField
              id="ded-80c"
              label="Section 80C"
              metaText="Max ₹1,50,000"
              icon={<Landmark className="h-4 w-4" />}
              tooltip="EPF, PPF, ELSS mutual funds, life insurance premiums, NSC, children's tuition fees, and 5-year tax-saver FDs."
              capHint={150000}
              value={draft.section80C}
              errorText={errors.section80C}
              warningText={warnings.section80C}
              disabled={!isEditing}
              onChange={(val) => handleField("section80C", val)}
            />
            <CurrencyField
              id="ded-80d"
              label="Section 80D"
              metaText={profile.ageCategory === "under60" ? "Max ₹75,000" : "Max ₹1,00,000"}
              icon={<HeartPulse className="h-4 w-4" />}
              tooltip="Medical insurance premiums for self, family, and parents (includes preventive health check-up up to ₹5,000)."
              capHint={max80D}
              value={draft.section80D}
              errorText={errors.section80D}
              warningText={warnings.section80D}
              disabled={!isEditing}
              onChange={(val) => handleField("section80D", val)}
            />
            <CurrencyField
              id="ded-80ccd1b"
              label="Section 80CCD(1B)"
              metaText="Max ₹50,000"
              icon={<PiggyBank className="h-4 w-4" />}
              tooltip="Additional voluntary Tier-1 National Pension System (NPS) contribution over and above Section 80C (Old Regime only)."
              capHint={50000}
              value={draft.section80CCD1B}
              errorText={errors.section80CCD1B}
              warningText={warnings.section80CCD1B}
              disabled={!isEditing}
              onChange={(val) => handleField("section80CCD1B", val)}
            />
            <CurrencyField
              id="ded-80ccd2"
              label="Employer NPS (Sec 80CCD(2))"
              metaText={
                income.salary > 0
                  ? `14% New (${formatINR(max80CCD2New)}) / 10% Old`
                  : "14% New / 10% Old"
              }
              icon={<PiggyBank className="h-4 w-4" />}
              tooltip="Employer contribution to Tier-1 NPS. Eligible under BOTH regimes: capped at 14% of salary under New Regime (FY 2025-26) and 10% under Old Regime (14% for Govt employees)."
              description={
                income.salary > 0
                  ? `Max allowed: ${formatINR(max80CCD2Old)} (Old) · ${formatINR(max80CCD2New)} (New)`
                  : "Enter annual salary to compute statutory cap automatically."
              }
              capHint={max80CCD2New > 0 ? max80CCD2New : undefined}
              value={draft.section80CCD2 ?? 0}
              errorText={errors.section80CCD2}
              warningText={warnings.section80CCD2}
              disabled={!isEditing}
              onChange={(val) => handleField("section80CCD2", val)}
            />
            <CurrencyField
              id="ded-hra"
              label="HRA Exemption"
              metaText="Sec 10(13A)"
              icon={<Building className="h-4 w-4" />}
              tooltip="Eligible House Rent Allowance exemption for salaried taxpayers living in rented accommodation."
              value={draft.hraExemption}
              errorText={errors.hraExemption}
              warningText={warnings.hraExemption}
              disabled={!isEditing}
              onChange={(val) => handleField("hraExemption", val)}
            />
            <CurrencyField
              id="ded-homeLoan"
              label="Home Loan Interest"
              metaText="Sec 24(b) · ₹2L cap"
              icon={<Home className="h-4 w-4" />}
              tooltip="Annual interest paid on housing loan for a self-occupied property (maximum ₹2,00,000)."
              capHint={200000}
              value={draft.homeLoanInterest}
              errorText={errors.homeLoanInterest}
              warningText={warnings.homeLoanInterest}
              disabled={!isEditing}
              onChange={(val) => handleField("homeLoanInterest", val)}
            />
            <CurrencyField
              id="ded-80e"
              label="Section 80E"
              metaText="No upper cap"
              icon={<GraduationCap className="h-4 w-4" />}
              tooltip="Interest paid on higher education loan for self, spouse, or children (up to 8 assessment years)."
              value={draft.section80E}
              errorText={errors.section80E}
              disabled={!isEditing}
              onChange={(val) => handleField("section80E", val)}
            />
            <CurrencyField
              id="ded-80g"
              label="Section 80G"
              metaText="Qualifying amt"
              icon={<HeartHandshake className="h-4 w-4" />}
              tooltip="Enter the eligible deductible portion (50% or 100%) donated to notified charitable funds."
              value={draft.section80G}
              errorText={errors.section80G}
              disabled={!isEditing}
              onChange={(val) => handleField("section80G", val)}
            />
            <CurrencyField
              id="ded-other"
              label="Other Deductions"
              metaText="80TTA/TTB/etc."
              icon={<Sparkles className="h-4 w-4" />}
              tooltip="Savings bank interest deduction (80TTA ₹10,000 / 80TTB ₹50,000), EV loan interest, etc."
              value={draft.otherDeductions}
              errorText={errors.otherDeductions}
              disabled={!isEditing}
              onChange={(val) => handleField("otherDeductions", val)}
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF3F9] pt-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleReset()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBDCEE] bg-white px-4 py-2 text-xs font-semibold text-[#475E7A] hover:bg-[#F5F8FC] disabled:opacity-55 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
              {isEditing && isDirty && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleCancel}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E2EBF5] bg-white px-3.5 py-2 text-xs font-medium text-[#5B6E87] hover:bg-[#F5F8FC] disabled:opacity-55 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {isEditing ? (
                <button
                  type="submit"
                  disabled={isSaving}
                  className="btn-motion inline-flex items-center gap-1.5 rounded-xl border border-[#0A1628] bg-[#0A1628] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C4E] disabled:opacity-55 cursor-pointer"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>{isSaving ? "Saving…" : "Save Deductions"}</span>
                </button>
              ) : (
                <span className="animate-fade-in text-xs font-medium text-emerald-700">Synced with calculator</span>
              )}
              <button
                type="button"
                onClick={() => setActivePage("calculator")}
                className="btn-motion group inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-[#1D4ED8] cursor-pointer"
              >
                <span>Open Tax Calculator</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>
        </div>
      </RevealBlock>

      {/* Right Sticky Summary */}
      <aside className="xl:col-span-4 xl:sticky xl:top-20 space-y-4">
        <RevealBlock delayMs={100}>
        <div className="fintech-card overflow-hidden">
          <div className="animate-gradient-slow bg-gradient-to-br from-[#0A1628] via-[#112A4E] to-[#17335D] p-5 text-white">
            <p className="text-xs font-medium text-[#93C5FD]">
              {taxResult ? "Verified Allowed Total (Old Regime)" : "Entered Deductions (Excl. Std.)"}
            </p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums">
              <AnimatedNumber
                value={taxResult ? taxResult.oldRegime.totalDeductions : totalClaimed}
                formatter={formatINR}
                duration={480}
              />
            </p>
            <p className="mt-1 text-xs text-[#BDD0E8]">
              {taxResult
                ? "Includes salaried standard deduction verified by backend"
                : "Save & calculate to view exact backend-verified allowance"}
            </p>
          </div>
          <div className="p-5 space-y-3 text-xs">
            <div className="flex justify-between">
              <span className="text-[#5B6E87]">Total entered (excl. Std.)</span>
              <span className="font-mono font-semibold text-[#0A1628] tabular-nums">
                {formatINR(totalClaimed)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5B6E87]">Annual Salary on file</span>
              <span className="font-mono font-medium text-[#0A1628] tabular-nums">
                {formatINR(income.salary)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5B6E87]">New Regime Std. Deduction</span>
              <span className="font-mono font-semibold text-[#2563EB] tabular-nums">
                {taxResult ? formatINR(taxResult.newRegime.standardDeduction) : "—"}
              </span>
            </div>
            <p className="rounded-xl bg-[#F5F8FC] p-3 leading-relaxed text-[#5B6E87]">
              Under the New Tax Regime (u/s 115BAC), most Chapter VI-A deductions and HRA are not
              eligible, except salaried standard deduction and Employer NPS under Section 80CCD(2)
              (up to 14% of salary).
            </p>
          </div>
        </div>
        </RevealBlock>
      </aside>
    </form>
  );
};
