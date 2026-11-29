/**
 * ShiftManager — runs one 5-case night shift. Pure TypeScript, no Phaser.
 *
 * Transitions:
 *   start(seed?)      → picks 5 distinct non-stretch cases (shuffled)
 *   current()         → the case at the current index
 *   useTool(tool)     → records the tool, returns that finding
 *   options()         → 3 shuffled {id, label} options (labels from the
 *                       top-level "diagnoses" list)
 *   diagnose(id)      → scores the answer, records the result, returns outcome
 *   next()            → 'next-case' or 'results'
 *   badges()          → ['perfect-shift'] only when all 5 cases were correct
 */
import type { Case, DiagnosisDef, Findings, ShiftState, ToolId } from './types';
import { pointsFor } from './scoreRules';
import { mulberry32, type Rng } from './rng';

/** Source of cases and the top-level diagnosis label list. */
export interface CaseRepository {
  all(): readonly Case[];
  diagnoses(): readonly DiagnosisDef[];
}

/** In-memory repository; Task 3 backs it with validated cases.json data. */
export class MemoryCaseRepository implements CaseRepository {
  private readonly cases: readonly Case[];
  private readonly diagnosisDefs: readonly DiagnosisDef[];

  constructor(data: { cases: readonly Case[]; diagnoses: readonly DiagnosisDef[] }) {
    this.cases = data.cases;
    this.diagnosisDefs = data.diagnoses;
  }

  all(): readonly Case[] {
    return this.cases;
  }

  diagnoses(): readonly DiagnosisDef[] {
    return this.diagnosisDefs;
  }
}

export interface RngFactory {
  (seed: number): Rng;
}

export interface DiagnoseOutcome {
  correct: boolean;
  points: number;
  heartsLeft: number;
}

export type NextResult = 'next-case' | 'results';

const HEARTS_START = 3;
const CASES_PER_SHIFT = 5;

export class ShiftManager {
  private rng: Rng;
  private state: ShiftState | null = null;
  private diagnosedThisCase = false;
  private toolsThisCase: ToolId[] = [];

  constructor(
    private readonly repo: CaseRepository,
    private readonly makeRng: RngFactory = mulberry32,
  ) {
    // Initial RNG; start() re-seeds on every call.
    this.rng = makeRng(1);
  }

  /** Picks 5 distinct non-stretch cases, shuffled. Re-seeds the RNG each call. */
  start(seed?: number): ShiftState {
    this.rng = this.makeRng(seed ?? Date.now());
    const pool = this.repo.all().filter((c) => !c.stretch);
    const shuffled = this.rng.shuffle(pool);
    const selected = shuffled.slice(0, CASES_PER_SHIFT);
    if (selected.length < CASES_PER_SHIFT) {
      throw new Error(`start: need ${CASES_PER_SHIFT} non-stretch cases, got ${selected.length}`);
    }
    this.state = {
      cases: selected,
      index: 0,
      hearts: HEARTS_START,
      score: 0,
      results: [],
    };
    this.diagnosedThisCase = false;
    this.toolsThisCase = [];
    return this.snapshot();
  }

  /** The case currently being treated. Throws if no shift is running. */
  current(): Case {
    const s = this.requireState();
    const c = s.cases[s.index];
    if (!c) throw new Error('current: no case at the current index (shift over?)');
    return c;
  }

  /** Records tool use (idempotent per case) and returns the finding. */
  useTool(tool: ToolId): Findings[ToolId] {
    this.requireCaseOpen();
    if (!this.toolsThisCase.includes(tool)) this.toolsThisCase.push(tool);
    return this.current().findings[tool];
  }

  /** 3 shuffled options: the correct diagnosis plus the case's 2 distractors. */
  options(): { id: string; label: string }[] {
    this.requireCaseOpen();
    const c = this.current();
    const ids = this.rng.shuffle([c.diagnosis, ...c.distractors]);
    const labels = new Map(this.repo.diagnoses().map((d) => [d.id, d.label]));
    return ids.map((id) => {
      const label = labels.get(id);
      if (label === undefined) throw new Error(`options: unknown diagnosis id "${id}"`);
      return { id, label };
    });
  }

  /**
   * Scores one diagnosis. Wrong answers cost a heart; when hearts reach 0 the
   * shift is over (see next()).
   */
  diagnose(diagnosisId: string): DiagnoseOutcome {
    this.requireCaseOpen();
    const s = this.state as ShiftState;
    const correct = diagnosisId === this.current().diagnosis;
    const points = pointsFor(correct, this.toolsThisCase.length);
    if (correct) s.score += points;
    if (!correct) s.hearts = Math.max(0, s.hearts - 1);
    s.results.push({
      caseId: this.current().id,
      correct,
      toolsUsed: [...this.toolsThisCase],
    });
    this.diagnosedThisCase = true;
    return { correct, points, heartsLeft: s.hearts };
  }

  /** Advances past the diagnosed case. */
  next(): NextResult {
    this.requireState();
    const s = this.state as ShiftState;
    if (s.index >= s.cases.length) throw new Error('shift is over');
    this.diagnoseMustBeDone();
    s.index += 1;
    this.diagnosedThisCase = false;
    this.toolsThisCase = [];
    if (s.hearts <= 0 || s.index >= s.cases.length) return 'results';
    return 'next-case';
  }

  /** perfect-shift: all 5 cases correct. Sharp Eye is a per-case bonus only. */
  badges(): ('perfect-shift')[] {
    const s = this.state;
    if (!s) return [];
    const complete = s.results.length === s.cases.length;
    if (complete && s.results.every((r) => r.correct)) return ['perfect-shift'];
    return [];
  }

  /** True while a case is open (before diagnose/next). */
  get caseOpen(): boolean {
    return this.state !== null && !this.diagnosedThisCase;
  }

  /** Live state snapshot for the HUD/Results (copy, safe to inspect). */
  snapshot(): ShiftState {
    const s = this.requireState();
    return {
      cases: [...s.cases],
      index: s.index,
      hearts: s.hearts,
      score: s.score,
      results: s.results.map((r) => ({ ...r, toolsUsed: [...r.toolsUsed] })),
    };
  }

  /** Tools used on the current case so far. */
  get toolsUsed(): readonly ToolId[] {
    return [...this.toolsThisCase];
  }

  private requireState(): ShiftState {
    if (!this.state) throw new Error('no shift running — call start() first');
    return this.state;
  }

  private requireCaseOpen(): void {
    this.requireState();
    const s = this.state as ShiftState;
    if (s.index >= s.cases.length) throw new Error('shift is over');
    if (this.diagnosedThisCase) throw new Error('case already diagnosed — call next()');
  }

  private diagnoseMustBeDone(): void {
    if (!this.diagnosedThisCase) throw new Error('diagnose the current case before calling next()');
  }
}
