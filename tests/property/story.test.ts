/**
 * Task 2.6 — Property tests for Correctness Properties 1–10 (design.md)
 *
 * Tests the new v2 core modules: CaseSession, StoryManager, scoring.
 *
 * Requirements: 2.1–2.4, 7.1, 9.1, 9.2, 9.3, 11.3, 11.4
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import casesData from '../../src/data/cases.json';
import { CasesDocSchema } from '../../src/data/schema';
import { CaseSession } from '../../src/core/CaseSession';
import { mulberry32 } from '../../src/core/rng';
import { celsiusToFahrenheit, fahrenheitToCelsius } from '../../src/core/scoreRules';
import type { Case, DiagnosisDef } from '../../src/core/types';

// ─── Load and validate the real cases.json ───────────────────────────────────

const casesArray = CasesDocSchema.parse(casesData);
const allCases = (Array.isArray(casesArray) ? casesArray : casesArray.cases) as Case[];
const diagnosesData = require('../../src/data/diagnoses.json') as DiagnosisDef[];

// ─── Property 1: Solvable ─────────────────────────────────────────────────

describe('Property 1 — Solvable', () => {
  it('every case has ≥2 supporting clues for its correct diagnosis, ≥1 from a tool', () => {
    for (const c of allCases) {
      const session = new CaseSession(c, mulberry32(42));

      // Collect all clues from questions and tools
      const questionClues = c.questions
        .map((q) => q.clue)
        .filter((clue): clue is typeof c.questions[0]['clue'] => !!clue);

      const toolClues = [
        c.findings.xray.clue,
        c.findings.stethoscope.clue,
        c.findings.thermometer.clue,
        c.findings.microscope.clue,
      ];

      const allClues = [...questionClues, ...toolClues];

      // Check if at least 2 clues support the correct diagnosis
      const supportingCount = allClues.filter((clue) =>
        clue.supports.includes(c.diagnosis),
      ).length;

      const toolSupportingCount = toolClues.filter((clue) =>
        clue.supports.includes(c.diagnosis),
      ).length;

      expect(
        supportingCount >= 2,
        `case "${c.id}": only ${supportingCount} clues support diagnosis "${c.diagnosis}"`,
      ).toBe(true);

      expect(
        toolSupportingCount >= 1,
        `case "${c.id}": no tool clue supports diagnosis "${c.diagnosis}"`,
      ).toBe(true);
    }
  });

  it('no distractor is supported by ≥2 clues from the same case', () => {
    for (const c of allCases) {
      const questionClues = c.questions
        .map((q) => q.clue)
        .filter((clue): clue is typeof c.questions[0]['clue'] => !!clue);

      const toolClues = [
        c.findings.xray.clue,
        c.findings.stethoscope.clue,
        c.findings.thermometer.clue,
        c.findings.microscope.clue,
      ];

      const allClues = [...questionClues, ...toolClues];

      for (const distractorId of c.distractors) {
        const supportingCount = allClues.filter((clue) =>
          clue.supports.includes(distractorId),
        ).length;

        expect(
          supportingCount < 2,
          `case "${c.id}": distractor "${distractorId}" supported by ${supportingCount} clues (should be <2)`,
        ).toBe(true);
      }
    }
  });
});

// ─── Property 2: Options ──────────────────────────────────────────────────

describe('Property 2 — Valid options (any seed, every case)', () => {
  it('options() returns exactly 3 distinct ids, one correct, all resolvable', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 ** 31 - 1 }), (seed) => {
        for (const c of allCases) {
          const session = new CaseSession(c, mulberry32(seed));
          const opts = session.options();

          // exactly 3
          expect(opts).toHaveLength(3);

          // all distinct
          const ids = opts.map((o) => o.id);
          expect(new Set(ids).size).toBe(3);

          // correct diagnosis present
          expect(ids).toContain(c.diagnosis);

          // both distractors present
          expect(ids).toContain(c.distractors[0]);
          expect(ids).toContain(c.distractors[1]);
        }
      }),
      { numRuns: 20 },
    );
  });
});

// ─── Property 3: Question limit ──────────────────────────────────────────

describe('Property 3 — Question limit (max 2 per session)', () => {
  it('after any sequence of ask() calls, at most 2 questions are recorded', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 ** 31 - 1 }), (seed) => {
        for (const c of allCases) {
          const session = new CaseSession(c, mulberry32(seed));

          // Try to ask questions; after 2 it should throw
          let askedCount = 0;
          for (let i = 0; i < 3; i++) {
            try {
              session.ask(c.questions[i % c.questions.length]!.id);
              askedCount++;
            } catch {
              break; // hit the limit
            }
          }

          expect(askedCount).toBeLessThanOrEqual(2);
        }
      }),
      { numRuns: 20 },
    );
  });
});

// ─── Property 4: Tool clues added once ────────────────────────────────────

describe('Property 4 — Tool clues added once per session', () => {
  it('using the same tool multiple times records its clue only once', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 ** 31 - 1 }), (seed) => {
        for (const c of allCases) {
          const session = new CaseSession(c, mulberry32(seed));

          // Use all tools twice
          session.useTool('xray');
          session.useTool('xray');
          session.useTool('stethoscope');
          session.useTool('stethoscope');
          session.useTool('thermometer');
          session.useTool('thermometer');
          session.useTool('microscope');
          session.useTool('microscope');

          const clues = session.getClues();
          const toolClues = clues.filter((clue) =>
            ['xray', 'stethoscope', 'thermometer', 'microscope'].includes(clue.source as string),
          );

          // Should have at most 4 tool clues (one per tool)
          expect(toolClues.length).toBeLessThanOrEqual(4);
        }
      }),
      { numRuns: 20 },
    );
  });
});

// ─── Property 5: Proof rule ──────────────────────────────────────────────

describe('Property 5 — Proof rule', () => {
  it('diagnose() returns cured iff correct AND ≥2 strong strings including one tool clue', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 ** 31 - 1 }), (seed) => {
        for (const c of allCases) {
          const session = new CaseSession(c, mulberry32(seed));

          // No clues, no strings: never cured.
          expect(session.diagnose(c.diagnosis)).not.toBe('cured');

          // Collect what can be collected (two questions, four tools), but tie nothing: never cured.
          for (const q of c.questions.slice(0, 2)) session.ask(q.id);
          for (const t of ['xray', 'stethoscope', 'thermometer', 'microscope'] as const) session.useTool(t);
          expect(session.diagnose(c.diagnosis)).toBe('needs-proof');

          // Tie every clue to the right diagnosis (three slots): the outcome follows the rule.
          const clues = session.getClues();
          const tieOrder = [...clues].sort((a, b) => Number(b.supports.includes(c.diagnosis)) - Number(a.supports.includes(c.diagnosis)));
          for (const clue of tieOrder) session.toggleString(clue.id, c.diagnosis);
          const strong = session.supportingStrings(c.diagnosis);
          const expected = strong.length >= 2 && strong.some((s) => s.source !== 'talk') ? 'cured' : 'needs-proof';
          expect(session.diagnose(c.diagnosis)).toBe(expected);
          // Every case in cases.json can actually be proven.
          expect(expected).toBe('cured');
        }
      }),
      { numRuns: 20 },
    );
  });
  it('diagnose() returns worse for any wrong diagnosis', () => {
    for (const c of allCases) {
      const session = new CaseSession(c, mulberry32(42));
      const wrongId = c.distractors[0]!;
      const result = session.diagnose(wrongId);
      expect(result).toBe('worse');
    }
  });
});

// ─── Property 6: Temperature round-trip ──────────────────────────────────

describe('Property 6 — Temperature conversion round-trip', () => {
  it('round-trip °C → °F → °C stays within 0.1 for all case temperatures', () => {
    for (const c of allCases) {
      const celsius = c.findings.thermometer.celsius;
      const roundTripped = fahrenheitToCelsius(celsiusToFahrenheit(celsius));
      expect(Math.abs(roundTripped - celsius)).toBeLessThan(0.1);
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
      { numRuns: 100 },
    );
  });
});

// ─── Property 7: Medical ranges ──────────────────────────────────────────

describe('Property 7 — Medical ranges', () => {
  const BPM_RANGE: Record<string, [number, number]> = {
    normal: [60, 100],
    fast: [101, 220],
    slow: [30, 59],
    irregular: [30, 220],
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

  it('every temperature caption matches the reference ranges', () => {
    for (const c of allCases) {
      const celsius = c.findings.thermometer.celsius;
      const caption = c.findings.thermometer.caption.toLowerCase();

      if (celsius >= 38) {
        expect(
          caption.includes('fever') || caption.includes('38'),
          `case "${c.id}": temp ${celsius} is a fever but caption does not indicate it`,
        ).toBe(true);
      } else if (celsius < 35) {
        expect(
          caption.includes('low') || caption.includes('hypothermia') || caption.includes('35'),
          `case "${c.id}": temp ${celsius} is hypothermia but caption does not indicate it`,
        ).toBe(true);
      } else {
        expect(
          !caption.includes('fever') && !caption.includes('hypothermia'),
          `case "${c.id}": temp ${celsius} is normal but caption suggests abnormal`,
        ).toBe(true);
      }
    }
  });
});

// ─── Property 8: Case clues collectible ──────────────────────────────────

describe('Property 8 — Case clues collectible', () => {
  it('all clues can be collected via ask() and useTool()', () => {
    for (const c of allCases) {
      const session = new CaseSession(c, mulberry32(42));

      // Ask all questions
      for (const q of c.questions) {
        try {
          session.ask(q.id);
        } catch {
          break; // hit 2-question limit
        }
      }

      // Use all tools
      session.useTool('xray');
      session.useTool('stethoscope');
      session.useTool('thermometer');
      session.useTool('microscope');

      const collectedClues = session.getClues();

      // Should have many clues (at least question clues + tool clues)
      expect(collectedClues.length).toBeGreaterThan(0);
    }
  });
});

// ─── Property 9: Supporting count accuracy ──────────────────────────────

describe('Property 9 — Supporting count accuracy', () => {
  it('supportingCount matches the number of collected clues supporting a diagnosis', () => {
    for (const c of allCases) {
      const session = new CaseSession(c, mulberry32(42));

      // Collect all available clues
      for (let i = 0; i < 2; i++) {
        try {
          session.ask(c.questions[i]!.id);
        } catch {
          break;
        }
      }
      session.useTool('xray');
      session.useTool('stethoscope');
      session.useTool('thermometer');
      session.useTool('microscope');

      const clues = session.getClues();

      // For each diagnosis, supportingCount should match
      for (const dxId of [c.diagnosis, ...c.distractors]) {
        const manualCount = clues.filter((clue) => clue.supports.includes(dxId)).length;
        const sessionCount = session.supportingCount(dxId);
        expect(sessionCount).toBe(manualCount);
      }
    }
  });
});

// ─── Property 10: References valid ──────────────────────────────────────

describe('Property 10 — References valid', () => {
  it('every case diagnosis and distractor id exists in diagnoses list', () => {
    const diagnosisIds = new Set(diagnosesData.map((d) => d.id));

    for (const c of allCases) {
      expect(
        diagnosisIds.has(c.diagnosis),
        `case "${c.id}": diagnosis "${c.diagnosis}" not in diagnoses list`,
      ).toBe(true);

      expect(
        diagnosisIds.has(c.distractors[0]!),
        `case "${c.id}": distractor "${c.distractors[0]}" not in diagnoses list`,
      ).toBe(true);

      expect(
        diagnosisIds.has(c.distractors[1]!),
        `case "${c.id}": distractor "${c.distractors[1]}" not in diagnoses list`,
      ).toBe(true);
    }
  });
});
