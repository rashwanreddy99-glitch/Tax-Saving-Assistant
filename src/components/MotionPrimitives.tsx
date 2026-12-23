import React, { useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { computeBarPercent, interpolateValue, shouldSkipCountAnimation } from "../utils/motionMath";

/**
 * Tracks the user's prefers-reduced-motion accessibility preference reactively.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

interface AnimatedNumberProps {
  value: number;
  formatter: (val: number) => string;
  duration?: number;
  className?: string;
}

/**
 * Smoothly animates numeric values (income, deductions, tax payable, savings)
 * using requestAnimationFrame with clean cancellation on unmount or value change.
 * Always renders exact final value when prefers-reduced-motion is enabled.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  formatter,
  duration = 560,
  className = "",
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(() => (reducedMotion ? value : 0));
  const lastValueRef = useRef<number>(reducedMotion ? value : 0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const from = lastValueRef.current;
    const to = Number.isFinite(value) ? value : 0;

    if (shouldSkipCountAnimation(from, to, reducedMotion)) {
      lastValueRef.current = to;
      setDisplayValue(to);
      return;
    }

    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const next = interpolateValue(from, to, progress);
      lastValueRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        lastValueRef.current = to;
        setDisplayValue(to);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [value, duration, reducedMotion]);

  return (
    <span className={`tabular-nums ${className}`} data-final-value={value}>
      {formatter(displayValue)}
    </span>
  );
};

interface RevealBlockProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
  variant?: "up" | "fade" | "scale";
}

/**
 * Lightweight compositor-only entrance wrapper with stagger delay.
 */
export const RevealBlock: React.FC<RevealBlockProps> = ({
  children,
  delayMs = 0,
  className = "",
  variant = "up",
}) => {
  const animClass =
    variant === "fade"
      ? "animate-fade-in"
      : variant === "scale"
        ? "animate-scale-in"
        : "animate-slide-up";

  return (
    <div
      className={`${animClass} ${className}`}
      style={delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
};

interface CollapsiblePanelProps {
  isOpen: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Smooth accordion reveal using CSS grid-template-rows (no JS height measurement, no layout thrash).
 */
export const CollapsiblePanel: React.FC<CollapsiblePanelProps> = ({
  isOpen,
  children,
  className = "",
}) => {
  return (
    <div
      aria-hidden={!isOpen}
      className={`grid transition-[grid-template-rows,opacity] duration-260 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
      } ${className}`}
    >
      <div className="overflow-hidden">
        <div
          className={`transition-transform duration-260 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isOpen ? "translate-y-0" : "-translate-y-1.5"
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

interface AnimatedProgressBarProps {
  value: number;
  max: number;
  trackClassName?: string;
  barClassName?: string;
  heightClassName?: string;
  ariaLabel?: string;
}

/**
 * GPU-accelerated horizontal progress bar using transform: scaleX(...) with smooth easing.
 */
export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  value,
  max,
  trackClassName = "bg-[#EEF3F9]",
  barClassName = "bg-[#2563EB]",
  heightClassName = "h-2",
  ariaLabel,
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const targetPct = computeBarPercent(value, max);
  const [renderedPct, setRenderedPct] = useState<number>(() => (reducedMotion ? targetPct : 0));

  useEffect(() => {
    if (reducedMotion) {
      setRenderedPct(targetPct);
      return;
    }
    const raf = requestAnimationFrame(() => setRenderedPct(targetPct));
    return () => cancelAnimationFrame(raf);
  }, [targetPct, reducedMotion]);

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(targetPct)}
      className={`w-full overflow-hidden rounded-full ${heightClassName} ${trackClassName}`}
    >
      <div
        className={`relative h-full w-full origin-left rounded-full transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${barClassName}`}
        style={{ transform: `scaleX(${renderedPct / 100})` }}
      />
    </div>
  );
};

/**
 * Three-dot staggered typing indicator for the AI Tax Advisor while waiting for responses.
 */
export const TypingDots: React.FC<{ label?: string }> = ({
  label = "Analysing your tax profile…",
}) => (
  <div className="inline-flex items-center gap-2.5 text-xs font-medium text-[#475E7A]">
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
    </span>
    <span>{label}</span>
  </div>
);

interface ExportStatusButtonProps {
  onClick: () => Promise<void> | void;
  disabled?: boolean;
  className?: string;
  idleLabel: string;
  loadingLabel?: string;
  successLabel?: string;
  successIconClassName?: string;
  idleIcon: React.ReactNode;
}

/**
 * Async button wrapper that smoothly transitions between idle, loading spinner, and success checkmark.
 */
export const ExportStatusButton: React.FC<ExportStatusButtonProps> = ({
  onClick,
  disabled = false,
  className = "",
  idleLabel,
  loadingLabel = "Generating PDF…",
  successLabel = "PDF Ready",
  successIconClassName = "text-emerald-300",
  idleIcon,
}) => {
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handlePress = async () => {
    if (disabled || status === "loading") return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setStatus("loading");
    try {
      await onClick();
      setStatus("success");
      timerRef.current = window.setTimeout(() => {
        setStatus("idle");
      }, 1900);
    } catch {
      setStatus("idle");
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handlePress()}
      disabled={disabled || status === "loading"}
      className={`btn-motion inline-flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer disabled:opacity-55 ${className}`}
    >
      {status === "loading" ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          <span>{loadingLabel}</span>
        </>
      ) : status === "success" ? (
        <>
          <Check className={`h-4 w-4 shrink-0 animate-pop-in ${successIconClassName}`} />
          <span>{successLabel}</span>
        </>
      ) : (
        <>
          {idleIcon}
          <span>{idleLabel}</span>
        </>
      )}
    </button>
  );
};
