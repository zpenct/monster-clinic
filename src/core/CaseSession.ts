/**
 * Task 2.1 — CaseSession: manage one diagnostic session for one case.
 *
 * Rules:
 *   - ask() max 2 questions per session, throws after 2nd
 *   - useTool() records each tool clue only once per session
 *   - options() shuffled once per session using injected RNG
 *   - diagnose() rule: "cured" iff correct AND ≥2 supporting clues,
 *     "needs-proof" if correct with <2, "worse" if wrong
 *
 * Requirements: 3.2, 3.3, 4.2, 4.7, 5.1–5.4
 */

import type { Case, Clue, DiagnosisDef, Findings, ToolId } from './types';
import type { Rng } from './rng';

export class CaseSession {
  private readonly case_: Case;
  private readonly rng: Rng;
  private readonly askedIds: Set<string> = new Set();
  private readonly toolsUsed: Set<ToolId> = new Set();
  private readonly clues: Map<string, Clue> = new Map(); // by clue id
  private cachedOptions: DiagnosisDef[] | null = null;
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
   * Toggle a string tie between a clue and a diagnosis.
   * This is the UI layer recording which clues support which diagnoses.
   */
  toggleString(clueId: string, dxId: string): void {
    if (!this.stringsMap.has(dxId)) {
      this.stringsMap.set(dxId, new Set());
    }
    const dxStrings = this.stringsMap.get(dxId)!;
    if (dxStrings.has(clueId)) {
      dxStrings.delete(clueId);
    } else {
      dxStrings.add(clueId);
    }
  }

  /**
   * Count how many strings are tied to this diagnosis.
   */
  stringCount(dxId: string): number {
    return this.stringsMap.get(dxId)?.size ?? 0;
  }

  /**
   * Count how many clues in the board support this diagnosis (from all sources).
   * This includes both question clues and tool clues that support this diagnosis.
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

  /**
   * Diagnose: returns "cured" if correct with ≥2 supporting clues,
   * "needs-proof" if correct with <2 supporting clues,
   * "worse" if wrong diagnosis.
   */
  diagnose(dxId: string): 'cured' | 'needs-proof' | 'worse' {
    const isCorrect = dxId === this.case_.diagnosis;
    if (!isCorrect) {
      return 'worse';
    }

    // Correct diagnosis: check supporting count
    const supporting = this.supportingCount(dxId);
    return supporting >= 2 ? 'cured' : 'needs-proof';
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
