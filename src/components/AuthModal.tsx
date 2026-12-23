import React, { useState } from "react";
import { X, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import { validatePasswordPolicy } from "../utils/validation";
import { IS_EXTERNAL_FLASK_API, loginApi, registerApi } from "../services/api";
import { UserProfile } from "../types/tax";

interface AuthModalProps {
  mode: "login" | "register";
  onClose: () => void;
  onSwitchMode: (mode: "login" | "register") => void;
  onSuccess: (payload: {
    fullName?: string;
    email: string;
    loadDemo: boolean;
    user?: UserProfile;
    isNewRegistration?: boolean;
  }) => Promise<void> | void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  mode,
  onClose,
  onSwitchMode,
  onSuccess,
}) => {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loadDemo, setLoadDemo] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedUsername = username.trim();

    if (mode === "register" && trimmedName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (mode === "register" && trimmedUsername && !/^[a-zA-Z0-9._-]{3,30}$/.test(trimmedUsername)) {
      setError("Username must be 3–30 characters (letters, numbers, ., _, -).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (mode === "register") {
      const passwordError = validatePasswordPolicy(password);
      if (passwordError) {
        setError(passwordError);
        return;
      }
    } else if (!password) {
      setError("Please enter your password.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (IS_EXTERNAL_FLASK_API) {
        const authRes =
          mode === "register"
            ? await registerApi({
                fullName: trimmedName,
                email: trimmedEmail,
                password,
                username: trimmedUsername || undefined,
                loadDemo,
              })
            : await loginApi({
                email: trimmedEmail,
                password,
              });

        await onSuccess({
          fullName: authRes.user.fullName,
          email: authRes.user.email,
          loadDemo: Boolean(authRes.user.isDemoData),
          user: authRes.user,
          isNewRegistration: mode === "register",
        });
      } else {
        await onSuccess({
          fullName: mode === "register" ? trimmedName : undefined,
          email: trimmedEmail,
          loadDemo,
          isNewRegistration: mode === "register",
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Please verify your details and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#071529]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl shadow-[#0A1628]/20 border border-[#D6E4F2]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="auth-modal-title"
              className="text-xl font-bold tracking-tight text-[#0B1F3A]"
            >
              {mode === "login" ? "Sign in to your account" : "Create your account"}
            </h2>
            <p className="mt-1 text-sm text-[#526782]">
              {mode === "login"
                ? "Access your FY 2025-26 tax plans, comparisons, and saved reports."
                : "Start organising your income, deductions, and regime comparisons."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="rounded-lg p-1.5 text-[#526782] hover:bg-[#EAF2FB] hover:text-[#0B1F3A] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-[#0B1F3A]">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  disabled={isSubmitting}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Priya Sharma"
                  className="mt-1.5 w-full rounded-xl border border-[#D6E4F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0B1F3A] placeholder:text-[#7E95B0] focus:border-[#2563EB] focus:bg-white focus:outline-none disabled:opacity-60"
                />
              </div>
              <div>
                <label htmlFor="auth-username" className="block text-sm font-medium text-[#0B1F3A]">
                  Username <span className="text-xs font-normal text-[#7E95B0]">(optional)</span>
                </label>
                <input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  disabled={isSubmitting}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g., priya.sharma"
                  className="mt-1.5 w-full rounded-xl border border-[#D6E4F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0B1F3A] placeholder:text-[#7E95B0] focus:border-[#2563EB] focus:bg-white focus:outline-none disabled:opacity-60"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-[#0B1F3A]">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              disabled={isSubmitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.in"
              className="mt-1.5 w-full rounded-xl border border-[#D6E4F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0B1F3A] placeholder:text-[#7E95B0] focus:border-[#2563EB] focus:bg-white focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-[#0B1F3A]">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              disabled={isSubmitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === "register"
                  ? "Min 8 chars (upper, lower & number/symbol)"
                  : "Enter your password"
              }
              className="mt-1.5 w-full rounded-xl border border-[#D6E4F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0B1F3A] placeholder:text-[#7E95B0] focus:border-[#2563EB] focus:bg-white focus:outline-none disabled:opacity-60"
            />
          </div>

          {(mode === "register" || !IS_EXTERNAL_FLASK_API) && (
            <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                disabled={isSubmitting}
                checked={loadDemo}
                onChange={(e) => setLoadDemo(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#BBD0E8] text-[#1D4ED8] focus:ring-[#2563EB]"
              />
              <span className="text-xs leading-relaxed text-[#526782]">
                Pre-fill with clearly labelled sample FY 2025-26 figures so you can explore the
                dashboard immediately (leave unchecked to start with a clean account).
              </span>
            </label>
          )}

          {error && (
            <div className="animate-field-error flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 border border-red-200">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-motion flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#142F54] hover:shadow-md hover:shadow-[#0B1F3A]/20 cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{mode === "login" ? "Signing in…" : "Creating account…"}</span>
              </>
            ) : (
              <>
                <span>{mode === "login" ? "Continue to Dashboard" : "Create Account"}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-5 border-t border-[#E6EFF8] pt-4 text-center text-xs text-[#526782]">
          {mode === "login" ? (
            <>
              New here?{" "}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setError("");
                  onSwitchMode("register");
                }}
                className="font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setError("");
                  onSwitchMode("login");
                }}
                className="font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </>
          )}
        </div>
        <p className="mt-3 text-center text-[11px] text-[#6B819D]">
          {IS_EXTERNAL_FLASK_API
            ? "Authenticated via Flask JWT tokens; account data persists securely in SQLite."
            : "Preview mode runs against the built-in Express engine. Set VITE_API_BASE_URL for Flask JWT authentication."}
        </p>
      </div>
    </div>
  );
};
