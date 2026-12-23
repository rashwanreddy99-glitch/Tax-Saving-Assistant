import React from "react";
import {
  ArrowRight,
  Calculator,
  FileBarChart2,
  Lock,
  MessageSquareText,
  Scale,
  Server,
  ShieldCheck,
  Database,
  CheckCircle2,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import planningDeskImg from "../assets/images/fintech_planning_desk_1797844632937.jpg";

interface LandingPageProps {
  onOpenAuth: (mode: "login" | "register") => void;
  onEnterDemo: () => void;
}

const FEATURES = [
  {
    index: "01",
    title: "Deterministic Tax Engine",
    description:
      "Every rupee is computed server-side using Finance Act 2025 slabs for both Old and New (u/s 115BAC) regimes — including ₹75,000 standard deduction, Section 87A rebate, marginal relief, surcharge, and 4% cess.",
    icon: Calculator,
    span: "lg:col-span-2",
  },
  {
    index: "02",
    title: "Side-by-Side Regime Comparison",
    description:
      "Compare exact liability under Old vs New regimes with interactive charts, effective tax rates, and clear delta explanations.",
    icon: Scale,
    span: "lg:col-span-1",
  },
  {
    index: "03",
    title: "Deduction Planning & Caps",
    description:
      "Track Sections 80C, 80D, 80CCD(1B), 80E, 80G, HRA, and Section 24(b) home loan interest with live statutory limit indicators.",
    icon: ShieldCheck,
    span: "lg:col-span-1",
  },
  {
    index: "04",
    title: "AI Financial Advisor",
    description:
      "Ask tax questions in plain English. Receive structured, personalised guidance grounded directly in your pre-calculated results.",
    icon: MessageSquareText,
    span: "lg:col-span-1",
  },
  {
    index: "05",
    title: "Executive PDF Reports",
    description:
      "Download polished, print-ready tax summary statements covering income heads, allowed deductions, slab schedules, and regime rationale.",
    icon: FileBarChart2,
    span: "lg:col-span-1",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Record annual income",
    body: "Enter salary, house property, business or freelance profit, capital gains, interest, and miscellaneous receipts.",
  },
  {
    num: "02",
    title: "Capture eligible deductions",
    body: "Add investments and exemptions across 80C, 80D, 80CCD(1B), 80E, 80G, HRA, and home loan interest with automatic cap enforcement.",
  },
  {
    num: "03",
    title: "Compare Old vs New regimes",
    body: "Inspect verified slab breakdowns, rebates, cess, and the lower-tax recommendation side by side.",
  },
  {
    num: "04",
    title: "Optimise and export PDF",
    body: "Explore personalised ideas with the AI Tax Advisor and export a clean statement for your records.",
  },
];

const SECURITY_PILLARS = [
  {
    icon: Server,
    title: "Server-side tax math",
    body: "Deterministic rules engine isolated from AI chat so tax totals are never hallucinated.",
  },
  {
    icon: Lock,
    title: "Protected API credentials",
    body: "AI advisor requests run exclusively on the backend; API keys never reach browser code.",
  },
  {
    icon: Database,
    title: "Modular Flask & SQLite ready",
    body: "Clean REST contract and relational schema prepared for seamless academic or cloud deployment.",
  },
];

const NEW_SLABS = [
  { range: "Up to ₹4,00,000", rate: "Nil" },
  { range: "₹4,00,001 – ₹8,00,000", rate: "5%" },
  { range: "₹8,00,001 – ₹12,00,000", rate: "10%" },
  { range: "₹12,00,001 – ₹16,00,000", rate: "15%" },
  { range: "₹16,00,001 – ₹20,00,000", rate: "20%" },
  { range: "₹20,00,001 – ₹24,00,000", rate: "25%" },
  { range: "Above ₹24,00,000", rate: "30%" },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth, onEnterDemo }) => {
  return (
    <div className="min-h-screen bg-white text-[#0A1628]">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2EBF5]/90 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-5 py-3.5 sm:px-8">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <BrandLogo />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-[13.5px] font-medium text-[#475E7A]">
            <a
              href="#features"
              className="whitespace-nowrap shrink-0 hover:text-[#0A1628] transition-colors"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="whitespace-nowrap shrink-0 hover:text-[#0A1628] transition-colors"
            >
              How It Works
            </a>
            <a
              href="#security"
              className="whitespace-nowrap shrink-0 hover:text-[#0A1628] transition-colors"
            >
              Security
            </a>
            <a
              href="#slabs"
              className="whitespace-nowrap shrink-0 hover:text-[#0A1628] transition-colors"
            >
              FY 2025-26
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onEnterDemo}
              className="rounded-lg bg-[#0A1628] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#162C4E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section with Interactive Product Dashboard Mockup */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#F5F8FC] via-[#EFF5FE] to-white bg-subtle-grid pb-20 pt-14 lg:pb-28 lg:pt-20">
          {/* Gentle floating ambient glows (disabled on mobile & reduced motion) */}
          <div
            aria-hidden="true"
            className="animate-float-gentle pointer-events-none absolute -right-24 top-10 h-80 w-80 rounded-full bg-[#2563EB]/[0.09] blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 bottom-8 h-72 w-72 rounded-full bg-[#3B82F6]/[0.07] blur-3xl"
          />
          <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
              {/* Left Copy */}
              <div className="animate-slide-up lg:col-span-6">
                <p className="text-xs font-semibold tracking-wide text-[#2563EB]">
                  FY 2025-26 · Assessment Year 2026-27 · Indian Income Tax
                </p>
                <h1
                  className="mt-4 font-display font-extrabold tracking-tight text-[#0A1628]"
                  style={{ fontSize: "clamp(2.5rem, 4.4vw, 3.85rem)", lineHeight: 1.06 }}
                >
                  Your Smarter Way to Plan Taxes.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475E7A] sm:text-[17px]">
                  Understand your taxes, discover eligible deductions and make smarter financial
                  decisions with AI-powered tax planning.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={onEnterDemo}
                    className="btn-motion group inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-[#1D4ED8] hover:shadow-xl hover:shadow-blue-600/25 cursor-pointer"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                  <a
                    href="#features"
                    className="btn-motion rounded-xl border border-[#CBDCEE] bg-white px-5 py-3 text-sm font-semibold text-[#0A1628] hover:border-[#93B8E8] hover:bg-[#F8FBFF]"
                  >
                    Explore Features
                  </a>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5B6E87]">
                  <button
                    type="button"
                    onClick={() => onOpenAuth("login")}
                    className="font-medium text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Sign in to existing account
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("register")}
                    className="hover:text-[#0A1628] transition-colors cursor-pointer"
                  >
                    Create free profile
                  </button>
                  <span aria-hidden="true">·</span>
                  <span>No API keys exposed</span>
                </div>
              </div>

              {/* Right Layered Fintech Dashboard Preview Mockup */}
              <div className="animate-scale-in lg:col-span-6" style={{ animationDelay: "120ms" }}>
                <div className="relative rounded-2xl border border-[#D4E2F1] bg-white p-4 shadow-[0_24px_60px_-20px_rgba(10,22,40,0.18)] transition-transform duration-300 hover:-translate-y-1 sm:p-5">
                  {/* Mockup window bar */}
                  <div className="flex items-center justify-between border-b border-[#EEF3F9] pb-3">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#DCE6F2]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#DCE6F2]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#DCE6F2]" />
                    </div>
                    <span className="text-[11px] font-medium text-[#64748B]">
                      Illustrative workspace preview · FY 2025-26
                    </span>
                  </div>

                  {/* Mockup Mini App Interior */}
                  <div className="mt-4 grid grid-cols-12 gap-3.5">
                    {/* Mini navy sidebar */}
                    <div className="hidden sm:flex sm:col-span-3 flex-col justify-between rounded-xl bg-[#0A1628] p-3 text-[10px] text-[#9EB5D3]">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 pb-2 border-b border-white/10">
                          <span className="h-4 w-4 rounded bg-[#2563EB]" />
                          <span className="font-semibold text-white">Overview</span>
                        </div>
                        <div className="rounded-md bg-[#2563EB] px-2 py-1.5 font-medium text-white">
                          Dashboard
                        </div>
                        <div className="px-2 py-1">Income</div>
                        <div className="px-2 py-1">Deductions</div>
                        <div className="px-2 py-1">Calculator</div>
                        <div className="px-2 py-1">Comparison</div>
                        <div className="px-2 py-1">AI Advisor</div>
                      </div>
                      <div className="pt-4 text-[9px] text-[#7A96B8]">AY 2026-27</div>
                    </div>

                    {/* Mini dashboard canvas */}
                    <div className="col-span-12 sm:col-span-9 space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl border border-[#E2EBF5] bg-[#FAFBFD] p-3">
                          <p className="text-[10px] font-medium text-[#64748B]">Sample Regime View</p>
                          <p className="mt-1 font-display text-sm font-bold text-[#0A1628]">
                            Old vs New
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#2563EB]">
                            Side-by-side comparison
                          </p>
                        </div>
                        <div className="rounded-xl bg-gradient-to-br from-[#0A1628] to-[#1D4ED8] p-3 text-white">
                          <p className="text-[10px] text-[#BFDBFE]">Planning Clarity</p>
                          <p className="mt-1 font-display text-sm font-bold">87A Rebate Ready</p>
                          <p className="mt-0.5 text-[10px] text-[#DBEAFE]">
                            ₹12L New Regime rule
                          </p>
                        </div>
                      </div>

                      {/* Clean SVG Chart Mockup */}
                      <div className="rounded-xl border border-[#E2EBF5] bg-white p-3.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-semibold text-[#0A1628]">
                            Tax Liability by Slab Tier
                          </span>
                          <span className="text-[#64748B]">115BAC Schedule</span>
                        </div>
                        <div className="mt-3 flex items-end gap-2 h-24 px-1">
                          {[16, 28, 42, 58, 72, 86, 96].map((h, i) => (
                            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                              <div
                                className={`animate-mockup-bar-y w-full rounded-t-md ${
                                  i >= 5
                                    ? "bg-[#0A1628]"
                                    : i >= 3
                                      ? "bg-[#2563EB]"
                                      : "bg-[#BFDBFE]"
                                }`}
                                style={{ height: `${h}%`, animationDelay: `${180 + i * 55}ms` }}
                              />
                              <span className="text-[8px] font-mono text-[#64748B]">
                                {[0, 5, 10, 15, 20, 25, 30][i]}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Deduction readiness bars */}
                      <div className="rounded-xl border border-[#E2EBF5] bg-[#FAFBFD] p-3 space-y-2">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-semibold text-[#0A1628]">
                            Statutory Deduction Caps Tracked
                          </span>
                          <span className="text-[#2563EB] font-medium">8 sections</span>
                        </div>
                        {[
                          { name: "Sec 80C", limit: "₹1,50,000", w: "80%" },
                          { name: "Sec 80CCD(1B)", limit: "₹50,000", w: "100%" },
                          { name: "Sec 24(b)", limit: "₹2,00,000", w: "62%" },
                        ].map((row, i) => (
                          <div key={row.name} className="space-y-1">
                            <div className="flex justify-between text-[9px] text-[#475E7A]">
                              <span>{row.name}</span>
                              <span className="font-mono">{row.limit}</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2EBF5]">
                              <div
                                className="animate-mockup-bar-x h-full rounded-full bg-[#2563EB]"
                                style={{ width: row.w, animationDelay: `${340 + i * 90}ms` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Key FY 2025-26 Benchmark Strip */}
        <section className="border-y border-[#E2EBF5] bg-white">
          <div className="mx-auto grid max-w-7xl divide-y divide-[#E2EBF5] px-5 sm:grid-cols-2 sm:divide-y-0 sm:px-8 lg:grid-cols-4 lg:divide-x">
            <div className="py-7 lg:px-6 lg:first:pl-0">
              <p className="font-mono text-2xl font-semibold text-[#0A1628] tabular-nums">
                ₹75,000
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5B6E87]">
                Salaried standard deduction under FY 2025-26 New Regime
              </p>
            </div>
            <div className="py-7 sm:pl-6 lg:px-6">
              <p className="font-mono text-2xl font-semibold text-[#0A1628] tabular-nums">
                ₹12,00,000
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5B6E87]">
                Rebate eligibility ceiling u/s 87A (New Regime)
              </p>
            </div>
            <div className="py-7 lg:px-6">
              <p className="font-mono text-2xl font-semibold text-[#0A1628] tabular-nums">
                ₹1,50,000
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5B6E87]">
                Section 80C annual ceiling (Old Tax Regime)
              </p>
            </div>
            <div className="py-7 sm:pl-6 lg:px-6 lg:last:pr-0">
              <p className="font-mono text-2xl font-semibold text-[#2563EB] tabular-nums">
                4% Cess
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5B6E87]">
                Health & Education Cess calculated on both regimes
              </p>
            </div>
          </div>
        </section>

        {/* Feature Cards Bento Grid */}
        <section id="features" className="bg-[#F5F8FC] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#2563EB]">Platform Capabilities</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0A1628] sm:text-4xl">
                Designed like modern financial software, not a spreadsheet
              </h2>
              <p className="mt-3 text-base text-[#5B6E87]">
                Every module works together to turn complex Indian income tax rules into clear,
                auditable decisions.
              </p>
            </div>

            <div className="mt-12 grid gap-5 lg:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <article
                    key={f.index}
                    className={`fintech-card fintech-card-hover p-7 ${f.span}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                        <Icon className="h-5 w-5" strokeWidth={1.9} />
                      </span>
                      <span className="font-mono text-xs font-medium text-[#8096B2]">
                        {f.index}
                      </span>
                    </div>
                    <h3 className="mt-6 font-display text-lg font-bold text-[#0A1628]">
                      {f.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5B6E87]">
                      {f.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Trust & Security Section */}
        <section id="security" className="border-y border-[#E2EBF5] bg-[#0A1628] py-16 text-white lg:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold text-[#60A5FA]">Trust & Architecture</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                  Built on separation of calculation and intelligence
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#A8BCD6]">
                  Tax totals are always produced by transparent, repeatable server-side logic —
                  never guessed by a language model.
                </p>
              </div>
              <div className="grid gap-5 sm:grid-cols-3 lg:col-span-7">
                {SECURITY_PILLARS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-white/10 bg-white/[0.04] p-5"
                    >
                      <Icon className="h-5 w-5 text-[#60A5FA]" />
                      <h3 className="mt-4 font-display text-sm font-bold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#A8BCD6]">
                        {item.body}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid items-stretch gap-12 lg:grid-cols-12">
              <div className="flex flex-col justify-between lg:col-span-5">
                <div>
                  <p className="text-xs font-semibold text-[#2563EB]">How It Works</p>
                  <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0A1628]">
                    Four straightforward steps to your FY 2025-26 plan
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#5B6E87]">
                    Start with clearly labelled sample figures or enter your own salary, property,
                    capital gains, and deduction records.
                  </p>
                </div>
                <div className="mt-8 overflow-hidden rounded-2xl border border-[#E2EBF5]">
                  <img
                    src={planningDeskImg}
                    alt="Clean financial planning workspace with notebook and calculator"
                    referrerPolicy="no-referrer"
                    className="h-64 w-full object-cover"
                  />
                </div>
              </div>

              <div className="flex flex-col justify-center lg:col-span-7">
                <div className="divide-y divide-[#E2EBF5] border-y border-[#E2EBF5]">
                  {STEPS.map((s) => (
                    <div key={s.num} className="grid gap-3 py-6 sm:grid-cols-12 sm:gap-6">
                      <div className="sm:col-span-2">
                        <span className="font-mono text-sm font-semibold text-[#2563EB]">
                          {s.num}
                        </span>
                      </div>
                      <div className="sm:col-span-10">
                        <h3 className="font-display text-lg font-bold text-[#0A1628]">
                          {s.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#5B6E87]">{s.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FY 2025-26 Slabs Reference */}
        <section id="slabs" className="border-t border-[#E2EBF5] bg-[#F5F8FC] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold text-[#2563EB]">Finance Act 2025 Schedule</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0A1628]">
                  New Tax Regime slabs (u/s 115BAC)
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#5B6E87]">
                  Normal taxable income up to ₹12,00,000 qualifies for a rebate of up to ₹60,000
                  under Section 87A, with marginal relief immediately above the threshold.
                </p>
                <ul className="mt-5 space-y-2 text-xs text-[#475E7A]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#2563EB] shrink-0" />
                    <span>Salaried income up to ₹12,75,000 effectively nil tax</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#2563EB] shrink-0" />
                    <span>Old Regime slabs supported across all three age categories</span>
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={onEnterDemo}
                  className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#0A1628] px-5 py-3 text-sm font-semibold text-white hover:bg-[#162C4E] transition-colors cursor-pointer"
                >
                  <span>Open Tax Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="lg:col-span-7">
                <div className="fintech-card overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#EEF4FB] text-xs font-semibold text-[#0A1628]">
                      <tr>
                        <th className="px-6 py-4">Taxable Income Slab</th>
                        <th className="px-6 py-4 text-right">Tax Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF3F9]">
                      {NEW_SLABS.map((row) => (
                        <tr key={row.range} className="hover:bg-[#FAFBFD] transition-colors">
                          <td className="px-6 py-3.5 font-medium text-[#0A1628] tabular-nums">
                            {row.range}
                          </td>
                          <td className="px-6 py-3.5 text-right font-mono font-semibold text-[#2563EB] tabular-nums">
                            {row.rate}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#060F1F] text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <BrandLogo inverted subtitle="AI-Powered Tax Planning & Optimisation" />
            <p className="mt-3 max-w-md text-xs leading-relaxed text-[#94ABC9]">
              College capstone project for Indian income tax planning (FY 2025-26 / AY 2026-27).
              Educational estimates only — consult a qualified Chartered Accountant before filing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#BDD0E8]">
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth("register")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Register
            </button>
            <button
              type="button"
              onClick={onEnterDemo}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Dashboard
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
