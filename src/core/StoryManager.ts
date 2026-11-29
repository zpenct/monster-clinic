/**
 * Task 2.3 — StoryManager: manage the full three-night story progression.
 *
 * Rules:
 *   - newRun(seed?) re-seeds the RNG and resets reputation/score
 *   - continueRun() loads from SaveStore if available
 *   - currentCase() returns the case being treated
 *   - finishCase() records outcome and returns next state: 'next-case' | 'night-end' | 'report' | 'closed'
 *   - startNextNight() advances to next night and takes a snapshot for retry
 *   - retryNight() restores the snapshot taken at night start
 *   - answerReport(q, optionId) scores the report question (200 pts if correct + first try)
 *   - ending() returns 'dawn' or 'partial' based on correctness
 *   - badges() returns earned badges (perfect nights, outbreak solver)
 *
 * Requirements: 2.1–2.5, 7.1, 7.2, 8.5, 8.6, 9.1, 9.3
 */

import type { Case, DiagnosisDef, Night, RunState } from './types';
import type { Rng } from './rng';
import { mulberry32 } from './rng';
import type { SaveStore } from './SaveStore';
import { reportScore } from './scoreRules';

export interface GameData {
  cases: readonly Case[];
  diagnoses: readonly DiagnosisDef[];
  nights: readonly Night[];
  report: {
    q1: { text: string; answer: string; options: Array<{ id: string; label: string }> };
    q2: { text: string; answer: string; options: Array<{ id: string; label: string }> };
  };
}

type BadgeType =
  | 'perfect-night-1'
  | 'perfect-night-2'
  | 'perfect-night-3'
  | 'outbreak-solver';

export class StoryManager {
  private data: GameData;
  private save: SaveStore;
  private rng: Rng;
  private state: RunState | null = null;
  private nightSnapshot: RunState | null = null; // for retryNight()

  constructor(data: GameData, save: SaveStore, rng: Rng = mulberry32(Date.now())) {
    this.data = data;
    this.save = save;
    this.rng = rng;
  }

  /**
   * Start a new run with optional seed. Re-seeds the RNG and resets reputation/score.
   */
  newRun(seed?: number): RunState {
    const useSeed = seed ?? Date.now();
    this.rng = mulberry32(useSeed);
    this.state = {
      night: 0,
      caseIndex: 0,
      reputation: 3,
      score: 0,
      results: [],
      report: {},
      seed: useSeed,
    };
    this.takeNightSnapshot();
    this.save.save(this.state);
    return { ...this.state };
  }

  /**
   * Continue a saved run, or null if no save exists.
   */
  continueRun(): RunState | null {
    const loaded = this.save.load();
    if (!loaded) return null;
    this.state = loaded;
    this.rng = mulberry32(loaded.seed);
    // Skip ahead in the RNG to match the current state
    for (let i = 0; i < loaded.results.length; i++) {
      this.rng.shuffle([1, 2, 3]); // simulate shuffle calls for each case
    }
    this.takeNightSnapshot();
    return { ...this.state };
  }

  /**
   * Get the current case being treated.
   */
  currentCase(): Case {
    if (!this.state) throw new Error('no run active — call newRun() or continueRun()');
    if (this.state.night >= this.data.nights.length) {
      throw new Error('all nights complete — cannot get current case');
    }
    const night = this.data.nights[this.state.night]!;
    const caseId = night.cases[this.state.caseIndex];
    if (!caseId) throw new Error('invalid case index');
    const c = this.data.cases.find((c) => c.id === caseId);
    if (!c) throw new Error(`case "${caseId}" not found`);
    return c;
  }

  /**
   * Record case outcome. Returns 'next-case' | 'night-end' | 'report' | 'closed'.
   */
  finishCase(r: {
    outcome: 'cured' | 'worse';
    firstTry: boolean;
    tools: number;
  }): 'next-case' | 'night-end' | 'report' | 'closed' {
    if (!this.state) throw new Error('no run active');

    const c = this.currentCase();
    const correct = r.outcome === 'cured';

    // Record result
    if (this.state.results.length === 0 || this.state.results[this.state.results.length - 1]) {
      this.state.results.push({
        caseId: c.id,
        correct,
        firstTry: r.firstTry,
        tools: r.tools,
      });
    }

    // Update score
    if (correct) {
      const points = 100 + (r.tools <= 2 ? 50 : 0);
      this.state.score += points;
    } else {
      // Wrong: cost 1 reputation
      this.state.reputation = Math.max(0, this.state.reputation - 1);
    }

    this.save.save(this.state);

    // Check if reputation reached 0 (clinic closed)
    if (this.state.reputation === 0) {
      return 'closed';
    }

    // Check if case was last of the night
    const night = this.data.nights[this.state.night];
    if (!night) throw new Error('invalid night');
    const isLastCase = this.state.caseIndex >= night.cases.length - 1;

    if (isLastCase) {
      // Night complete, check if all nights done
      if (this.state.night >= this.data.nights.length - 1) {
        // All nights done: go to report
        this.state.night = 3; // signal report phase
        return 'report';
      } else {
        return 'night-end';
      }
    } else {
      // More cases this night
      this.state.caseIndex += 1;
      return 'next-case';
    }
  }

  /**
   * Advance to the next night and take a snapshot for retry.
   */
  startNextNight(): void {
    if (!this.state) throw new Error('no run active');
    this.state.night += 1;
    this.state.caseIndex = 0;
    this.takeNightSnapshot();
    this.save.save(this.state);
  }

  /**
   * Restore the state snapshot from night start.
   */
  retryNight(): void {
    if (!this.state || !this.nightSnapshot) {
      throw new Error('cannot retry: no snapshot');
    }
    this.state.score = this.nightSnapshot.score;
    this.state.reputation = this.nightSnapshot.reputation;
    this.state.results = [...this.nightSnapshot.results];
    this.state.caseIndex = 0;
    this.save.save(this.state);
  }

  /**
   * Answer a report question. Returns true if correct.
   */
  answerReport(q: 'q1' | 'q2', optionId: string): boolean {
    if (!this.state) throw new Error('no run active');

    const question = this.data.report[q];
    const isCorrect = optionId === question.answer;

    if (q === 'q1') {
      this.state.report.q1 = optionId;
      this.state.report.q1First = !this.state.report.q1First
        ? isCorrect
        : this.state.report.q1First;
      if (isCorrect && this.state.report.q1First) {
        this.state.score += reportScore(true);
      }
    } else {
      this.state.report.q2 = optionId;
      this.state.report.q2First = !this.state.report.q2First
        ? isCorrect
        : this.state.report.q2First;
      if (isCorrect && this.state.report.q2First) {
        this.state.score += reportScore(true);
      }
    }

    this.save.save(this.state);
    return isCorrect;
  }

  /**
   * Determine ending: 'dawn' if both report questions correct, 'partial' otherwise.
   */
  ending(): 'dawn' | 'partial' {
    if (!this.state) throw new Error('no run active');
    const q1Correct = this.state.report.q1 === this.data.report.q1.answer;
    const q2Correct = this.state.report.q2 === this.data.report.q2.answer;
    return q1Correct && q2Correct ? 'dawn' : 'partial';
  }

  /**
   * Badges earned: perfect nights and outbreak solver.
   */
  badges(): BadgeType[] {
    if (!this.state) return [];

    const badges: BadgeType[] = [];

    // Perfect night: both cases cured, no worse
    for (let n = 0; n < 3; n++) {
      const nightResults = this.state.results.filter((r, idx) => {
        return idx >= n * 2 && idx < (n + 1) * 2;
      });
      if (
        nightResults.length === 2 &&
        nightResults.every((r) => r.correct)
      ) {
        badges.push((`perfect-night-${n + 1}` as BadgeType));
      }
    }

    // Outbreak solver: both report questions correct
    if (this.state.report.q1 === this.data.report.q1.answer &&
        this.state.report.q2 === this.data.report.q2.answer) {
      badges.push('outbreak-solver');
    }

    return badges;
  }

  /**
   * Get current state snapshot.
   */
  snapshot(): RunState {
    if (!this.state) throw new Error('no run active');
    return { ...this.state };
  }

  private takeNightSnapshot(): void {
    if (!this.state) return;
    this.nightSnapshot = {
      night: this.state.night,
      caseIndex: 0,
      reputation: this.state.reputation,
      score: this.state.score,
      results: this.state.results.slice(0, this.state.night * 2), // only completed nights
      report: { ...this.state.report },
      seed: this.state.seed,
    };
  }
}
