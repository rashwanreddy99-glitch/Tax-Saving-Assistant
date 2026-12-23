import React from "react";
import { Download, Printer, Calculator, FileText } from "lucide-react";
import { useTax } from "../context/TaxContext";
import { IS_EXTERNAL_FLASK_API } from "../services/api";
import { formatDateTime, formatINR, getAgeCategoryLabel, getEmploymentLabel } from "../utils/format";
import { getGrossIncomeTotal } from "../utils/incomeTotals";
import { AnimatedNumber, ExportStatusButton, RevealBlock } from "./MotionPrimitives";

export const ReportsView: React.FC = () => {
  const {
    profile,
    income,
    deductions,
    taxResult,
    savedCalculations,
    reportExports,
    dataError,
    refreshWorkspaceData,
    exportReportPdf,
    setActivePage,
    runTaxCalculation,
  } = useTax();

  const savedGrossIncome = getGrossIncomeTotal(income);
  const savedDeductionsTotal = Object.values(deductions).reduce((sum, n) => sum + (n || 0), 0);

  return (
    <div className="space-y-6">
      {/* Executive Report Masthead */}
      <RevealBlock delayMs={0}>
        <section className="animate-gradient-slow relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0A1628] via-[#102544] to-[#1B3A6B] p-6 text-white shadow-lg shadow-[#0A1628]/10 sm:p-8">
          <div
            aria-hidden="true"
            className="animate-float-gentle pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-[#3B82F6]/20 blur-3xl"
          />
          <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-medium text-[#93C5FD]">
                Executive Financial Statement · FY {profile.financialYear} (AY{" "}
                {profile.financialYear === "2025-26" ? "2026-27" : "2025-26"})
              </p>
              <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {profile.fullName} — Tax Summary Report
              </h1>
              <p className="mt-1.5 text-xs text-[#BDD0E8]">
                {getAgeCategoryLabel(profile.ageCategory)} · {getEmploymentLabel(profile.employmentType)}
                {profile.isDemoData ? " · Demo sample figures" : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-motion inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Print</span>
              </button>
              <ExportStatusButton
                onClick={() => exportReportPdf()}
                disabled={!taxResult}
                idleLabel="Export PDF Report"
                loadingLabel="Generating PDF…"
                successLabel="Report Downloaded"
                idleIcon={<Download className="h-4 w-4" />}
                className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#3B82F6] hover:shadow-md hover:shadow-blue-500/25"
              />
            </div>
          </div>
        </section>
      </RevealBlock>

      {dataError && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 no-print">
          <span>{dataError}</span>
          <button
            type="button"
            onClick={() => void refreshWorkspaceData().catch(() => {})}
            className="text-xs font-semibold underline shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Saved Income & Deduction Summaries (always visible) */}
      <RevealBlock delayMs={80}>
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="fintech-card fintech-card-hover p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0A1628]">Saved Income Summary</h2>
            <button
              type="button"
              onClick={() => setActivePage("income")}
              className="text-xs font-semibold text-[#2563EB] hover:underline no-print cursor-pointer"
            >
              Edit
            </button>
          </div>
          <dl className="mt-4 divide-y divide-[#EEF3F9] text-sm">
            {[
              { label: "Annual Salary", value: income.salary },
              { label: "House Property", value: income.houseProperty },
              { label: "Business / Profession", value: income.business },
              { label: "Capital Gains (Normal)", value: income.capitalGains },
              { label: "Interest Income", value: income.interestIncome },
              { label: "Other Income", value: income.otherIncome },
              { label: "STCG u/s 111A (20%)", value: income.stcg111A ?? 0 },
              { label: "LTCG u/s 112A (12.5%)", value: income.ltcg112A ?? 0 },
              { label: "Other LTCG u/s 112 (12.5%)", value: income.ltcg112 ?? 0 },
              { label: "Lottery / Winnings u/s 115BB (30%)", value: income.lottery115BB ?? 0 },
              { label: "VDA / Crypto u/s 115BBH (30%)", value: income.vda115BBH ?? 0 },
            ].map((row) => (
              <div key={row.label} className="flex justify-between py-2">
                <dt className="text-[#5B6E87]">{row.label}</dt>
                <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                  {formatINR(row.value)}
                </dd>
              </div>
            ))}
            <div className="flex justify-between pt-3 font-bold">
              <dt className="text-[#0A1628]">Saved Gross Income</dt>
              <dd className="font-mono text-[#2563EB] tabular-nums">
                {formatINR(savedGrossIncome)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="fintech-card fintech-card-hover p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0A1628]">
              Saved Deductions Summary
            </h2>
            <button
              type="button"
              onClick={() => setActivePage("deductions")}
              className="text-xs font-semibold text-[#2563EB] hover:underline no-print cursor-pointer"
            >
              Edit
            </button>
          </div>
          <dl className="mt-4 divide-y divide-[#EEF3F9] text-sm">
            {[
              { label: "Section 80C", value: deductions.section80C },
              { label: "Section 80D (Health)", value: deductions.section80D },
              { label: "Section 80CCD(1B) (NPS Tier-1)", value: deductions.section80CCD1B },
              { label: "Section 80CCD(2) (Employer NPS)", value: deductions.section80CCD2 ?? 0 },
              { label: "HRA Exemption", value: deductions.hraExemption },
              { label: "Home Loan Interest (24b)", value: deductions.homeLoanInterest },
              { label: "Section 80E + 80G + Other", value: deductions.section80E + deductions.section80G + deductions.otherDeductions },
            ].map((row) => (
              <div key={row.label} className="flex justify-between py-2">
                <dt className="text-[#5B6E87]">{row.label}</dt>
                <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                  {formatINR(row.value)}
                </dd>
              </div>
            ))}
            <div className="flex justify-between pt-3 font-bold">
              <dt className="text-[#0A1628]">Entered Total (excl. Std. Ded.)</dt>
              <dd className="font-mono text-[#0A1628] tabular-nums">
                {formatINR(savedDeductionsTotal)}
              </dd>
            </div>
          </dl>
        </div>
      </section>
      </RevealBlock>

      {/* Verified Tax Liability Section or Empty State */}
      {!taxResult ? (
        <section className="fintech-card p-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#2563EB]">
            <Calculator className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-[#0A1628]">
            No verified tax calculation yet
          </h2>
          <p className="mt-1.5 mx-auto max-w-md text-sm text-[#5B6E87]">
            Run the backend tax calculator to populate verified Old vs New liability tables and
            enable PDF report export.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void runTaxCalculation()}
              className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              Calculate Tax Now
            </button>
            <button
              type="button"
              onClick={() => setActivePage("calculator")}
              className="rounded-xl border border-[#CBDCEE] bg-white px-5 py-2.5 text-xs font-semibold text-[#0A1628] hover:bg-[#F5F8FC] cursor-pointer"
            >
              Open Tax Calculator
            </button>
          </div>
        </section>
      ) : (
        <>
          <RevealBlock delayMs={130}>
            <section className="grid gap-4 sm:grid-cols-3">
              <div className="fintech-card fintech-card-hover p-5">
                <p className="text-xs font-medium text-[#5B6E87]">Gross Annual Income</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#0A1628] tabular-nums">
                  <AnimatedNumber value={taxResult.newRegime.grossTotalIncome} formatter={formatINR} />
                </p>
              </div>
              <div className="fintech-card fintech-card-hover p-5">
                <p className="text-xs font-medium text-[#5B6E87]">Lower Final Tax Payable</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#2563EB] tabular-nums">
                  <AnimatedNumber
                    value={Math.min(
                      taxResult.oldRegime.totalTaxPayable,
                      taxResult.newRegime.totalTaxPayable
                    )}
                    formatter={formatINR}
                  />
                </p>
              </div>
              <div className="fintech-card fintech-card-hover p-5">
                <p className="text-xs font-medium text-[#5B6E87]">Savings vs Alternate Regime</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                  <AnimatedNumber value={taxResult.recommendation.taxDifference} formatter={formatINR} />
                </p>
              </div>
            </section>
          </RevealBlock>

          <section className="fintech-card overflow-hidden">
            <div className="border-b border-[#EEF3F9] px-6 py-4">
              <h2 className="font-display text-base font-bold text-[#0A1628]">
                Verified Regime Comparison & Deduction Allowances
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAFD] text-xs font-semibold text-[#5B6E87]">
                  <tr>
                    <th className="px-6 py-3">Deduction / Exemption</th>
                    <th className="px-6 py-3 text-right">Claimed</th>
                    <th className="px-6 py-3 text-right">Allowed (Old Regime)</th>
                    <th className="px-6 py-3">Rule Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F9]">
                  {taxResult.oldRegime.appliedDeductions.map((item) => (
                    <tr key={item.key} className="hover:bg-[#FAFBFD]">
                      <td className="px-6 py-3 font-medium text-[#0A1628]">{item.label}</td>
                      <td className="px-6 py-3 text-right font-mono text-[#5B6E87] tabular-nums">
                        {formatINR(item.claimed)}
                      </td>
                      <td className="px-6 py-3 text-right font-mono font-semibold text-[#0A1628] tabular-nums">
                        {formatINR(item.allowed)}
                      </td>
                      <td className="px-6 py-3 text-xs text-[#64748B]">{item.note ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {savedCalculations.length > 0 && (
        <section className="fintech-card overflow-hidden no-print">
          <div className="border-b border-[#EEF3F9] px-6 py-4">
            <h2 className="font-display text-base font-bold text-[#0A1628]">
              Previous Saved Snapshots
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFD] text-xs font-semibold text-[#5B6E87]">
                <tr>
                  <th className="px-6 py-3">Snapshot</th>
                  <th className="px-6 py-3">Saved</th>
                  <th className="px-6 py-3 text-right">Optimal Tax</th>
                  <th className="px-6 py-3 text-right">Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F9]">
                {savedCalculations.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAFBFD]">
                    <td className="px-6 py-3 font-medium text-[#0A1628]">{item.label}</td>
                    <td className="px-6 py-3 text-xs text-[#64748B]">
                      {formatDateTime(item.savedAt)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-[#0A1628] tabular-nums">
                      {formatINR(
                        Math.min(
                          item.result.oldRegime.totalTaxPayable,
                          item.result.newRegime.totalTaxPayable
                        )
                      )}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <ExportStatusButton
                        onClick={() => exportReportPdf(item.result, item.id)}
                        idleLabel="Download PDF"
                        loadingLabel="Preparing…"
                        successLabel="Downloaded"
                        successIconClassName="text-emerald-600"
                        idleIcon={<Download className="h-3.5 w-3.5" />}
                        className="text-xs font-semibold text-[#2563EB] hover:underline"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {IS_EXTERNAL_FLASK_API && (
        <section className="fintech-card overflow-hidden no-print">
          <div className="flex items-center gap-2.5 border-b border-[#EEF3F9] px-6 py-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
              <FileText className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#0A1628]">
                PDF Export History
              </h2>
              <p className="text-xs text-[#5B6E87]">
                Audit trail of PDF reports generated by the backend
              </p>
            </div>
          </div>

          {reportExports.length === 0 ? (
            <div className="px-6 py-8 text-center">
              <p className="text-sm font-semibold text-[#0A1628]">No exported reports recorded</p>
              <p className="mt-1 text-xs text-[#5B6E87]">
                Export a PDF tax report above to see it logged here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAFD] text-xs font-semibold text-[#5B6E87]">
                  <tr>
                    <th className="px-6 py-3">File Name</th>
                    <th className="px-6 py-3">Financial Year</th>
                    <th className="px-6 py-3">Exported At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F9]">
                  {reportExports.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#FAFBFD]">
                      <td className="px-6 py-3 font-medium text-[#0A1628]">{rec.fileName}</td>
                      <td className="px-6 py-3 font-mono text-xs text-[#475E7A]">
                        FY {rec.financialYear}
                      </td>
                      <td className="px-6 py-3 text-xs text-[#64748B]">
                        {formatDateTime(rec.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
