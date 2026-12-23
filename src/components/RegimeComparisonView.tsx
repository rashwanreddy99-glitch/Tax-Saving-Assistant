import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  ArrowRight,
  CheckCircle2,
  FileBarChart2,
  MessageSquareText,
  Scale,
  AlertCircle,
} from "lucide-react";
import { useTax } from "../context/TaxContext";
import { RegimeResult } from "../types/tax";
import { formatCompactINR, formatINR } from "../utils/format";
import { DashboardSkeleton } from "./Skeletons";
import { AnimatedNumber, AnimatedProgressBar, RevealBlock } from "./MotionPrimitives";

const RegimeCard: React.FC<{ regime: RegimeResult; isWinner: boolean; subtitle: string }> = ({
  regime,
  isWinner,
  subtitle,
}) => (
  <article
    className={`fintech-card fintech-card-hover overflow-hidden ${
      isWinner ? "animate-recommended-glow border-[#2563EB] ring-2 ring-[#2563EB]/15" : ""
    }`}
  >
    <div
      className={`px-6 py-5 border-b ${
        isWinner
          ? "animate-gradient-slow bg-gradient-to-r from-[#0A1628] via-[#133267] to-[#1D4ED8] text-white border-transparent"
          : "bg-[#F8FAFD] text-[#0A1628] border-[#EEF3F9]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p
            className={`text-xs font-semibold tracking-wide ${
              isWinner ? "text-[#BFDBFE]" : "text-[#5B6E87]"
            }`}
          >
            {subtitle}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold">
            {regime.regime === "old" ? "OLD TAX REGIME" : "NEW TAX REGIME"}
          </h2>
        </div>
        {isWinner && (
          <span className="animate-pop-in inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white shrink-0">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Better Option</span>
          </span>
        )}
      </div>

      <div className="mt-5 flex items-baseline justify-between gap-4">
        <p className="font-mono text-3xl font-bold tracking-tight tabular-nums">
          <AnimatedNumber value={regime.totalTaxPayable} formatter={formatINR} duration={600} />
        </p>
        <p
          className={`text-xs font-medium tabular-nums ${
            isWinner ? "text-[#DBEAFE]" : "text-[#5B6E87]"
          }`}
        >
          Effective {regime.effectiveTaxRate}%
        </p>
      </div>
    </div>

    <div className="p-6">
      <dl className="divide-y divide-[#EEF3F9] text-sm">
        <div className="flex justify-between py-3">
          <dt className="text-[#5B6E87]">Total Taxable Income</dt>
          <dd className="font-mono font-semibold text-[#0A1628] tabular-nums">
            {formatINR(regime.taxableIncome)}
          </dd>
        </div>
        <div className="flex justify-between py-3">
          <dt className="text-[#5B6E87]">Taxable Deductions (incl. Std.)</dt>
          <dd className="font-mono font-medium text-emerald-700 tabular-nums">
            {formatINR(regime.totalDeductions)}
          </dd>
        </div>
        <div className="flex justify-between py-3">
          <dt className="text-[#5B6E87]">Income Tax (before rebate)</dt>
          <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
            {formatINR(regime.taxBeforeRebate)}
          </dd>
        </div>
        <div className="flex justify-between py-3">
          <dt className="text-[#5B6E87]">Rebate (u/s 87A & Relief)</dt>
          <dd className="font-mono font-medium text-emerald-700 tabular-nums">
            -{formatINR(regime.rebate87A + regime.marginalReliefRebate)}
          </dd>
        </div>
        <div className="flex justify-between py-3">
          <dt className="text-[#5B6E87]">Health & Education Cess (4%)</dt>
          <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
            +{formatINR(regime.cess)}
          </dd>
        </div>
        <div className="flex justify-between pt-3.5 text-base font-bold">
          <dt className="text-[#0A1628]">Final Tax Payable</dt>
          <dd className="font-mono text-[#2563EB] tabular-nums">
            {formatINR(regime.totalTaxPayable)}
          </dd>
        </div>
      </dl>
    </div>
  </article>
);

export const RegimeComparisonView: React.FC = () => {
  const { taxResult, isCalculating, calcError, runTaxCalculation, setActivePage } = useTax();

  if (isCalculating && !taxResult) {
    return <DashboardSkeleton />;
  }

  if (calcError && !taxResult) {
    return (
      <div className="fintech-card p-10 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <AlertCircle className="h-6 w-6" />
        </span>
        <h2 className="mt-4 font-display text-lg font-bold text-[#0A1628]">
          Unable to load regime comparison
        </h2>
        <p className="mt-1.5 text-sm text-[#5B6E87]">{calcError}</p>
        <button
          type="button"
          onClick={() => void runTaxCalculation()}
          className="mt-5 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
        >
          Retry API Calculation
        </button>
      </div>
    );
  }

  if (!taxResult) {
    return (
      <div className="fintech-card p-12 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#2563EB]">
          <Scale className="h-6 w-6" />
        </span>
        <h2 className="mt-4 font-display text-xl font-bold text-[#0A1628]">
          No verified regime comparison yet
        </h2>
        <p className="mt-2 mx-auto max-w-md text-sm text-[#5B6E87]">
          Enter your annual income and deductions so the calculation API can compare Old and New
          Tax Regimes accurately.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setActivePage("income")}
            className="rounded-xl border border-[#CBDCEE] bg-white px-5 py-2.5 text-xs font-semibold text-[#0A1628] hover:bg-[#F5F8FC] cursor-pointer"
          >
            Enter Income Details
          </button>
          <button
            type="button"
            onClick={() => void runTaxCalculation()}
            className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
          >
            Run Comparison
          </button>
        </div>
      </div>
    );
  }

  const { oldRegime, newRegime, recommendation } = taxResult;
  const oldWins = recommendation.recommendedRegime === "old";
  const newWins = recommendation.recommendedRegime === "new";

  const chartData = [
    {
      metric: "Deductions",
      "Old Regime": oldRegime.totalDeductions,
      "New Regime": newRegime.totalDeductions,
    },
    {
      metric: "Taxable Income",
      "Old Regime": oldRegime.taxableIncome,
      "New Regime": newRegime.taxableIncome,
    },
    {
      metric: "Tax Before Rebate",
      "Old Regime": oldRegime.taxBeforeRebate,
      "New Regime": newRegime.taxBeforeRebate,
    },
    {
      metric: "Final Tax Payable",
      "Old Regime": oldRegime.totalTaxPayable,
      "New Regime": newRegime.totalTaxPayable,
    },
  ];

  const rows = [
    { label: "Gross Total Income", oldVal: oldRegime.grossTotalIncome, newVal: newRegime.grossTotalIncome },
    { label: "Standard Deduction", oldVal: oldRegime.standardDeduction, newVal: newRegime.standardDeduction },
    { label: "Total Deductions", oldVal: oldRegime.totalDeductions, newVal: newRegime.totalDeductions },
    { label: "Net Taxable Income (u/s 288A)", oldVal: oldRegime.taxableIncome, newVal: newRegime.taxableIncome },
    {
      label: "Income Tax on Normal Slabs",
      oldVal: oldRegime.slabTax ?? oldRegime.taxBeforeRebate,
      newVal: newRegime.slabTax ?? newRegime.taxBeforeRebate,
    },
    ...(oldRegime.specialRateTax || newRegime.specialRateTax
      ? [
          {
            label: "Tax on Special-Rate Income",
            oldVal: oldRegime.specialRateTax ?? 0,
            newVal: newRegime.specialRateTax ?? 0,
          },
        ]
      : []),
    {
      label: "Rebate u/s 87A (+ relief)",
      oldVal: oldRegime.rebate87A + oldRegime.marginalReliefRebate,
      newVal: newRegime.rebate87A + newRegime.marginalReliefRebate,
    },
    { label: "Surcharge (net of relief)", oldVal: oldRegime.surcharge, newVal: newRegime.surcharge },
    { label: "Health & Education Cess (4%)", oldVal: oldRegime.cess, newVal: newRegime.cess },
  ];

  const maxFinalTax = Math.max(oldRegime.totalTaxPayable, newRegime.totalTaxPayable, 1);

  return (
    <div className="space-y-6">
      <RevealBlock delayMs={0}>
        <section className="rounded-2xl border border-[#BFDBFE] bg-gradient-to-r from-[#EFF6FF] to-white p-6 sm:p-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#1E40AF]">
                FY {taxResult.financialYear} · Verified Regime Analysis
              </p>
              <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#0A1628] sm:text-3xl">
                {recommendation.headline}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#3B5575]">
                {recommendation.rationale}
              </p>
            </div>
            <div className="rounded-2xl border border-[#BFDBFE] bg-white px-6 py-4 text-right shadow-sm shrink-0">
              <p className="text-xs font-medium text-[#5B6E87]">Tax Difference</p>
              <p className="mt-0.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                <AnimatedNumber value={recommendation.taxDifference} formatter={formatINR} duration={640} />
              </p>
            </div>
          </div>

          {/* Animated Old vs New Final Tax Comparison Bars */}
          <div className="mt-6 grid gap-4 border-t border-[#DCE7F4] pt-5 sm:grid-cols-2">
            <div>
              <div className="flex items-baseline justify-between text-xs mb-1.5">
                <span className="font-semibold text-[#0A1628]">Old Tax Regime</span>
                <span className="font-mono font-semibold text-[#0A1628] tabular-nums">
                  {formatINR(oldRegime.totalTaxPayable)}
                </span>
              </div>
              <AnimatedProgressBar
                value={oldRegime.totalTaxPayable}
                max={maxFinalTax}
                heightClassName="h-2.5"
                trackClassName="bg-[#DCE7F4]/70"
                barClassName={oldWins ? "bg-emerald-600" : "bg-[#0A1628]"}
                ariaLabel="Old Regime final tax payable relative bar"
              />
            </div>
            <div>
              <div className="flex items-baseline justify-between text-xs mb-1.5">
                <span className="font-semibold text-[#0A1628]">New Tax Regime (115BAC)</span>
                <span className="font-mono font-semibold text-[#2563EB] tabular-nums">
                  {formatINR(newRegime.totalTaxPayable)}
                </span>
              </div>
              <AnimatedProgressBar
                value={newRegime.totalTaxPayable}
                max={maxFinalTax}
                heightClassName="h-2.5"
                trackClassName="bg-[#DCE7F4]/70"
                barClassName={newWins ? "bg-emerald-600" : "bg-[#2563EB]"}
                ariaLabel="New Regime final tax payable relative bar"
              />
            </div>
          </div>
        </section>
      </RevealBlock>

      <section className="grid gap-6 lg:grid-cols-2">
        <RevealBlock delayMs={90}>
          <RegimeCard
            regime={oldRegime}
            isWinner={oldWins}
            subtitle={oldWins ? "Lowest verified liability" : "Chapter VI-A & HRA eligible"}
          />
        </RevealBlock>
        <RevealBlock delayMs={160}>
          <RegimeCard
            regime={newRegime}
            isWinner={newWins}
            subtitle={newWins ? "Lowest verified liability" : "Section 115BAC slabs"}
          />
        </RevealBlock>
      </section>

      <section className="fintech-card p-6">
        <h2 className="font-display text-base font-bold text-[#0A1628]">
          Regime Financial Comparison
        </h2>
        <p className="mt-0.5 text-xs text-[#5B6E87]">
          Visual comparison of deductions, taxable base, slab tax, and final liability
        </p>
        <div className="mt-5 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E9F0F8" vertical={false} />
              <XAxis
                dataKey="metric"
                tick={{ fill: "#475E7A", fontSize: 12 }}
                axisLine={{ stroke: "#E2EBF5" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatCompactINR(Number(v))}
                tick={{ fill: "#64748B", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={76}
              />
              <Tooltip
                formatter={(val) => formatINR(Number(val))}
                contentStyle={{
                  borderRadius: "10px",
                  border: "1px solid #DCE7F4",
                  fontSize: "12px",
                  boxShadow: "0 8px 20px rgba(10,22,40,0.08)",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
              <Bar
                dataKey="Old Regime"
                fill="#0A1628"
                radius={[7, 7, 0, 0]}
                maxBarSize={52}
                animationDuration={720}
                animationEasing="ease-out"
              />
              <Bar
                dataKey="New Regime"
                fill="#2563EB"
                radius={[7, 7, 0, 0]}
                maxBarSize={52}
                animationDuration={780}
                animationBegin={100}
                animationEasing="ease-out"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="fintech-card overflow-hidden">
        <div className="border-b border-[#EEF3F9] px-6 py-4">
          <h2 className="font-display text-base font-bold text-[#0A1628]">
            Detailed Comparison Matrix
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8FAFD] text-xs font-semibold text-[#5B6E87]">
              <tr>
                <th className="px-6 py-3.5">Component</th>
                <th className="px-6 py-3.5 text-right">Old Regime</th>
                <th className="px-6 py-3.5 text-right">New Regime</th>
                <th className="px-6 py-3.5 text-right">Difference (Old − New)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F9]">
              {rows.map((row) => {
                const diff = row.oldVal - row.newVal;
                return (
                  <tr key={row.label} className="hover:bg-[#FAFBFD] transition-colors">
                    <td className="px-6 py-3 text-[#0A1628]">{row.label}</td>
                    <td className="px-6 py-3 text-right font-mono text-[#0A1628] tabular-nums">
                      {formatINR(row.oldVal)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-[#0A1628] tabular-nums">
                      {formatINR(row.newVal)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-[#5B6E87] tabular-nums">
                      {diff > 0 ? `+${formatINR(diff)}` : formatINR(diff)}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[#EFF6FF] font-bold">
                <td className="px-6 py-3.5 text-[#0A1628]">Final Tax Payable</td>
                <td className="px-6 py-3.5 text-right font-mono text-[#0A1628] tabular-nums">
                  {formatINR(oldRegime.totalTaxPayable)}
                </td>
                <td className="px-6 py-3.5 text-right font-mono text-[#0A1628] tabular-nums">
                  {formatINR(newRegime.totalTaxPayable)}
                </td>
                <td className="px-6 py-3.5 text-right font-mono text-[#2563EB] tabular-nums">
                  {oldRegime.totalTaxPayable - newRegime.totalTaxPayable > 0
                    ? `+${formatINR(oldRegime.totalTaxPayable - newRegime.totalTaxPayable)}`
                    : formatINR(oldRegime.totalTaxPayable - newRegime.totalTaxPayable)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => setActivePage("reports")}
          className="btn-motion inline-flex items-center gap-2 rounded-xl border border-[#CBDCEE] bg-white px-4 py-2.5 text-sm font-semibold text-[#0A1628] hover:bg-[#F5F8FC] cursor-pointer"
        >
          <FileBarChart2 className="h-4 w-4 text-[#2563EB]" />
          <span>Export PDF Report</span>
        </button>
        <button
          type="button"
          onClick={() => setActivePage("advisor")}
          className="btn-motion group inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-[#1D4ED8] cursor-pointer"
        >
          <MessageSquareText className="h-4 w-4" />
          <span>Ask AI Advisor</span>
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  );
};
