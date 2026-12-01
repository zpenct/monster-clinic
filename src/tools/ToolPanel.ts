/**
 * Shared contract between ExamineView and the four tools.
 *
 * ExamineView owns the message lines and the BACK / action row. A tool draws its
 * own stage into `root`, reports its finding through `commit()` and sets the
 * action button through `setAction()`. Game rules stay in core/runtime.
 */
import Phaser from 'phaser';
import type { Findings, ToolId } from '../core/types';

export interface ToolContext<T extends ToolId> {
  scene: Phaser.Scene;
  finding: Findings[T];
  /** True when this tool was already used on the current patient. */
  alreadyUsed: boolean;
  /** Show one or two lines under the stage. The second line is yellow. */
  say(line1: string, line2?: string): void;
  /**
   * Record the finding. The first call per patient adds the clue and costs time.
   * Shows the finding's caption and the new clue. Returns true on the first use.
   */
  commit(): boolean;
  /** Set (or hide, with null) the action button next to BACK. */
  setAction(label: string | null, handler?: () => void): void;
}

export interface ToolPanel {
  readonly root: Phaser.GameObjects.Container;
  /** True while the arrow keys belong to the tool (they do not switch tabs). */
  readonly capturesArrows: boolean;
  /** Frame update while the view is visible. */
  update(deltaMs: number): void;
  /** Arrow key pressed (one step). Only called when `capturesArrows` is true. */
  onArrow(dx: number, dy: number): void;
  destroy(): void;
}
