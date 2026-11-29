/**
 * Task 3.4 — Property-based tests: Correctness Properties 1–7 (design.md).
 *
 * Requirements: 7.1, 9.1, 9.2, 9.3, 11.3, 11.4
 *
 * Properties tested:
 *   1. Solvable           — every case has ≥1 abnormal finding in keyEvidence
 *   2. Valid options      — options() returns exactly 3 distinct ids, one correct,
 *                           every id resolves in the diagnoses list
 *   3. Shift selection    — start() returns 5 distinct non-stretch cases; always all
 *                           5 MVP cases (shuffled) when only 5 non-stretch exist
 *   4. Score bounds       — 0 ≤ score ≤ 5×150; score only increases on correct answers
 *   5. Hearts             — never below 0; decrements exactly 1 per wrong answer;
 *                           shift ends when hearts reach 0
 *   6. Temperature        — round-trip °C→°F→°C within 0.1 for every case value
 *   7. Medical ranges     — every case's bpm consistent with rhythm; every temp
 *                           caption label matches the reference ranges
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import casesData from '../../src/data/cases.json';
import { CasesDocSchema } from '../../src/data/schema';
import { ShiftManager, MemoryCaseRepository } from '../../src/core/ShiftManager';
import { mulberry32 } from '../../src/core/rng';
import { celsiusToFahrenheit, fahrenheitToCelsius } from '../../src/core/scoreRules';
import type { Case, DiagnosisDef } from '../../src/core/types';

// ─── Load and validate the real cases.json ───────────────────────────────────

const doc = CasesDocSchema.parse(casesData);
const allCases = doc.cases as Case[];
const allDiagnoses = doc.diagnoses as DiagnosisDef[];
const mvpCases = allCases.filter((c) => !c.stretch);
const diagnosisIds = new Set(allDiagnoses.map((d) => d.id));

function makeRepo(cases: Case[] = allCases): MemoryCaseRepository {
  return new MemoryCaseRepository({ cases, diagnoses: allDiagnoses });
}

function makeManager(cases?: Case[]): ShiftManager {
  return new ShiftManager(makeRepo(cases), mulberry32);
}

// ─── Property 1: Solvable ───────────────────────────────────────────────────

describe('Property 1 — Solvable', () => {
  it('every case has ≥1 tool in keyEvidence with an abnormal finding', () => {
    for (const c of allCases) {
      // "abnormal" = not the most-normal value for that tool
      const isAbnormal = (toolId: string): boolean => {
        switch (toolId) {
          case 'xray':
            return c.findings.xray.view !== 'normal';
          case 'stethoscope':
            return c.findings.stethoscope.rhythm !== 'normal';
          case 'thermometer':
            // abnormal = not in the 36–37.5 normal range
            return c.findings.thermometer.celsius < 36.0 || c.findings.thermometer.celsius > 37.5;
          case 'microscope':
            return c.findings.microscope.view !== 'normal';
          default:
            return false;
        }
      };

      // For the ghost case the xray is intentionally "empty" (abnormal but uninformative
      // for diagnosis); the REAL key evidence is thermometer — which is abnormal.
      const hasAbnormalKeyEvidence = c.keyEvidence.some(isAbnormal);
      expect(
        hasAbnormalKeyEvidence,
        `case "${c.id}" has no abnormal finding among keyEvidence: ${c.keyEvidence.join(', ')}`,
      ).toBe(true);
    }
  });

  it('every case has at least 1 key evidence tool', () => {
    for (const c of allCases) {
      expect(c.keyEvidence.length).toBeGreaterThanOrEqual(1);
    }
  });
});

// ─── Property 2: Valid options ──────────────────────────────────────────────

describe('Property 2 — Valid options (any seed, every case)', () => {
  it('options() returns exactly 3 distinct ids, one correct, all resolvable', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2 ** 31 - 1 }),
        (seed) => {
          const mgr = makeManager();
          const state = mgr.start(seed);
          // Check options for each of the 5 selected cases
          for (let i = 0; i < state.cases.length; i++) {
            if (i > 0) {
              mgr.diagnose(mgr.current().diagnosis); // correct answer to advance
              mgr.next();
            }
            const opts = mgr.options();
            const ids = opts.map((o) => o.id);
            const labels = opts.map((o) => o.label);

            // exactly 3
            expect(opts).toHaveLength(3);
            // all distinct
            expect(new Set(ids).size).toBe(3);
            // correct diagnosis present
            expect(ids).toContain(mgr.current().diagnosis);
            // every id resolves in the diagnoses list
            for (const id of ids) {
              expect(diagnosisIds.has(id), `option id "${id}" not in diagnoses list`).toBe(true);
            }
            // every label is a non-empty string
            for (const lbl of labels) {
              expect(typeof lbl).toBe('string');
              expect(lbl.length).toBeGreaterThan(0);
            }
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});

// ─── Property 3: Shift selection ───────────────────────────────────────────

describe('Property 3 — Shift selection', () => {
  it('always selects exactly 5 distinct non-stretch cases for any seed', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2 ** 31 - 1 }),
        (seed) => {
          const mgr = makeManager();
          const state = mgr.start(seed);
          expect(state.cases).toHaveLength(5);
          // All distinct
          const ids = state.cases.map((c) => c.id);
          expect(new Set(ids).size).toBe(5);
          // No stretch cases
          expect(state.cases.every((c) => !c.stretch)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('with exactly 5 MVP cases, all 5 appear in every shift', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2 ** 31 - 1 }),
        (seed) => {
          const mgr = makeManager(allCases); // includes stretch
          const state = mgr.start(seed);
          const ids = new Set(state.cases.map((c) => c.id));
          for (const c of mvpCases) {
            expect(ids.has(c.id), `MVP case "${c.id}" missing from shift`).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─── Property 4: Score bounds ───────────────────────────────────────────────

describe('Property 4 — Score bounds', () => {
  it('score stays in [0, 750] and never increases on a wrong answer', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2 ** 31 - 1 }),
        fc.array(fc.boolean(), { minLength: 5, maxLength: 5 }),
        (seed, correctAnswers) => {
          const mgr = makeManager();
          mgr.start(seed);
          let prevScore = 0;
          for (let i = 0; i < 5; i++) {
            if (mgr.snapshot().hearts <= 0 || mgr.snapshot().index >= 5) break;
            const opts = mgr.options();
            const correct = correctAnswers[i] ?? true;
            const chosenId = correct
              ? mgr.current().diagnosis
              : (opts.find((o) => o.id !== mgr.current().diagnosis)?.id ?? mgr.current().diagnosis);

            const outcome = mgr.diagnose(chosenId);
            const snap = mgr.snapshot();

            // Score never goes negative
            expect(snap.score).toBeGreaterThanOrEqual(0);
            // Score never exceeds 5 × 150
            expect(snap.score).toBeLessThanOrEqual(5 * 150);
            // Wrong answer never increases score
            if (!outcome.correct) expect(snap.score).toBe(prevScore);

            prevScore = snap.score;
            mgr.next();
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─── Property 5: Hearts ─────────────────────────────────────────────────────

describe('Property 5 — Hearts', () => {
  it('hearts never go below 0 and decrease by exactly 1 per wrong answer', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2 ** 31 - 1 }),
        (seed) => {
          const mgr = makeManager();
          mgr.start(seed);
          let prevHearts = 3;

          for (let i = 0; i < 5; i++) {
            const snap = mgr.snapshot();
            if (snap.hearts <= 0 || snap.index >= 5) break;

            const opts = mgr.options();
            const badId = opts.find((o) => o.id !== mgr.current().diagnosis)?.id;
            const outcome = mgr.diagnose(badId ?? mgr.current().diagnosis);
            const afterSnap = mgr.snapshot();

            expect(afterSnap.hearts).toBeGreaterThanOrEqual(0);
            if (badId && !outcome.correct) {
              expect(afterSnap.hearts).toBe(prevHearts - 1);
            }
            prevHearts = afterSnap.hearts;

            if (mgr.next() === 'results') break;
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('shift ends (next returns results) when hearts reach 0', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2 ** 31 - 1 }),
        (seed) => {
          const mgr = makeManager();
          mgr.start(seed);
          let result: string = 'next-case';
          for (let i = 0; i < 5; i++) {
            const snap = mgr.snapshot();
            if (snap.hearts <= 0 || snap.index >= 5) break;
            const opts = mgr.options();
            const badId = opts.find((o) => o.id !== mgr.current().diagnosis)?.id ?? mgr.current().diagnosis;
            mgr.diagnose(badId);
            result = mgr.next();
            if (result === 'results') break;
          }
          // If hearts hit 0 during the loop the last next() must return 'results'
          if (mgr.snapshot().hearts === 0) {
            expect(result).toBe('results');
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─── Property 6: Temperature round-trip ────────────────────────────────────

describe('Property 6 — Temperature conversion round-trip', () => {
  it('round-trip °C → °F → °C stays within 0.1 for all case temperatures', () => {
    for (const c of allCases) {
      const celsius = c.findings.thermometer.celsius;
      const roundTripped = fahrenheitToCelsius(celsiusToFahrenheit(celsius));
      expect(
        Math.abs(roundTripped - celsius),
        `round-trip error for ${celsius} °C (case "${c.id}")`,
      ).toBeLessThan(0.1);
    }
  });

  it('round-trip holds for any °C in [30, 45] (fast-check)', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 30, max: 45, noNaN: true }),
        (c) => {
          const diff = Math.abs(fahrenheitToCelsius(celsiusToFahrenheit(c)) - c);
          expect(diff).toBeLessThan(0.1);
        },
      ),
      { numRuns: 200 },
    );
  });
});

// ─── Property 7: Medical ranges ────────────────────────────────────────────

describe('Property 7 — Medical ranges', () => {
  const BPM_RANGE: Record<string, [number, number]> = {
    normal: [60, 100],
    fast: [101, 220],
    slow: [30, 59],
    irregular: [30, 220], // average may be anywhere; real key: pattern
  };

  it('every case bpm is consistent with its rhythm label', () => {
    for (const c of allCases) {
      const { rhythm, bpm } = c.findings.stethoscope;
      const range = BPM_RANGE[rhythm]!;
      expect(
        bpm >= range[0] && bpm <= range[1],
        `case "${c.id}": bpm ${bpm} outside "${rhythm}" range [${range[0]}, ${range[1]}]`,
      ).toBe(true);
    }
  });

  it('every temperature caption label matches the reference ranges in medical-accuracy.md', () => {
    // normal 36–37.5, fever ≥38, hypothermia <35
    for (const c of allCases) {
      const celsius = c.findings.thermometer.celsius;
      const caption = c.findings.thermometer.caption.toLowerCase();

      if (celsius >= 38) {
        expect(
          caption.includes('fever') || caption.includes('38'),
          `case "${c.id}": temp ${celsius} is a fever but caption does not say so: "${c.findings.thermometer.caption}"`,
        ).toBe(true);
      } else if (celsius < 35) {
        expect(
          caption.includes('low') || caption.includes('hypothermia') || caption.includes('35'),
          `case "${c.id}": temp ${celsius} is hypothermia but caption does not say so: "${c.findings.thermometer.caption}"`,
        ).toBe(true);
      } else {
        // Should NOT claim fever or hypothermia
        expect(
          !caption.includes('fever') && !caption.includes('hypothermia'),
          `case "${c.id}": temp ${celsius} is normal but caption suggests abnormal: "${c.findings.thermometer.caption}"`,
        ).toBe(true);
      }
    }
  });
});
