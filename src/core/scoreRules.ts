/**
 * Scoring rules — pure functions, no Phaser.
 *
 * Base: 100 points per correct diagnosis. Sharp Eye bonus: +50 when the
 * diagnosis was made with at most 2 tools. Wrong answers score 0 and cost a
 * heart. Sharp Eye is a per-case scoring bonus only, never a badge.
 */

export const BASE_POINTS = 100;
export const SHARP_EYE_BONUS = 50;
export const SHARP_EYE_MAX_TOOLS = 2;

export const pointsFor = (correct: boolean, toolsUsed: number): number =>
  correct ? BASE_POINTS + (toolsUsed <= SHARP_EYE_MAX_TOOLS ? SHARP_EYE_BONUS : 0) : 0;

/** °C → °F, one decimal. */
export const celsiusToFahrenheit = (c: number): number => c * (9 / 5) + 32;

/** °F → °C, one decimal. */
export const fahrenheitToCelsius = (f: number): number => (f - 32) * (5 / 9);

/** Round to one decimal place. */
export const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Format a temperature reading for display, e.g. 39.4 °C / 103.0 °F. */
export const formatTemperature = (c: number, unit: 'C' | 'F'): string =>
  unit === 'C'
    ? `${round1(c).toFixed(1)} °C`
    : `${round1(celsiusToFahrenheit(c)).toFixed(1)} °F`;
