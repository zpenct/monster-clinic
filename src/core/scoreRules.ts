/**
 * Task 2.2 — Scoring rules — pure functions, no Phaser.
 *
 * Base: 100 points per correct diagnosis. Sharp Eye bonus: +50 when the
 * diagnosis was made with at most 2 tools. Wrong answers score 0 and cost a
 * reputation point. Sharp Eye is a per-case scoring bonus only, never a badge.
 *
 * Requirements: 4.5, 9.1
 */

export const BASE_POINTS = 100;
export const SHARP_EYE_BONUS = 50;
export const SHARP_EYE_MAX_TOOLS = 2;
export const REPORT_POINTS = 200; // per correct first-try report question

/**
 * Points for a single case diagnosis.
 */
export const caseScore = (cured: boolean, toolsUsed: number): number =>
  cured ? BASE_POINTS + (toolsUsed <= SHARP_EYE_MAX_TOOLS ? SHARP_EYE_BONUS : 0) : 0;

/**
 * Points for a report question (map).
 */
export const reportScore = (correctFirstTry: boolean): number =>
  correctFirstTry ? REPORT_POINTS : 0;

/**
 * Alias for backwards compatibility with existing tests.
 */
export const pointsFor = (correct: boolean, toolsUsed: number): number =>
  caseScore(correct, toolsUsed);

/** °C → °F, one decimal. */
export const celsiusToFahrenheit = (c: number): number => c * (9 / 5) + 32;

/** °F → °C, one decimal. */
export const fahrenheitToCelsius = (f: number): number => (f - 32) * (5 / 9);

/** Round to one decimal place. */
export const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Convert temperature. */
export const cToF = (c: number): number => round1(celsiusToFahrenheit(c));

/** Format a temperature reading for display, e.g. 39.4 °C / 103.0 °F. */
export const formatTemperature = (c: number, unit: 'C' | 'F'): string =>
  unit === 'C'
    ? `${round1(c).toFixed(1)} °C`
    : `${round1(celsiusToFahrenheit(c)).toFixed(1)} °F`;
