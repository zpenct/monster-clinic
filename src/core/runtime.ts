/**
 * Runtime: the one place scenes get the story, the current case session and
 * the night clock from. Pure TypeScript, no Phaser.
 *
 * Scenes only render and forward input to these objects (tech.md).
 */
import { loadGameData, type LoadedGameData } from '../data/gameData';
import { StoryManager } from './StoryManager';
import { CaseSession } from './CaseSession';
import { LocalSaveStore, type SaveStore } from './SaveStore';
import { NightClock } from './clock';
import { mulberry32 } from './rng';
import { caseScore } from './scoreRules';
import type { Case, Clue, Findings, RunState, ToolId } from './types';

/** "castle-hill" -> "Castle Hill". */
export function placeLabel(placeId: string): string {
  return placeId
    .split('-')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

export type DiagnosisResult = 'cured' | 'needs-proof' | 'worse';

/** What happened when a patient was finished, and where the story goes next. */
export interface CaseOutcome {
  next: 'next-case' | 'night-end' | 'report' | 'closed';
  /** The case that was just finished (the story has already moved on). */
  finished: Case;
  cured: boolean;
  firstTry: boolean;
  tools: number;
  /** Points earned for this patient (0 when the patient got worse). */
  points: number;
}

export class Runtime {
  readonly data: LoadedGameData;
  readonly story: StoryManager;
  readonly clock = new NightClock();
  private caseSession: CaseSession | null = null;
  private sessionKey = '';
  /** Clinic tab to return to after the Evidence Board or Town Map (UI state, not a rule). */
  uiTab: 'talk' | 'examine' = 'talk';
  /** Key of the case already finished, so it cannot be finished twice. */
  private finishedKey = '';

  constructor(private readonly save: SaveStore = new LocalSaveStore()) {
    this.data = loadGameData();
    this.story = new StoryManager(this.data, save);
  }

  /** The story is over: forget the saved run so CONTINUE is not offered for it. */
  endRun(): void {
    this.save.clear();
  }

  /** True when the saved run is in the Town Report phase (all six patients done). */
  inReport(): boolean {
    return this.hasRun() && this.story.snapshot().night >= 3;
  }

  /** Start from Night 1. */
  newRun(seed?: number): RunState {
    const state = this.story.newRun(seed);
    this.clock.reset();
    this.caseSession = null;
    this.sessionKey = '';
    this.finishedKey = '';
    this.uiTab = 'talk';
    return state;
  }

  /** Resume a saved run, or null when there is none. */
  continueRun(): RunState | null {
    const state = this.story.continueRun();
    this.clock.reset();
    this.caseSession = null;
    this.sessionKey = '';
    this.finishedKey = '';
    this.uiTab = 'talk';
    return state;
  }

  /** True once newRun() or continueRun() has produced a run. */
  hasRun(): boolean {
    try {
      this.story.snapshot();
      return true;
    } catch {
      return false;
    }
  }

  /** Makes sure a run exists (scenes opened directly during development). */
  ensureRun(): void {
    if (!this.hasRun()) this.newRun();
  }

  /** Move to the next night (resets the clock and the open case). */
  nextNight(): void {
    this.story.startNextNight();
    this.clock.reset();
    this.caseSession = null;
    this.sessionKey = '';
    this.finishedKey = '';
    this.uiTab = 'talk';
  }

  /** Restart the current night from its snapshot (resets the clock and the open case). */
  retryNight(): void {
    this.story.retryNight();
    this.clock.reset();
    this.caseSession = null;
    this.sessionKey = '';
    this.finishedKey = '';
    this.uiTab = 'talk';
  }

  /** 1-based night number for display. */
  nightNumber(): number {
    return Math.min(3, this.story.snapshot().night + 1);
  }

  /** "Night 41" style counter shown in the HUD. */
  fogNight(): number {
    return 40 + this.nightNumber();
  }

  /** 1-based patient number within the night. */
  patientNumber(): number {
    return this.story.snapshot().caseIndex + 1;
  }

  currentCase(): Case {
    return this.story.currentCase();
  }

  /** The open session for the current case. Created on first call per case. */
  session(): CaseSession {
    const s = this.story.snapshot();
    const key = `${String(s.seed)}:${String(s.night)}:${String(s.caseIndex)}`;
    if (!this.caseSession || this.sessionKey !== key) {
      this.caseSession = new CaseSession(this.story.currentCase(), mulberry32(s.seed + s.night * 7 + s.caseIndex));
      this.sessionKey = key;
    }
    return this.caseSession;
  }

  /**
   * Use a tool on the current patient. The finding is recorded once; only the
   * first use adds the clue and costs time, repeats are free.
   */
  useTool<T extends ToolId>(tool: T): { finding: Findings[T]; firstUse: boolean } {
    const session = this.session();
    const firstUse = !session.usedTools().includes(tool);
    const finding = session.useTool(tool) as Findings[T];
    if (firstUse) this.clock.spend('tool');
    return { finding, firstUse };
  }

  /**
   * The player presses DIAGNOSE. "needs-proof" has no penalty and the case stays open.
   * "cured" and "worse" end the case: call finishCase() with the result.
   */
  submitDiagnosis(dxId: string): DiagnosisResult {
    if (this.finishedKey === this.sessionKeyNow()) throw new Error('this patient is already finished');
    return this.session().diagnose(dxId);
  }

  /**
   * Close the current case after "cured" or "worse". Records score and reputation
   * in the story and returns what comes next. Can be called once per patient.
   */
  finishCase(result: 'cured' | 'worse'): CaseOutcome {
    const key = this.sessionKeyNow();
    if (this.finishedKey === key) throw new Error('this patient is already finished');
    const session = this.session();
    const finished = this.currentCase();
    const tools = session.usedTools().length;
    // First try: the very first DIAGNOSE press was the final one.
    const firstTry = session.attempts() <= 1;
    const cured = result === 'cured';
    const points = caseScore(cured, tools);
    const next = this.story.finishCase({ outcome: result, firstTry, tools });
    this.finishedKey = key;
    this.uiTab = 'talk';
    return { next, finished, cured, firstTry, tools, points };
  }

  /** Key of the case in progress (changes when the story moves on). */
  private sessionKeyNow(): string {
    const s = this.story.snapshot();
    return `${String(s.seed)}:${String(s.night)}:${String(s.caseIndex)}`;
  }

  /** Clues that came from tools (not from talking), in the order found. */
  toolClues(): Clue[] {
    return this.session()
      .getClues()
      .filter((c) => c.source !== 'talk');
  }

  diagnosisLabel(id: string): string {
    return this.data.diagnoses.find((d) => d.id === id)?.label ?? id;
  }
}

let instance: Runtime | null = null;

/** Shared runtime, created on first use. */
export function runtime(): Runtime {
  instance ??= new Runtime();
  return instance;
}
