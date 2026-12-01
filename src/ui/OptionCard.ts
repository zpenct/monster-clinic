/**
 * OptionCard: one answer in the Town Report (cream card, dark text).
 * Hover or focus lifts it 2 px; after an answer it can show as right or wrong.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { CursorManager } from './CursorManager';
import { PAL } from './layout';
import { reduceMotion } from './motion';
import { FONT_BODY, addNine, addText } from './widgets';

const INK = '#1a1423';

export class OptionCard extends Phaser.GameObjects.Container {
  private readonly inner: Phaser.GameObjects.Container;
  private readonly outline: Phaser.GameObjects.Graphics;
  private readonly cw: number;
  private readonly ch: number;
  private hovered = false;
  private focused = false;
  private enabled = true;

  /** `x`, `y` are the top-left corner. */
  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onPick: () => void) {
    super(scene, x, y);
    scene.add.existing(this);
    this.cw = w;
    this.ch = h;
    this.inner = scene.add.container(0, 0);
    this.add(this.inner);
    this.inner.add(addNine(scene, 'ui-diagnosis-card', 0, 0, w, h, 6));
    this.inner.add(
      addText(scene, 8, h / 2, label, {
        fontFamily: FONT_BODY,
        fontSize: '10px',
        color: INK,
        wordWrap: { width: w - 16 },
        lineSpacing: -1,
      }).setOrigin(0, 0.5),
    );
    this.outline = scene.add.graphics();
    this.add(this.outline);

    this.setSize(w, h);
    this.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, w, Math.max(h, 24)),
      (rect: Phaser.Geom.Rectangle, px: number, py: number): boolean => Phaser.Geom.Rectangle.Contains(rect, px, py),
    );
    this.on('pointerover', () => {
      if (!this.enabled) return;
      this.hovered = true;
      CursorManager.set('pointer');
      this.refresh();
    });
    this.on('pointerout', () => {
      this.hovered = false;
      CursorManager.set('default');
      this.refresh();
    });
    this.on('pointerup', () => {
      if (!this.enabled) return;
      audioManager.play('sfx-ui-click');
      onPick();
    });
  }

  setFocused(on: boolean): void {
    this.focused = on;
    this.refresh();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.setAlpha(on ? 1 : 0.6);
    if (!on) this.hovered = false;
    this.refresh();
  }

  private refresh(): void {
    const lift = !reduceMotion() && this.enabled && (this.hovered || this.focused);
    this.inner.setY(lift ? -2 : 0);
    this.outline.clear();
    if (this.focused) {
      this.outline.lineStyle(2, PAL.yellow, 1);
      this.outline.strokeRect(-1, (lift ? -2 : 0) - 1, this.cw + 2, this.ch + 2);
    }
  }
}
