/**
 * Night title card: "NIGHT 1" over "The 41st night of fog", on the foggy town.
 * Fades in and out in steps (never a smooth tween), then opens the Clinic.
 * Click, tap, Enter or Space skips ahead.
 */
import Phaser from 'phaser';
import { runtime } from '../core/runtime';
import { FogDrift } from '../ui/fogDrift';
import { CSS } from '../ui/layout';
import { reduceMotion } from '../ui/motion';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';
import { FONT_BODY, FONT_TITLE, addText } from '../ui/widgets';

const STEPS = 8;
const FADE_MS = 400;
const HOLD_MS = 1500;

export class NightCard extends Phaser.Scene {
  private fog!: FogDrift;

  constructor() {
    super({ key: 'NightCard' });
  }

  create(data?: { night?: number }): void {
    const { width, height } = BASE_SIZE;
    useBaseCamera(this);
    const rt = runtime();
    rt.ensureRun();

    this.add.image(width / 2, height / 2, 'bg-title');
    this.add.rectangle(0, 0, width, height, 0x0b0e1a, 0.6).setOrigin(0, 0);
    this.fog = new FogDrift(this, [
      { key: 'ui-fog-c', x: 80, y: 250, speed: 3 },
      { key: 'ui-fog-a', x: 380, y: 280, speed: 2 },
    ]);

    const night = data?.night ?? rt.nightNumber();
    const full = rt.data.story.nights[night - 1]?.title ?? `Night ${String(night)}`;
    // "Night 1 · The 41st night of fog" is shown on two lines.
    const [head = full, sub = ''] = full.split(' · ');
    const card = this.add.container(0, 0, [
      addText(this, width / 2, 152, head.toUpperCase(), { fontFamily: FONT_TITLE, fontSize: '16px', color: CSS.yellow })
        .setLetterSpacing(2)
        .setOrigin(0.5),
      addText(this, width / 2, 180, sub, { fontFamily: FONT_BODY, fontSize: '10px', color: CSS.mist }).setOrigin(0.5),
    ]);
    card.setAlpha(reduceMotion() ? 1 : 0);

    let left = false;
    const leave = (): void => {
      if (left) return;
      left = true;
      this.scene.start('Clinic');
    };
    this.input.once('pointerup', leave);
    this.input.keyboard?.once('keydown-ENTER', leave);
    this.input.keyboard?.once('keydown-SPACE', leave);

    if (reduceMotion()) {
      this.time.delayedCall(HOLD_MS, leave);
      return;
    }
    for (let i = 1; i <= STEPS; i++) {
      this.time.delayedCall((FADE_MS / STEPS) * i, () => {
        card.setAlpha(i / STEPS);
      });
      this.time.delayedCall(FADE_MS + HOLD_MS + (FADE_MS / STEPS) * i, () => {
        card.setAlpha(1 - i / STEPS);
      });
    }
    this.time.delayedCall(FADE_MS * 2 + HOLD_MS, leave);
  }

  override update(_time: number, delta: number): void {
    this.fog.update(delta);
  }
}
