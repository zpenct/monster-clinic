/**
 * CursorManager — switches the pixel cursor via a data attribute on the
 * Phaser canvas. CSS in index.html maps each state to a cursor PNG so
 * no JS image-loading is needed.
 *
 * Usage:
 *   CursorManager.set('pointer');   // over buttons
 *   CursorManager.set('examine');   // X-ray / stethoscope hover
 *   CursorManager.set('default');   // normal
 *   CursorManager.set('wait');      // loading
 */
export type CursorState =
  | 'default'
  | 'pointer'
  | 'examine'
  | 'crosshair'
  | 'not-allowed'
  | 'wait';

export class CursorManager {
  private static canvas: HTMLCanvasElement | null = null;
  private static current: CursorState = 'default';

  /** Call once after Phaser has created its canvas. */
  static init(game: Phaser.Game): void {
    // Phaser puts the canvas inside the parent div.
    CursorManager.canvas = game.canvas;
  }

  static set(state: CursorState): void {
    if (!CursorManager.canvas) return;
    if (CursorManager.current === state) return;
    CursorManager.current = state;
    if (state === 'default') {
      CursorManager.canvas.removeAttribute('data-cursor');
    } else {
      CursorManager.canvas.dataset['cursor'] = state;
    }
  }

  static get(): CursorState {
    return CursorManager.current;
  }
}
