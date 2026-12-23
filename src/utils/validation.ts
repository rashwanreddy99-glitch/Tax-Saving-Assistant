import { AgeCategory, DeductionDetails, IncomeDetails, UserProfile } from "../types/tax";

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

const MAX_REASONABLE_AMOUNT = 500_000_000; // ₹50 Crore safety guard

export function validateIncome(income: IncomeDetails): FieldErrors<IncomeDetails> {
  const errors: FieldErrors<IncomeDetails> = {};

  if (!Number.isFinite(income.salary) || income.salary < 0) {
    errors.salary = "Annual salary cannot be negative.";
  } else if (income.salary > MAX_REASONABLE_AMOUNT) {
    errors.salary = "Please enter an amount under ₹50 Cr.";
  }

  if (!Number.isFinite(income.houseProperty)) {
    errors.houseProperty = "Please enter a valid number.";
  } else if (income.houseProperty < -5_000_000 || income.houseProperty > MAX_REASONABLE_AMOUNT) {
    errors.houseProperty = "Enter a valid rental income or loss value.";
  }

  if (!Number.isFinite(income.business) || income.business < 0) {
    errors.business = "Business income must be 0 or greater.";
  } else if (income.business > MAX_REASONABLE_AMOUNT) {
    errors.business = "Please enter an amount under ₹50 Cr.";
  }

  if (!Number.isFinite(income.capitalGains) || income.capitalGains < 0) {
    errors.capitalGains = "Capital gains must be 0 or greater.";
  } else if (income.capitalGains > MAX_REASONABLE_AMOUNT) {
    errors.capitalGains = "Please enter an amount under ₹50 Cr.";
  }

  if (!Number.isFinite(income.interestIncome) || income.interestIncome < 0) {
    errors.interestIncome = "Interest income must be 0 or greater.";
  } else if (income.interestIncome > MAX_REASONABLE_AMOUNT) {
    errors.interestIncome = "Please enter an amount under ₹50 Cr.";
  }

  if (!Number.isFinite(income.otherIncome) || income.otherIncome < 0) {
    errors.otherIncome = "Other income must be 0 or greater.";
  } else if (income.otherIncome > MAX_REASONABLE_AMOUNT) {
    errors.otherIncome = "Please enter an amount under ₹50 Cr.";
  }

  (["stcg111A", "ltcg112A", "ltcg112", "lottery115BB", "vda115BBH"] as const).forEach((key) => {
    const val = income[key] ?? 0;
    if (!Number.isFinite(val) || val < 0) {
      errors[key] = "Amount must be 0 or greater.";
    } else if (val > MAX_REASONABLE_AMOUNT) {
      errors[key] = "Please enter an amount under ₹50 Cr.";
    }
  });

  return errors;
}

export function validateDeductions(
  deductions: DeductionDetails,
  salary: number,
  ageCategory: AgeCategory
): { errors: FieldErrors<DeductionDetails>; warnings: FieldErrors<DeductionDetails> } {
  const errors: FieldErrors<DeductionDetails> = {};
  const warnings: FieldErrors<DeductionDetails> = {};

  (Object.keys(deductions) as Array<keyof DeductionDetails>).forEach((key) => {
    const val = deductions[key] ?? 0;
    if (!Number.isFinite(val) || val < 0) {
      errors[key] = "Deduction amount cannot be negative.";
    } else if (val > MAX_REASONABLE_AMOUNT) {
      errors[key] = "Please enter a valid deduction amount.";
    }
  });

  if (deductions.section80C > 150_000) {
    warnings.section80C = "Exceeds ₹1,50,000 limit; backend will cap allowed amount at ₹1,50,000.";
  }

  const max80D = ageCategory === "under60" ? 75_000 : 100_000;
  if (deductions.section80D > max80D) {
    warnings.section80D = `Exceeds ₹${max80D.toLocaleString("en-IN")} combined limit for your age bracket; capped automatically.`;
  }

  if (deductions.section80CCD1B > 50_000) {
    warnings.section80CCD1B = "Exceeds ₹50,000 NPS Tier-1 limit; backend will cap allowed amount at ₹50,000.";
  }

  if ((deductions.section80CCD2 ?? 0) > 0 && salary > 0 && (deductions.section80CCD2 ?? 0) > salary * 0.14) {
    warnings.section80CCD2 = "Exceeds 14% of annual salary (New Regime limit); capped automatically.";
  } else if ((deductions.section80CCD2 ?? 0) > 0 && salary <= 0) {
    warnings.section80CCD2 = "Employer NPS deduction requires annual salary income.";
  }

  if (deductions.homeLoanInterest > 200_000) {
    warnings.homeLoanInterest = "Exceeds ₹2,00,000 self-occupied Section 24(b) cap; capped automatically.";
  }

  if (deductions.hraExemption > 0 && salary <= 0) {
    warnings.hraExemption = "HRA exemption is only eligible when annual salary income is greater than ₹0.";
  } else if (salary > 0 && deductions.hraExemption > salary) {
    errors.hraExemption = "HRA exemption cannot exceed your annual salary.";
  }

  return { errors, warnings };
}

export function validateProfile(profile: UserProfile): FieldErrors<UserProfile> {
  const errors: FieldErrors<UserProfile> = {};

  if (!profile.fullName || profile.fullName.trim().length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  } else if (profile.fullName.trim().length > 100) {
    errors.fullName = "Full name must be 100 characters or fewer.";
  }

  if (!profile.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) {
    errors.email = "Please enter a valid email address.";
  }

  if (profile.phone.trim() && profile.phone.replace(/\D/g, "").length < 8) {
    errors.phone = "Enter a valid phone number (at least 8 digits).";
  } else if (profile.phone.trim().length > 20) {
    errors.phone = "Phone number is too long.";
  }

  if (profile.username && profile.username.trim()) {
    const uname = profile.username.trim();
    if (uname.length < 3 || uname.length > 30) {
      errors.username = "Username must be between 3 and 30 characters.";
    } else if (!/^[a-zA-Z0-9._-]+$/.test(uname)) {
      errors.username = "Use only letters, numbers, dots, underscores, or hyphens.";
    }
  }

  if (profile.dateOfBirth && profile.dateOfBirth.trim()) {
    const dob = new Date(`${profile.dateOfBirth}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (Number.isNaN(dob.getTime())) {
      errors.dateOfBirth = "Please select a valid date of birth.";
    } else if (dob > today) {
      errors.dateOfBirth = "Date of birth cannot be in the future.";
    } else if (dob.getFullYear() < 1900) {
      errors.dateOfBirth = "Please enter a realistic birth year.";
    }
  }

  if (profile.address && profile.address.trim().length > 240) {
    errors.address = "Address must be 240 characters or fewer.";
  }

  if (profile.bio && profile.bio.trim().length > 300) {
    errors.bio = "Bio must be 300 characters or fewer.";
  }

  if (profile.panMasked.trim() && profile.panMasked.trim().length < 5) {
    errors.panMasked = "Enter a valid masked PAN reference (e.g., ABCPK****F).";
  }

  return errors;
}

export interface PasswordChangeValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too weak" | "Weak" | "Fair" | "Good" | "Strong";
  checks: {
    length: boolean;
    uppercase: boolean;
    lowercase: boolean;
    numberOrSymbol: boolean;
  };
}

export function getPasswordStrength(password: string): PasswordStrength {
  const checks = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    numberOrSymbol: /[\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
  };
  const score = (Number(checks.length) +
    Number(checks.uppercase) +
    Number(checks.lowercase) +
    Number(checks.numberOrSymbol)) as 0 | 1 | 2 | 3 | 4;

  const labels: Record<0 | 1 | 2 | 3 | 4, PasswordStrength["label"]> = {
    0: "Too weak",
    1: "Weak",
    2: "Fair",
    3: "Good",
    4: "Strong",
  };

  return { score, label: labels[score], checks };
}

export function validatePasswordPolicy(password: string): string | undefined {
  if (!password) {
    return "Enter a password.";
  }
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (password.length > 128) {
    return "Password must be 128 characters or fewer.";
  }
  const strength = getPasswordStrength(password);
  if (!strength.checks.uppercase || !strength.checks.lowercase || !strength.checks.numberOrSymbol) {
    return "Include uppercase, lowercase, and a number or symbol.";
  }
  return undefined;
}

export function validatePasswordChange(
  values: PasswordChangeValues
): FieldErrors<PasswordChangeValues> {
  const errors: FieldErrors<PasswordChangeValues> = {};

  if (!values.currentPassword) {
    errors.currentPassword = "Enter your current password.";
  }

  if (!values.newPassword) {
    errors.newPassword = "Enter a new password.";
  } else if (values.currentPassword && values.newPassword === values.currentPassword) {
    errors.newPassword = "New password must be different from your current password.";
  } else {
    const policyError = validatePasswordPolicy(values.newPassword);
    if (policyError) {
      errors.newPassword = policyError.replace("Password must", "New password must");
    }
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Confirm your new password.";
  } else if (values.newPassword !== values.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

export function hasErrors<T extends object>(errors: FieldErrors<T>): boolean {
  return Object.values(errors).some(Boolean);
}
