/**
 * ClueCard: one clue pinned on the evidence board (storyboard page2).
 *
 * A cream card with a red pin, a coloured icon chip (BPM, RBC, °C, TALK, XRAY),
 * a small source line and the clue text. Click or press Enter to pick it.
 */
import Phaser from 'phaser';
import type { Clue, ToolId } from '../core/types';
import { audioManager } from '../audio/AudioManager';
import { CursorManager } from './CursorManager';
import { PAL } from './layout';
import { reduceMotion } from './motion';
import { FONT_BODY, FONT_TITLE, addNine, addText } from './widgets';

/** Chip colours and short labels per clue source (storyboard icons). */
const CHIP: Record<Clue['source'], { label: string; fill: number; source: string }> = {
  talk: { label: 'TALK', fill: 0xb8aee0, source: 'TALK' },
  stethoscope: { label: 'BPM', fill: 0x5cff9d, source: 'EXAM · STETHOSCOPE' },
  microscope: { label: 'RBC', fill: 0xf4a6b8, source: 'EXAM · MICROSCOPE' },
  thermometer: { label: '°C', fill: PAL.yellow, source: 'EXAM · THERMOMETER' },
  xray: { label: 'XRAY', fill: 0x8fd6f4, source: 'EXAM · X-RAY' },
};

const INK = '#1a1423';
const PAPER_DARK = '#6e6250';

export type ToolSource = ToolId | 'talk';

export class ClueCard extends Phaser.GameObjects.Container {
  readonly clue: Clue;
  private readonly inner: Phaser.GameObjects.Container;
  private readonly outline: Phaser.GameObjects.Graphics;
  private readonly cw: number;
  private readonly ch: number;
  private selected = false;
  private focused = false;
  private hovered = false;
  private enabled = true;

  /** `x`, `y` are the top-left corner of the card. */
  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, clue: Clue, onPick: (clue: Clue) => void) {
    super(scene, x, y);
    scene.add.existing(this);
    this.clue = clue;
    this.cw = w;
    this.ch = h;

    this.inner = scene.add.container(0, 0);
    this.add(this.inner);
    this.inner.add(addNine(scene, 'ui-clue-card', 0, 0, w, h, 6));

    const chip = CHIP[clue.source];
    const g = scene.add.graphics();
    g.fillStyle(PAL.ink, 1);
    g.fillRect(7, 9, 28, 26);
    g.fillStyle(chip.fill, 1);
    g.fillRect(8, 10, 26, 24);
    this.inner.add(g);
    this.inner.add(
      addText(scene, 21, 22, chip.label, { fontFamily: FONT_TITLE, fontSize: '8px', color: INK }).setOrigin(0.5, 0.5),
    );

    this.inner.add(
      addText(scene, 42, 9, chip.source, { fontFamily: FONT_TITLE, fontSize: '8px', color: PAPER_DARK }).setOrigin(0, 0.5),
    );
    this.inner.add(
      addText(scene, 42, 16, clue.text, {
        fontFamily: FONT_BODY,
        fontSize: '10px',
        color: INK,
        wordWrap: { width: w - 42 - 8 },
        lineSpacing: -1,
      }).setOrigin(0, 0),
    );
    this.inner.add(scene.add.image(w / 2, 0, 'ui-pin-red').setOrigin(0.5, 0.5));

    this.outline = scene.add.graphics();
    this.add(this.outline);

    this.setSize(w, h);
    this.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, w, h),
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
      onPick(clue);
    });
  }

  setSelected(on: boolean): void {
    this.selected = on;
    this.refresh();
  }

  setFocused(on: boolean): void {
    this.focused = on;
    this.refresh();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.hovered = false;
    this.refresh();
  }

  /** Right edge, middle of the card: where a string starts (scene coordinates). */
  get anchor(): { x: number; y: number } {
    return { x: this.x + this.cw, y: this.y + this.ch / 2 };
  }

  /** Lifted when hovered, picked or focused (stepped, 2 px). */
  private refresh(): void {
    const lift = !reduceMotion() && (this.hovered || this.selected || this.focused);
    this.inner.setY(lift ? -2 : 0);
    this.outline.clear();
    if (this.selected || this.focused) {
      this.outline.lineStyle(2, this.selected ? PAL.yellow : PAL.cream, 1);
      this.outline.strokeRect(-1, (lift ? -2 : 0) - 1, this.cw + 2, this.ch + 2);
    }
  }
}
