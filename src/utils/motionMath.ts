/**
 * Pure math utilities for smooth, deterministic UI count-up and progress animations.
 * Zero side effects; safe to unit test in Node.
 */

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/** Smooth decelerating curve suitable for fintech KPI count-ups. */
export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

/** Slightly firmer deceleration curve for bars and highlight settles. */
export function easeOutQuart(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

/** Interpolate between start and target using an eased progress fraction. */
export function interpolateValue(start: number, target: number, progress: number): number {
  const safeStart = Number.isFinite(start) ? start : 0;
  const safeTarget = Number.isFinite(target) ? target : 0;
  const eased = easeOutCubic(progress);
  return safeStart + (safeTarget - safeStart) * eased;
}

/** Compute clamped percentage (0..100) for animated progress bars. */
export function computeBarPercent(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  const pct = (Math.max(0, value) / max) * 100;
  return Math.min(100, Math.round(pct * 10) / 10);
}

/**
 * Determine whether a numeric animation should snap immediately instead of tweening.
 */
export function shouldSkipCountAnimation(
  from: number,
  to: number,
  reducedMotion: boolean
): boolean {
  if (reducedMotion) return true;
  if (!Number.isFinite(from) || !Number.isFinite(to)) return true;
  return Math.abs(to - from) < 0.01;
}
