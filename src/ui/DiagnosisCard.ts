/**
 * DiagnosisCard: one diagnosis option on the evidence board (storyboard page2).
 *
 * Shows "DIAGNOSIS?", the diagnosis name, three string slots and a DIAGNOSE
 * button. Clicking the card ties the picked clue to it; the button gives the diagnosis.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { MAX_STRINGS_PER_DIAGNOSIS } from '../core/CaseSession';
import { CursorManager } from './CursorManager';
import { PAL } from './layout';
import { reduceMotion } from './motion';
import { Button, FONT_BODY, FONT_TITLE, addNine, addText } from './widgets';

const INK = '#1a1423';
const PAPER_DARK = '#6e6250';

export class DiagnosisCard extends Phaser.GameObjects.Container {
  readonly dxId: string;
  private readonly inner: Phaser.GameObjects.Container;
  private readonly slots: Phaser.GameObjects.Graphics;
  private readonly outline: Phaser.GameObjects.Graphics;
  private readonly button: Button;
  private readonly cw: number;
  private readonly ch: number;
  private tied = 0;
  private hovered = false;
  private focused = false;
  private buttonFocused = false;

  /** `x`, `y` are the top-left corner of the card. */
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    dxId: string,
    label: string,
    onTie: (dxId: string) => void,
    onDiagnose: (dxId: string) => void,
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    this.dxId = dxId;
    this.cw = w;
    this.ch = h;

    this.inner = scene.add.container(0, 0);
    this.add(this.inner);
    this.inner.add(addNine(scene, 'ui-diagnosis-card', 0, 0, w, h, 6));
    this.inner.add(
      addText(scene, 10, 12, 'DIAGNOSIS?', { fontFamily: FONT_TITLE, fontSize: '8px', color: PAPER_DARK })
        .setLetterSpacing(1)
        .setOrigin(0, 0.5),
    );
    this.inner.add(
      addText(scene, 10, 20, label, {
        fontFamily: FONT_BODY,
        fontSize: '10px',
        color: INK,
        wordWrap: { width: w - 20 },
        lineSpacing: -1,
      }).setOrigin(0, 0),
    );
    this.inner.add(
      addText(scene, 10, 50, 'STRINGS', { fontFamily: FONT_TITLE, fontSize: '8px', color: PAPER_DARK })
        .setLetterSpacing(1)
        .setOrigin(0, 0.5),
    );
    this.slots = scene.add.graphics();
    this.inner.add(this.slots);
    this.inner.add(scene.add.image(18, 0, 'ui-pin-blue').setOrigin(0.5, 0.5));

    // Whole card = tie target. The button added after it sits on top and takes its own clicks.
    const hit = scene.add.zone(0, 0, w, h).setOrigin(0, 0).setInteractive();
    hit.on('pointerover', () => {
      this.hovered = true;
      CursorManager.set('pointer');
      this.refresh();
    });
    hit.on('pointerout', () => {
      this.hovered = false;
      CursorManager.set('default');
      this.refresh();
    });
    hit.on('pointerup', () => {
      audioManager.play('sfx-ui-click');
      onTie(dxId);
    });
    this.add(hit);

    this.button = new Button(scene, {
      x: 0,
      y: 0,
      label: 'DIAGNOSE',
      variant: 'primary',
      onClick: () => {
        onDiagnose(dxId);
      },
    });
    this.button.setPosition(w - 8 - this.button.width / 2, 49);
    this.add(this.button);

    this.outline = scene.add.graphics();
    this.add(this.outline);

    this.setSize(w, h);
    this.drawSlots();
    this.refresh();
  }

  /** Show how many of the three string slots are used. */
  setTied(count: number): void {
    this.tied = count;
    this.drawSlots();
  }

  setFocused(zone: 'card' | 'button' | null): void {
    this.focused = zone === 'card';
    this.buttonFocused = zone === 'button';
    this.button.setFocused(this.buttonFocused);
    this.refresh();
  }

  setEnabled(on: boolean): void {
    this.button.setEnabled(on);
    if (!on) this.hovered = false;
    this.refresh();
  }

  /** Left edge, middle of the card: where a string ends (scene coordinates). */
  get anchor(): { x: number; y: number } {
    return { x: this.x, y: this.y + this.ch / 2 };
  }

  private drawSlots(): void {
    this.slots.clear();
    for (let i = 0; i < MAX_STRINGS_PER_DIAGNOSIS; i++) {
      const sx = 60 + i * 11;
      const sy = 46;
      this.slots.fillStyle(PAL.ink, 1);
      this.slots.fillRect(sx, sy, 9, 9);
      this.slots.fillStyle(i < this.tied ? PAL.red : PAL.cream, 1);
      this.slots.fillRect(sx + 1, sy + 1, 7, 7);
    }
  }

  private refresh(): void {
    const lift = !reduceMotion() && (this.hovered || this.focused);
    this.inner.setY(lift ? -2 : 0);
    this.outline.clear();
    if (this.focused) {
      this.outline.lineStyle(2, PAL.yellow, 1);
      this.outline.strokeRect(-1, (lift ? -2 : 0) - 1, this.cw + 2, this.ch + 2);
    }
  }
}
