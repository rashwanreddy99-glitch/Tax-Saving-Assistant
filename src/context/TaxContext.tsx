import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  AgeCategory,
  AIRecommendation,
  AdvisorMessage,
  AdvisorThread,
  DeductionDetails,
  IncomeDetails,
  PageId,
  ReportExportRecord,
  SavedCalculation,
  TaxCalculationResult,
  UserProfile,
} from "../types/tax";
import {
  DEMO_DEDUCTIONS,
  DEMO_INCOME,
  DEMO_PROFILE,
  EMPTY_DEDUCTIONS,
  EMPTY_INCOME,
  STORAGE_KEYS,
} from "../data/demoData";
import {
  calculateTaxApi,
  clearAuthTokens,
  createAdvisorThreadApi,
  deleteAdvisorThreadApi,
  deleteCalculationFromBackendApi,
  deleteRecommendationApi,
  exportTaxReportPdfApi,
  getDeductionsApi,
  getIncomeApi,
  getMeApi,
  getProfileApi,
  hasStoredSession,
  IS_EXTERNAL_FLASK_API,
  listAdvisorThreadsApi,
  listCalculationsApi,
  listRecommendationsApi,
  listReportsApi,
  logoutApi,
  renameAdvisorThreadApi,
  resetDeductionsApi,
  resetIncomeApi,
  saveCalculationToBackendApi,
  saveDeductionsApi,
  saveIncomeApi,
  saveProfileToBackendApi,
  setAuthExpiredHandler,
  updateRecommendationApi,
} from "../services/api";
import { ToastItem } from "../components/Toast";

const THREADS_KEY = "tsa_advisor_threads_v2";

const EMPTY_PROFILE: UserProfile = {
  fullName: "",
  email: "",
  phone: "",
  username: "",
  dateOfBirth: "",
  gender: "",
  address: "",
  bio: "",
  avatarUrl: "",
  panMasked: "",
  city: "",
  ageCategory: "under60",
  employmentType: "salaried",
  financialYear: "2025-26",
  isDemoData: false,
  passwordUpdatedAt: null,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function makeThread(title = "New Tax Consultation"): AdvisorThread {
  const now = new Date().toISOString();
  return {
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function hasAnyIncome(income: IncomeDetails): boolean {
  return (
    income.salary > 0 ||
    income.houseProperty !== 0 ||
    income.business > 0 ||
    income.capitalGains > 0 ||
    income.interestIncome > 0 ||
    income.otherIncome > 0 ||
    (income.stcg111A ?? 0) > 0 ||
    (income.ltcg112A ?? 0) > 0 ||
    (income.ltcg112 ?? 0) > 0 ||
    (income.lottery115BB ?? 0) > 0 ||
    (income.vda115BBH ?? 0) > 0
  );
}

function normalizeIncome(raw?: Partial<IncomeDetails> | null): IncomeDetails {
  return {
    ...EMPTY_INCOME,
    ...(raw ?? {}),
  };
}

function normalizeDeductions(raw?: Partial<DeductionDetails> | null): DeductionDetails {
  return {
    ...EMPTY_DEDUCTIONS,
    ...(raw ?? {}),
  };
}

interface TaxContextValue {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  authModal: "login" | "register" | null;
  setAuthModal: (mode: "login" | "register" | null) => void;

  isAuthenticated: boolean;
  isBootstrapping: boolean;
  dataError: string | null;

  profile: UserProfile;
  income: IncomeDetails;
  deductions: DeductionDetails;
  savedCalculations: SavedCalculation[];
  recommendations: AIRecommendation[];
  reportExports: ReportExportRecord[];

  threads: AdvisorThread[];
  activeThreadId: string;
  setActiveThreadId: (id: string) => void;

  taxResult: TaxCalculationResult | null;
  isCalculating: boolean;
  calcError: string | null;
  hasUnsavedCalcChanges: boolean;

  toasts: ToastItem[];
  pushToast: (message: string, tone?: ToastItem["tone"]) => void;
  dismissToast: (id: string) => void;

  refreshWorkspaceData: (fyOverride?: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshThreads: () => Promise<void>;
  refreshRecommendations: () => Promise<void>;
  refreshReports: () => Promise<void>;

  saveIncome: (next: IncomeDetails) => Promise<void>;
  resetIncome: () => Promise<void>;
  saveDeductions: (next: DeductionDetails) => Promise<void>;
  resetDeductions: () => Promise<void>;
  updateIncomeDraftLive: (next: IncomeDetails) => void;
  updateDeductionsDraftLive: (next: DeductionDetails) => void;
  updateAgeCategory: (next: AgeCategory) => void;
  updateProfile: (next: UserProfile) => Promise<void>;

  runTaxCalculation: (opts?: {
    incomeOverride?: IncomeDetails;
    deductionsOverride?: DeductionDetails;
    ageOverride?: AgeCategory;
    fyOverride?: string;
    silent?: boolean;
  }) => Promise<void>;

  saveSnapshot: (label: string) => Promise<void>;
  loadSnapshot: (calc: SavedCalculation) => void;
  deleteSnapshot: (id: string) => Promise<void>;
  toggleRecommendationApplied: (id: string, isApplied: boolean) => Promise<void>;
  deleteRecommendation: (id: string) => Promise<void>;
  exportReportPdf: (targetResult?: TaxCalculationResult, calculationId?: string | null) => Promise<void>;

  createThread: () => Promise<void>;
  renameThread: (id: string, title: string) => Promise<void>;
  deleteThread: (id: string) => Promise<void>;
  updateThreadMessages: (threadId: string, messages: AdvisorMessage[], firstTitle?: string) => void;
  syncServerThreadId: (localThreadId: string, serverThreadId: string) => void;

  loadDemo: () => Promise<void>;
  clearAll: () => Promise<void>;
  enterDemo: () => void;
  handleAuthSuccess: (payload: {
    fullName?: string;
    email: string;
    loadDemo: boolean;
    user?: UserProfile;
    isNewRegistration?: boolean;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const TaxContext = createContext<TaxContextValue | null>(null);

export const TaxProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    IS_EXTERNAL_FLASK_API
      ? hasStoredSession()
      : readStorage<boolean>(STORAGE_KEYS.authenticated, false)
  );
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(
    () => IS_EXTERNAL_FLASK_API && hasStoredSession()
  );
  const [dataError, setDataError] = useState<string | null>(null);

  const [activePage, setActivePageState] = useState<PageId>(() => {
    if (IS_EXTERNAL_FLASK_API) {
      return hasStoredSession() ? "dashboard" : "landing";
    }
    return readStorage<boolean>(STORAGE_KEYS.authenticated, false) ? "dashboard" : "landing";
  });
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);

  const [profile, setProfile] = useState<UserProfile>(() =>
    IS_EXTERNAL_FLASK_API
      ? EMPTY_PROFILE
      : readStorage<UserProfile>(STORAGE_KEYS.profile, DEMO_PROFILE)
  );
  const [income, setIncome] = useState<IncomeDetails>(() =>
    IS_EXTERNAL_FLASK_API
      ? EMPTY_INCOME
      : normalizeIncome(readStorage<IncomeDetails>(STORAGE_KEYS.income, DEMO_INCOME))
  );
  const [deductions, setDeductions] = useState<DeductionDetails>(() =>
    IS_EXTERNAL_FLASK_API
      ? EMPTY_DEDUCTIONS
      : normalizeDeductions(readStorage<DeductionDetails>(STORAGE_KEYS.deductions, DEMO_DEDUCTIONS))
  );
  const [savedCalculations, setSavedCalculations] = useState<SavedCalculation[]>(() =>
    IS_EXTERNAL_FLASK_API ? [] : readStorage<SavedCalculation[]>(STORAGE_KEYS.savedCalculations, [])
  );
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [reportExports, setReportExports] = useState<ReportExportRecord[]>([]);

  const [threads, setThreads] = useState<AdvisorThread[]>(() => {
    if (IS_EXTERNAL_FLASK_API) return [];
    const saved = readStorage<AdvisorThread[]>(THREADS_KEY, []);
    if (saved.length > 0) return saved;
    const legacy = readStorage<AdvisorMessage[]>(STORAGE_KEYS.advisorMessages, []);
    const initial = makeThread(legacy.length > 0 ? "Previous Consultation" : "FY 2025-26 Planning");
    initial.messages = legacy;
    return [initial];
  });
  const [activeThreadId, setActiveThreadId] = useState<string>(() =>
    IS_EXTERNAL_FLASK_API ? "" : threads[0]?.id ?? ""
  );

  const [taxResult, setTaxResult] = useState<TaxCalculationResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [hasUnsavedCalcChanges, setHasUnsavedCalcChanges] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((message: string, tone: ToastItem["tone"] = "success") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setActivePage = useCallback(
    (page: PageId) => {
      if (IS_EXTERNAL_FLASK_API && page !== "landing" && !isAuthenticated) {
        setActivePageState("landing");
        setAuthModal("login");
        pushToast("Please sign in to access this page.", "info");
        return;
      }
      setActivePageState(page);
    },
    [isAuthenticated, pushToast]
  );

  const resetClientState = useCallback(() => {
    setProfile(EMPTY_PROFILE);
    setIncome(EMPTY_INCOME);
    setDeductions(EMPTY_DEDUCTIONS);
    setSavedCalculations([]);
    setRecommendations([]);
    setReportExports([]);
    setThreads([]);
    setActiveThreadId("");
    setTaxResult(null);
    setCalcError(null);
    setDataError(null);
    setHasUnsavedCalcChanges(false);
  }, []);

  // Wire global JWT expiration handler
  useEffect(() => {
    if (!IS_EXTERNAL_FLASK_API) return;
    setAuthExpiredHandler(() => {
      clearAuthTokens();
      setIsAuthenticated(false);
      resetClientState();
      setActivePageState("landing");
      setAuthModal("login");
      pushToast("Your session has expired. Please sign in again.", "error");
    });
    return () => setAuthExpiredHandler(null);
  }, [pushToast, resetClientState]);

  // Persist local preview state only when not running against Flask SQLite
  useEffect(() => {
    if (IS_EXTERNAL_FLASK_API) return;
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
      localStorage.setItem(STORAGE_KEYS.income, JSON.stringify(income));
      localStorage.setItem(STORAGE_KEYS.deductions, JSON.stringify(deductions));
      localStorage.setItem(STORAGE_KEYS.savedCalculations, JSON.stringify(savedCalculations));
      localStorage.setItem(THREADS_KEY, JSON.stringify(threads));
    } catch {
      // ignore quota errors
    }
  }, [profile, income, deductions, savedCalculations, threads]);

  const runTaxCalculation = useCallback(
    async (opts?: {
      incomeOverride?: IncomeDetails;
      deductionsOverride?: DeductionDetails;
      ageOverride?: AgeCategory;
      fyOverride?: string;
      silent?: boolean;
    }) => {
      const targetIncome = opts?.incomeOverride ?? income;
      const targetDeductions = opts?.deductionsOverride ?? deductions;
      const targetAge = opts?.ageOverride ?? profile.ageCategory;
      const targetFy = opts?.fyOverride ?? profile.financialYear;

      if (!hasAnyIncome(targetIncome)) {
        setTaxResult(null);
        setCalcError(null);
        setHasUnsavedCalcChanges(false);
        return;
      }

      setIsCalculating(true);
      setCalcError(null);
      try {
        const result = await calculateTaxApi({
          financialYear: targetFy,
          ageCategory: targetAge,
          income: targetIncome,
          deductions: targetDeductions,
        });
        setTaxResult(result);
        setHasUnsavedCalcChanges(false);
        if (!opts?.silent) {
          pushToast("Verified tax calculation updated from backend engine.");
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Unable to calculate tax from the backend service.";
        setCalcError(message);
        setTaxResult(null);
        if (!opts?.silent) {
          pushToast(message, "error");
        }
      } finally {
        setIsCalculating(false);
      }
    },
    [income, deductions, profile.ageCategory, profile.financialYear, pushToast]
  );

  const refreshProfile = useCallback(async () => {
    if (!IS_EXTERNAL_FLASK_API || !hasStoredSession()) return;
    const loaded = await getProfileApi();
    setProfile(loaded);
  }, []);

  const refreshThreads = useCallback(async () => {
    if (!IS_EXTERNAL_FLASK_API || !hasStoredSession()) return;
    const loaded = await listAdvisorThreadsApi();
    setThreads(loaded);
    setActiveThreadId((curr) => (curr && loaded.some((t) => t.id === curr) ? curr : loaded[0]?.id ?? ""));
  }, []);

  const refreshRecommendations = useCallback(async () => {
    if (!IS_EXTERNAL_FLASK_API || !hasStoredSession()) return;
    const loaded = await listRecommendationsApi();
    setRecommendations(loaded);
  }, []);

  const refreshReports = useCallback(async () => {
    if (!IS_EXTERNAL_FLASK_API || !hasStoredSession()) return;
    const loaded = await listReportsApi();
    setReportExports(loaded);
  }, []);

  const refreshWorkspaceData = useCallback(
    async (fyOverride?: string) => {
      if (!IS_EXTERNAL_FLASK_API || !hasStoredSession()) return;
      setDataError(null);
      try {
        const userProf = await getProfileApi();
        const targetFy = fyOverride ?? (userProf.financialYear || "2025-26");

        const [incRes, dedRes, calcsRes, recsRes, threadsRes, reportsRes] = await Promise.all([
          getIncomeApi(targetFy),
          getDeductionsApi(targetFy),
          listCalculationsApi(),
          listRecommendationsApi(),
          listAdvisorThreadsApi(),
          listReportsApi(),
        ]);

        const normInc = normalizeIncome(incRes.income);
        const normDed = normalizeDeductions(dedRes.deductions);

        setProfile(userProf);
        setIncome(normInc);
        setDeductions(normDed);
        setSavedCalculations(calcsRes);
        setRecommendations(recsRes);
        setThreads(threadsRes);
        setActiveThreadId((curr) =>
          curr && threadsRes.some((t) => t.id === curr) ? curr : threadsRes[0]?.id ?? ""
        );
        setReportExports(reportsRes);

        if (hasAnyIncome(normInc)) {
          await runTaxCalculation({
            incomeOverride: normInc,
            deductionsOverride: normDed,
            ageOverride: userProf.ageCategory,
            fyOverride: targetFy,
            silent: true,
          });
        } else {
          setTaxResult(null);
          setCalcError(null);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to load account data from the Flask backend.";
        setDataError(message);
        throw err;
      }
    },
    [runTaxCalculation]
  );

  // Bootstrap session on page load / refresh
  useEffect(() => {
    if (IS_EXTERNAL_FLASK_API) {
      if (!hasStoredSession()) {
        setIsBootstrapping(false);
        return;
      }
      let cancelled = false;
      (async () => {
        try {
          await getMeApi();
          if (cancelled) return;
          setIsAuthenticated(true);
          await refreshWorkspaceData();
        } catch (err) {
          if (cancelled) return;
          clearAuthTokens();
          setIsAuthenticated(false);
          resetClientState();
          setActivePageState("landing");
          const msg =
            err instanceof Error ? err.message : "Please sign in again to continue.";
          setDataError(msg);
        } finally {
          if (!cancelled) setIsBootstrapping(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    // Built-in Express preview mode: compute initial tax if income is present
    if (hasAnyIncome(income)) {
      void runTaxCalculation({ silent: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateIncomeDraftLive = useCallback(
    (next: IncomeDetails) => {
      setIncome(next);
      setHasUnsavedCalcChanges(true);
      if (profile.isDemoData) {
        setProfile((p) => ({ ...p, isDemoData: false }));
      }
    },
    [profile.isDemoData]
  );

  const updateDeductionsDraftLive = useCallback(
    (next: DeductionDetails) => {
      setDeductions(next);
      setHasUnsavedCalcChanges(true);
      if (profile.isDemoData) {
        setProfile((p) => ({ ...p, isDemoData: false }));
      }
    },
    [profile.isDemoData]
  );

  const saveIncome = useCallback(
    async (next: IncomeDetails) => {
      if (IS_EXTERNAL_FLASK_API) {
        try {
          const saved = await saveIncomeApi(profile.financialYear, next);
          const norm = normalizeIncome(saved.income);
          setIncome(norm);
          setProfile((p) => ({ ...p, isDemoData: false }));
          pushToast("Income details saved to SQLite.");
          await runTaxCalculation({ incomeOverride: norm, silent: true });
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Failed to save income details.";
          pushToast(message, "error");
          throw err;
        }
        return;
      }

      setIncome(next);
      setProfile((p) => ({ ...p, isDemoData: false }));
      pushToast("Income details saved.");
      await runTaxCalculation({ incomeOverride: next, silent: true });
    },
    [profile.financialYear, pushToast, runTaxCalculation]
  );

  const resetIncome = useCallback(async () => {
    if (IS_EXTERNAL_FLASK_API) {
      try {
        await resetIncomeApi(profile.financialYear);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to reset income details.";
        pushToast(message, "error");
        throw err;
      }
    }
    setIncome(EMPTY_INCOME);
    setProfile((p) => ({ ...p, isDemoData: false }));
    setTaxResult(null);
    setCalcError(null);
    setHasUnsavedCalcChanges(false);
    pushToast("Income fields reset to zero.", "info");
  }, [profile.financialYear, pushToast]);

  const saveDeductions = useCallback(
    async (next: DeductionDetails) => {
      if (IS_EXTERNAL_FLASK_API) {
        try {
          const saved = await saveDeductionsApi(profile.financialYear, next);
          const norm = normalizeDeductions(saved.deductions);
          setDeductions(norm);
          setProfile((p) => ({ ...p, isDemoData: false }));
          pushToast("Deductions saved to SQLite and synced with calculator.");
          await runTaxCalculation({ deductionsOverride: norm, silent: true });
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Failed to save deductions.";
          pushToast(message, "error");
          throw err;
        }
        return;
      }

      setDeductions(next);
      setProfile((p) => ({ ...p, isDemoData: false }));
      pushToast("Deductions saved and synced with calculator.");
      await runTaxCalculation({ deductionsOverride: next, silent: true });
    },
    [profile.financialYear, pushToast, runTaxCalculation]
  );

  const resetDeductions = useCallback(async () => {
    if (IS_EXTERNAL_FLASK_API) {
      try {
        await resetDeductionsApi(profile.financialYear);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to reset deductions.";
        pushToast(message, "error");
        throw err;
      }
    }
    setDeductions(EMPTY_DEDUCTIONS);
    setProfile((p) => ({ ...p, isDemoData: false }));
    pushToast("Deduction fields reset to zero.", "info");
    if (hasAnyIncome(income)) {
      await runTaxCalculation({ deductionsOverride: EMPTY_DEDUCTIONS, silent: true });
    }
  }, [income, profile.financialYear, pushToast, runTaxCalculation]);

  const updateAgeCategory = useCallback(
    (next: AgeCategory) => {
      setProfile((p) => ({ ...p, ageCategory: next }));
      if (hasAnyIncome(income)) {
        void runTaxCalculation({ ageOverride: next, silent: true });
      }
      pushToast("Age category updated.", "info");
    },
    [income, pushToast, runTaxCalculation]
  );

  const updateProfile = useCallback(
    async (next: UserProfile) => {
      const fyChanged = next.financialYear !== profile.financialYear;
      const ageChanged = next.ageCategory !== profile.ageCategory;

      if (IS_EXTERNAL_FLASK_API) {
        const saved = await saveProfileToBackendApi(next);
        setProfile(saved);
        pushToast("Profile saved to SQLite.");
        if (fyChanged) {
          await refreshWorkspaceData(saved.financialYear);
        } else if (ageChanged && hasAnyIncome(income)) {
          await runTaxCalculation({
            fyOverride: saved.financialYear,
            ageOverride: saved.ageCategory,
            silent: true,
          });
        }
        return;
      }

      setProfile(next);
      pushToast("Profile settings saved.");
      if ((fyChanged || ageChanged) && hasAnyIncome(income)) {
        await runTaxCalculation({
          fyOverride: next.financialYear,
          ageOverride: next.ageCategory,
          silent: true,
        });
      }
    },
    [profile.financialYear, profile.ageCategory, income, pushToast, runTaxCalculation, refreshWorkspaceData]
  );

  const saveSnapshot = useCallback(
    async (label: string) => {
      if (!taxResult) {
        pushToast("Run a verified tax calculation before saving a snapshot.", "error");
        return;
      }
      const entry: SavedCalculation = {
        id: `calc-${Date.now()}`,
        label,
        savedAt: new Date().toISOString(),
        result: taxResult,
      };
      if (IS_EXTERNAL_FLASK_API) {
        try {
          const saved = await saveCalculationToBackendApi(entry);
          setSavedCalculations((prev) => [saved, ...prev.filter((c) => c.id !== saved.id)].slice(0, 50));
          // Backend auto-generates AI recommendations for saved snapshots
          try {
            const recs = await listRecommendationsApi();
            setRecommendations(recs);
          } catch {
            // Do not fail snapshot confirmation if recommendations fetch lags
          }
          pushToast("Calculation snapshot saved to SQLite.");
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Failed to save calculation snapshot.";
          pushToast(message, "error");
          throw err;
        }
        return;
      }

      setSavedCalculations((prev) => [entry, ...prev].slice(0, 20));
      pushToast("Calculation snapshot saved to your history.");
    },
    [taxResult, pushToast]
  );

  const loadSnapshot = useCallback(
    (calc: SavedCalculation) => {
      setIncome(normalizeIncome(calc.result.income));
      setDeductions(normalizeDeductions(calc.result.deductions));
      setProfile((p) => ({
        ...p,
        ageCategory: calc.result.ageCategory,
        financialYear: calc.result.financialYear,
        isDemoData: false,
      }));
      setTaxResult(calc.result);
      setHasUnsavedCalcChanges(false);
      setActivePageState("calculator");
      pushToast(`Loaded snapshot: ${calc.label}`, "info");
    },
    [pushToast]
  );

  const deleteSnapshot = useCallback(
    async (id: string) => {
      if (IS_EXTERNAL_FLASK_API) {
        try {
          await deleteCalculationFromBackendApi(id);
          setSavedCalculations((prev) => prev.filter((c) => c.id !== id));
          pushToast("Snapshot removed from SQLite.", "info");
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Failed to delete snapshot from backend.";
          pushToast(message, "error");
          throw err;
        }
        return;
      }
      setSavedCalculations((prev) => prev.filter((c) => c.id !== id));
      pushToast("Snapshot removed.", "info");
    },
    [pushToast]
  );

  const toggleRecommendationApplied = useCallback(
    async (id: string, isApplied: boolean) => {
      if (!IS_EXTERNAL_FLASK_API) return;
      try {
        const updated = await updateRecommendationApi(id, { isApplied });
        setRecommendations((prev) => prev.map((r) => (r.id === id ? updated : r)));
        pushToast(isApplied ? "Recommendation marked as applied." : "Recommendation marked pending.", "info");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not update recommendation.";
        pushToast(msg, "error");
        throw err;
      }
    },
    [pushToast]
  );

  const deleteRecommendation = useCallback(
    async (id: string) => {
      if (!IS_EXTERNAL_FLASK_API) return;
      try {
        await deleteRecommendationApi(id);
        setRecommendations((prev) => prev.filter((r) => r.id !== id));
        pushToast("Recommendation removed.", "info");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not delete recommendation.";
        pushToast(msg, "error");
        throw err;
      }
    },
    [pushToast]
  );

  const exportReportPdf = useCallback(
    async (targetResult?: TaxCalculationResult, calculationId?: string | null) => {
      const payload = targetResult ?? taxResult;
      if (!payload) {
        pushToast("Calculate your tax first before exporting a PDF report.", "error");
        return;
      }
      try {
        await exportTaxReportPdfApi(profile, payload, calculationId);
        pushToast("PDF tax report downloaded.");
        if (IS_EXTERNAL_FLASK_API && hasStoredSession()) {
          try {
            const exports = await listReportsApi();
            setReportExports(exports);
          } catch {
            // Keep downloaded PDF success toast even if history reload lags
          }
        }
      } catch (err) {
        pushToast(err instanceof Error ? err.message : "Failed to export PDF report.", "error");
      }
    },
    [profile, taxResult, pushToast]
  );

  const createThread = useCallback(async () => {
    if (IS_EXTERNAL_FLASK_API) {
      try {
        const created = await createAdvisorThreadApi("New Tax Consultation");
        setThreads((prev) => [created, ...prev]);
        setActiveThreadId(created.id);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : "Failed to create conversation.", "error");
        throw err;
      }
      return;
    }
    const t = makeThread();
    setThreads((prev) => [t, ...prev]);
    setActiveThreadId(t.id);
  }, [pushToast]);

  const renameThread = useCallback(
    async (id: string, title: string) => {
      const cleaned = title.trim();
      if (!cleaned) return;
      if (IS_EXTERNAL_FLASK_API) {
        try {
          const updated = await renameAdvisorThreadApi(id, cleaned);
          setThreads((prev) => prev.map((t) => (t.id === id ? updated : t)));
          pushToast("Conversation renamed.");
        } catch (err) {
          pushToast(err instanceof Error ? err.message : "Failed to rename conversation.", "error");
          throw err;
        }
        return;
      }
      setThreads((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, title: cleaned, updatedAt: new Date().toISOString() } : t
        )
      );
    },
    [pushToast]
  );

  const deleteThread = useCallback(
    async (id: string) => {
      if (IS_EXTERNAL_FLASK_API) {
        try {
          await deleteAdvisorThreadApi(id);
          setThreads((prev) => {
            const next = prev.filter((t) => t.id !== id);
            if (activeThreadId === id) {
              setActiveThreadId(next[0]?.id ?? "");
            }
            return next;
          });
          pushToast("Conversation deleted.", "info");
        } catch (err) {
          pushToast(err instanceof Error ? err.message : "Failed to delete conversation.", "error");
          throw err;
        }
        return;
      }

      setThreads((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (next.length === 0) {
          const fresh = makeThread();
          setActiveThreadId(fresh.id);
          return [fresh];
        }
        if (activeThreadId === id) setActiveThreadId(next[0].id);
        return next;
      });
    },
    [activeThreadId, pushToast]
  );

  const updateThreadMessages = useCallback(
    (threadId: string, messages: AdvisorMessage[], firstTitle?: string) => {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? {
                ...t,
                title: firstTitle ?? t.title,
                messages,
                updatedAt: new Date().toISOString(),
              }
            : t
        )
      );
    },
    []
  );

  const syncServerThreadId = useCallback((localThreadId: string, serverThreadId: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === localThreadId ? { ...t, id: serverThreadId } : t))
    );
    setActiveThreadId((curr) => (curr === localThreadId ? serverThreadId : curr));
  }, []);

  const loadDemo = useCallback(async () => {
    if (IS_EXTERNAL_FLASK_API) {
      try {
        const nextProfile = { ...profile, ageCategory: "under60" as AgeCategory, isDemoData: true };
        await saveProfileToBackendApi(nextProfile);
        await Promise.all([
          saveIncomeApi(profile.financialYear, DEMO_INCOME),
          saveDeductionsApi(profile.financialYear, DEMO_DEDUCTIONS),
        ]);
        setProfile(nextProfile);
        setIncome(DEMO_INCOME);
        setDeductions(DEMO_DEDUCTIONS);
        await runTaxCalculation({
          incomeOverride: DEMO_INCOME,
          deductionsOverride: DEMO_DEDUCTIONS,
          ageOverride: "under60",
          silent: true,
        });
        pushToast("Loaded editable FY 2025-26 sample figures.", "info");
      } catch (err) {
        pushToast(err instanceof Error ? err.message : "Failed to load sample data.", "error");
      }
      return;
    }

    setIncome(DEMO_INCOME);
    setDeductions(DEMO_DEDUCTIONS);
    setProfile((p) => ({ ...p, ageCategory: "under60", isDemoData: true }));
    pushToast("Loaded editable FY 2025-26 sample figures.", "info");
    await runTaxCalculation({
      incomeOverride: DEMO_INCOME,
      deductionsOverride: DEMO_DEDUCTIONS,
      ageOverride: "under60",
      silent: true,
    });
  }, [profile, pushToast, runTaxCalculation]);

  const clearAll = useCallback(async () => {
    if (IS_EXTERNAL_FLASK_API) {
      try {
        await Promise.all([
          resetIncomeApi(profile.financialYear),
          resetDeductionsApi(profile.financialYear),
        ]);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : "Failed to clear saved figures.", "error");
        return;
      }
    }
    setIncome(EMPTY_INCOME);
    setDeductions(EMPTY_DEDUCTIONS);
    setProfile((p) => ({ ...p, isDemoData: false }));
    setTaxResult(null);
    setCalcError(null);
    setHasUnsavedCalcChanges(false);
    pushToast("Cleared all income, deductions, and calculation results.", "info");
  }, [profile.financialYear, pushToast]);

  const enterDemo = useCallback(() => {
    if (IS_EXTERNAL_FLASK_API) {
      if (isAuthenticated) {
        setActivePageState("dashboard");
      } else {
        setAuthModal("login");
      }
      return;
    }
    localStorage.setItem(STORAGE_KEYS.authenticated, JSON.stringify(true));
    setIsAuthenticated(true);
    setActivePageState("dashboard");
  }, [isAuthenticated]);

  const handleAuthSuccess = useCallback(
    async (payload: {
      fullName?: string;
      email: string;
      loadDemo: boolean;
      user?: UserProfile;
      isNewRegistration?: boolean;
    }) => {
      if (IS_EXTERNAL_FLASK_API) {
        setIsAuthenticated(true);
        if (payload.user) {
          setProfile(payload.user);
        }
        setAuthModal(null);
        setActivePageState("dashboard");
        try {
          await refreshWorkspaceData(payload.user?.financialYear);
        } catch (err) {
          pushToast(
            err instanceof Error ? err.message : "Signed in, but could not load workspace data.",
            "error"
          );
        }
        pushToast(`Welcome, ${payload.user?.fullName || payload.fullName || payload.email}!`);
        return;
      }

      localStorage.setItem(STORAGE_KEYS.authenticated, JSON.stringify(true));
      setIsAuthenticated(true);
      setProfile((prev) => ({
        ...prev,
        fullName: payload.fullName || prev.fullName,
        email: payload.email,
        isDemoData: payload.loadDemo,
      }));
      if (payload.loadDemo) {
        setIncome(DEMO_INCOME);
        setDeductions(DEMO_DEDUCTIONS);
        await runTaxCalculation({
          incomeOverride: DEMO_INCOME,
          deductionsOverride: DEMO_DEDUCTIONS,
          silent: true,
        });
      } else {
        setIncome(EMPTY_INCOME);
        setDeductions(EMPTY_DEDUCTIONS);
        setTaxResult(null);
        setCalcError(null);
        setHasUnsavedCalcChanges(false);
      }
      setAuthModal(null);
      setActivePageState("dashboard");
      pushToast(`Welcome, ${payload.fullName || profile.fullName}!`);
    },
    [profile.fullName, pushToast, refreshWorkspaceData, runTaxCalculation]
  );

  const logout = useCallback(async () => {
    if (IS_EXTERNAL_FLASK_API) {
      await logoutApi();
      setIsAuthenticated(false);
      resetClientState();
      setActivePageState("landing");
      pushToast("Signed out securely.", "info");
      return;
    }
    localStorage.setItem(STORAGE_KEYS.authenticated, JSON.stringify(false));
    setIsAuthenticated(false);
    setActivePageState("landing");
    pushToast("Signed out of workspace.", "info");
  }, [pushToast, resetClientState]);

  return (
    <TaxContext.Provider
      value={{
        activePage,
        setActivePage,
        authModal,
        setAuthModal,
        isAuthenticated,
        isBootstrapping,
        dataError,
        profile,
        income,
        deductions,
        savedCalculations,
        recommendations,
        reportExports,
        threads,
        activeThreadId,
        setActiveThreadId,
        taxResult,
        isCalculating,
        calcError,
        hasUnsavedCalcChanges,
        toasts,
        pushToast,
        dismissToast,
        refreshWorkspaceData,
        refreshProfile,
        refreshThreads,
        refreshRecommendations,
        refreshReports,
        saveIncome,
        resetIncome,
        saveDeductions,
        resetDeductions,
        updateIncomeDraftLive,
        updateDeductionsDraftLive,
        updateAgeCategory,
        updateProfile,
        runTaxCalculation,
        saveSnapshot,
        loadSnapshot,
        deleteSnapshot,
        toggleRecommendationApplied,
        deleteRecommendation,
        exportReportPdf,
        createThread,
        renameThread,
        deleteThread,
        updateThreadMessages,
        syncServerThreadId,
        loadDemo,
        clearAll,
        enterDemo,
        handleAuthSuccess,
        logout,
      }}
    >
      {children}
    </TaxContext.Provider>
  );
};

export function useTax(): TaxContextValue {
  const ctx = useContext(TaxContext);
  if (!ctx) {
    throw new Error("useTax must be used inside a TaxProvider.");
  }
  return ctx;
}
