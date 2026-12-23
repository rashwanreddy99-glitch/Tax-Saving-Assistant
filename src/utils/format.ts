export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: showDecimals ? 2 : 0,
    minimumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function formatCompactINR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`;
  if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(2)} L`;
  if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1)}K`;
  return `${sign}₹${Math.round(abs).toLocaleString("en-IN")}`;
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getAgeCategoryLabel(category: string): string {
  switch (category) {
    case "senior60to79":
      return "Senior Citizen (60–79 yrs)";
    case "superSenior80Plus":
      return "Super Senior (80+ yrs)";
    default:
      return "Individual (Below 60 yrs)";
  }
}

export function getEmploymentLabel(type: string): string {
  switch (type) {
    case "self_employed":
      return "Self-Employed / Freelancer";
    case "business":
      return "Business Owner";
    case "retired":
      return "Retired / Pensioner";
    default:
      return "Salaried Employee";
  }
}
