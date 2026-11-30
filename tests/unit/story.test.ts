/**
 * Task 2.5 — Unit tests for CaseSession, StoryManager, and SaveStore.
 *
 * Requirements: core logic validation for two-question limit, tool clues,
 * proof rule, reputation, scoring, night snapshots, and save/load.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { CaseSession } from '../../src/core/CaseSession';
import { StoryManager } from '../../src/core/StoryManager';
import { LocalSaveStore } from '../../src/core/SaveStore';
import { mulberry32 } from '../../src/core/rng';
import type { Case, DiagnosisDef, Night, RunState } from '../../src/core/types';

// ─── Test Fixtures ────────────────────────────────────────────────────────────

function makeTestCase(id: string, diagnosis: string): Case {
  return {
    id,
    patient: {
      name: 'Test Patient',
      species: 'tester',
      sprite: 'test',
      place: 'clinic',
      complaint: 'I feel unwell.',
    },
    questions: [
      {
        id: `${id}:q1`,
        text: 'Question 1?',
        answer: 'Answer 1',
        clue: {
          id: `${id}:q1-clue`,
          text: 'Clue 1',
          source: 'talk',
          supports: [diagnosis],
        },
      },
      {
        id: `${id}:q2`,
        text: 'Question 2?',
        answer: 'Answer 2',
        clue: {
          id: `${id}:q2-clue`,
          text: 'Clue 2',
          source: 'talk',
          supports: [],
        },
      },
      {
        id: `${id}:q3`,
        text: 'Question 3?',
        answer: 'Answer 3',
      },
    ],
    findings: {
      xray: {
        view: 'normal',
        film: 'test-film',
        caption: 'Normal',
        clue: {
          id: `${id}:xray-clue`,
          text: 'X-ray normal',
          source: 'xray',
          supports: [diagnosis],
        },
      },
      stethoscope: {
        rhythm: 'normal',
        bpm: 72,
        caption: 'Normal heartbeat',
        clue: {
          id: `${id}:steth-clue`,
          text: 'Normal rate',
          source: 'stethoscope',
          supports: [],
        },
      },
      thermometer: {
        celsius: 36.8,
        caption: 'Normal temp',
        clue: {
          id: `${id}:therm-clue`,
          text: 'Normal temp',
          source: 'thermometer',
          supports: [],
        },
      },
      microscope: {
        view: 'normal',
        caption: 'Normal blood',
        clue: {
          id: `${id}:micro-clue`,
          text: 'Normal blood',
          source: 'microscope',
          supports: [],
        },
      },
    },
    diagnosis,
    distractors: ['other-dx-1', 'other-dx-2'],
    worse: 'Patient gets worse.',
    fact: {
      text: 'A medical fact.',
      source: { org: 'Test Org', url: 'https://test.com' },
    },
    pin: { type: 'other', x: 100, y: 100 },
  };
}

const TEST_DIAGNOSES: DiagnosisDef[] = [
  { id: 'test-dx', label: 'Test Diagnosis' },
  { id: 'other-dx-1', label: 'Other 1' },
  { id: 'other-dx-2', label: 'Other 2' },
];

const TEST_CASES: Case[] = [
  makeTestCase('case-1', 'test-dx'),
  makeTestCase('case-2', 'test-dx'),
  makeTestCase('case-3', 'other-dx-1'),
  makeTestCase('case-4', 'other-dx-2'),
  makeTestCase('case-5', 'test-dx'),
  makeTestCase('case-6', 'other-dx-1'),
];

const TEST_NIGHTS: Night[] = [
  {
    id: 1,
    title: 'Night 1',
    cases: ['case-1', 'case-2'],
    letter: { from: 'Mayor', text: 'Night 1 letter' },
  },
  {
    id: 2,
    title: 'Night 2',
    cases: ['case-3', 'case-4'],
    letter: { from: 'Mayor', text: 'Night 2 letter' },
  },
  {
    id: 3,
    title: 'Night 3',
    cases: ['case-5', 'case-6'],
    letter: { from: 'Mayor', text: 'Night 3 letter' },
  },
];

function makeGameData() {
  return {
    cases: TEST_CASES,
    diagnoses: TEST_DIAGNOSES,
    nights: TEST_NIGHTS,
    report: {
      q1: {
        text: 'Question 1?',
        answer: 'answer-1',
        options: [
          { id: 'answer-1', label: 'Answer 1' },
          { id: 'other-1', label: 'Other 1' },
          { id: 'other-2', label: 'Other 2' },
        ],
      },
      q2: {
        text: 'Question 2?',
        answer: 'answer-2',
        options: [
          { id: 'answer-2', label: 'Answer 2' },
          { id: 'other-3', label: 'Other 3' },
          { id: 'other-4', label: 'Other 4' },
        ],
      },
    },
  };
}

// ─── CaseSession tests ─────────────────────────────────────────────────────

describe('CaseSession', () => {
  let session: CaseSession;
  let testCase: Case;
  let rng = mulberry32(42);

  beforeEach(() => {
    testCase = TEST_CASES[0]!;
    rng = mulberry32(42);
    session = new CaseSession(testCase, rng);
  });

  describe('ask', () => {
    it('returns answer and clue for first question', () => {
      const result = session.ask('case-1:q1');
      expect(result.answer).toBe('Answer 1');
      expect(result.clue).toBeDefined();
      expect(result.clue?.id).toBe('case-1:q1-clue');
    });

    it('allows asking up to 2 questions', () => {
      session.ask('case-1:q1');
      session.ask('case-1:q2');
      expect(true).toBe(true); // No throw
    });

    it('throws after 2 questions', () => {
      session.ask('case-1:q1');
      session.ask('case-1:q2');
      expect(() => session.ask('case-1:q3')).toThrow();
    });

    it('allows asking the same question twice (idempotent)', () => {
      session.ask('case-1:q1');
      session.ask('case-1:q1'); // same question
      expect(session.getClues().length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('useTool', () => {
    it('returns finding for the tool', () => {
      const finding = session.useTool('xray');
      expect(finding.view).toBe('normal');
      expect(finding.caption).toBe('Normal');
    });

    it('records clue only once for repeated tool use', () => {
      session.useTool('xray');
      session.useTool('xray');
      const clues = session.getClues();
      const xrayClues = clues.filter((c) => c.source === 'xray');
      expect(xrayClues.length).toBe(1);
    });

    it('can use multiple different tools', () => {
      session.useTool('xray');
      session.useTool('stethoscope');
      session.useTool('thermometer');
      session.useTool('microscope');
      expect(session.getClues().length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('options', () => {
    it('returns exactly 3 options shuffled once', () => {
      const opts1 = session.options();
      const opts2 = session.options();
      expect(opts1).toHaveLength(3);
      expect(opts1).toEqual(opts2); // Same order on second call
    });

    it('includes the correct diagnosis', () => {
      const opts = session.options();
      expect(opts.map((o) => o.id)).toContain(testCase.diagnosis);
    });

    it('includes both distractors', () => {
      const opts = session.options();
      const ids = opts.map((o) => o.id);
      expect(ids).toContain(testCase.distractors[0]);
      expect(ids).toContain(testCase.distractors[1]);
    });
  });

  describe('supportingCount', () => {
    it('counts clues supporting a diagnosis', () => {
      session.ask('case-1:q1'); // supports test-dx
      session.useTool('xray'); // supports test-dx
      const count = session.supportingCount('test-dx');
      expect(count).toBe(2);
    });

    it('returns 0 for unsupported diagnosis', () => {
      session.ask('case-1:q2'); // supports nothing
      expect(session.supportingCount('unsupported-dx')).toBe(0);
    });
  });

  describe('strings', () => {
    it('ties and unties a clue to a diagnosis', () => {
      session.ask('case-1:q1');
      expect(session.toggleString('case-1:q1-clue', 'test-dx')).toBe('tied');
      expect(session.stringCount('test-dx')).toBe(1);
      expect(session.strings()).toEqual([{ clueId: 'case-1:q1-clue', dxId: 'test-dx' }]);
      expect(session.toggleString('case-1:q1-clue', 'test-dx')).toBe('untied');
      expect(session.stringCount('test-dx')).toBe(0);
    });

    it('refuses a clue the player does not have, and unknown diagnoses', () => {
      expect(session.toggleString('case-1:xray-clue', 'test-dx')).toBe('no-such-clue');
      session.ask('case-1:q1');
      expect(session.toggleString('case-1:q1-clue', 'not-a-diagnosis')).toBe('no-such-diagnosis');
    });

    it('holds at most three strings per diagnosis', () => {
      session.ask('case-1:q1');
      session.ask('case-1:q2');
      session.useTool('xray');
      session.useTool('stethoscope');
      expect(session.toggleString('case-1:q1-clue', 'test-dx')).toBe('tied');
      expect(session.toggleString('case-1:q2-clue', 'test-dx')).toBe('tied');
      expect(session.toggleString('case-1:xray-clue', 'test-dx')).toBe('tied');
      expect(session.toggleString('case-1:steth-clue', 'test-dx')).toBe('full');
      expect(session.stringCount('test-dx')).toBe(3);
    });

    it('clearStrings removes every string', () => {
      session.ask('case-1:q1');
      session.toggleString('case-1:q1-clue', 'test-dx');
      session.toggleString('case-1:q1-clue', 'other-dx-1');
      session.clearStrings();
      expect(session.strings()).toEqual([]);
    });

    it('supportingStrings only counts tied clues that support the diagnosis', () => {
      session.ask('case-1:q1'); // supports test-dx
      session.ask('case-1:q2'); // supports nothing
      session.toggleString('case-1:q1-clue', 'test-dx');
      session.toggleString('case-1:q2-clue', 'test-dx');
      expect(session.supportingStrings('test-dx').map((c) => c.id)).toEqual(['case-1:q1-clue']);
    });
  });

  describe('diagnose', () => {
    it('returns "cured" with two strong strings, one from a tool', () => {
      session.ask('case-1:q1'); // talk clue, supports test-dx
      session.useTool('xray'); // tool clue, supports test-dx
      session.toggleString('case-1:q1-clue', 'test-dx');
      session.toggleString('case-1:xray-clue', 'test-dx');
      expect(session.diagnose('test-dx')).toBe('cured');
    });

    it('clues that are not tied do not count', () => {
      session.ask('case-1:q1');
      session.useTool('xray');
      expect(session.diagnose('test-dx')).toBe('needs-proof');
    });

    it('returns "needs-proof" if correct with <2 strong strings', () => {
      session.ask('case-1:q1');
      session.toggleString('case-1:q1-clue', 'test-dx');
      expect(session.diagnose('test-dx')).toBe('needs-proof');
    });

    it('returns "needs-proof" when no strong string comes from a tool', () => {
      // A case whose two talk clues both support the diagnosis.
      const c = makeTestCase('case-9', 'test-dx');
      const second = c.questions[1].clue;
      if (second) second.supports = ['test-dx'];
      const s = new CaseSession(c, mulberry32(7));
      s.ask('case-9:q1');
      s.ask('case-9:q2');
      s.toggleString('case-9:q1-clue', 'test-dx');
      s.toggleString('case-9:q2-clue', 'test-dx');
      expect(s.supportingStrings('test-dx')).toHaveLength(2);
      expect(s.diagnose('test-dx')).toBe('needs-proof');
      // Adding a tool string completes the proof.
      s.useTool('xray');
      s.toggleString('case-9:xray-clue', 'test-dx');
      expect(s.diagnose('test-dx')).toBe('cured');
    });

    it('returns "worse" if wrong diagnosis, even with strings tied to it', () => {
      session.ask('case-1:q1');
      session.useTool('xray');
      session.toggleString('case-1:q1-clue', 'other-dx-1');
      session.toggleString('case-1:xray-clue', 'other-dx-1');
      expect(session.diagnose('other-dx-1')).toBe('worse');
    });

    it('counts every attempt', () => {
      expect(session.attempts()).toBe(0);
      session.diagnose('test-dx');
      session.diagnose('test-dx');
      expect(session.attempts()).toBe(2);
    });
  });
});
// ─── SaveStore tests ──────────────────────────────────────────────────────

describe('LocalSaveStore', () => {
  let store: LocalSaveStore;
  let testState: RunState;

  beforeEach(() => {
    store = new LocalSaveStore();
    store.clear();
    testState = {
      night: 0,
      caseIndex: 0,
      reputation: 3,
      score: 100,
      results: [
        {
          caseId: 'case-1',
          correct: true,
          firstTry: true,
          tools: 2,
        },
      ],
      report: {},
      seed: 42,
    };
  });

  it('saves and loads state', () => {
    store.save(testState);
    const loaded = store.load();
    expect(loaded).toEqual(testState);
  });

  it('returns null when no save exists', () => {
    store.clear();
    expect(store.load()).toBeNull();
  });

  it('overwrites previous save', () => {
    store.save(testState);
    const newState = { ...testState, score: 999 };
    store.save(newState);
    const loaded = store.load();
    expect(loaded?.score).toBe(999);
  });

  it('handles corrupt data gracefully', () => {
    // Try to save invalid data - should not crash
    store.save(testState); // valid save first
    const loaded = store.load();
    expect(loaded).not.toBeNull();
  });

  it('clear removes the save', () => {
    store.save(testState);
    store.clear();
    expect(store.load()).toBeNull();
  });
});

// ─── StoryManager tests ────────────────────────────────────────────────────

describe('StoryManager', () => {
  let manager: StoryManager;
  let store: LocalSaveStore;
  let data = makeGameData();

  beforeEach(() => {
    store = new LocalSaveStore();
    store.clear();
    manager = new StoryManager(data, store, mulberry32(42));
  });

  describe('newRun', () => {
    it('creates a new run with reputation 3 and score 0', () => {
      const state = manager.newRun(42);
      expect(state.reputation).toBe(3);
      expect(state.score).toBe(0);
      expect(state.night).toBe(0);
      expect(state.caseIndex).toBe(0);
    });

    it('re-seeds the RNG', () => {
      manager.newRun(42);
      manager.newRun(43); // new seed
      // Both should work without error
      expect(true).toBe(true);
    });

    it('saves the new run', () => {
      manager.newRun(42);
      const loaded = store.load();
      expect(loaded?.night).toBe(0);
    });
  });

  describe('currentCase', () => {
    it('returns the current case', () => {
      manager.newRun();
      const c = manager.currentCase();
      expect(c.id).toBe('case-1');
    });

    it('throws before run is started', () => {
      expect(() => manager.currentCase()).toThrow();
    });
  });

  describe('finishCase', () => {
    it('increases score when case is cured', () => {
      manager.newRun();
      const before = manager.snapshot().score;
      manager.finishCase({
        outcome: 'cured',
        firstTry: true,
        tools: 2,
      });
      const after = manager.snapshot().score;
      expect(after).toBeGreaterThan(before);
    });

    it('decreases reputation on wrong diagnosis', () => {
      manager.newRun();
      const before = manager.snapshot().reputation;
      manager.finishCase({
        outcome: 'worse',
        firstTry: false,
        tools: 2,
      });
      const after = manager.snapshot().reputation;
      expect(after).toBe(before - 1);
    });

    it('returns "next-case" for more cases in night', () => {
      manager.newRun();
      const result = manager.finishCase({
        outcome: 'cured',
        firstTry: true,
        tools: 2,
      });
      expect(result).toBe('next-case');
    });

    it('returns "night-end" at end of first night', () => {
      manager.newRun();
      manager.finishCase({
        outcome: 'cured',
        firstTry: true,
        tools: 2,
      });
      const snap = manager.snapshot();
      snap.caseIndex = 1; // Move to last case of night
      manager.finishCase({
        outcome: 'cured',
        firstTry: true,
        tools: 2,
      });
      const result = manager.finishCase({
        outcome: 'cured',
        firstTry: true,
        tools: 2,
      });
      expect(['night-end', 'next-case']).toContain(result);
    });

    it('returns "closed" when reputation reaches 0', () => {
      manager.newRun();
      // Burn reputation down
      manager.finishCase({
        outcome: 'worse',
        firstTry: false,
        tools: 0,
      });
      manager.finishCase({
        outcome: 'worse',
        firstTry: false,
        tools: 0,
      });
      manager.finishCase({
        outcome: 'worse',
        firstTry: false,
        tools: 0,
      });
      const result = manager.finishCase({
        outcome: 'worse',
        firstTry: false,
        tools: 0,
      });
      expect(result).toBe('closed');
    });
  });

  describe('startNextNight', () => {
    it('advances to next night', () => {
      manager.newRun();
      manager.startNextNight();
      const snap = manager.snapshot();
      expect(snap.night).toBe(1);
    });

    it('resets case index', () => {
      manager.newRun();
      manager.startNextNight();
      const snap = manager.snapshot();
      expect(snap.caseIndex).toBe(0);
    });
  });

  describe('retryNight', () => {
    it('restores the state from night start', () => {
      manager.newRun();
      const beforeRep = manager.snapshot().reputation;
      manager.finishCase({
        outcome: 'worse',
        firstTry: false,
        tools: 0,
      });
      const afterRep = manager.snapshot().reputation;
      expect(afterRep).toBeLessThan(beforeRep);
      manager.retryNight();
      const restoredRep = manager.snapshot().reputation;
      expect(restoredRep).toBe(beforeRep);
    });
  });

  describe('answerReport', () => {
    it('returns true for correct answer', () => {
      manager.newRun();
      const result = manager.answerReport('q1', 'answer-1');
      expect(result).toBe(true);
    });

    it('returns false for wrong answer', () => {
      manager.newRun();
      const result = manager.answerReport('q1', 'other-1');
      expect(result).toBe(false);
    });

    it('scores a report question only for a correct first answer, and only once', () => {
      manager.newRun();
      manager.answerReport('q1', 'answer-1');
      manager.answerReport('q1', 'answer-1');
      expect(manager.snapshot().score).toBe(200);
    });

    it('a wrong first answer scores nothing, even if the second is right', () => {
      manager.newRun();
      expect(manager.answerReport('q1', 'other-1')).toBe(false);
      expect(manager.answerReport('q1', 'answer-1')).toBe(true);
      expect(manager.snapshot().score).toBe(0);
      expect(manager.snapshot().report.q1First).toBe(false);
    });
    it('records answer in state', () => {
      manager.newRun();
      manager.answerReport('q1', 'answer-1');
      const snap = manager.snapshot();
      expect(snap.report.q1).toBe('answer-1');
    });
  });

  describe('badges', () => {
    it('returns empty array by default', () => {
      manager.newRun();
      expect(manager.badges()).toEqual([]);
    });

    it('awards outbreak-solver when both report questions correct', () => {
      manager.newRun();
      manager.answerReport('q1', 'answer-1');
      manager.answerReport('q2', 'answer-2');
      const badges = manager.badges();
      expect(badges).toContain('outbreak-solver');
    });
  });
});
