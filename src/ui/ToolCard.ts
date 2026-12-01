/**
 * ToolCard: one tool in the Examine tray. A dark card with the 64x64 tool icon,
 * a short label and a green check once the tool has been used on this patient.
 * The whole card is the hit area (64 x 88).
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { ToolId } from '../core/types';
import { CursorManager } from './CursorManager';
import { CSS, PAL } from './layout';
import { reduceMotion } from './motion';
import { FONT_TITLE, addNine, addText } from './widgets';

export const CARD_W = 64;
export const CARD_H = 88;

export class ToolCard extends Phaser.GameObjects.Container {
  private readonly inner: Phaser.GameObjects.Container;
  private readonly label: Phaser.GameObjects.Text;
  private readonly check: Phaser.GameObjects.Graphics;
  private readonly ring: Phaser.GameObjects.Graphics;

  /** `x`, `y` are the top-left corner of the card. */
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly tool: ToolId,
    label: string,
    onOpen: () => void,
  ) {
    super(scene, x, y);
    scene.add.existing(this);

    this.inner = scene.add.container(0, 0);
    this.add(this.inner);
    this.inner.add(addNine(scene, 'ui-panel-dark', 0, 0, CARD_W, CARD_H, 4));
    this.inner.add(scene.add.image(0, 3, `tool-${tool}`).setOrigin(0, 0));
    this.label = addText(scene, CARD_W / 2, 75, label, {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.cream,
    })
      .setLetterSpacing(1)
      .setOrigin(0.5, 0.5);
    this.inner.add(this.label);

    this.check = scene.add.graphics();
    this.inner.add(this.check);
    this.ring = scene.add.graphics();
    this.add(this.ring);

    this.setSize(CARD_W, CARD_H);
    this.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, CARD_W, CARD_H),
      (rect: Phaser.Geom.Rectangle, px: number, py: number): boolean => Phaser.Geom.Rectangle.Contains(rect, px, py),
    );
    this.on('pointerover', () => {
      CursorManager.set('pointer');
      this.inner.setY(reduceMotion() ? 0 : -2);
    });
    this.on('pointerout', () => {
      CursorManager.set('default');
      this.inner.setY(0);
    });
    this.on('pointerdown', () => {
      audioManager.play('sfx-tool-select');
      this.inner.setY(reduceMotion() ? 0 : 2);
    });
    this.on('pointerup', () => {
      this.inner.setY(reduceMotion() ? 0 : -2);
      onOpen();
    });
  }

  /** Show the green check and a dimmer label once the tool has been used. */
  setUsed(used: boolean): void {
    this.label.setColor(used ? CSS.mist : CSS.cream);
    this.check.clear();
    if (!used) return;
    // 10x10 green badge with a pixel check mark, top-right.
    const bx = CARD_W - 14;
    const by = 5;
    this.check.fillStyle(PAL.ink, 1);
    this.check.fillRect(bx - 1, by - 1, 12, 12);
    this.check.fillStyle(PAL.green, 1);
    this.check.fillRect(bx, by, 10, 10);
    this.check.fillStyle(PAL.ink, 1);
    for (const [px, py] of [
      [2, 5],
      [3, 6],
      [4, 7],
      [5, 6],
      [6, 5],
      [7, 4],
      [8, 3],
    ] as const) {
      this.check.fillRect(bx + px - 1, by + py - 1, 1, 2);
    }
  }

  setFocused(on: boolean): void {
    this.ring.clear();
    if (!on) return;
    this.ring.lineStyle(2, PAL.yellow, 1);
    this.ring.strokeRect(-2, -2, CARD_W + 4, CARD_H + 4);
  }
}
