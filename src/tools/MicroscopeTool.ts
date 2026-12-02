/**
 * Microscope tool: a brass eyepiece ring with a round blood view inside.
 *
 * The slide is placed with the PLACE SLIDE button; the view fades in over four
 * steps. Cell size and count carry the finding, and the caption says it in words.
 */
import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { CSS, EXAMINE, PAL, PROPS } from '../ui/layout';
import { reduceMotion } from '../ui/motion';
import { FONT_TITLE, addText } from '../ui/widgets';
import type { ToolContext, ToolPanel } from './ToolPanel';

const FADE_STEPS = 4;
const STEP_MS = 100;

export class MicroscopeTool implements ToolPanel {
  readonly root: Phaser.GameObjects.Container;
  readonly capturesArrows = false;

  private readonly view: Phaser.GameObjects.Image;
  private readonly empty: Phaser.GameObjects.Container;
  private step = 0;
  private stepMs = 0;
  private fading = false;

  constructor(private readonly ctx: ToolContext<'microscope'>) {
    const { scene, finding } = ctx;
    const { top, bottom } = EXAMINE.stage;
    const cx = EXAMINE.centreX;
    const cy = Math.round((top + bottom) / 2);
    const hole = PROPS.microscope.hole;

    this.root = scene.add.container(0, 0);

    // Dark field shown until a slide is placed.
    const dark = scene.add.graphics();
    dark.fillStyle(PAL.ink, 1);
    dark.fillCircle(cx, cy, hole / 2);
    const label = addText(scene, cx, cy, 'NO SLIDE', {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.mist,
    })
      .setLetterSpacing(1)
      .setOrigin(0.5);
    this.empty = scene.add.container(0, 0, [dark, label]);
    this.root.add(this.empty);

    this.view = scene.add.image(cx, cy, `blood-${finding.view}`).setAlpha(0);
    this.root.add(this.view);
    this.root.add(scene.add.image(cx, cy, 'toolbig-microscope'));

    if (ctx.alreadyUsed) {
      this.showSlide();
      ctx.commit();
      ctx.setAction(null);
    } else {
      ctx.say('Press PLACE SLIDE to look at the blood.');
      ctx.setAction('PLACE SLIDE', () => {
        this.start();
      });
    }
  }

  private start(): void {
    if (this.fading) return;
    this.ctx.setAction(null);
    if (reduceMotion()) {
      this.finish();
      return;
    }
    this.fading = true;
    audioManager.play('sfx-focus');
    this.step = 0;
    this.stepMs = 0;
    this.empty.setVisible(false);
    this.view.setAlpha(1 / FADE_STEPS);
    this.ctx.say('Focusing...');
  }

  update(deltaMs: number): void {
    if (!this.fading) return;
    this.stepMs += deltaMs;
    while (this.stepMs >= STEP_MS && this.fading) {
      this.stepMs -= STEP_MS;
      this.step += 1;
      this.view.setAlpha(Math.min(1, (this.step + 1) / FADE_STEPS));
      if (this.step >= FADE_STEPS - 1) {
        this.fading = false;
        this.finish();
      }
    }
  }

  private finish(): void {
    this.showSlide();
    if (this.ctx.commit()) audioManager.play('sfx-clue');
  }

  private showSlide(): void {
    this.empty.setVisible(false);
    this.view.setAlpha(1);
  }

  onArrow(): void {
    // Arrow keys are not used by this tool.
  }

  destroy(): void {
    this.root.destroy();
  }
}
