import React from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  ArrowRight,
  Wallet,
  Landmark,
  PiggyBank,
  Award,
  Calculator,
  FileBarChart2,
  RotateCcw,
  ArrowUpRight,
  Sparkles,
  CheckCircle2,
  Circle,
  Trash2,
} from "lucide-react";
import { useTax } from "../context/TaxContext";
import { IS_EXTERNAL_FLASK_API } from "../services/api";
import { formatCompactINR, formatDateTime, formatINR } from "../utils/format";
import { DashboardSkeleton } from "./Skeletons";
import { getGrossIncomeTotal, getIncomeDistributionSlices } from "../utils/incomeTotals";
import { AnimatedNumber, AnimatedProgressBar, RevealBlock } from "./MotionPrimitives";

const DONUT_COLORS = [
  "#0A1628",
  "#1E3A8A",
  "#2563EB",
  "#3B82F6",
  "#60A5FA",
  "#93C5FD",
  "#0F766E",
  "#14B8A6",
  "#475569",
  "#64748B",
  "#94A3B8",
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export const DashboardView: React.FC = () => {
  const {
    profile,
    income,
    deductions,
    taxResult,
    savedCalculations,
    recommendations,
    isCalculating,
    calcError,
    dataError,
    setActivePage,
    loadSnapshot,
    loadDemo,
    clearAll,
    runTaxCalculation,
    refreshWorkspaceData,
    toggleRecommendationApplied,
    deleteRecommendation,
  } = useTax();

  if (isCalculating && !taxResult) {
    return <DashboardSkeleton />;
  }

  const incomeSlices = getIncomeDistributionSlices(income);
  const savedGrossIncome = getGrossIncomeTotal(income);

  const recommended = taxResult?.recommendation.recommendedRegime ?? null;
  const bestRegimeObj = taxResult
    ? recommended === "old"
      ? taxResult.oldRegime
      : taxResult.newRegime
    : null;
  const bestTax = bestRegimeObj?.totalTaxPayable ?? null;
  const savings = taxResult?.recommendation.taxDifference ?? null;
  const effectiveRate = bestRegimeObj?.effectiveTaxRate ?? null;
  const estimatedNetAnnual =
    bestTax !== null ? Math.max(0, savedGrossIncome - bestTax) : null;

  const regimeBarData = taxResult
    ? [
        {
          category: "Deductions",
          "Old Regime": taxResult.oldRegime.totalDeductions,
          "New Regime": taxResult.newRegime.totalDeductions,
        },
        {
          category: "Taxable Income",
          "Old Regime": taxResult.oldRegime.taxableIncome,
          "New Regime": taxResult.newRegime.taxableIncome,
        },
        {
          category: "Final Tax",
          "Old Regime": taxResult.oldRegime.totalTaxPayable,
          "New Regime": taxResult.newRegime.totalTaxPayable,
        },
      ]
    : [];

  const max80D = profile.ageCategory === "under60" ? 75_000 : 100_000;
  const planningItems = [
    { label: "Section 80C (PPF, ELSS, EPF)", used: Math.min(deductions.section80C, 150_000), cap: 150_000 },
    { label: "Section 80CCD(1B) (NPS Tier-1)", used: Math.min(deductions.section80CCD1B, 50_000), cap: 50_000 },
    { label: "Section 80D (Health Cover)", used: Math.min(deductions.section80D, max80D), cap: max80D },
    { label: "Section 24(b) (Home Loan Int.)", used: Math.min(deductions.homeLoanInterest, 200_000), cap: 200_000 },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Welcome Band */}
      <RevealBlock delayMs={0}>
        <section className="animate-gradient-slow relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0A1628] via-[#122B50] to-[#1D4380] p-6 text-white shadow-lg shadow-[#0A1628]/12 sm:p-7">
          {/* Subtle decorative ambient orbs (paused on mobile & reduced motion) */}
          <div
            aria-hidden="true"
            className="animate-float-gentle pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#3B82F6]/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 left-1/3 h-44 w-44 rounded-full bg-[#60A5FA]/10 blur-3xl"
          />
          <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-medium text-[#93C5FD]">
                FY {profile.financialYear} (AY {profile.financialYear === "2025-26" ? "2026-27" : "2025-26"})
                {profile.isDemoData ? " · Editable sample figures" : " · Live workspace state"}
              </p>
              <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:text-[28px]">
                {getGreeting()}, {profile.fullName.split(" ")[0]}
              </h1>
              <p className="mt-1.5 max-w-xl text-sm text-[#BDD0E8]">
                {taxResult && taxResult.recommendation.taxDifference > 0
                  ? `${taxResult.recommendation.headline} based on your latest server-verified calculation.`
                  : savedGrossIncome > 0
                    ? "Click Tax Calculator to fetch verified Old vs New regime liability from the backend API."
                    : "Start by entering your annual income and deductions to unlock verified tax insights."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {profile.isDemoData ? (
                <button
                  type="button"
                  onClick={() => void clearAll().catch(() => {})}
                  className="btn-motion inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Start Fresh</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void loadDemo().catch(() => {})}
                  className="btn-motion rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                >
                  Load Sample Data
                </button>
              )}
              <button
                type="button"
                onClick={() => setActivePage("reports")}
                className="btn-motion inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
              >
                <FileBarChart2 className="h-3.5 w-3.5" />
                <span>Export PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage("calculator")}
                className="btn-motion inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#3B82F6] hover:shadow-md hover:shadow-blue-500/25 cursor-pointer"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>Tax Calculator</span>
              </button>
            </div>
          </div>
        </section>
      </RevealBlock>

      {dataError && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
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

      {calcError && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{calcError}</span>
          <button
            type="button"
            onClick={() => void runTaxCalculation()}
            className="text-xs font-semibold underline shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4 Financial Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <RevealBlock delayMs={50}>
          <div className="fintech-card fintech-card-hover group h-full p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#5B6E87]">Annual Income</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] transition-transform duration-200 group-hover:scale-105">
                <Wallet className="h-4.5 w-4.5" />
              </span>
            </div>
            <p className="mt-3 font-mono text-[26px] font-semibold tracking-tight text-[#0A1628] tabular-nums">
              <AnimatedNumber value={savedGrossIncome} formatter={formatINR} />
            </p>
            <p className="mt-1.5 text-xs text-[#64748B]">
              {estimatedNetAnnual !== null && savedGrossIncome > 0
                ? `Est. net after tax: ${formatCompactINR(estimatedNetAnnual)}/yr`
                : "Saved gross income across heads"}
            </p>
          </div>
        </RevealBlock>

        <RevealBlock delayMs={100}>
          <div className="fintech-card fintech-card-hover group h-full p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#5B6E87]">Estimated Tax Liability</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#0A1628] transition-transform duration-200 group-hover:scale-105">
                <Landmark className="h-4.5 w-4.5" />
              </span>
            </div>
            <p className="mt-3 font-mono text-[26px] font-semibold tracking-tight text-[#0A1628] tabular-nums">
              {bestTax !== null ? <AnimatedNumber value={bestTax} formatter={formatINR} /> : "—"}
            </p>
            <p className="mt-1.5 text-xs text-[#64748B]">
              {effectiveRate !== null
                ? `Effective rate ${effectiveRate.toFixed(2)}% · incl. 4% cess`
                : "Awaiting verified API calculation"}
            </p>
          </div>
        </RevealBlock>

        <RevealBlock delayMs={150}>
          <div className="fintech-card fintech-card-hover group h-full p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#5B6E87]">Potential Tax Savings</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-transform duration-200 group-hover:scale-105">
                <PiggyBank className="h-4.5 w-4.5" />
              </span>
            </div>
            <p className="mt-3 font-mono text-[26px] font-semibold tracking-tight text-emerald-700 tabular-nums">
              {savings !== null ? <AnimatedNumber value={savings} formatter={formatINR} /> : "—"}
            </p>
            <p className="mt-1.5 text-xs text-[#64748B]">
              {savings !== null
                ? savings > 0
                  ? "Delta between Old and New regime"
                  : "Both regimes currently equal"
                : "Run calculator to compare regimes"}
            </p>
          </div>
        </RevealBlock>

        <RevealBlock delayMs={200}>
          <div className="fintech-card fintech-card-hover animate-recommended-glow group h-full border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] to-white p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#1E40AF]">Recommended Regime</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-sm shadow-blue-600/25 transition-transform duration-200 group-hover:scale-105">
                <Award className="h-4.5 w-4.5" />
              </span>
            </div>
            <p className="mt-3 font-display text-[25px] font-bold tracking-tight text-[#0A1628]">
              {!taxResult
                ? "—"
                : recommended === "old"
                  ? "Old Regime"
                  : recommended === "equal"
                    ? "Equal Tax"
                    : "New Regime"}
            </p>
            <button
              type="button"
              onClick={() => setActivePage(taxResult ? "comparison" : "calculator")}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              <span>{taxResult ? "Compare regimes" : "Calculate now"}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          </div>
        </RevealBlock>
      </section>

      {/* Primary Charts Row */}
      <RevealBlock delayMs={220}>
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="fintech-card fintech-card-hover p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A1628]">
                Income Distribution
              </h2>
              <p className="mt-0.5 text-xs text-[#5B6E87]">Share of each positive income head</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage("income")}
              className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Edit
            </button>
          </div>

          {incomeSlices.length === 0 ? (
            <div className="mt-6 flex h-60 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBDCEE] bg-[#F8FBFF] p-5 text-center">
              <p className="text-sm font-semibold text-[#0A1628]">No income entered yet</p>
              <p className="mt-1 text-xs text-[#5B6E87]">
                Enter salary or other earnings to generate your chart.
              </p>
              <button
                type="button"
                onClick={() => setActivePage("income")}
                className="mt-3 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Add Income
              </button>
            </div>
          ) : (
            <>
              <div className="relative mt-4 h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={incomeSlices}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={90}
                      paddingAngle={2.5}
                      stroke="none"
                      animationDuration={720}
                      animationEasing="ease-out"
                    >
                      {incomeSlices.map((s, idx) => (
                        <Cell key={s.name} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatINR(Number(val))}
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #DCE7F4",
                        fontSize: "12px",
                        boxShadow: "0 8px 20px rgba(10,22,40,0.08)",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-medium text-[#64748B]">Gross Total</span>
                  <span className="font-mono text-base font-semibold text-[#0A1628] tabular-nums">
                    <AnimatedNumber value={savedGrossIncome} formatter={formatCompactINR} duration={650} />
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[#EEF3F9] pt-4">
                {incomeSlices.map((s, idx) => (
                  <div key={s.name} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 text-[#475E7A] min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                      />
                      <span className="truncate">{s.name}</span>
                    </span>
                    <span className="font-mono font-medium text-[#0A1628] tabular-nums shrink-0">
                      {formatCompactINR(s.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="fintech-card fintech-card-hover p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A1628]">
                Old vs New Regime Comparison
              </h2>
              <p className="mt-0.5 text-xs text-[#5B6E87]">
                Verified results returned by the deterministic calculation API
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage("comparison")}
              className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Full Analysis
            </button>
          </div>

          {!taxResult ? (
            <div className="mt-5 flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBDCEE] bg-[#F8FBFF] p-6 text-center">
              <p className="text-sm font-semibold text-[#0A1628]">
                No verified regime comparison yet
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#5B6E87]">
                Run the Tax Calculator to compare Old vs New regimes with real server-computed
                values.
              </p>
              <button
                type="button"
                onClick={() => setActivePage("calculator")}
                className="mt-4 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Open Tax Calculator
              </button>
            </div>
          ) : (
            <>
              <div className="mt-5 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={regimeBarData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9F0F8" vertical={false} />
                    <XAxis
                      dataKey="category"
                      tick={{ fill: "#475E7A", fontSize: 12 }}
                      axisLine={{ stroke: "#E2EBF5" }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => formatCompactINR(Number(v))}
                      tick={{ fill: "#64748B", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={74}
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
                      maxBarSize={48}
                      animationDuration={720}
                      animationEasing="ease-out"
                    />
                    <Bar
                      dataKey="New Regime"
                      fill="#2563EB"
                      radius={[7, 7, 0, 0]}
                      maxBarSize={48}
                      animationDuration={780}
                      animationBegin={90}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-3 rounded-xl bg-[#F5F8FC] px-4 py-2.5 text-xs leading-relaxed text-[#475E7A]">
                {taxResult.recommendation.rationale}
              </p>
            </>
          )}
        </div>
      </section>
      </RevealBlock>

      {/* Financial Overview + Tax Planning Progress */}
      <RevealBlock delayMs={280}>
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="fintech-card fintech-card-hover p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A1628]">
                Financial Overview
              </h2>
              <p className="mt-0.5 text-xs text-[#5B6E87]">
                {bestRegimeObj
                  ? `Under the ${recommended === "old" ? "Old Tax Regime" : "New Tax Regime (u/s 115BAC)"}`
                  : "Awaiting verified tax calculation"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage("calculator")}
              className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Calculate
            </button>
          </div>

          <dl className="mt-4 divide-y divide-[#EEF3F9] text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#475E7A]">Gross Annual Income</dt>
              <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                {formatINR(savedGrossIncome)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#475E7A]">Total Allowed Deductions</dt>
              <dd className="font-mono font-medium text-emerald-700 tabular-nums">
                {bestRegimeObj ? `-${formatINR(bestRegimeObj.totalDeductions)}` : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#475E7A]">Net Taxable Income</dt>
              <dd className="font-mono font-semibold text-[#0A1628] tabular-nums">
                {bestRegimeObj ? formatINR(bestRegimeObj.taxableIncome) : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#475E7A]">Annual Tax Payable (incl. Cess)</dt>
              <dd className="font-mono font-semibold text-[#2563EB] tabular-nums">
                {bestTax !== null ? formatINR(bestTax) : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#475E7A]">Monthly Equivalent Tax</dt>
              <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                {bestTax !== null ? formatINR(bestTax / 12) : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-3 font-semibold">
              <dt className="text-[#0A1628]">Estimated Annual Post-Tax Income</dt>
              <dd className="font-mono text-[#0A1628] tabular-nums">
                {estimatedNetAnnual !== null ? formatINR(estimatedNetAnnual) : "—"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="fintech-card fintech-card-hover p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A1628]">
                Tax Planning Progress
              </h2>
              <p className="mt-0.5 text-xs text-[#5B6E87]">
                Old Regime statutory deduction utilisation
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage("deductions")}
              className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {planningItems.map((item) => {
              const pct = item.cap > 0 ? Math.min(100, Math.round((item.used / item.cap) * 100)) : 0;
              return (
                <div key={item.label}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#0A1628]">{item.label}</span>
                    <span className="font-mono text-[#475E7A] tabular-nums shrink-0">
                      {formatINR(item.used)} / {formatCompactINR(item.cap)} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <AnimatedProgressBar
                      value={item.used}
                      max={item.cap}
                      heightClassName="h-2"
                      trackClassName="bg-[#EEF3F9]"
                      barClassName={pct === 100 ? "bg-emerald-600" : "bg-[#2563EB]"}
                      ariaLabel={`${item.label} utilization`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      </RevealBlock>

      {/* Recent Calculations */}
      <section className="fintech-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EEF3F9] px-6 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0A1628]">
              Recent Calculations
            </h2>
            <p className="text-xs text-[#5B6E87]">Saved snapshots from your Tax Calculator</p>
          </div>
          <button
            type="button"
            onClick={() => setActivePage("calculator")}
            className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
          >
            New Snapshot
          </button>
        </div>

        {savedCalculations.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[#0A1628]">No saved scenarios yet</p>
            <p className="mt-1 max-w-sm text-xs text-[#5B6E87]">
              Save a verified calculation snapshot from the Tax Calculator to compare alternative
              plans over time.
            </p>
            <button
              type="button"
              onClick={() => setActivePage("calculator")}
              className="mt-4 rounded-xl bg-[#0A1628] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C4E] cursor-pointer"
            >
              Open Tax Calculator
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFD] text-xs font-semibold text-[#5B6E87]">
                <tr>
                  <th className="px-6 py-3">Scenario</th>
                  <th className="px-6 py-3 text-right">Gross Income</th>
                  <th className="px-6 py-3 text-right">Old Regime</th>
                  <th className="px-6 py-3 text-right">New Regime</th>
                  <th className="px-6 py-3">Saved</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F9]">
                {savedCalculations.slice(0, 5).map((calc) => (
                  <tr key={calc.id} className="hover:bg-[#FAFBFD] transition-colors">
                    <td className="px-6 py-3 font-medium text-[#0A1628]">{calc.label}</td>
                    <td className="px-6 py-3 text-right font-mono text-[#475E7A] tabular-nums">
                      {formatINR(calc.result.newRegime.grossTotalIncome)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-[#0A1628] tabular-nums">
                      {formatINR(calc.result.oldRegime.totalTaxPayable)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-[#0A1628] tabular-nums">
                      {formatINR(calc.result.newRegime.totalTaxPayable)}
                    </td>
                    <td className="px-6 py-3 text-xs text-[#64748B] whitespace-nowrap">
                      {formatDateTime(calc.savedAt)}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => loadSnapshot(calc)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                      >
                        <span>Load</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Persisted Tax Recommendations (Flask Backend) */}
      {IS_EXTERNAL_FLASK_API && (
        <section className="fintech-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#EEF3F9] px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#0A1628]">
                  Saved Tax Recommendations
                </h2>
                <p className="text-xs text-[#5B6E87]">
                  Generated and persisted in your account when calculations are saved
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActivePage("advisor")}
              className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Ask AI Advisor
            </button>
          </div>

          {recommendations.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-9 text-center">
              <p className="text-sm font-semibold text-[#0A1628]">No saved recommendations yet</p>
              <p className="mt-1 max-w-sm text-xs text-[#5B6E87]">
                Save a calculation snapshot in the Tax Calculator to automatically generate and
                store personalised optimisation suggestions.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF3F9]">
              {recommendations.map((rec) => (
                <li
                  key={rec.id}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between hover:bg-[#FAFBFD] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => void toggleRecommendationApplied(rec.id, !rec.isApplied).catch(() => {})}
                      aria-label={rec.isApplied ? "Mark as pending" : "Mark as applied"}
                      className={`mt-0.5 shrink-0 cursor-pointer ${
                        rec.isApplied ? "text-emerald-600" : "text-[#94A3B8] hover:text-[#2563EB]"
                      }`}
                    >
                      {rec.isApplied ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`text-sm font-semibold ${
                            rec.isApplied ? "line-through text-[#64748B]" : "text-[#0A1628]"
                          }`}
                        >
                          {rec.title}
                        </p>
                        <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#475E7A]">
                          {rec.category}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#5B6E87]">
                        {rec.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                    {rec.estimatedSavings > 0 && (
                      <div className="text-right">
                        <p className="text-[10px] font-medium text-[#64748B]">Est. Savings</p>
                        <p className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                          {formatINR(rec.estimatedSavings)}
                        </p>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteRecommendation(rec.id).catch(() => {})}
                      aria-label="Delete recommendation"
                      className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
};
