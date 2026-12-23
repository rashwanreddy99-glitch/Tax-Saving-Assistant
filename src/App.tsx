import React from "react";
import { Loader2 } from "lucide-react";
import { TaxProvider, useTax } from "./context/TaxContext";
import { LandingPage } from "./components/LandingPage";
import { AuthModal } from "./components/AuthModal";
import { AppShell } from "./components/AppShell";
import { DashboardView } from "./components/DashboardView";
import { IncomeDetailsView } from "./components/IncomeDetailsView";
import { DeductionsView } from "./components/DeductionsView";
import { TaxCalculatorView } from "./components/TaxCalculatorView";
import { RegimeComparisonView } from "./components/RegimeComparisonView";
import { AIAdvisorView } from "./components/AIAdvisorView";
import { ReportsView } from "./components/ReportsView";
import { UserProfileView } from "./components/UserProfileView";
import { SettingsView } from "./components/SettingsView";
import { ToastContainer } from "./components/Toast";
import { IS_EXTERNAL_FLASK_API } from "./services/api";

const AppContent: React.FC = () => {
  const {
    activePage,
    setActivePage,
    authModal,
    setAuthModal,
    isAuthenticated,
    isBootstrapping,
    profile,
    taxResult,
    isCalculating,
    toasts,
    dismissToast,
    enterDemo,
    handleAuthSuccess,
    logout,
  } = useTax();

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F8FC] text-[#0A1628]">
        <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" />
        <p className="mt-3 text-sm font-medium text-[#5B6E87]">
          Restoring your secure tax workspace…
        </p>
      </div>
    );
  }

  const showLanding =
    activePage === "landing" || (IS_EXTERNAL_FLASK_API && !isAuthenticated);

  return (
    <>
      {showLanding ? (
        <>
          <LandingPage onOpenAuth={setAuthModal} onEnterDemo={enterDemo} />
          {authModal && (
            <AuthModal
              mode={authModal}
              onClose={() => setAuthModal(null)}
              onSwitchMode={setAuthModal}
              onSuccess={handleAuthSuccess}
            />
          )}
        </>
      ) : (
        <AppShell
          activePage={activePage}
          onNavigate={setActivePage}
          onGoLanding={() => setActivePage("landing")}
          onLogout={() => void logout()}
          profile={profile}
          result={taxResult}
          isCalculating={isCalculating}
        >
          {activePage === "dashboard" && <DashboardView />}
          {activePage === "income" && <IncomeDetailsView />}
          {activePage === "deductions" && <DeductionsView />}
          {activePage === "calculator" && <TaxCalculatorView />}
          {activePage === "comparison" && <RegimeComparisonView />}
          {activePage === "advisor" && <AIAdvisorView />}
          {activePage === "reports" && <ReportsView />}
          {activePage === "profile" && <UserProfileView />}
          {activePage === "settings" && <SettingsView />}
        </AppShell>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};

export default function App() {
  return (
    <TaxProvider>
      <AppContent />
    </TaxProvider>
  );
}
