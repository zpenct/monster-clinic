/**
 * Stethoscope tool: the chest piece is dragged onto the patient's chest (in the
 * scene, left of the panel) and a heart monitor shows the rhythm.
 *
 * The ECG strip scrolls at the speed given by toolMath (playback rate =
 * case BPM / recorded BPM). Every beat flashes the heart icon and plays a
 * sound, and the BPM is also shown as a number, so the finding reads muted.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { Rhythm } from '../core/types';
import { CursorManager } from '../ui/CursorManager';
import { CSS, EXAMINE, PROPS } from '../ui/layout';
import { reduceMotion } from '../ui/motion';
import { FONT_TITLE, addText } from '../ui/widgets';
import { ecgBeatsPassed, ecgRate, ecgScrollSpeed } from './toolMath';
import type { ToolContext, ToolPanel } from './ToolPanel';

const MONITOR = { x: 330, y: 54 } as const;
/** Where the chest piece waits inside the panel. */
const REST = { x: 550, y: 214 } as const;
/** Screen x (0..192) at which an R peak counts as a beat. */
const BEAT_CURSOR_X = 96;
const FLASH_MS = 140;

const RHYTHM_LABEL: Record<Rhythm, string> = {
  normal: 'NORMAL',
  fast: 'FAST',
  slow: 'SLOW',
  irregular: 'IRREGULAR',
};

export class StethoscopeTool implements ToolPanel {
  readonly root: Phaser.GameObjects.Container;
  readonly capturesArrows = false;

  private readonly chestPiece: Phaser.GameObjects.Image;
  private readonly strip: Phaser.GameObjects.TileSprite;
  private readonly noSignal: Phaser.GameObjects.Container;
  private readonly heart: Phaser.GameObjects.Image;
  private readonly digits: Phaser.GameObjects.Text;
  private readonly rhythmText: Phaser.GameObjects.Text;
  private placed = false;
  private offset = 0;
  private flashMs = 0;

  constructor(private readonly ctx: ToolContext<'stethoscope'>) {
    const { scene, finding } = ctx;
    const screen = PROPS.ecg.screen;
    const sx = MONITOR.x + screen.x;
    const sy = MONITOR.y + screen.y;

    this.root = scene.add.container(0, 0);

    // Screen: background, the scrolling strip, and the "no signal" state.
    const bg = scene.add.graphics();
    bg.fillStyle(0x0b2219, 1);
    bg.fillRect(sx, sy, screen.w, screen.h);
    this.root.add(bg);

    this.strip = scene.add.tileSprite(sx, sy, screen.w, screen.h, `ecg-${finding.rhythm}`).setOrigin(0, 0).setVisible(false);
    this.root.add(this.strip);

    const flat = scene.add.graphics();
    flat.fillStyle(0x1f6b45, 1);
    flat.fillRect(sx, sy + 30, screen.w, 2);
    const noText = addText(scene, sx + screen.w / 2, sy + 14, 'NO SIGNAL', {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.mist,
    })
      .setLetterSpacing(1)
      .setOrigin(0.5);
    this.noSignal = scene.add.container(0, 0, [flat, noText]);
    this.root.add(this.noSignal);

    // Faint cursor line where beats are counted.
    const cursor = scene.add.graphics();
    cursor.fillStyle(0x5cff9d, 0.25);
    cursor.fillRect(sx + BEAT_CURSOR_X, sy, 1, screen.h);
    this.root.add(cursor);

    this.root.add(scene.add.image(MONITOR.x, MONITOR.y, 'toolbig-ecg').setOrigin(0, 0));

    // Readout: heart icon, BPM, rhythm name.
    this.heart = scene.add.image(MONITOR.x + 16, 202, 'ui-heart-full').setAlpha(0.35);
    this.root.add(this.heart);
    this.digits = addText(scene, MONITOR.x + 32, 202, '--- BPM', {
      fontFamily: FONT_TITLE,
      fontSize: '16px',
      color: CSS.cream,
    }).setOrigin(0, 0.5);
    this.root.add(this.digits);
    this.rhythmText = addText(scene, MONITOR.x + 8, 226, '', {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.yellow,
    })
      .setLetterSpacing(1)
      .setOrigin(0, 0.5);
    this.root.add(this.rhythmText);

    // Chest piece: dragged from its rest spot to the patient.
    const h = PROPS.stethoscope.hotspot;
    this.chestPiece = scene.add
      .image(REST.x, REST.y, 'toolbig-stethoscope')
      .setOrigin(h.x / PROPS.stethoscope.w, h.y / PROPS.stethoscope.h);
    this.chestPiece.setInteractive(
      new Phaser.Geom.Circle(h.x, h.y, PROPS.stethoscope.discRadius),
      (circle: Phaser.Geom.Circle, x: number, y: number): boolean => Phaser.Geom.Circle.Contains(circle, x, y),
    );
    scene.input.setDraggable(this.chestPiece);
    this.chestPiece.on('pointerover', () => {
      CursorManager.set('examine');
    });
    this.chestPiece.on('pointerout', () => {
      CursorManager.set('default');
    });
    this.chestPiece.on('drag', (_p: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      this.chestPiece.setPosition(dragX, dragY);
    });
    this.chestPiece.on('dragend', () => {
      const chest = EXAMINE.chest;
      const d = Math.hypot(this.chestPiece.x - chest.x, this.chestPiece.y - chest.y);
      if (d <= chest.snap) this.place();
      else this.lift();
    });
    this.root.add(this.chestPiece);

    if (ctx.alreadyUsed) this.place();
    else this.lift();
  }

  /** Put the chest piece on the patient and start the monitor. */
  private place(): void {
    const chest = EXAMINE.chest;
    this.placed = true;
    this.chestPiece.setPosition(chest.x, chest.y);
    this.strip.setVisible(true);
    this.noSignal.setVisible(false);
    this.digits.setText(`${String(this.ctx.finding.bpm)} BPM`);
    this.rhythmText.setText(`RHYTHM · ${RHYTHM_LABEL[this.ctx.finding.rhythm]}`);
    if (this.ctx.commit()) audioManager.play('sfx-clue');
    this.ctx.setAction('LIFT OFF', () => {
      this.lift();
    });
  }

  /** Return the chest piece to its rest spot; the monitor loses the signal. */
  private lift(): void {
    this.placed = false;
    this.chestPiece.setPosition(REST.x, REST.y);
    this.strip.setVisible(false);
    this.noSignal.setVisible(true);
    this.digits.setText('--- BPM');
    this.rhythmText.setText('');
    this.heart.setAlpha(0.35);
    this.ctx.say("Drag the chest piece to the patient's chest.");
    this.ctx.setAction('PLACE ON CHEST', () => {
      this.place();
    });
  }

  update(deltaMs: number): void {
    if (!this.placed) return;
    const { rhythm, bpm } = this.ctx.finding;
    const prev = this.offset;
    this.offset += (ecgScrollSpeed(rhythm, bpm) * deltaMs) / 1000;
    // Reduce motion: the strip stays still, the beats still count (sound, number).
    if (!reduceMotion()) this.strip.tilePositionX = Math.floor(this.offset);

    if (ecgBeatsPassed(prev, this.offset, rhythm, BEAT_CURSOR_X) > 0) {
      this.flashMs = FLASH_MS;
      audioManager.play('sfx-heartbeat', { rate: ecgRate(rhythm, bpm) });
    }
    this.flashMs = Math.max(0, this.flashMs - deltaMs);
    this.heart.setAlpha(reduceMotion() || this.flashMs > 0 ? 1 : 0.35);
  }

  onArrow(): void {
    // Arrow keys are not used by this tool.
  }

  destroy(): void {
    CursorManager.set('default');
    this.root.destroy();
  }
}
