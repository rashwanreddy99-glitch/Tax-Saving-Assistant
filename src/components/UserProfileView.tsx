import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  AlertCircle,
  Pencil,
  RotateCcw,
  Trash2,
  ArrowUpRight,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  User,
  FileText,
  ShieldCheck,
  History,
  X,
} from "lucide-react";
import { useTax } from "../context/TaxContext";
import { AgeCategory, EmploymentType, Gender, UserProfile } from "../types/tax";
import {
  formatDateTime,
  formatINR,
  getAgeCategoryLabel,
  getEmploymentLabel,
} from "../utils/format";
import {
  FieldErrors,
  getPasswordStrength,
  hasErrors,
  PasswordChangeValues,
  validatePasswordChange,
  validateProfile,
} from "../utils/validation";
import { changePasswordApi, IS_EXTERNAL_FLASK_API } from "../services/api";
import defaultAvatar from "../assets/images/avatar_taxpayer_profile_1797844634275.jpg";

const DEFAULT_AVATAR = defaultAvatar;
const PASSWORD_META_KEY = "tsa_password_meta_v1";
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_RAW_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB raw upload limit before compression
const MAX_BIO_LENGTH = 300;

interface PasswordMeta {
  hash?: string;
  updatedAt: string;
}

function normalizeProfile(p: UserProfile): UserProfile {
  return {
    ...p,
    username: p.username ?? "",
    dateOfBirth: p.dateOfBirth ?? "",
    gender: p.gender ?? "",
    address: p.address ?? "",
    bio: p.bio ?? "",
    avatarUrl: p.avatarUrl ?? "",
  };
}

function getGenderLabel(gender?: Gender): string {
  switch (gender) {
    case "male":
      return "Male";
    case "female":
      return "Female";
    case "non_binary":
      return "Non-binary";
    case "prefer_not_to_say":
      return "Prefer not to say";
    default:
      return "Not specified";
  }
}

function formatBirthDate(dateStr?: string): string {
  if (!dateStr) return "Not provided";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "Not provided";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(parsed);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

async function compressAvatarImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Invalid image file."));
    el.src = dataUrl;
  });

  const maxSize = 320;
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;

  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const data = new TextEncoder().encode(value);
    const buffer = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return "";
}

function readPasswordMeta(): PasswordMeta | null {
  try {
    const raw = localStorage.getItem(PASSWORD_META_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PasswordMeta;
  } catch {
    return null;
  }
}

const INPUT_BASE =
  "mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-[#0A1628] placeholder:text-[#8096B2] transition-colors focus:outline-none min-h-[44px] sm:min-h-[42px]";
const INPUT_NORMAL =
  "border-[#CBDCEE] bg-[#F8FBFF] hover:border-[#A9C2DE] focus:border-[#2563EB] focus:bg-white";
const INPUT_ERROR =
  "border-red-300 bg-red-50/40 focus:border-red-500 focus:bg-white";

export const UserProfileView: React.FC = () => {
  const {
    profile,
    savedCalculations,
    updateProfile,
    refreshProfile,
    loadSnapshot,
    deleteSnapshot,
    pushToast,
  } = useTax();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [draft, setDraft] = useState<UserProfile>(() => normalizeProfile(profile));
  const [errors, setErrors] = useState<FieldErrors<UserProfile>>({});
  const [profileBanner, setProfileBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const [activeSection, setActiveSection] = useState<string>("profile-personal");

  // Password change state
  const [passwordForm, setPasswordForm] = useState<PasswordChangeValues>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordErrors, setPasswordErrors] = useState<FieldErrors<PasswordChangeValues>>({});
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordBanner, setPasswordBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [passwordMeta, setPasswordMeta] = useState<PasswordMeta | null>(() => readPasswordMeta());

  useEffect(() => {
    if (!IS_EXTERNAL_FLASK_API) return;
    void refreshProfile().catch((err) => {
      setProfileBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Could not refresh profile from server.",
      });
    });
  }, [refreshProfile]);

  useEffect(() => {
    if (!isEditing) {
      setDraft(normalizeProfile(profile));
    }
    setImgFailed(false);
  }, [profile, isEditing]);

  const isDirty = useMemo(() => {
    const a = normalizeProfile(draft);
    const b = normalizeProfile(profile);
    return (
      a.fullName !== b.fullName ||
      a.email !== b.email ||
      a.phone !== b.phone ||
      a.username !== b.username ||
      a.dateOfBirth !== b.dateOfBirth ||
      a.gender !== b.gender ||
      a.address !== b.address ||
      a.bio !== b.bio ||
      a.panMasked !== b.panMasked ||
      a.city !== b.city ||
      a.ageCategory !== b.ageCategory ||
      a.employmentType !== b.employmentType ||
      a.financialYear !== b.financialYear
    );
  }, [draft, profile]);

  const passwordStrength = useMemo(
    () => getPasswordStrength(passwordForm.newPassword),
    [passwordForm.newPassword]
  );

  const displayedAvatar = isEditing
    ? draft.avatarUrl || DEFAULT_AVATAR
    : profile.avatarUrl || DEFAULT_AVATAR;

  const hasCustomAvatar = Boolean(profile.avatarUrl);
  const maxDob = useMemo(() => new Date().toISOString().split("T")[0], []);

  const updateDraftField = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (isEditing) {
        setErrors(validateProfile(next));
      }
      return next;
    });
    setProfileBanner(null);
  };

  const handleStartEdit = () => {
    setDraft(normalizeProfile(profile));
    setErrors({});
    setProfileBanner(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setDraft(normalizeProfile(profile));
    setErrors({});
    setIsEditing(false);
    setProfileBanner(null);
    pushToast("Reverted unsaved profile changes.", "info");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileBanner(null);

    const cleaned: UserProfile = {
      ...draft,
      fullName: draft.fullName.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      username: (draft.username ?? "").trim(),
      dateOfBirth: (draft.dateOfBirth ?? "").trim(),
      gender: draft.gender ?? "",
      address: (draft.address ?? "").trim(),
      bio: (draft.bio ?? "").trim(),
      panMasked: draft.panMasked.trim().toUpperCase(),
      city: draft.city.trim(),
    };

    const validation = validateProfile(cleaned);
    setErrors(validation);

    if (hasErrors(validation)) {
      setProfileBanner({
        type: "error",
        text: "Please review and fix the highlighted fields before saving.",
      });
      pushToast("Please fix the highlighted profile fields.", "error");
      return;
    }

    setIsSavingProfile(true);
    try {
      await updateProfile(cleaned);
      setIsEditing(false);
      setProfileBanner({
        type: "success",
        text: `Your profile changes were saved at ${new Intl.DateTimeFormat("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date())}.`,
      });
    } catch (err) {
      setProfileBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save profile changes.",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setAvatarError(null);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setAvatarError("Please upload a JPG, PNG, WebP, or GIF image.");
      return;
    }
    if (file.size > MAX_RAW_IMAGE_BYTES) {
      setAvatarError("Image must be 5 MB or smaller.");
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const compressedDataUrl = await compressAvatarImage(file);
      setImgFailed(false);
      // Persist avatar immediately without overwriting unsaved text edits in draft
      const nextProfile: UserProfile = {
        ...profile,
        avatarUrl: compressedDataUrl,
      };
      await updateProfile(nextProfile);
      setDraft((prev) => ({ ...prev, avatarUrl: compressedDataUrl }));
      setProfileBanner({
        type: "success",
        text: "Profile picture updated and saved.",
      });
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Could not process the selected image.");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarError(null);
    setIsUploadingAvatar(true);
    try {
      const nextProfile: UserProfile = { ...profile, avatarUrl: "" };
      await updateProfile(nextProfile);
      setImgFailed(false);
      setDraft((prev) => ({ ...prev, avatarUrl: "" }));
      setProfileBanner({
        type: "success",
        text: "Custom photo removed. Restored default avatar.",
      });
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Could not remove profile picture.");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handlePasswordChange = (key: keyof PasswordChangeValues, value: string) => {
    const next = { ...passwordForm, [key]: value };
    setPasswordForm(next);
    setPasswordBanner(null);
    if (passwordTouched) {
      setPasswordErrors(validatePasswordChange(next));
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordTouched(true);
    setPasswordBanner(null);

    const validation = validatePasswordChange(passwordForm);
    setPasswordErrors(validation);
    if (hasErrors(validation)) {
      pushToast("Please fix the highlighted password fields.", "error");
      return;
    }

    setIsSavingPassword(true);
    try {
      if (IS_EXTERNAL_FLASK_API) {
        await changePasswordApi({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        });
        void refreshProfile().catch(() => {});
      } else {
        // Local mode: verify against previous SHA-256 digest if one exists; never store plaintext
        const existing = readPasswordMeta();
        if (existing?.hash) {
          const currentDigest = await sha256Hex(passwordForm.currentPassword);
          if (currentDigest && currentDigest !== existing.hash) {
            setPasswordErrors({
              currentPassword: "Current password does not match your saved password.",
            });
            setPasswordBanner({
              type: "error",
              text: "The current password you entered is incorrect.",
            });
            return;
          }
        } else if (passwordForm.currentPassword.length < 6) {
          setPasswordErrors({
            currentPassword: "Current password must be at least 6 characters.",
          });
          return;
        }
        const nextHash = await sha256Hex(passwordForm.newPassword);
        const meta: PasswordMeta = {
          hash: nextHash || undefined,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem(PASSWORD_META_KEY, JSON.stringify(meta));
        setPasswordMeta(meta);
      }

      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordErrors({});
      setPasswordTouched(false);
      setPasswordBanner({
        type: "success",
        text: IS_EXTERNAL_FLASK_API
          ? "Your account password has been updated securely."
          : "Password updated for this browser session. No plaintext password is stored.",
      });
      pushToast("Password updated successfully.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not update password.";
      setPasswordBanner({ type: "error", text: msg });
      pushToast(msg, "error");
    } finally {
      setIsSavingPassword(false);
    }
  };

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const navItems = [
    { id: "profile-personal", label: "Personal Information", icon: User },
    { id: "profile-tax", label: "Tax Filing Details", icon: FileText },
    { id: "profile-security", label: "Password & Security", icon: ShieldCheck },
    { id: "profile-calculations", label: "Saved Calculations", icon: History },
  ];

  const strengthColor = (index: number): string => {
    if (passwordStrength.score < index) return "bg-[#E2EBF5]";
    if (passwordStrength.score <= 1) return "bg-red-500";
    if (passwordStrength.score === 2) return "bg-amber-500";
    if (passwordStrength.score === 3) return "bg-[#2563EB]";
    return "bg-emerald-600";
  };

  return (
    <div className="space-y-6">
      {/* Hidden File Input for Avatar Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(e) => void handleAvatarSelected(e)}
        className="sr-only"
        aria-label="Upload profile picture"
      />

      {/* Profile Header / Identity Hero Card */}
      <section className="fintech-card overflow-hidden">
        <div className="relative h-28 sm:h-32 bg-gradient-to-r from-[#0A1628] via-[#112645] to-[#17335D]">
          <div
            className="absolute inset-0 bg-subtle-grid opacity-30"
            aria-hidden="true"
          />
          <div className="absolute right-6 top-5 hidden sm:block text-right">
            <p className="text-xs font-medium text-[#93C5FD]">
              FY {profile.financialYear} · AY{" "}
              {profile.financialYear === "2025-26" ? "2026-27" : "2025-26"}
            </p>
            {profile.isDemoData && (
              <p className="mt-0.5 text-[11px] text-[#BDD0E8]">Sample profile data</p>
            )}
          </div>
        </div>

        <div className="px-5 pb-6 sm:px-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            {/* Avatar + Name */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="relative -mt-12 sm:-mt-14 w-fit shrink-0">
                {imgFailed ? (
                  <div className="flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0A1628] to-[#2563EB] text-2xl font-bold text-white ring-4 ring-white shadow-md">
                    {getInitials(profile.fullName)}
                  </div>
                ) : (
                  <img
                    src={displayedAvatar}
                    alt={profile.fullName}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl object-cover ring-4 ring-white shadow-md bg-[#EEF4FB]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  aria-label="Edit profile picture"
                  title="Upload profile picture"
                  className="absolute -bottom-1.5 -right-1.5 flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white ring-2 ring-white shadow-sm hover:bg-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isUploadingAvatar ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="min-w-0 sm:pb-1">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0A1628] truncate">
                  {profile.fullName}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-[13px] text-[#5B6E87]">
                  {profile.username && (
                    <>
                      <span className="font-mono text-[#1D4ED8]">@{profile.username}</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="truncate">{profile.email}</span>
                  {profile.city && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{profile.city}</span>
                    </>
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {isUploadingAvatar ? "Uploading photo…" : "Upload Photo"}
                  </button>
                  {hasCustomAvatar && (
                    <>
                      <span className="text-[#CBDCEE]" aria-hidden="true">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleRemoveAvatar()}
                        className="font-medium text-[#5B6E87] hover:text-red-600 cursor-pointer whitespace-nowrap"
                      >
                        Remove photo
                      </button>
                    </>
                  )}
                  <span className="text-[#CBDCEE] hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#64748B] hidden sm:inline">
                    JPG, PNG, or WebP up to 5 MB
                  </span>
                </div>
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 sm:pb-1">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={isSavingProfile}
                    className="btn-motion inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#CBDCEE] bg-white px-4 py-2 text-xs font-semibold text-[#475E7A] hover:bg-[#F5F8FC] hover:text-[#0A1628] cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="submit"
                    form="profile-details-form"
                    disabled={isSavingProfile}
                    className="btn-motion inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-[#1D4ED8] cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {isSavingProfile ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>{isSavingProfile ? "Saving…" : "Save Changes"}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleStartEdit}
                  className="btn-motion inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#0A1628] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17335D] cursor-pointer whitespace-nowrap"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit Profile</span>
                </button>
              )}
            </div>
          </div>

          {/* Bio excerpt in view mode */}
          {!isEditing && profile.bio && (
            <p className="mt-4 max-w-3xl border-t border-[#EEF3F9] pt-4 text-sm leading-relaxed text-[#475E7A]">
              {profile.bio}
            </p>
          )}

          {/* Avatar error */}
          {avatarError && (
            <div
              role="alert"
              className="animate-field-error mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{avatarError}</span>
            </div>
          )}

          {/* Profile Save Success / Error Banner */}
          {profileBanner && (
            <div
              role="status"
              className={`animate-field-error mt-4 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                profileBanner.type === "success"
                  ? "border-emerald-200 bg-emerald-50/80 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              <div className="flex items-center gap-2">
                {profileBanner.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                )}
                <span>{profileBanner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setProfileBanner(null)}
                aria-label="Dismiss notification"
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Main Responsive Settings Grid */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Account Summary & Section Navigation */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
          <div className="fintech-card p-5 sm:p-6">
            <h2 className="font-display text-sm font-bold text-[#0A1628]">Account Overview</h2>
            <p className="mt-0.5 text-xs text-[#5B6E87]">
              Key taxpayer details used across your workspace
            </p>

            <dl className="mt-4 divide-y divide-[#EEF3F9] text-xs">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#5B6E87]">Username</dt>
                <dd className="font-mono font-medium text-[#0A1628] truncate">
                  {profile.username ? `@${profile.username}` : "Not set"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#5B6E87]">Employment</dt>
                <dd className="font-medium text-[#0A1628] text-right">
                  {getEmploymentLabel(profile.employmentType)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#5B6E87]">Age Category</dt>
                <dd className="font-medium text-[#0A1628] text-right">
                  {getAgeCategoryLabel(profile.ageCategory)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#5B6E87]">Masked PAN</dt>
                <dd className="font-mono font-medium text-[#0A1628]">
                  {profile.panMasked || "Not added"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#5B6E87]">Active Year</dt>
                <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                  FY {profile.financialYear}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#5B6E87]">Saved Scenarios</dt>
                <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                  {savedCalculations.length}
                </dd>
              </div>
            </dl>

            <nav
              aria-label="Profile sections"
              className="mt-5 border-t border-[#EEF3F9] pt-4 space-y-1"
            >
              <p className="px-2 pb-1 text-xs font-medium text-[#64748B]">Jump to section</p>
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? "bg-[#EFF6FF] text-[#1D4ED8]"
                        : "text-[#475E7A] hover:bg-[#F5F8FC] hover:text-[#0A1628]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Right Column: Editable Forms & Security */}
        <div className="lg:col-span-8 space-y-6">
          <form
            id="profile-details-form"
            onSubmit={(e) => void handleSaveProfile(e)}
            noValidate
            className="space-y-6"
          >
            {/* Card 1: Personal Information */}
            <section id="profile-personal" className="fintech-card overflow-hidden scroll-mt-24">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF3F9] px-5 py-4 sm:px-6">
                <div>
                  <h2 className="font-display text-base font-bold text-[#0A1628]">
                    Personal Information
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5B6E87]">
                    {isEditing
                      ? "Update your personal details and click Save Changes to persist."
                      : "Your contact details, identity information, and short bio."}
                  </p>
                </div>
                {isEditing ? (
                  <span className="text-xs font-medium text-[#1D4ED8]">
                    {isDirty ? "Unsaved changes" : "Editing mode"}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              <div className="p-5 sm:p-6">
                {!isEditing ? (
                  <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">Full Name</dt>
                      <dd className="mt-1 text-sm font-semibold text-[#0A1628]">
                        {profile.fullName || "Not provided"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">Username</dt>
                      <dd className="mt-1 font-mono text-sm text-[#0A1628]">
                        {profile.username ? `@${profile.username}` : "Not set"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">Email Address</dt>
                      <dd className="mt-1 text-sm text-[#0A1628] break-all">
                        {profile.email || "Not provided"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">Phone Number</dt>
                      <dd className="mt-1 text-sm text-[#0A1628] tabular-nums">
                        {profile.phone || "Not provided"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">Date of Birth</dt>
                      <dd className="mt-1 text-sm text-[#0A1628]">
                        {formatBirthDate(profile.dateOfBirth)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">Gender</dt>
                      <dd className="mt-1 text-sm text-[#0A1628]">
                        {getGenderLabel(profile.gender)}
                      </dd>
                    </div>
                    <div className="sm:col-span-2 border-t border-[#EEF3F9] pt-4">
                      <dt className="text-xs font-medium text-[#64748B]">Address</dt>
                      <dd className="mt-1 text-sm text-[#0A1628]">
                        {profile.address || "No address added yet."}
                      </dd>
                    </div>
                    <div className="sm:col-span-2 border-t border-[#EEF3F9] pt-4">
                      <dt className="text-xs font-medium text-[#64748B]">Bio / About Me</dt>
                      <dd className="mt-1 text-sm leading-relaxed text-[#475E7A] whitespace-pre-line">
                        {profile.bio || "Add a short introduction about yourself."}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="prof-name" className="block text-xs font-semibold text-[#0A1628]">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        value={draft.fullName}
                        onChange={(e) => updateDraftField("fullName", e.target.value)}
                        placeholder="e.g., Aarav Kulkarni"
                        className={`${INPUT_BASE} ${errors.fullName ? INPUT_ERROR : INPUT_NORMAL}`}
                      />
                      {errors.fullName && (
                        <p className="mt-1 text-xs font-medium text-red-600">{errors.fullName}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="prof-username" className="block text-xs font-semibold text-[#0A1628]">
                        Username
                      </label>
                      <div className="relative mt-1.5">
                        <span
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#8096B2]"
                          aria-hidden="true"
                        >
                          @
                        </span>
                        <input
                          id="prof-username"
                          type="text"
                          value={draft.username ?? ""}
                          onChange={(e) => updateDraftField("username", e.target.value)}
                          placeholder="aarav.kulkarni"
                          className={`w-full rounded-xl border pl-8 pr-3.5 py-2.5 font-mono text-sm text-[#0A1628] placeholder:text-[#8096B2] transition-colors focus:outline-none min-h-[44px] sm:min-h-[42px] ${
                            errors.username ? INPUT_ERROR : INPUT_NORMAL
                          }`}
                        />
                      </div>
                      {errors.username && (
                        <p className="mt-1 text-xs font-medium text-red-600">{errors.username}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="prof-email" className="block text-xs font-semibold text-[#0A1628]">
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="prof-email"
                        type="email"
                        value={draft.email}
                        onChange={(e) => updateDraftField("email", e.target.value)}
                        placeholder="name@example.in"
                        className={`${INPUT_BASE} ${errors.email ? INPUT_ERROR : INPUT_NORMAL}`}
                      />
                      {errors.email && (
                        <p className="mt-1 text-xs font-medium text-red-600">{errors.email}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#0A1628]">
                        Phone Number
                      </label>
                      <input
                        id="prof-phone"
                        type="tel"
                        value={draft.phone}
                        onChange={(e) => updateDraftField("phone", e.target.value)}
                        placeholder="+91 98450 21490"
                        className={`${INPUT_BASE} ${errors.phone ? INPUT_ERROR : INPUT_NORMAL}`}
                      />
                      {errors.phone && (
                        <p className="mt-1 text-xs font-medium text-red-600">{errors.phone}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="prof-dob" className="block text-xs font-semibold text-[#0A1628]">
                        Date of Birth
                      </label>
                      <input
                        id="prof-dob"
                        type="date"
                        max={maxDob}
                        value={draft.dateOfBirth ?? ""}
                        onChange={(e) => updateDraftField("dateOfBirth", e.target.value)}
                        className={`${INPUT_BASE} ${errors.dateOfBirth ? INPUT_ERROR : INPUT_NORMAL}`}
                      />
                      {errors.dateOfBirth && (
                        <p className="mt-1 text-xs font-medium text-red-600">{errors.dateOfBirth}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="prof-gender" className="block text-xs font-semibold text-[#0A1628]">
                        Gender
                      </label>
                      <select
                        id="prof-gender"
                        value={draft.gender ?? ""}
                        onChange={(e) => updateDraftField("gender", e.target.value as Gender)}
                        className={`${INPUT_BASE} ${INPUT_NORMAL}`}
                      >
                        <option value="">Not specified</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="non_binary">Non-binary</option>
                        <option value="prefer_not_to_say">Prefer not to say</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="prof-address" className="block text-xs font-semibold text-[#0A1628]">
                        Address
                      </label>
                      <input
                        id="prof-address"
                        type="text"
                        value={draft.address ?? ""}
                        onChange={(e) => updateDraftField("address", e.target.value)}
                        placeholder="Street address, locality, city, state, PIN code"
                        className={`${INPUT_BASE} ${errors.address ? INPUT_ERROR : INPUT_NORMAL}`}
                      />
                      {errors.address && (
                        <p className="mt-1 text-xs font-medium text-red-600">{errors.address}</p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between">
                        <label htmlFor="prof-bio" className="block text-xs font-semibold text-[#0A1628]">
                          Bio / About Me
                        </label>
                        <span
                          className={`text-xs font-mono tabular-nums ${
                            (draft.bio ?? "").length > MAX_BIO_LENGTH
                              ? "text-red-600 font-semibold"
                              : "text-[#64748B]"
                          }`}
                        >
                          {(draft.bio ?? "").length}/{MAX_BIO_LENGTH}
                        </span>
                      </div>
                      <textarea
                        id="prof-bio"
                        rows={3}
                        value={draft.bio ?? ""}
                        onChange={(e) => updateDraftField("bio", e.target.value)}
                        placeholder="Write a brief note about your profession or financial planning goals…"
                        className={`mt-1.5 w-full resize-none rounded-xl border px-3.5 py-2.5 text-sm text-[#0A1628] placeholder:text-[#8096B2] transition-colors focus:outline-none ${
                          errors.bio ? INPUT_ERROR : INPUT_NORMAL
                        }`}
                      />
                      {errors.bio && (
                        <p className="mt-1 text-xs font-medium text-red-600">{errors.bio}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Card 2: Tax Filing Details (preserves all existing fields) */}
            <section id="profile-tax" className="fintech-card overflow-hidden scroll-mt-24">
              <div className="border-b border-[#EEF3F9] px-5 py-4 sm:px-6">
                <h2 className="font-display text-base font-bold text-[#0A1628]">
                  Tax Filing Details
                </h2>
                <p className="mt-0.5 text-xs text-[#5B6E87]">
                  Preferences linked directly to your tax calculator and PDF reports
                </p>
              </div>

              <div className="p-5 sm:p-6">
                {!isEditing ? (
                  <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">Masked PAN Reference</dt>
                      <dd className="mt-1 font-mono text-sm font-medium text-[#0A1628]">
                        {profile.panMasked || "Not added"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">City</dt>
                      <dd className="mt-1 text-sm text-[#0A1628]">{profile.city || "Not specified"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">Default Financial Year</dt>
                      <dd className="mt-1 text-sm text-[#0A1628]">
                        FY {profile.financialYear} (AY{" "}
                        {profile.financialYear === "2025-26" ? "2026-27" : "2025-26"})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">Age Category</dt>
                      <dd className="mt-1 text-sm text-[#0A1628]">
                        {getAgeCategoryLabel(profile.ageCategory)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#64748B]">Employment Type</dt>
                      <dd className="mt-1 text-sm text-[#0A1628]">
                        {getEmploymentLabel(profile.employmentType)}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="prof-pan" className="block text-xs font-semibold text-[#0A1628]">
                        Masked PAN Reference
                      </label>
                      <input
                        id="prof-pan"
                        type="text"
                        value={draft.panMasked}
                        onChange={(e) =>
                          updateDraftField("panMasked", e.target.value.toUpperCase())
                        }
                        placeholder="ABCPK****F"
                        className={`${INPUT_BASE} font-mono ${
                          errors.panMasked ? INPUT_ERROR : INPUT_NORMAL
                        }`}
                      />
                      {errors.panMasked && (
                        <p className="mt-1 text-xs font-medium text-red-600">{errors.panMasked}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="prof-city" className="block text-xs font-semibold text-[#0A1628]">
                        City
                      </label>
                      <input
                        id="prof-city"
                        type="text"
                        value={draft.city}
                        onChange={(e) => updateDraftField("city", e.target.value)}
                        placeholder="e.g., Bengaluru"
                        className={`${INPUT_BASE} ${INPUT_NORMAL}`}
                      />
                    </div>

                    <div>
                      <label htmlFor="prof-fy" className="block text-xs font-semibold text-[#0A1628]">
                        Default Financial Year
                      </label>
                      <select
                        id="prof-fy"
                        value={draft.financialYear}
                        onChange={(e) => updateDraftField("financialYear", e.target.value)}
                        className={`${INPUT_BASE} ${INPUT_NORMAL}`}
                      >
                        <option value="2025-26">FY 2025-26 (AY 2026-27)</option>
                        <option value="2024-25">FY 2024-25 (AY 2025-26)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="prof-age" className="block text-xs font-semibold text-[#0A1628]">
                        Age Category
                      </label>
                      <select
                        id="prof-age"
                        value={draft.ageCategory}
                        onChange={(e) =>
                          updateDraftField("ageCategory", e.target.value as AgeCategory)
                        }
                        className={`${INPUT_BASE} ${INPUT_NORMAL}`}
                      >
                        <option value="under60">Individual (Below 60 yrs)</option>
                        <option value="senior60to79">Senior Citizen (60–79 yrs)</option>
                        <option value="superSenior80Plus">Super Senior (80+ yrs)</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="prof-emp" className="block text-xs font-semibold text-[#0A1628]">
                        Employment Type
                      </label>
                      <select
                        id="prof-emp"
                        value={draft.employmentType}
                        onChange={(e) =>
                          updateDraftField("employmentType", e.target.value as EmploymentType)
                        }
                        className={`${INPUT_BASE} ${INPUT_NORMAL}`}
                      >
                        <option value="salaried">Salaried Employee</option>
                        <option value="self_employed">Self-Employed / Freelancer</option>
                        <option value="business">Business Owner</option>
                        <option value="retired">Retired / Pensioner</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {isEditing && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF3F9] bg-[#FAFBFD] px-5 py-4 sm:px-6">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={isSavingProfile}
                    className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBDCEE] bg-white px-4 py-2 text-xs font-semibold text-[#475E7A] hover:bg-[#F5F8FC] hover:text-[#0A1628] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isSavingProfile ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>{isSavingProfile ? "Saving…" : "Save Changes"}</span>
                  </button>
                </div>
              )}
            </section>
          </form>

          {/* Card 3: Change Password */}
          <section id="profile-security" className="fintech-card overflow-hidden scroll-mt-24">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF3F9] px-5 py-4 sm:px-6">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-[#0A1628]">
                    Change Password
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5B6E87]">
                    Use a unique password with at least 8 characters, mixed case, and a number or symbol.
                  </p>
                </div>
              </div>
              {(IS_EXTERNAL_FLASK_API ? profile.passwordUpdatedAt : passwordMeta?.updatedAt) && (
                <span className="text-xs text-[#64748B]">
                  Last updated{" "}
                  {formatDateTime(
                    (IS_EXTERNAL_FLASK_API
                      ? profile.passwordUpdatedAt
                      : passwordMeta?.updatedAt) as string
                  )}
                </span>
              )}
            </div>

            <form onSubmit={(e) => void handlePasswordSubmit(e)} noValidate className="p-5 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="pwd-current" className="block text-xs font-semibold text-[#0A1628]">
                    Current Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="pwd-current"
                      type={showPasswords.current ? "text" : "password"}
                      value={passwordForm.currentPassword}
                      onChange={(e) => handlePasswordChange("currentPassword", e.target.value)}
                      autoComplete="current-password"
                      placeholder="Enter your current password"
                      className={`w-full rounded-xl border pl-3.5 pr-11 py-2.5 text-sm text-[#0A1628] placeholder:text-[#8096B2] transition-colors focus:outline-none min-h-[44px] sm:min-h-[42px] ${
                        passwordErrors.currentPassword ? INPUT_ERROR : INPUT_NORMAL
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPasswords((p) => ({ ...p, current: !p.current }))
                      }
                      aria-label={showPasswords.current ? "Hide current password" : "Show current password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0A1628] cursor-pointer"
                    >
                      {showPasswords.current ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {passwordErrors.currentPassword && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {passwordErrors.currentPassword}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="pwd-new" className="block text-xs font-semibold text-[#0A1628]">
                    New Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="pwd-new"
                      type={showPasswords.next ? "text" : "password"}
                      value={passwordForm.newPassword}
                      onChange={(e) => handlePasswordChange("newPassword", e.target.value)}
                      autoComplete="new-password"
                      placeholder="Minimum 8 characters"
                      className={`w-full rounded-xl border pl-3.5 pr-11 py-2.5 text-sm text-[#0A1628] placeholder:text-[#8096B2] transition-colors focus:outline-none min-h-[44px] sm:min-h-[42px] ${
                        passwordErrors.newPassword ? INPUT_ERROR : INPUT_NORMAL
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPasswords((p) => ({ ...p, next: !p.next }))
                      }
                      aria-label={showPasswords.next ? "Hide new password" : "Show new password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0A1628] cursor-pointer"
                    >
                      {showPasswords.next ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {passwordErrors.newPassword && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {passwordErrors.newPassword}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="pwd-confirm" className="block text-xs font-semibold text-[#0A1628]">
                    Confirm Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="pwd-confirm"
                      type={showPasswords.confirm ? "text" : "password"}
                      value={passwordForm.confirmPassword}
                      onChange={(e) => handlePasswordChange("confirmPassword", e.target.value)}
                      autoComplete="new-password"
                      placeholder="Re-enter your new password"
                      className={`w-full rounded-xl border pl-3.5 pr-11 py-2.5 text-sm text-[#0A1628] placeholder:text-[#8096B2] transition-colors focus:outline-none min-h-[44px] sm:min-h-[42px] ${
                        passwordErrors.confirmPassword ? INPUT_ERROR : INPUT_NORMAL
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPasswords((p) => ({ ...p, confirm: !p.confirm }))
                      }
                      aria-label={showPasswords.confirm ? "Hide confirm password" : "Show confirm password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0A1628] cursor-pointer"
                    >
                      {showPasswords.confirm ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {passwordErrors.confirmPassword && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {passwordErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              {/* Password Strength Meter & Criteria */}
              {passwordForm.newPassword.length > 0 && (
                <div className="mt-4 border-t border-[#EEF3F9] pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#5B6E87]">Password strength</span>
                    <span className="font-semibold text-[#0A1628]">{passwordStrength.label}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1.5 rounded-full transition-colors duration-200 ${strengthColor(
                          step
                        )}`}
                      />
                    ))}
                  </div>
                  <ul className="mt-3 grid gap-1.5 text-xs sm:grid-cols-2">
                    {[
                      { ok: passwordStrength.checks.length, label: "At least 8 characters" },
                      { ok: passwordStrength.checks.uppercase, label: "One uppercase letter" },
                      { ok: passwordStrength.checks.lowercase, label: "One lowercase letter" },
                      { ok: passwordStrength.checks.numberOrSymbol, label: "One number or symbol" },
                    ].map((req) => (
                      <li
                        key={req.label}
                        className={`flex items-center gap-1.5 ${
                          req.ok ? "text-emerald-700 font-medium" : "text-[#64748B]"
                        }`}
                      >
                        <CheckCircle2
                          className={`h-3.5 w-3.5 shrink-0 ${
                            req.ok ? "text-emerald-600" : "text-[#CBDCEE]"
                          }`}
                        />
                        <span>{req.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {passwordBanner && (
                <div
                  role="status"
                  className={`animate-field-error mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    passwordBanner.type === "success"
                      ? "border-emerald-200 bg-emerald-50/80 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {passwordBanner.type === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                  )}
                  <span>{passwordBanner.text}</span>
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF3F9] pt-4">
                <p className="text-xs text-[#64748B]">
                  {IS_EXTERNAL_FLASK_API
                    ? "Synced securely with your configured authentication server."
                    : "Verified locally via SHA-256 digest until connected to the Flask backend."}
                </p>
                <button
                  type="submit"
                  disabled={isSavingPassword}
                  className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#0A1628] px-5 py-2 text-xs font-semibold text-white hover:bg-[#17335D] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {isSavingPassword ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  <span>{isSavingPassword ? "Updating…" : "Update Password"}</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>

      {/* Saved Calculations Table (preserves existing feature in full) */}
      <section id="profile-calculations" className="fintech-card overflow-hidden scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF3F9] px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-base font-bold text-[#0A1628]">Saved Calculations</h2>
            <p className="mt-0.5 text-xs text-[#5B6E87]">
              Restore or manage snapshots saved from the Tax Calculator
            </p>
          </div>
          <span className="text-xs text-[#64748B] font-mono tabular-nums">
            {savedCalculations.length}{" "}
            {savedCalculations.length === 1 ? "snapshot" : "snapshots"}
          </span>
        </div>

        {savedCalculations.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-[#5B6E87]">
            No saved calculations yet. Save a scenario from the Tax Calculator to review it here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFD] text-xs font-semibold text-[#5B6E87]">
                <tr>
                  <th className="px-5 py-3 sm:px-6">Label</th>
                  <th className="px-5 py-3 sm:px-6">FY</th>
                  <th className="px-5 py-3 sm:px-6 text-right">Old Regime</th>
                  <th className="px-5 py-3 sm:px-6 text-right">New Regime</th>
                  <th className="px-5 py-3 sm:px-6">Saved</th>
                  <th className="px-5 py-3 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F9]">
                {savedCalculations.map((calc) => (
                  <tr key={calc.id} className="hover:bg-[#FAFBFD] transition-colors">
                    <td className="px-5 py-3 sm:px-6 font-medium text-[#0A1628]">
                      {calc.label}
                    </td>
                    <td className="px-5 py-3 sm:px-6 text-xs text-[#64748B] font-mono tabular-nums">
                      {calc.result.financialYear}
                    </td>
                    <td className="px-5 py-3 sm:px-6 text-right font-mono text-[#0A1628] tabular-nums whitespace-nowrap">
                      {formatINR(calc.result.oldRegime.totalTaxPayable)}
                    </td>
                    <td className="px-5 py-3 sm:px-6 text-right font-mono text-[#0A1628] tabular-nums whitespace-nowrap">
                      {formatINR(calc.result.newRegime.totalTaxPayable)}
                    </td>
                    <td className="px-5 py-3 sm:px-6 text-xs text-[#64748B] whitespace-nowrap">
                      {formatDateTime(calc.savedAt)}
                    </td>
                    <td className="px-5 py-3 sm:px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => loadSnapshot(calc)}
                        className="mr-3 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                      >
                        <span>Load</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSnapshot(calc.id)}
                        aria-label={`Delete ${calc.label}`}
                        className="text-[#8096B2] hover:text-red-600 transition-colors cursor-pointer align-middle"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
