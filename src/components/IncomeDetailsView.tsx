import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  RotateCcw,
  Briefcase,
  Building2,
  TrendingUp,
  Coins,
  Percent,
  Layers,
  Pencil,
  Check,
  X,
  LineChart,
  Trophy,
  Cpu,
  Loader2,
} from "lucide-react";
import { useTax } from "../context/TaxContext";
import { IncomeDetails } from "../types/tax";
import { CurrencyField } from "./CurrencyField";
import { formatINR } from "../utils/format";
import { FieldErrors, hasErrors, validateIncome } from "../utils/validation";
import { getGrossIncomeTotal, getNormalIncomeTotal, getSpecialRateIncomeTotal } from "../utils/incomeTotals";
import { AnimatedNumber, RevealBlock } from "./MotionPrimitives";

export const IncomeDetailsView: React.FC = () => {
  const { income, profile, saveIncome, resetIncome, setActivePage, pushToast } = useTax();
  const [draft, setDraft] = useState<IncomeDetails>(income);
  const [isEditing, setIsEditing] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<IncomeDetails>>({});

  useEffect(() => {
    setDraft(income);
  }, [income]);

  const normalTotal = getNormalIncomeTotal(draft);
  const specialTotal = getSpecialRateIncomeTotal(draft);
  const grossTotal = getGrossIncomeTotal(draft);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(income);

  const handleField = (key: keyof IncomeDetails, val: number) => {
    const next = { ...draft, [key]: val };
    setDraft(next);
    setErrors(validateIncome(next));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateIncome(draft);
    setErrors(validation);
    if (hasErrors(validation)) {
      pushToast("Please fix the highlighted income fields before saving.", "error");
      return;
    }
    setIsSaving(true);
    try {
      await saveIncome(draft);
      setIsEditing(false);
    } catch {
      // TaxContext displays the error toast; remain in edit mode so user can retry.
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setDraft(income);
    setErrors({});
    setIsEditing(false);
  };

  const handleReset = async () => {
    setIsSaving(true);
    try {
      await resetIncome();
      setErrors({});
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
                Income Details
              </h1>
              <p className="mt-1 text-sm text-[#5B6E87]">
                Enter gross annual receipts across every taxable income head for FY{" "}
                {profile.financialYear}.
                {profile.isDemoData ? " Sample values are currently loaded and editable." : ""}
              </p>
            </div>

            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBDCEE] bg-white px-4 py-2 text-xs font-semibold text-[#0A1628] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors shrink-0 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Income</span>
              </button>
            )}
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <CurrencyField
              id="income-salary"
              label="Annual Salary"
              icon={<Briefcase className="h-4 w-4" />}
              tooltip="Gross salary including basic pay, HRA, special allowances, and bonuses before standard deduction."
              description="Reported in Form 16 Part B before Section 16(ia) deduction."
              value={draft.salary}
              errorText={errors.salary}
              disabled={!isEditing}
              onChange={(val) => handleField("salary", val)}
            />
            <CurrencyField
              id="income-houseProperty"
              label="House Property Income"
              icon={<Building2 className="h-4 w-4" />}
              tooltip="Enter net rental profit or a negative figure for loss (capped at -₹2,00,000 in Old Regime)."
              description="Net annual rental income after 30% standard deduction or loss."
              allowNegative
              minAllowed={-200000}
              value={draft.houseProperty}
              errorText={errors.houseProperty}
              disabled={!isEditing}
              onChange={(val) => handleField("houseProperty", val)}
            />
            <CurrencyField
              id="income-business"
              label="Business / Freelance"
              icon={<Layers className="h-4 w-4" />}
              tooltip="Net profit from business operations, freelancing, or consultancy after allowable expenses."
              description="Taxable business or professional income for the year."
              value={draft.business}
              errorText={errors.business}
              disabled={!isEditing}
              onChange={(val) => handleField("business", val)}
            />
            <CurrencyField
              id="income-capitalGains"
              label="Unclassified Capital Gains"
              icon={<TrendingUp className="h-4 w-4" />}
              tooltip="Taxed at normal slab rates if entered here. For exact STCG (111A), LTCG (112A), or LTCG (112) rates, use the Special-Rate Income section below."
              description="Other capital gains taxed at normal slab rates."
              value={draft.capitalGains}
              errorText={errors.capitalGains}
              disabled={!isEditing}
              onChange={(val) => handleField("capitalGains", val)}
            />
            <CurrencyField
              id="income-interestIncome"
              label="Interest Income"
              icon={<Percent className="h-4 w-4" />}
              tooltip="Interest earned from savings accounts, FDs, RDs, and taxable bonds."
              description="Combined bank savings, fixed deposit, and bond interest."
              value={draft.interestIncome}
              errorText={errors.interestIncome}
              disabled={!isEditing}
              onChange={(val) => handleField("interestIncome", val)}
            />
            <CurrencyField
              id="income-otherIncome"
              label="Other Income"
              icon={<Coins className="h-4 w-4" />}
              tooltip="Dividends, family pension, and miscellaneous taxable receipts."
              description="Dividends and any other non-exempt sources of income."
              value={draft.otherIncome}
              errorText={errors.otherIncome}
              disabled={!isEditing}
              onChange={(val) => handleField("otherIncome", val)}
            />
          </div>

          <div className="mt-6 border-t border-[#EEF3F9] pt-5">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A1628]">
                Special-Rate Income
              </h2>
              <p className="mt-0.5 text-xs text-[#5B6E87]">
                Taxed separately at statutory flat rates under the Income-tax Act — excluded from
                Chapter VI-A deductions and Section 87A rebate where applicable.
              </p>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <CurrencyField
                id="income-stcg111A"
                label="STCG u/s 111A"
                metaText="20% flat"
                icon={<TrendingUp className="h-4 w-4" />}
                tooltip="Short-term capital gains on listed equity shares or equity-oriented mutual funds (STT paid). Taxed at 20% u/s 111A."
                description="Listed equity / equity MF short-term gains (STT paid)."
                value={draft.stcg111A ?? 0}
                errorText={errors.stcg111A}
                disabled={!isEditing}
                onChange={(val) => handleField("stcg111A", val)}
              />
              <CurrencyField
                id="income-ltcg112A"
                label="LTCG u/s 112A"
                metaText="12.5% > ₹1.25L"
                icon={<LineChart className="h-4 w-4" />}
                tooltip="Long-term capital gains on listed equity shares or equity mutual funds (STT paid). First ₹1,25,000 is exempt; excess taxed at 12.5%."
                description="Listed equity / equity MF long-term gains (STT paid)."
                value={draft.ltcg112A ?? 0}
                errorText={errors.ltcg112A}
                disabled={!isEditing}
                onChange={(val) => handleField("ltcg112A", val)}
              />
              <CurrencyField
                id="income-ltcg112"
                label="Other LTCG u/s 112"
                metaText="12.5% rate"
                icon={<Building2 className="h-4 w-4" />}
                tooltip="Long-term capital gains on property, unlisted shares, gold, or other capital assets taxed at 12.5% without indexation."
                description="Property, unlisted shares, gold & other long-term gains."
                value={draft.ltcg112 ?? 0}
                errorText={errors.ltcg112}
                disabled={!isEditing}
                onChange={(val) => handleField("ltcg112", val)}
              />
              <CurrencyField
                id="income-lottery115BB"
                label="Lottery & Winnings u/s 115BB"
                metaText="30% flat"
                icon={<Trophy className="h-4 w-4" />}
                tooltip="Winnings from lotteries, crossword puzzles, game shows, betting, or card games. Flat 30% with no deductions or 87A rebate."
                description="Lotteries, game shows, races, card games & betting."
                value={draft.lottery115BB ?? 0}
                errorText={errors.lottery115BB}
                disabled={!isEditing}
                onChange={(val) => handleField("lottery115BB", val)}
              />
              <CurrencyField
                id="income-vda115BBH"
                label="Virtual Digital Assets (VDA) u/s 115BBH"
                metaText="30% flat"
                icon={<Cpu className="h-4 w-4" />}
                tooltip="Net gains from transfer of cryptocurrencies, NFTs, or other Virtual Digital Assets. Flat 30% with no deductions or loss set-off."
                description="Crypto, NFTs & other virtual digital asset gains."
                value={draft.vda115BBH ?? 0}
                errorText={errors.vda115BBH}
                disabled={!isEditing}
                onChange={(val) => handleField("vda115BBH", val)}
              />
            </div>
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
                  onClick={handleCancelEdit}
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
                  <span>{isSaving ? "Saving…" : "Save Income"}</span>
                </button>
              ) : (
                <span className="animate-fade-in text-xs font-medium text-emerald-700">Saved to workspace</span>
              )}
              <button
                type="button"
                onClick={() => setActivePage("deductions")}
                className="btn-motion group inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-[#1D4ED8] cursor-pointer"
              >
                <span>Continue to Deductions</span>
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
              {isDirty ? "Draft Gross Total" : "Saved Gross Total"}
            </p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums">
              <AnimatedNumber value={grossTotal} formatter={formatINR} duration={460} />
            </p>
            <p className="mt-1 text-xs text-[#BDD0E8]">
              {isDirty
                ? "Click Save Income to sync changes across all pages"
                : "Shared with Deductions, Calculator & Dashboard"}
            </p>
          </div>
          <dl className="divide-y divide-[#EEF3F9] p-5 text-xs">
            {[
              { l: "Salary", v: draft.salary },
              { l: "House Property", v: draft.houseProperty },
              { l: "Business / Freelance", v: draft.business },
              { l: "Capital Gains (Normal)", v: draft.capitalGains },
              { l: "Interest Income", v: draft.interestIncome },
              { l: "Other Income", v: draft.otherIncome },
              { l: "Normal Income Subtotal", v: normalTotal, bold: true },
              { l: "STCG u/s 111A", v: draft.stcg111A ?? 0 },
              { l: "LTCG u/s 112A", v: draft.ltcg112A ?? 0 },
              { l: "Other LTCG u/s 112", v: draft.ltcg112 ?? 0 },
              { l: "Lottery / Winnings u/s 115BB", v: draft.lottery115BB ?? 0 },
              { l: "VDA / Crypto u/s 115BBH", v: draft.vda115BBH ?? 0 },
              { l: "Special-Rate Subtotal", v: specialTotal, bold: true },
            ].map((row) => (
              <div key={row.l} className="flex justify-between py-2">
                <dt className={row.bold ? "font-semibold text-[#0A1628]" : "text-[#5B6E87]"}>
                  {row.l}
                </dt>
                <dd
                  className={`font-mono tabular-nums ${
                    row.bold ? "font-semibold text-[#2563EB]" : "font-medium text-[#0A1628]"
                  }`}
                >
                  {formatINR(row.v)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        </RevealBlock>
      </aside>
    </form>
  );
};
