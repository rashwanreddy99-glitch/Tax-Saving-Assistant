import React from "react";

interface BrandLogoProps {
  compact?: boolean;
  iconOnly?: boolean;
  inverted?: boolean;
  subtitle?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  iconOnly = false,
  inverted = false,
  subtitle,
}) => {
  const gradId = inverted ? "tsa-grad-inv" : "tsa-grad";
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width={compact ? "32" : "34"}
        height={compact ? "32" : "34"}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={inverted ? "#3B82F6" : "#2563EB"} />
            <stop offset="100%" stopColor={inverted ? "#1D4ED8" : "#0A1628"} />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="10" fill={`url(#${gradId})`} />
        <path
          d="M12.5 11H23.5M12.5 15.5H23.5M17.4 11C19.6 11 21.3 12.6 21.3 14.6C21.3 16.6 19.6 18.2 17.4 18.2H13L20.8 25"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!iconOnly && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-display font-bold tracking-tight ${
              compact ? "text-[15px]" : "text-[16.5px]"
            } ${inverted ? "text-white" : "text-[#0A1628]"}`}
          >
            Tax Saving Assistant
          </span>
          {subtitle && (
            <span
              className={`mt-1 text-[10px] font-medium tracking-wide ${
                inverted ? "text-[#93B4E0]" : "text-[#5B6E87]"
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
};
