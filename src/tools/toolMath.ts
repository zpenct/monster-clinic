/**
 * Pure maths for the four tools (no Phaser), so it can be tested in Node.
 *
 * - ECG strips: scroll speed, playback rate and the moment a beat passes.
 * - Thermometer: where the mercury ends on the 35-42 degree scale.
 * - X-ray lens: whether the glass is over the highlighted region.
 */
import type { Rhythm } from '../core/types';
import { PROPS } from '../ui/layout';

// ─── ECG ─────────────────────────────────────────────────────────────────────

export interface EcgLoop {
  /** BPM the strip was recorded at. */
  baseBpm: number;
  /** Strip width in px (the texture width). */
  width: number;
  /** Beats drawn in one strip. */
  beats: number;
  /** x of each R peak inside the strip, in px (mirrors tools/gen_items.py, make_ecg). */
  peaks: readonly number[];
}

export const ECG_LOOPS: Record<Rhythm, EcgLoop> = {
  normal: { baseBpm: 72, width: 192, beats: 2, peaks: [32, 128] },
  fast: { baseBpm: 120, width: 192, beats: 3, peaks: [21.3, 85.3, 149.3] },
  slow: { baseBpm: 40, width: 192, beats: 1, peaks: [64] },
  irregular: { baseBpm: 75, width: 384, beats: 5, peaks: [28, 107.3, 170.3, 250.7, 344] },
};

/** Playback rate: the case BPM divided by the BPM the loop was recorded at. */
export function ecgRate(rhythm: Rhythm, bpm: number): number {
  return bpm / ECG_LOOPS[rhythm].baseBpm;
}

/** Strip scroll speed in px per second. At rate 1 the strip repeats once per recorded loop. */
export function ecgScrollSpeed(rhythm: Rhythm, bpm: number): number {
  const loop = ECG_LOOPS[rhythm];
  const loopSeconds = (loop.beats * 60) / loop.baseBpm;
  return (loop.width / loopSeconds) * ecgRate(rhythm, bpm);
}

/**
 * How many R peaks crossed screen x = `cursorX` while the strip scrolled from
 * `prevOffset` to `nextOffset` (px, never wrapped). The strip moves left.
 */
export function ecgBeatsPassed(prevOffset: number, nextOffset: number, rhythm: Rhythm, cursorX: number): number {
  const { width, peaks } = ECG_LOOPS[rhythm];
  let count = 0;
  for (const p of peaks) {
    const at = (((p - cursorX) % width) + width) % width;
    count += Math.floor((nextOffset - at) / width) - Math.floor((prevOffset - at) / width);
  }
  return count;
}

// ─── Thermometer ─────────────────────────────────────────────────────────────

/** Top of the empty channel and the top of the always-red neck, in prop pixels. */
export const THERMOMETER_CHANNEL = { top: 8, neck: 116 } as const;

/** Prop-local y where the mercury column ends for a reading. Clamped to the channel. */
export function mercuryTopY(celsius: number): number {
  const t = PROPS.thermometer;
  const y = Math.round(t.zeroY - (celsius - t.minC) * t.pxPerDegree);
  return Math.min(THERMOMETER_CHANNEL.neck, Math.max(THERMOMETER_CHANNEL.top, y));
}

/** True when the reading is below the first mark of the scale (35 degrees). */
export function belowScale(celsius: number): boolean {
  return celsius < PROPS.thermometer.minC;
}

/** "39.4 °C" with one decimal. */
export function formatCelsius(celsius: number): string {
  return `${celsius.toFixed(1)} °C`;
}

// ─── X-ray lens ──────────────────────────────────────────────────────────────

export interface Point {
  x: number;
  y: number;
}

export interface Region extends Point {
  r: number;
}

/**
 * True when the lens glass is over the region. All values are in film pixels.
 * The glass may be off-centre by half the region radius and still count.
 */
export function lensFindsRegion(lens: Point, region: Region, glassRadius: number = PROPS.lens.glassRadius): boolean {
  const d = Math.hypot(lens.x - region.x, lens.y - region.y);
  return d <= glassRadius + region.r / 2;
}

/** Keep a point inside a w x h film. */
export function clampToFilm(p: Point, w: number = PROPS.xray.window.w, h: number = PROPS.xray.window.h): Point {
  return { x: Math.min(w, Math.max(0, p.x)), y: Math.min(h, Math.max(0, p.y)) };
}
