import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/gameData';
import {
  ECG_LOOPS,
  belowScale,
  clampToFilm,
  ecgBeatsPassed,
  ecgRate,
  ecgScrollSpeed,
  formatCelsius,
  lensFindsRegion,
  mercuryTopY,
} from '../../src/tools/toolMath';
import { PROPS } from '../../src/ui/layout';
import type { Rhythm } from '../../src/core/types';

const cases = loadGameData().cases;

const RHYTHMS: Rhythm[] = ['normal', 'fast', 'slow', 'irregular'];

describe('ECG playback', () => {
  it('uses the recorded base BPM (normal 72, fast 120, slow 40, irregular 75)', () => {
    expect(ECG_LOOPS.normal.baseBpm).toBe(72);
    expect(ECG_LOOPS.fast.baseBpm).toBe(120);
    expect(ECG_LOOPS.slow.baseBpm).toBe(40);
    expect(ECG_LOOPS.irregular.baseBpm).toBe(75);
  });

  it('rate is case BPM divided by loop BPM', () => {
    expect(ecgRate('normal', 72)).toBe(1);
    expect(ecgRate('fast', 110)).toBeCloseTo(110 / 120);
    expect(ecgRate('slow', 48)).toBeCloseTo(1.2);
  });

  it('scroll speed scales with the same rate', () => {
    for (const r of RHYTHMS) {
      const base = ECG_LOOPS[r].baseBpm;
      expect(ecgScrollSpeed(r, base * 2)).toBeCloseTo(ecgScrollSpeed(r, base) * 2);
    }
  });

  it('at base BPM the strip repeats once per recorded loop', () => {
    // normal: 2 beats at 72 BPM = 1.667 s for 192 px.
    expect(ecgScrollSpeed('normal', 72)).toBeCloseTo(192 / (120 / 72));
    // irregular: 5 beats at 75 BPM = 4 s for 384 px.
    expect(ecgScrollSpeed('irregular', 75)).toBeCloseTo(96);
  });

  it('shows one beat per 60/bpm seconds for every case', () => {
    for (const c of cases) {
      const { rhythm, bpm } = c.findings.stethoscope;
      const speed = ecgScrollSpeed(rhythm, bpm);
      // Count beats over 60 s of scrolling.
      const beats = ecgBeatsPassed(0, speed * 60, rhythm, 96);
      // Irregular strips have their beats unevenly spaced, so allow a beat of slack.
      expect(Math.abs(beats - bpm)).toBeLessThanOrEqual(rhythm === 'irregular' ? 5 : 1);
    }
  });

  it('counts a peak once when it crosses the cursor, also across a wrap', () => {
    // normal: peaks at 32 and 128, cursor 96 -> crossings at offsets 128 - 96 = 32... 32-96 wraps to 128.
    expect(ecgBeatsPassed(0, 31, 'normal', 96)).toBe(0);
    expect(ecgBeatsPassed(31, 33, 'normal', 96)).toBe(1);
    expect(ecgBeatsPassed(127, 129, 'normal', 96)).toBe(1);
    expect(ecgBeatsPassed(191, 193, 'normal', 96)).toBe(0);
    expect(ecgBeatsPassed(0, 192, 'normal', 96)).toBe(2);
  });
});

describe('thermometer', () => {
  it('puts 35.0 at the zero mark and 13 px per degree above it', () => {
    expect(mercuryTopY(35)).toBe(PROPS.thermometer.zeroY);
    expect(mercuryTopY(36)).toBe(PROPS.thermometer.zeroY - 13);
    expect(mercuryTopY(39.4)).toBe(Math.round(112 - 4.4 * 13));
  });

  it('keeps the column inside the channel', () => {
    expect(mercuryTopY(34.2)).toBe(116);
    expect(mercuryTopY(20)).toBe(116);
    expect(mercuryTopY(60)).toBe(8);
  });

  it('flags readings below the scale', () => {
    expect(belowScale(34.2)).toBe(true);
    expect(belowScale(35)).toBe(false);
    expect(belowScale(39.4)).toBe(false);
  });

  it('formats one decimal with the unit', () => {
    expect(formatCelsius(39.4)).toBe('39.4 °C');
    expect(formatCelsius(36)).toBe('36.0 °C');
  });

  it('every case reading fits the 35-42 scale or is flagged', () => {
    for (const c of cases) {
      const t = c.findings.thermometer.celsius;
      expect(belowScale(t) || (t >= PROPS.thermometer.minC && t <= PROPS.thermometer.maxC)).toBe(true);
    }
  });
});

describe('X-ray lens', () => {
  const region = { x: 64, y: 94, r: 20 };

  it('finds the region when the glass is over it', () => {
    expect(lensFindsRegion({ x: 64, y: 94 }, region)).toBe(true);
    expect(lensFindsRegion({ x: 80, y: 100 }, region)).toBe(true);
  });

  it('misses when the glass is far away', () => {
    expect(lensFindsRegion({ x: 20, y: 20 }, region)).toBe(false);
    expect(lensFindsRegion({ x: 128, y: 94 }, region)).toBe(false);
  });

  it('the lens start spot never finds a region', () => {
    for (const c of cases) {
      const r = c.findings.xray.region;
      if (r) expect(lensFindsRegion({ x: 20, y: 20 }, r)).toBe(false);
    }
  });

  it('keeps a point inside the film', () => {
    expect(clampToFilm({ x: -5, y: 400 })).toEqual({ x: 0, y: PROPS.xray.window.h });
    expect(clampToFilm({ x: 300, y: 10 })).toEqual({ x: PROPS.xray.window.w, y: 10 });
  });
});
