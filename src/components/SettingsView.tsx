import React, { useEffect, useState } from "react";
import { RotateCcw, Trash2, Server, Database } from "lucide-react";
import { useTax } from "../context/TaxContext";
import { AgeCategory, EmploymentType } from "../types/tax";
import { RevealBlock } from "./MotionPrimitives";

export const SettingsView: React.FC = () => {
  const { profile, updateProfile, loadDemo, clearAll } = useTax();
  const [fy, setFy] = useState(profile.financialYear);
  const [age, setAge] = useState<AgeCategory>(profile.ageCategory);
  const [employment, setEmployment] = useState<EmploymentType>(profile.employmentType);

  useEffect(() => {
    setFy(profile.financialYear);
    setAge(profile.ageCategory);
    setEmployment(profile.employmentType);
  }, [profile]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    void updateProfile({
      ...profile,
      financialYear: fy,
      ageCategory: age,
      employmentType: employment,
    }).catch(() => {});
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <RevealBlock delayMs={0}>
      <form onSubmit={handleSave} className="fintech-card p-6 space-y-5">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0A1628]">Tax Planning Settings</h1>
          <p className="mt-1 text-sm text-[#5B6E87]">
            Configure default calculation rules and assessment preferences for your workspace.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3 pt-2">
          <div>
            <label htmlFor="set-fy" className="block text-xs font-semibold text-[#0A1628]">
              Financial Year
            </label>
            <select
              id="set-fy"
              value={fy}
              onChange={(e) => setFy(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBDCEE] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0A1628] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            >
              <option value="2025-26">FY 2025-26 (AY 2026-27)</option>
              <option value="2024-25">FY 2024-25 (AY 2025-26)</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-age" className="block text-xs font-semibold text-[#0A1628]">
              Taxpayer Age Bracket
            </label>
            <select
              id="set-age"
              value={age}
              onChange={(e) => setAge(e.target.value as AgeCategory)}
              className="mt-1.5 w-full rounded-xl border border-[#CBDCEE] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0A1628] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            >
              <option value="under60">Below 60 years</option>
              <option value="senior60to79">Senior Citizen (60–79 yrs)</option>
              <option value="superSenior80Plus">Super Senior (80+ yrs)</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-emp" className="block text-xs font-semibold text-[#0A1628]">
              Employment Category
            </label>
            <select
              id="set-emp"
              value={employment}
              onChange={(e) => setEmployment(e.target.value as EmploymentType)}
              className="mt-1.5 w-full rounded-xl border border-[#CBDCEE] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0A1628] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            >
              <option value="salaried">Salaried Employee</option>
              <option value="self_employed">Self-Employed / Freelancer</option>
              <option value="business">Business Owner</option>
              <option value="retired">Retired / Pensioner</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#EEF3F9] pt-4">
          <button
            type="submit"
            className="btn-motion rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-[#1D4ED8] cursor-pointer"
          >
            Save Preferences
          </button>
        </div>
      </form>
      </RevealBlock>

      <RevealBlock delayMs={80}>
      <section className="fintech-card fintech-card-hover p-6">
        <h2 className="font-display text-base font-bold text-[#0A1628]">Workspace Data</h2>
        <p className="mt-1 text-xs text-[#5B6E87]">
          Switch between editable sample demonstration figures and a clean zeroed workspace.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void loadDemo().catch(() => {})}
            className="inline-flex items-center gap-2 rounded-xl border border-[#CBDCEE] bg-white px-4 py-2.5 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Load Sample Demo Data</span>
          </button>
          <button
            type="button"
            onClick={() => void clearAll().catch(() => {})}
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear All Income & Deductions</span>
          </button>
        </div>
      </section>
      </RevealBlock>

      <RevealBlock delayMs={140}>
      <section className="fintech-card p-6">
        <h2 className="font-display text-base font-bold text-[#0A1628]">
          Backend Integration Architecture
        </h2>
        <p className="mt-1 text-xs text-[#5B6E87]">
          Centralised API client ready to connect directly to a Python Flask + SQLite + Gemini
          backend by setting VITE_API_BASE_URL.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E2EBF5] bg-[#FAFBFD] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0A1628]">
              <Server className="h-4 w-4 text-[#2563EB]" />
              <span>REST API Endpoints (8 Route Modules)</span>
            </div>
            <ul className="mt-2.5 space-y-1 font-mono text-[11px] text-[#475E7A]">
              <li>GET  /api/health</li>
              <li>POST /api/auth/register · login · refresh · logout</li>
              <li>GET/PUT /api/profile · POST /api/auth/change-password</li>
              <li>GET/PUT/DELETE /api/income · /api/deductions</li>
              <li>POST /api/tax/calculate · /api/calculations</li>
              <li>GET/POST/PATCH/DELETE /api/recommendations</li>
              <li>GET/POST/DELETE /api/advisor/threads · POST /api/advisor/chat</li>
              <li>GET /api/reports · POST /api/reports/export-pdf</li>
            </ul>
          </div>
          <div className="rounded-xl border border-[#E2EBF5] bg-[#FAFBFD] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0A1628]">
              <Database className="h-4 w-4 text-[#2563EB]" />
              <span>SQLite Schema Tables (10 Tables)</span>
            </div>
            <ul className="mt-2.5 space-y-1 font-mono text-[11px] text-[#475E7A]">
              <li>users · user_profiles</li>
              <li>income_entries (incl. 111A, 112A, 112, 115BB, 115BBH)</li>
              <li>deduction_entries (incl. section_80ccd2)</li>
              <li>saved_calculations · ai_recommendations</li>
              <li>advisor_threads · advisor_messages</li>
              <li>token_blocklist · report_exports</li>
            </ul>
          </div>
        </div>
      </section>
      </RevealBlock>
    </div>
  );
};
