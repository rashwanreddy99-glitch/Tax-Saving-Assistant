import React, { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Wallet,
  ReceiptText,
  Calculator,
  Scale,
  MessageSquareText,
  FileBarChart2,
  UserCircle,
  Settings,
  Menu,
  X,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  Plus,
} from "lucide-react";
import { PageId, TaxCalculationResult, UserProfile } from "../types/tax";
import { BrandLogo } from "./BrandLogo";
import { formatINR } from "../utils/format";
import defaultAvatar from "../assets/images/avatar_taxpayer_profile_1797844634275.jpg";

interface AppShellProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onGoLanding: () => void;
  onLogout: () => void;
  profile: UserProfile;
  result: TaxCalculationResult | null;
  isCalculating: boolean;
  children: React.ReactNode;
}

const PRIMARY_NAV: Array<{
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "income", label: "Income Details", icon: Wallet },
  { id: "deductions", label: "Deductions", icon: ReceiptText },
  { id: "calculator", label: "Tax Calculator", icon: Calculator },
  { id: "comparison", label: "Regime Comparison", icon: Scale },
  { id: "advisor", label: "AI Tax Advisor", icon: MessageSquareText },
  { id: "reports", label: "Reports", icon: FileBarChart2 },
];

const ACCOUNT_NAV: Array<{
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "profile", label: "My Profile", icon: UserCircle },
  { id: "settings", label: "Settings", icon: Settings },
];

const PAGE_LABELS: Record<PageId, string> = {
  landing: "Overview",
  dashboard: "Dashboard",
  income: "Income Details",
  deductions: "Deductions",
  calculator: "Tax Calculator",
  comparison: "Regime Comparison",
  advisor: "AI Tax Advisor",
  reports: "Reports",
  profile: "My Profile",
  settings: "Settings",
};

export const AppShell: React.FC<AppShellProps> = ({
  activePage,
  onNavigate,
  onGoLanding,
  onLogout,
  profile,
  result,
  isCalculating,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Real data-driven planning alerts (no fake telemetry)
  const insights: Array<{ title: string; detail: string; page: PageId }> = [];
  if (result) {
    if (result.recommendation.taxDifference > 0) {
      const winner = result.recommendation.recommendedRegime === "old" ? "Old Regime" : "New Regime";
      insights.push({
        title: `${winner} saves ${formatINR(result.recommendation.taxDifference)}`,
        detail: `Based on your current income and deductions for FY ${result.financialYear}.`,
        page: "comparison",
      });
    }
    if (result.recommendation.optimizationHeadroom.unused80C > 0) {
      insights.push({
        title: `${formatINR(result.recommendation.optimizationHeadroom.unused80C)} left under 80C`,
        detail: "Additional PPF, ELSS, or EPF contributions may help under Old Regime.",
        page: "deductions",
      });
    }
    if (result.recommendation.optimizationHeadroom.unused80CCD1B > 0) {
      insights.push({
        title: `${formatINR(result.recommendation.optimizationHeadroom.unused80CCD1B)} NPS headroom`,
        detail: "Voluntary Tier-1 NPS contributions qualify u/s 80CCD(1B) in Old Regime.",
        page: "deductions",
      });
    }
  }

  const handleNav = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
    setNotifOpen(false);
  };

  const renderNavItem = (
    item: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> },
    isCollapsed: boolean
  ) => {
    const Icon = item.icon;
    const active = activePage === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNav(item.id)}
        title={isCollapsed ? item.label : undefined}
        aria-current={active ? "page" : undefined}
        className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer active:scale-[0.985] ${
          isCollapsed ? "justify-center px-2" : ""
        } ${
          active
            ? "bg-[#2563EB] text-white shadow-sm shadow-blue-600/35"
            : "text-[#A7BCD6] hover:bg-white/[0.08] hover:text-white"
        }`}
      >
        {active && !isCollapsed && (
          <span
            aria-hidden="true"
            className="animate-active-indicator absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#93C5FD]"
          />
        )}
        <Icon
          className={`h-[18px] w-[18px] shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            active
              ? "text-white scale-105"
              : "text-[#7A94B5] group-hover:text-white group-hover:translate-x-0.5 group-hover:scale-105"
          }`}
        />
        {!isCollapsed && (
          <span className="truncate transition-transform duration-200 group-hover:translate-x-0.5">
            {item.label}
          </span>
        )}
      </button>
    );
  };

  const sidebarContent = (isCollapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-[#0A1628] text-white border-r border-[#162844]">
      {/* Logo Row */}
      <div
        className={`flex items-center border-b border-white/[0.08] py-4.5 ${
          isCollapsed ? "justify-center px-2" : "justify-between px-4.5"
        }`}
      >
        <button
          type="button"
          onClick={onGoLanding}
          className="text-left cursor-pointer"
          aria-label="Go to home page"
        >
          <BrandLogo compact inverted iconOnly={isCollapsed} />
        </button>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation drawer"
            className="rounded-lg p-1.5 text-[#A7BCD6] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Main Nav */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
        aria-label="Workspace navigation"
      >
        {!isCollapsed && (
          <p className="px-3 pb-1.5 text-[10px] font-semibold tracking-wider text-[#6D86A8]">
            Workspace
          </p>
        )}
        {PRIMARY_NAV.map((item) => renderNavItem(item, isCollapsed))}

        <div className="my-4 border-t border-white/[0.08]" />

        {!isCollapsed && (
          <p className="px-3 pb-1.5 text-[10px] font-semibold tracking-wider text-[#6D86A8]">
            Account
          </p>
        )}
        {ACCOUNT_NAV.map((item) => renderNavItem(item, isCollapsed))}
      </nav>

      {/* Bottom Profile + Collapse Control */}
      <div className="border-t border-white/[0.08] p-3 space-y-2">
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#94ABC9] hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer ${
              isCollapsed ? "justify-center px-2" : ""
            }`}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onLogout}
          title={isCollapsed ? "Sign out" : undefined}
          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#94ABC9] hover:bg-red-500/15 hover:text-red-300 transition-colors cursor-pointer ${
            isCollapsed ? "justify-center px-2" : ""
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F8FC] text-[#0A1628]">
      {/* Fixed Desktop Sidebar */}
      <aside
        className={`hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:block transition-[width] duration-200 ease-out ${
          collapsed ? "lg:w-[76px]" : "lg:w-[264px]"
        }`}
      >
        {sidebarContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-[#060F1F]/55 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="animate-drawer-in relative z-50 w-[272px] max-w-[85vw] shadow-2xl shadow-[#060F1F]/40">
            {sidebarContent(false, true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ease-out ${
          collapsed ? "lg:pl-[76px]" : "lg:pl-[264px]"
        }`}
      >
        {/* Crisp Elevated Top Bar */}
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#E2EBF5] bg-white/95 px-4 py-3 backdrop-blur-md sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-[#475E7A] hover:bg-[#EFF4FB] hover:text-[#0A1628] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-[17px] font-bold tracking-tight text-[#0A1628]">
                {PAGE_LABELS[activePage]}
              </p>
              <p className="truncate text-xs text-[#5B6E87]">
                FY {profile.financialYear} · AY{" "}
                {profile.financialYear === "2025-26" ? "2026-27" : "2025-26"}
                {profile.isDemoData ? " · Sample demo data" : ""}
                {isCalculating ? " · Recalculating…" : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Notification Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Tax planning notifications"
                className="btn-motion relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2EBF5] bg-white text-[#475E7A] hover:border-[#C5D8EE] hover:bg-[#F5F8FC] hover:text-[#0A1628] cursor-pointer"
              >
                <Bell className="h-4 w-4 transition-transform duration-200 hover:rotate-12" />
                {insights.length > 0 && (
                  <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#2563EB] ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="animate-dropdown-in absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#DCE7F4] bg-white shadow-xl shadow-[#0A1628]/12 z-30">
                  <div className="border-b border-[#EEF3F9] px-4 py-3">
                    <p className="text-xs font-semibold text-[#0A1628]">Tax Planning Insights</p>
                  </div>
                  {insights.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-[#5B6E87]">
                      Enter income details to see personalised regime and deduction notices.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EEF3F9]">
                      {insights.map((item) => (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => handleNav(item.page)}
                          className="block w-full px-4 py-3 text-left hover:bg-[#F5F8FC] transition-colors cursor-pointer"
                        >
                          <p className="text-xs font-semibold text-[#0A1628]">{item.title}</p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#5B6E87]">
                            {item.detail}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quick Action Button */}
            <button
              type="button"
              onClick={() => handleNav("calculator")}
              className="btn-motion hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-[#1D4ED8] hover:shadow-md hover:shadow-blue-600/25 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Calculate Tax</span>
            </button>

            {/* User Avatar */}
            <button
              type="button"
              onClick={() => handleNav("profile")}
              aria-label="Open profile"
              className="btn-motion flex items-center gap-2 rounded-xl border border-transparent p-0.5 pr-1 hover:bg-[#F5F8FC] cursor-pointer"
            >
              <img
                src={profile.avatarUrl || defaultAvatar}
                alt={profile.fullName}
                referrerPolicy="no-referrer"
                className="h-8.5 w-8.5 rounded-full object-cover border border-[#D4E2F1] transition-transform duration-200 hover:scale-105"
              />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-7 sm:py-8">
          <div key={activePage} className="animate-page-enter mx-auto max-w-[1260px]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
