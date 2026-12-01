/**
 * Reduce-motion support (art-and-audio.md: every animation respects it).
 * Follows the OS setting; a settings toggle can override it later.
 */
let override: boolean | null = null;

export function reduceMotion(): boolean {
  if (override !== null) return override;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function setReduceMotion(value: boolean | null): void {
  override = value;
}
