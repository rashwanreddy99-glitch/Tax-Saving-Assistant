import React from "react";
import { formatINR } from "../utils/format";
import { InfoTooltip } from "./InfoTooltip";
import { AnimatedProgressBar } from "./MotionPrimitives";

interface CurrencyFieldProps {
  id: string;
  label: string;
  description?: string;
  tooltip?: string;
  metaText?: string;
  icon?: React.ReactNode;
  value: number;
  onChange: (value: number) => void;
  allowNegative?: boolean;
  capHint?: number | null;
  minAllowed?: number;
  errorText?: string;
  warningText?: string;
  disabled?: boolean;
}

export const CurrencyField: React.FC<CurrencyFieldProps> = ({
  id,
  label,
  description,
  tooltip,
  metaText,
  icon,
  value,
  onChange,
  allowNegative = false,
  capHint = null,
  minAllowed,
  errorText,
  warningText,
  disabled = false,
}) => {
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const raw = e.target.value;
    if (raw === "" || (allowNegative && raw === "-")) {
      onChange(0);
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    onChange(allowNegative ? Math.round(parsed) : Math.max(0, Math.round(parsed)));
  };

  const utilizationPct =
    capHint && capHint > 0 ? Math.min(100, Math.round((Math.max(0, value) / capHint) * 100)) : null;
  const exceedsCap = Boolean(capHint && value > capHint);
  const belowMin = minAllowed !== undefined && value < minAllowed;

  const borderClass = errorText
    ? "border-red-300 bg-red-50/30"
    : disabled
      ? "border-[#E6EFF8] bg-[#F5F8FC]/70"
      : "border-[#E2EBF5] bg-[#FAFBFD] hover:border-[#CADBF0] focus-within:border-[#2563EB] focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.1)]";

  return (
    <div className={`group rounded-xl border p-4 transition-all duration-150 ${borderClass}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {icon && (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
              {icon}
            </span>
          )}
          <div className="flex items-center gap-1.5 min-w-0">
            <label htmlFor={id} className="truncate text-[13.5px] font-semibold text-[#0A1628]">
              {label}
            </label>
            {tooltip && <InfoTooltip text={tooltip} />}
          </div>
        </div>
        {metaText && (
          <span className="text-[11px] font-medium text-[#5B6E87] shrink-0">{metaText}</span>
        )}
      </div>

      {description && (
        <p className="mt-1.5 text-xs leading-relaxed text-[#5B6E87]">{description}</p>
      )}

      <div className="relative mt-3 flex items-center">
        <span className="pointer-events-none absolute left-3.5 font-mono text-sm font-medium text-[#64748B]">
          ₹
        </span>
        <input
          id={id}
          type="number"
          step="1000"
          disabled={disabled}
          value={value === 0 ? "" : value}
          onChange={handleInputChange}
          placeholder="0"
          aria-invalid={Boolean(errorText)}
          className={`w-full rounded-lg border py-2.5 pl-8 pr-28 font-mono text-sm font-medium tabular-nums placeholder:text-[#9AB0C8] focus:outline-none transition-colors ${
            errorText
              ? "border-red-300 bg-white text-red-900 focus:border-red-500"
              : disabled
                ? "border-[#E2EBF5] bg-[#F8FAFD] text-[#475E7A] cursor-not-allowed"
                : "border-[#D4E2F1] bg-white text-[#0A1628] focus:border-[#2563EB]"
          }`}
        />
        <span className="pointer-events-none absolute right-3 font-mono text-[11px] font-medium text-[#64748B] tabular-nums">
          {value !== 0 ? formatINR(value) : "₹0"}
        </span>
      </div>

      {errorText && (
        <p className="animate-field-error mt-2 text-[11px] font-semibold text-red-600">{errorText}</p>
      )}

      {!errorText && (warningText || belowMin) && (
        <p className="animate-field-error mt-2 text-[11px] font-medium text-amber-700">
          {warningText || `Values below ${formatINR(minAllowed!)} are capped during set-off.`}
        </p>
      )}

      {utilizationPct !== null && (
        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[11px] text-[#5B6E87]">
            <span>
              {exceedsCap
                ? `Above statutory ceiling — capped at ${formatINR(capHint!)}`
                : `${utilizationPct}% of ${formatINR(capHint!)} used`}
            </span>
            {!exceedsCap && capHint && value < capHint && (
              <span className="font-mono font-medium tabular-nums text-[#2563EB] transition-colors">
                {formatINR(capHint - value)} left
              </span>
            )}
          </div>
          <div className="mt-1.5">
            <AnimatedProgressBar
              value={Math.max(0, value)}
              max={capHint!}
              heightClassName="h-1.5"
              trackClassName="bg-[#E6EFF8]"
              barClassName={exceedsCap ? "bg-amber-500" : utilizationPct === 100 ? "bg-emerald-600" : "bg-[#2563EB]"}
              ariaLabel={`${label} statutory limit utilization`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
