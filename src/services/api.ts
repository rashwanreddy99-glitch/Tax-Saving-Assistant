import {
  AgeCategory,
  AIRecommendation,
  AdvisorMessage,
  AdvisorThread,
  DeductionDetails,
  IncomeDetails,
  RecommendationCategory,
  ReportExportRecord,
  SavedCalculation,
  TaxCalculationResult,
  UserProfile,
} from "../types/tax";
import { generateTaxReportPDF } from "../utils/pdfReport";

/**
 * Centralized API Service Layer for Tax Saving Assistant
 *
 * Points to the Python Flask + SQLite backend when VITE_API_BASE_URL is configured
 * (e.g., VITE_API_BASE_URL=http://localhost:5000).
 * Falls back to the built-in same-origin Express preview server only when blank.
 *
 * Note: Flask password change endpoint is POST /api/auth/change-password.
 */
const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, "") ?? "";

export const IS_EXTERNAL_FLASK_API = Boolean(API_BASE_URL);
export const CONFIGURED_API_BASE_URL = API_BASE_URL;

const ACCESS_TOKEN_KEY = "tsa_jwt_access_v1";
const REFRESH_TOKEN_KEY = "tsa_jwt_refresh_v1";

let authExpiredHandler: (() => void) | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(message: string, status = 0, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function setAuthExpiredHandler(handler: (() => void) | null): void {
  authExpiredHandler = handler;
}

export function getAccessToken(): string | null {
  try {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getRefreshToken(): string | null {
  try {
    return sessionStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function hasStoredSession(): boolean {
  return Boolean(getAccessToken() || getRefreshToken());
}

export function setAuthTokens(accessToken: string, refreshToken: string): void {
  try {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function clearAuthTokens(): void {
  try {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function parseErrorBody(response: Response): Promise<{ error: string; fieldErrors: Record<string, string> }> {
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    fieldErrors?: Record<string, string>;
  };
  const fallback =
    response.status === 401
      ? "Authentication required or session expired. Please sign in again."
      : response.status === 403
        ? "You do not have permission to perform this action."
        : response.status === 404
          ? "Requested record was not found."
          : response.status >= 500
            ? "Server error occurred while processing your request. Please try again."
            : "Request failed. Please verify your inputs and try again.";

  return {
    error: data.error || fallback,
    fieldErrors: data.fieldErrors ?? {},
  };
}

async function executeRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${refreshToken}`,
        "Content-Type": "application/json",
      },
    });
    if (!response.ok) {
      clearAuthTokens();
      return false;
    }
    const data = (await response.json()) as { accessToken?: string; refreshToken?: string };
    if (!data.accessToken || !data.refreshToken) {
      clearAuthTokens();
      return false;
    }
    setAuthTokens(data.accessToken, data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

export async function refreshTokensApi(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = executeRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

interface FetchOptions extends RequestInit {
  skipAuth?: boolean;
  skipRefresh?: boolean;
}

async function apiFetch(path: string, options: FetchOptions = {}): Promise<Response> {
  const { skipAuth = false, skipRefresh = false, headers: rawHeaders, ...rest } = options;

  const makeHeaders = (tokenOverride?: string | null): Headers => {
    const headers = new Headers(rawHeaders);
    if (!headers.has("Content-Type") && rest.body && !(rest.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
    if (!skipAuth) {
      const token = tokenOverride !== undefined ? tokenOverride : getAccessToken();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }
    return headers;
  };

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: makeHeaders(),
    });
  } catch {
    const target = API_BASE_URL || "the backend server";
    throw new ApiError(
      `Unable to reach ${target}. Confirm the Flask server is running and CORS allows this origin.`,
      0
    );
  }

  // Handle expired access token transparently using rotating refresh token
  if (
    response.status === 401 &&
    !skipAuth &&
    !skipRefresh &&
    IS_EXTERNAL_FLASK_API &&
    getRefreshToken()
  ) {
    const refreshed = await refreshTokensApi();
    if (refreshed) {
      try {
        response = await fetch(`${API_BASE_URL}${path}`, {
          ...rest,
          headers: makeHeaders(getAccessToken()),
        });
      } catch {
        throw new ApiError("Network error while retrying request after token refresh.", 0);
      }
    } else {
      clearAuthTokens();
      authExpiredHandler?.();
      throw new ApiError("Your session has expired. Please sign in again.", 401);
    }
  }

  if (response.status === 401 && !skipAuth && IS_EXTERNAL_FLASK_API && !path.startsWith("/api/auth/")) {
    clearAuthTokens();
    authExpiredHandler?.();
  }

  return response;
}

async function apiJson<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const response = await apiFetch(path, options);
  if (!response.ok) {
    const { error, fieldErrors } = await parseErrorBody(response);
    throw new ApiError(error, response.status, fieldErrors);
  }
  return (await response.json()) as T;
}

// ---------- Health ----------

export interface BackendHealth {
  ok: boolean;
  engine?: string;
  financialYear?: string;
  assessmentYear?: string;
  advisorConfigured?: boolean;
  database?: string;
}

export async function checkBackendHealth(): Promise<BackendHealth> {
  return apiJson<BackendHealth>("/api/health", { skipAuth: true });
}

// ---------- Authentication ----------

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: UserProfile;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  username?: string;
  loadDemo?: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export async function registerApi(payload: RegisterPayload): Promise<AuthResponse> {
  const data = await apiJson<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
    skipAuth: true,
    skipRefresh: true,
  });
  setAuthTokens(data.accessToken, data.refreshToken);
  return data;
}

export async function loginApi(payload: LoginPayload): Promise<AuthResponse> {
  const data = await apiJson<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
    skipAuth: true,
    skipRefresh: true,
  });
  setAuthTokens(data.accessToken, data.refreshToken);
  return data;
}

export async function logoutApi(): Promise<void> {
  if (IS_EXTERNAL_FLASK_API && getAccessToken()) {
    try {
      const refreshToken = getRefreshToken();
      await apiFetch("/api/auth/logout", {
        method: "POST",
        body: refreshToken ? JSON.stringify({ refreshToken }) : undefined,
        skipRefresh: true,
      });
    } catch {
      // Always clear client tokens even if server revocation request fails
    }
  }
  clearAuthTokens();
}

export async function getMeApi(): Promise<UserProfile> {
  return apiJson<UserProfile>("/api/auth/me");
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  ok: boolean;
  passwordUpdatedAt?: string;
}

export async function changePasswordApi(
  payload: ChangePasswordPayload
): Promise<ChangePasswordResponse> {
  if (!IS_EXTERNAL_FLASK_API) {
    return { ok: true, passwordUpdatedAt: new Date().toISOString() };
  }
  return apiJson<ChangePasswordResponse>("/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ---------- Profile ----------

export async function getProfileApi(): Promise<UserProfile> {
  return apiJson<UserProfile>("/api/profile");
}

export async function saveProfileToBackendApi(profile: UserProfile): Promise<UserProfile> {
  if (!IS_EXTERNAL_FLASK_API) return profile;
  return apiJson<UserProfile>("/api/profile", {
    method: "PUT",
    body: JSON.stringify(profile),
  });
}

// ---------- Income & Deductions ----------

export interface IncomeApiResponse {
  id?: string;
  financialYear: string;
  income: IncomeDetails;
  updatedAt: string | null;
}

export interface DeductionsApiResponse {
  id?: string;
  financialYear: string;
  deductions: DeductionDetails;
  updatedAt: string | null;
}

export async function getIncomeApi(financialYear = "2025-26"): Promise<IncomeApiResponse> {
  return apiJson<IncomeApiResponse>(
    `/api/income?financialYear=${encodeURIComponent(financialYear)}`
  );
}

export async function saveIncomeApi(
  financialYear: string,
  income: IncomeDetails
): Promise<IncomeApiResponse> {
  return apiJson<IncomeApiResponse>("/api/income", {
    method: "PUT",
    body: JSON.stringify({ financialYear, income }),
  });
}

export async function resetIncomeApi(financialYear: string): Promise<IncomeApiResponse> {
  return apiJson<IncomeApiResponse>(
    `/api/income?financialYear=${encodeURIComponent(financialYear)}`,
    { method: "DELETE" }
  );
}

export async function getDeductionsApi(financialYear = "2025-26"): Promise<DeductionsApiResponse> {
  return apiJson<DeductionsApiResponse>(
    `/api/deductions?financialYear=${encodeURIComponent(financialYear)}`
  );
}

export async function saveDeductionsApi(
  financialYear: string,
  deductions: DeductionDetails
): Promise<DeductionsApiResponse> {
  return apiJson<DeductionsApiResponse>("/api/deductions", {
    method: "PUT",
    body: JSON.stringify({ financialYear, deductions }),
  });
}

export async function resetDeductionsApi(financialYear: string): Promise<DeductionsApiResponse> {
  return apiJson<DeductionsApiResponse>(
    `/api/deductions?financialYear=${encodeURIComponent(financialYear)}`,
    { method: "DELETE" }
  );
}

// ---------- Tax Engine & Saved Calculations ----------

export interface CalculateTaxPayload {
  financialYear: string;
  ageCategory: AgeCategory;
  income: IncomeDetails;
  deductions: DeductionDetails;
}

export async function calculateTaxApi(payload: CalculateTaxPayload): Promise<TaxCalculationResult> {
  return apiJson<TaxCalculationResult>("/api/tax/calculate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listCalculationsApi(financialYear?: string): Promise<SavedCalculation[]> {
  const qs = financialYear ? `?financialYear=${encodeURIComponent(financialYear)}` : "";
  return apiJson<SavedCalculation[]>(`/api/calculations${qs}`);
}

export async function saveCalculationToBackendApi(
  calc: SavedCalculation
): Promise<SavedCalculation> {
  if (!IS_EXTERNAL_FLASK_API) return calc;
  return apiJson<SavedCalculation>("/api/calculations", {
    method: "POST",
    body: JSON.stringify(calc),
  });
}

export async function deleteCalculationFromBackendApi(id: string): Promise<void> {
  if (!IS_EXTERNAL_FLASK_API) return;
  await apiJson<{ ok: boolean; deletedId: string }>(
    `/api/calculations/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

// ---------- AI Recommendations CRUD ----------

export interface CreateRecommendationPayload {
  title: string;
  description: string;
  category?: RecommendationCategory;
  financialYear?: string;
  estimatedSavings?: number;
  calculationId?: string | null;
  isApplied?: boolean;
}

export async function listRecommendationsApi(params?: {
  financialYear?: string;
  calculationId?: string;
}): Promise<AIRecommendation[]> {
  const search = new URLSearchParams();
  if (params?.financialYear) search.set("financialYear", params.financialYear);
  if (params?.calculationId) search.set("calculationId", params.calculationId);
  const qs = search.toString() ? `?${search.toString()}` : "";
  return apiJson<AIRecommendation[]>(`/api/recommendations${qs}`);
}

export async function createRecommendationApi(
  payload: CreateRecommendationPayload
): Promise<AIRecommendation> {
  return apiJson<AIRecommendation>("/api/recommendations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateRecommendationApi(
  id: string,
  patch: Partial<CreateRecommendationPayload>
): Promise<AIRecommendation> {
  return apiJson<AIRecommendation>(`/api/recommendations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function deleteRecommendationApi(id: string): Promise<void> {
  await apiJson<{ ok: boolean; deletedId: string }>(
    `/api/recommendations/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

// ---------- AI Tax Advisor Threads & Chat ----------

export async function listAdvisorThreadsApi(): Promise<AdvisorThread[]> {
  return apiJson<AdvisorThread[]>("/api/advisor/threads");
}

export async function createAdvisorThreadApi(title = "New Tax Consultation"): Promise<AdvisorThread> {
  return apiJson<AdvisorThread>("/api/advisor/threads", {
    method: "POST",
    body: JSON.stringify({ title }),
  });
}

export async function renameAdvisorThreadApi(id: string, title: string): Promise<AdvisorThread> {
  return apiJson<AdvisorThread>(`/api/advisor/threads/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
}

export async function deleteAdvisorThreadApi(id: string): Promise<void> {
  await apiJson<{ ok: boolean; deletedId: string }>(
    `/api/advisor/threads/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

export async function listAdvisorMessagesApi(threadId?: string): Promise<AdvisorMessage[]> {
  const qs = threadId ? `?threadId=${encodeURIComponent(threadId)}` : "";
  return apiJson<AdvisorMessage[]>(`/api/advisor/messages${qs}`);
}

export interface AdvisorChatPayload {
  message: string;
  history: Pick<AdvisorMessage, "role" | "content">[];
  taxContext: TaxCalculationResult | null;
  threadId?: string;
  calculationId?: string | null;
}

export interface AdvisorChatResponse {
  reply: string;
  threadId?: string;
}

export async function sendAdvisorMessageApi(
  payload: AdvisorChatPayload
): Promise<AdvisorChatResponse> {
  const data = await apiJson<AdvisorChatResponse>("/api/advisor/chat", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!data.reply) {
    throw new ApiError("The AI Tax Advisor returned an empty response.", 502);
  }
  return data;
}

// ---------- Reports ----------

export async function listReportsApi(): Promise<ReportExportRecord[]> {
  return apiJson<ReportExportRecord[]>("/api/reports");
}

export async function exportTaxReportPdfApi(
  profile: UserProfile,
  result: TaxCalculationResult,
  calculationId?: string | null
): Promise<void> {
  if (IS_EXTERNAL_FLASK_API) {
    const response = await apiFetch("/api/reports/export-pdf", {
      method: "POST",
      body: JSON.stringify({
        profile,
        result,
        calculationId: calculationId ?? undefined,
      }),
    });
    if (!response.ok) {
      const { error } = await parseErrorBody(response);
      throw new ApiError(error, response.status);
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = profile.fullName.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "taxpayer";
    a.download = `tax_report_${safeName}_FY${result.financialYear}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return;
  }

  generateTaxReportPDF(profile, result);
}
