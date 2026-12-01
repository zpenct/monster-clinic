/**
 * Task 2.1 — CaseSession: manage one diagnostic session for one case.
 *
 * Rules:
 *   - ask() max 2 questions per session, throws after 2nd
 *   - useTool() records each tool clue only once per session
 *   - options() shuffled once per session using injected RNG
 *   - diagnose() rule: "cured" iff correct AND ≥2 strong strings (tied clues that
 *     support the diagnosis), at least one from a tool; "needs-proof" if correct
 *     without that proof; "worse" if wrong
 *
 * Requirements: 3.2, 3.3, 4.2, 4.7, 5.1–5.4
 */

import type { Case, Clue, DiagnosisDef, Findings, ToolId } from './types';
import type { Rng } from './rng';

/** A diagnosis card has three string slots (storyboard page2). */
export const MAX_STRINGS_PER_DIAGNOSIS = 3;

export type TieResult = 'tied' | 'untied' | 'full' | 'no-such-clue' | 'no-such-diagnosis';

export class CaseSession {
  private readonly case_: Case;
  private readonly rng: Rng;
  private readonly askedIds: Set<string> = new Set();
  private readonly toolsUsed: Set<ToolId> = new Set();
  private readonly clues: Map<string, Clue> = new Map(); // by clue id
  private cachedOptions: DiagnosisDef[] | null = null;
  private attemptCount = 0;
  private readonly stringsMap: Map<string, Set<string>> = new Map(); // dxId → clueIds

  constructor(c: Case, rng: Rng) {
    this.case_ = c;
    this.rng = rng;
  }

  /**
   * Ask a question, max 2 per session. Returns the answer text and optional clue.
   * Throws if already asked 2 questions.
   */
  ask(questionId: string): { answer: string; clue?: Clue } {
    if (this.askedIds.size >= 2 && !this.askedIds.has(questionId)) {
      throw new Error(`ask: already asked 2 questions in this session`);
    }

    const q = this.case_.questions.find((q) => q.id === questionId);
    if (!q) throw new Error(`ask: question "${questionId}" not found in case "${this.case_.id}"`);

    // Record the question
    this.askedIds.add(questionId);

    // Add clue if present
    if (q.clue) {
      this.clues.set(q.clue.id, q.clue);
    }

    return { answer: q.answer, clue: q.clue };
  }

  /** Ids of the questions asked so far, in order. */
  asked(): string[] {
    return Array.from(this.askedIds);
  }

  /** How many more different questions can be asked (0..2). */
  questionsLeft(): number {
    return Math.max(0, 2 - this.askedIds.size);
  }

  /** Tools used so far, in order. */
  usedTools(): ToolId[] {
    return Array.from(this.toolsUsed);
  }

  /**
   * Use a tool, returns the finding. Clue is added only once per session.
   */
  useTool(tool: ToolId): Findings[ToolId] {
    const finding = this.case_.findings[tool];
    if (!finding) throw new Error(`useTool: tool "${tool}" not found in case`);

    // Add clue only if not already used
    if (!this.toolsUsed.has(tool)) {
      this.toolsUsed.add(tool);
      if (finding.clue) {
        this.clues.set(finding.clue.id, finding.clue);
      }
    }

    return finding;
  }

  /**
   * Returns 3 diagnosis options (id + label), shuffled once per session.
   */
  options(): DiagnosisDef[] {
    if (this.cachedOptions === null) {
      // Build options: correct diagnosis + 2 distractors
      const ids = this.rng.shuffle([
        this.case_.diagnosis,
        this.case_.distractors[0]!,
        this.case_.distractors[1]!,
      ]);
      // For now we return just ids; DiagnosisDef requires a label which we don't have here.
      // We'll return an interface that's enough for diagnosis matching.
      this.cachedOptions = ids.map((id) => ({ id, label: '' }));
    }
    return this.cachedOptions;
  }

  /**
   * Tie or untie a string between a clue the player has and a diagnosis card.
   * A diagnosis card holds at most MAX_STRINGS_PER_DIAGNOSIS strings.
   */
  toggleString(clueId: string, dxId: string): TieResult {
    if (!this.clues.has(clueId)) return 'no-such-clue';
    const known = [this.case_.diagnosis, ...this.case_.distractors];
    if (!known.includes(dxId)) return 'no-such-diagnosis';
    let tied = this.stringsMap.get(dxId);
    if (!tied) {
      tied = new Set();
      this.stringsMap.set(dxId, tied);
    }
    if (tied.has(clueId)) {
      tied.delete(clueId);
      return 'untied';
    }
    if (tied.size >= MAX_STRINGS_PER_DIAGNOSIS) return 'full';
    tied.add(clueId);
    return 'tied';
  }

  /** Remove every string from the board. */
  clearStrings(): void {
    this.stringsMap.clear();
  }

  /** Count how many strings are tied to this diagnosis. */
  stringCount(dxId: string): number {
    return this.stringsMap.get(dxId)?.size ?? 0;
  }

  /** Every string on the board as clue and diagnosis ids, in the order tied per diagnosis. */
  strings(): { clueId: string; dxId: string }[] {
    const out: { clueId: string; dxId: string }[] = [];
    for (const [dxId, clueIds] of this.stringsMap) {
      for (const clueId of clueIds) out.push({ clueId, dxId });
    }
    return out;
  }

  /**
   * Count how many clues the player has that support this diagnosis (tied or not).
   */
  supportingCount(dxId: string): number {
    let count = 0;
    for (const clue of this.clues.values()) {
      if (clue.supports.includes(dxId)) {
        count++;
      }
    }
    return count;
  }

  /** Clues tied to this diagnosis that really support it ("strong strings"). */
  supportingStrings(dxId: string): Clue[] {
    const tied = this.stringsMap.get(dxId);
    if (!tied) return [];
    const out: Clue[] = [];
    for (const clueId of tied) {
      const clue = this.clues.get(clueId);
      if (clue?.supports.includes(dxId)) out.push(clue);
    }
    return out;
  }

  /** How many times diagnose() was called for this patient. */
  attempts(): number {
    return this.attemptCount;
  }

  /**
   * Diagnose. Proof rule (PRD 5, medical-accuracy 5):
   *   - wrong diagnosis            -> "worse"
   *   - correct, with at least two strong strings and at least one of them
   *     from an examination tool   -> "cured"
   *   - correct, without that proof -> "needs-proof" (no penalty, try again)
   */
  diagnose(dxId: string): 'cured' | 'needs-proof' | 'worse' {
    this.attemptCount += 1;
    if (dxId !== this.case_.diagnosis) return 'worse';
    const strong = this.supportingStrings(dxId);
    const hasToolClue = strong.some((c) => c.source !== 'talk');
    return strong.length >= 2 && hasToolClue ? 'cured' : 'needs-proof';
  }
  /**
   * Get all clues collected so far.
   */
  getClues(): Clue[] {
    return Array.from(this.clues.values());
  }

  /**
   * Get current case.
   */
  getCase(): Case {
    return this.case_;
  }
}
