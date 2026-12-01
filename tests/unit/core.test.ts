/**
 * Task 2.5 — Unit tests for scoring, conversion, and every ShiftManager transition.
 * Requirements: 9.2, 9.3, 9.4
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  pointsFor,
  celsiusToFahrenheit,
  fahrenheitToCelsius,
  round1,
  formatTemperature,
  BASE_POINTS,
  SHARP_EYE_BONUS,
} from '../../src/core/scoreRules';
import { mulberry32 } from '../../src/core/rng';
import { ShiftManager, MemoryCaseRepository } from '../../src/core/ShiftManager';
import type { Case, DiagnosisDef } from '../../src/core/types';

// ─── Fixtures ──────────────────────────────────────────────────────────────

const DIAGNOSES: DiagnosisDef[] = [
  { id: 'iron-deficiency-anemia', label: 'Iron-deficiency anemia' },
  { id: 'bone-fracture', label: 'Bone fracture' },
  { id: 'fever-infection', label: 'Fever from an infection' },
  { id: 'arrhythmia', label: 'Irregular heartbeat (arrhythmia)' },
  { id: 'osteoporosis', label: 'Osteoporosis' },
  { id: 'hypothermia', label: 'Hypothermia' },
];

function makeCase(id: string, diagnosis: string, distractors: [string, string]): Case {
  return {
    id,
    patient: { name: id, sprite: id, complaint: 'I feel unwell.' },
    findings: {
      xray: { view: 'normal', caption: 'Bones look normal.' },
      stethoscope: { rhythm: 'normal', bpm: 72, caption: 'Normal heartbeat.' },
      thermometer: { celsius: 36.8, caption: 'Normal temperature.' },
      microscope: { view: 'normal', caption: 'Normal blood.' },
    },
    keyEvidence: ['microscope'],
    diagnosis,
    distractors,
    fact: { text: 'A fact.', source: { org: 'Example', url: 'https://example.com' } },
  };
}

/** 5 non-stretch MVP cases mirroring the design table. */
const MVP_CASES: Case[] = [
  makeCase('vampire-anemia', 'iron-deficiency-anemia', ['hypothermia', 'arrhythmia']),
  makeCase('mummy-fracture', 'bone-fracture', ['osteoporosis', 'iron-deficiency-anemia']),
  makeCase('werewolf-fever', 'fever-infection', ['iron-deficiency-anemia', 'hypothermia']),
  makeCase('frank-arrhythmia', 'arrhythmia', ['fever-infection', 'osteoporosis']),
  makeCase('skeleton-osteoporosis', 'osteoporosis', ['bone-fracture', 'arrhythmia']),
];

const STRETCH_CASE: Case = {
  ...makeCase('ghost-hypothermia', 'hypothermia', ['fever-infection', 'arrhythmia']),
  stretch: true,
};

function makeRepo(includStretch = false) {
  return new MemoryCaseRepository({
    cases: includStretch ? [...MVP_CASES, STRETCH_CASE] : MVP_CASES,
    diagnoses: DIAGNOSES,
  });
}

function makeManager(includStretch = false) {
  return new ShiftManager(makeRepo(includStretch), mulberry32);
}

// ─── scoreRules ────────────────────────────────────────────────────────────

describe('pointsFor', () => {
  it('returns 0 on wrong answer regardless of tools used', () => {
    expect(pointsFor(false, 0)).toBe(0);
    expect(pointsFor(false, 1)).toBe(0);
    expect(pointsFor(false, 4)).toBe(0);
  });

  it('returns BASE_POINTS + SHARP_EYE_BONUS for 0 tools (correct)', () => {
    expect(pointsFor(true, 0)).toBe(BASE_POINTS + SHARP_EYE_BONUS); // 150
  });

  it('returns BASE_POINTS + SHARP_EYE_BONUS for 1 tool (correct)', () => {
    expect(pointsFor(true, 1)).toBe(BASE_POINTS + SHARP_EYE_BONUS);
  });

  it('returns BASE_POINTS + SHARP_EYE_BONUS for 2 tools (correct)', () => {
    expect(pointsFor(true, 2)).toBe(BASE_POINTS + SHARP_EYE_BONUS);
  });

  it('returns BASE_POINTS only for 3 tools (correct, no Sharp Eye)', () => {
    expect(pointsFor(true, 3)).toBe(BASE_POINTS); // 100
  });

  it('returns BASE_POINTS only for 4 tools (correct)', () => {
    expect(pointsFor(true, 4)).toBe(BASE_POINTS);
  });
});

// ─── Temperature conversion ────────────────────────────────────────────────

describe('celsiusToFahrenheit', () => {
  it('converts 0 °C to 32 °F', () => {
    expect(celsiusToFahrenheit(0)).toBe(32);
  });

  it('converts 100 °C to 212 °F', () => {
    expect(celsiusToFahrenheit(100)).toBe(212);
  });

  it('converts 36.8 °C to 98.2 °F (one decimal)', () => {
    expect(round1(celsiusToFahrenheit(36.8))).toBe(98.2);
  });

  it('converts 39.4 °C to 102.9 °F', () => {
    expect(round1(celsiusToFahrenheit(39.4))).toBe(102.9);
  });
});

describe('fahrenheitToCelsius', () => {
  it('converts 32 °F to 0 °C', () => {
    expect(fahrenheitToCelsius(32)).toBe(0);
  });

  it('converts 212 °F to 100 °C', () => {
    expect(fahrenheitToCelsius(212)).toBe(100);
  });
});

describe('round-trip conversion', () => {
  it('stays within 0.01 for all case temperatures', () => {
    const temps = [36.8, 36.9, 39.4, 36.7, 36.6, 34.2];
    for (const c of temps) {
      expect(Math.abs(fahrenheitToCelsius(celsiusToFahrenheit(c)) - c)).toBeLessThan(0.01);
    }
  });
});

describe('formatTemperature', () => {
  it('formats °C display', () => {
    expect(formatTemperature(36.8, 'C')).toBe('36.8 °C');
  });

  it('formats °F display', () => {
    // 36.8 °C → 98.24 → 98.2 °F
    expect(formatTemperature(36.8, 'F')).toBe('98.2 °F');
  });
});

// ─── RNG ───────────────────────────────────────────────────────────────────

describe('mulberry32', () => {
  it('is deterministic: same seed yields same sequence', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 20; i++) expect(a.next()).toBe(b.next());
  });

  it('produces values in [0, 1)', () => {
    const rng = mulberry32(99);
    for (let i = 0; i < 100; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('different seeds produce different sequences', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const seqA = Array.from({ length: 5 }, () => a.next());
    const seqB = Array.from({ length: 5 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });

  it('pick returns a value from the array', () => {
    const rng = mulberry32(7);
    const arr = [1, 2, 3, 4, 5];
    for (let i = 0; i < 50; i++) {
      expect(arr).toContain(rng.pick(arr));
    }
  });

  it('pick throws on empty array', () => {
    const rng = mulberry32(1);
    expect(() => rng.pick([])).toThrow();
  });

  it('shuffle returns all original elements in a (possibly different) order', () => {
    const rng = mulberry32(123);
    const arr = [1, 2, 3, 4, 5];
    const result = rng.shuffle(arr);
    expect(result).toHaveLength(arr.length);
    expect(result.sort()).toEqual([...arr].sort());
  });

  it('shuffle does not mutate the original array', () => {
    const rng = mulberry32(10);
    const arr = [1, 2, 3];
    rng.shuffle(arr);
    expect(arr).toEqual([1, 2, 3]);
  });
});

// ─── ShiftManager ──────────────────────────────────────────────────────────

describe('ShiftManager.start', () => {
  it('returns a state with 5 non-stretch cases and full hearts', () => {
    const mgr = makeManager();
    const state = mgr.start(1);
    expect(state.cases).toHaveLength(5);
    expect(state.hearts).toBe(3);
    expect(state.score).toBe(0);
    expect(state.index).toBe(0);
  });

  it('excludes stretch cases', () => {
    const mgr = makeManager(true); // 5 MVP + 1 stretch
    const state = mgr.start(1);
    expect(state.cases.every((c) => !c.stretch)).toBe(true);
  });

  it('is deterministic: same seed yields same case order', () => {
    const a = makeManager();
    const b = makeManager();
    expect(a.start(42).cases.map((c) => c.id)).toEqual(b.start(42).cases.map((c) => c.id));
  });

  it('different seeds yield different orders (statistically expected)', () => {
    const mgr = makeManager();
    const orderA = mgr.start(1).cases.map((c) => c.id);
    const orderB = mgr.start(999).cases.map((c) => c.id);
    // With 5 items there are 120 permutations so collision is unlikely
    expect(orderA).not.toEqual(orderB);
  });

  it('re-seeds on a second call, resetting state fully', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.useTool('xray');
    const second = mgr.start(1);
    expect(second.score).toBe(0);
    expect(second.hearts).toBe(3);
    expect(second.results).toHaveLength(0);
  });
});

describe('ShiftManager.current', () => {
  it('returns the first case after start', () => {
    const mgr = makeManager();
    const state = mgr.start(1);
    expect(mgr.current().id).toBe(state.cases[0]!.id);
  });

  it('throws before start', () => {
    const mgr = makeManager();
    expect(() => mgr.current()).toThrow();
  });
});

describe('ShiftManager.useTool', () => {
  it('returns the correct finding for the current case', () => {
    const mgr = makeManager();
    mgr.start(1);
    const finding = mgr.useTool('stethoscope');
    expect(finding).toHaveProperty('rhythm');
    expect(finding).toHaveProperty('bpm');
  });

  it('records each tool at most once per case', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.useTool('xray');
    mgr.useTool('xray');
    expect(mgr.toolsUsed).toHaveLength(1);
  });

  it('accumulates distinct tools', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.useTool('xray');
    mgr.useTool('stethoscope');
    expect(mgr.toolsUsed).toHaveLength(2);
  });
});

describe('ShiftManager.options', () => {
  it('returns exactly 3 items', () => {
    const mgr = makeManager();
    mgr.start(1);
    expect(mgr.options()).toHaveLength(3);
  });

  it('contains the correct diagnosis', () => {
    const mgr = makeManager();
    mgr.start(1);
    const opts = mgr.options();
    const correctId = mgr.current().diagnosis;
    expect(opts.map((o) => o.id)).toContain(correctId);
  });

  it('all ids are distinct', () => {
    const mgr = makeManager();
    mgr.start(1);
    const ids = mgr.options().map((o) => o.id);
    expect(new Set(ids).size).toBe(3);
  });

  it('every option has a known label', () => {
    const mgr = makeManager();
    mgr.start(1);
    const known = new Set(DIAGNOSES.map((d) => d.label));
    mgr.options().forEach((o) => expect(known.has(o.label)).toBe(true));
  });
});

describe('ShiftManager.diagnose — correct', () => {
  it('adds points and does not lose a heart', () => {
    const mgr = makeManager();
    mgr.start(1);
    const diagnosis = mgr.current().diagnosis;
    const outcome = mgr.diagnose(diagnosis);
    expect(outcome.correct).toBe(true);
    expect(outcome.points).toBeGreaterThan(0);
    expect(outcome.heartsLeft).toBe(3);
  });

  it('applies Sharp Eye bonus when ≤2 tools used', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.useTool('xray');
    const outcome = mgr.diagnose(mgr.current().diagnosis);
    expect(outcome.points).toBe(BASE_POINTS + SHARP_EYE_BONUS);
  });

  it('no Sharp Eye bonus when >2 tools used', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.useTool('xray');
    mgr.useTool('stethoscope');
    mgr.useTool('thermometer');
    const outcome = mgr.diagnose(mgr.current().diagnosis);
    expect(outcome.points).toBe(BASE_POINTS);
  });
});

describe('ShiftManager.diagnose — wrong', () => {
  function wrongId(mgr: ShiftManager): string {
    const correct = mgr.current().diagnosis;
    const opt = mgr.options().find((o) => o.id !== correct);
    if (!opt) throw new Error('no wrong option found');
    return opt.id;
  }

  it('scores 0 and decrements hearts by 1', () => {
    const mgr = makeManager();
    mgr.start(1);
    const outcome = mgr.diagnose(wrongId(mgr));
    expect(outcome.correct).toBe(false);
    expect(outcome.points).toBe(0);
    expect(outcome.heartsLeft).toBe(2);
  });

  it('score does not increase on wrong answer', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.diagnose(wrongId(mgr));
    expect(mgr.snapshot().score).toBe(0);
  });

  it('hearts clamp at 0', () => {
    const mgr = makeManager();
    mgr.start(1);
    // Burn all 3 hearts over 3 wrong answers on 3 consecutive cases.
    // We need hearts to actually hit 0 before the shift ends.
    for (let i = 0; i < 3; i++) {
      const snap = mgr.snapshot();
      if (snap.hearts <= 0 || snap.index >= snap.cases.length) break;
      const bad = wrongId(mgr);
      const outcome = mgr.diagnose(bad);
      if (outcome.heartsLeft > 0) mgr.next();
    }
    expect(mgr.snapshot().hearts).toBe(0);
  });
});

describe('ShiftManager.next', () => {
  it('returns next-case after first correct diagnosis', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.diagnose(mgr.current().diagnosis);
    expect(mgr.next()).toBe('next-case');
  });

  it('returns results after all 5 cases', () => {
    const mgr = makeManager();
    mgr.start(1);
    for (let i = 0; i < 5; i++) {
      mgr.diagnose(mgr.current().diagnosis);
      const result = mgr.next();
      if (i < 4) expect(result).toBe('next-case');
      else expect(result).toBe('results');
    }
  });

  it('returns results when hearts reach 0', () => {
    const mgr = makeManager();
    mgr.start(1);
    // Drain all 3 hearts: wrong on cases 0, 1, 2 then next() on case 2 triggers results.
    for (let i = 0; i < 2; i++) {
      const opts = mgr.options();
      const bad = opts.find((o) => o.id !== mgr.current().diagnosis)!;
      mgr.diagnose(bad.id);
      mgr.next(); // hearts: 3→2→1
    }
    // Case 2: use the wrong answer again → hearts 1→0
    const opts = mgr.options();
    const bad = opts.find((o) => o.id !== mgr.current().diagnosis)!;
    mgr.diagnose(bad.id);
    expect(mgr.next()).toBe('results');
  });

  it('throws if diagnose was not called first', () => {
    const mgr = makeManager();
    mgr.start(1);
    expect(() => mgr.next()).toThrow();
  });

  it('advances current() to the next case', () => {
    const mgr = makeManager();
    const state = mgr.start(1);
    const firstId = state.cases[0]!.id;
    const secondId = state.cases[1]!.id;
    mgr.diagnose(mgr.current().diagnosis);
    mgr.next();
    expect(mgr.current().id).toBe(secondId);
    expect(mgr.current().id).not.toBe(firstId);
  });

  it('resets tool tracking for the next case', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.useTool('xray');
    mgr.diagnose(mgr.current().diagnosis);
    mgr.next();
    expect(mgr.toolsUsed).toHaveLength(0);
  });
});

describe('ShiftManager.badges', () => {
  it('returns empty array before shift completes', () => {
    const mgr = makeManager();
    mgr.start(1);
    expect(mgr.badges()).toEqual([]);
  });

  it('returns perfect-shift when all 5 cases are correct', () => {
    const mgr = makeManager();
    mgr.start(1);
    for (let i = 0; i < 5; i++) {
      mgr.diagnose(mgr.current().diagnosis);
      mgr.next();
    }
    expect(mgr.badges()).toContain('perfect-shift');
  });

  it('does NOT return perfect-shift when any case is wrong', () => {
    const mgr = makeManager();
    mgr.start(1);
    // Wrong on case 0, then correct on the rest (hearts: 3→2).
    const opts = mgr.options();
    const bad = opts.find((o) => o.id !== mgr.current().diagnosis)!;
    mgr.diagnose(bad.id);
    mgr.next();
    for (let i = 1; i < 5; i++) {
      if (mgr.snapshot().hearts <= 0) break;
      if (mgr.snapshot().index >= 5) break;
      mgr.diagnose(mgr.current().diagnosis);
      mgr.next();
    }
    expect(mgr.badges()).not.toContain('perfect-shift');
  });

  it('returns empty array before start', () => {
    const mgr = makeManager();
    expect(mgr.badges()).toEqual([]);
  });
});

describe('ShiftManager guard rails', () => {
  it('throws when diagnose is called twice on the same case', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.diagnose(mgr.current().diagnosis);
    expect(() => mgr.diagnose(mgr.current().diagnosis)).toThrow();
  });

  it('throws when useTool is called after diagnose (before next)', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.diagnose(mgr.current().diagnosis);
    expect(() => mgr.useTool('xray')).toThrow();
  });

  it('throws when options is called after diagnose (before next)', () => {
    const mgr = makeManager();
    mgr.start(1);
    mgr.diagnose(mgr.current().diagnosis);
    expect(() => mgr.options()).toThrow();
  });
});
