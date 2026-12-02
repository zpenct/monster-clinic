/**
 * Thermometer tool: a glass thermometer with a 35-42 degree scale.
 *
 * The mercury column is drawn by code from the case's reading (PROPS.thermometer),
 * rising in 8 steps. The number is also shown as text, so the reading never
 * depends on colour or on the column alone.
 */
import { audioManager } from '../audio/AudioManager';
import { CSS, EXAMINE, PAL, PROPS } from '../ui/layout';
import { reduceMotion } from '../ui/motion';
import { FONT_TITLE, addText } from '../ui/widgets';
import { THERMOMETER_CHANNEL, belowScale, formatCelsius, mercuryTopY } from './toolMath';
import type { ToolContext, ToolPanel } from './ToolPanel';
import Phaser from 'phaser';

const RISE_STEPS = 8;
const STEP_MS = 90;
const PROP_LEFT = 344;
const READOUT_X = 430;

export class ThermometerTool implements ToolPanel {
  readonly root: Phaser.GameObjects.Container;
  readonly capturesArrows = false;

  private readonly mercury: Phaser.GameObjects.Graphics;
  private readonly digits: Phaser.GameObjects.Text;
  private readonly note: Phaser.GameObjects.Text;
  private readonly propTop: number;
  private readonly targetY: number;
  private step = 0;
  private stepMs = 0;
  private rising = false;
  private done = false;

  constructor(private readonly ctx: ToolContext<'thermometer'>) {
    const { scene, finding } = ctx;
    const t = PROPS.thermometer;
    const { top, bottom } = EXAMINE.stage;
    this.propTop = Math.round(top + (bottom - top - t.h) / 2);
    this.targetY = mercuryTopY(finding.celsius);

    this.root = scene.add.container(0, 0);
    this.root.add(scene.add.image(PROP_LEFT, this.propTop, 'toolbig-thermometer').setOrigin(0, 0));
    this.mercury = scene.add.graphics();
    this.root.add(this.mercury);

    this.root.add(
      addText(scene, READOUT_X, this.propTop + 28, 'TEMPERATURE', {
        fontFamily: FONT_TITLE,
        fontSize: '8px',
        color: CSS.mist,
      })
        .setLetterSpacing(1)
        .setOrigin(0, 0.5),
    );
    this.digits = addText(scene, READOUT_X, this.propTop + 52, '--.- °C', {
      fontFamily: FONT_TITLE,
      fontSize: '16px',
      color: CSS.cream,
    }).setOrigin(0, 0.5);
    this.root.add(this.digits);
    this.note = addText(scene, READOUT_X, this.propTop + 76, '', {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.yellow,
    })
      .setLetterSpacing(1)
      .setOrigin(0, 0.5);
    this.root.add(this.note);

    this.drawMercury(THERMOMETER_CHANNEL.neck);

    if (ctx.alreadyUsed) {
      this.showResult();
      ctx.commit();
      ctx.setAction(null);
    } else {
      ctx.say('Press TAKE TEMPERATURE and wait for the reading.');
      ctx.setAction('TAKE TEMPERATURE', () => {
        this.start();
      });
    }
  }

  private start(): void {
    if (this.rising || this.done) return;
    this.ctx.setAction(null);
    if (reduceMotion()) {
      this.finish();
      return;
    }
    this.rising = true;
    this.step = 0;
    this.stepMs = 0;
    this.ctx.say('Reading...');
  }

  update(deltaMs: number): void {
    if (!this.rising) return;
    this.stepMs += deltaMs;
    while (this.stepMs >= STEP_MS && this.rising) {
      this.stepMs -= STEP_MS;
      this.step += 1;
      const from = THERMOMETER_CHANNEL.neck;
      this.drawMercury(Math.round(from + ((this.targetY - from) * this.step) / RISE_STEPS));
      // Little ticks that climb in pitch with the mercury.
      audioManager.play('sfx-thermo-tick', { rate: 0.8 + (0.7 * this.step) / RISE_STEPS });
      if (this.step >= RISE_STEPS) {
        this.rising = false;
        this.finish();
      }
    }
  }

  private finish(): void {
    this.showResult();
    if (this.ctx.commit()) {
      audioManager.play('sfx-beep');
      audioManager.play('sfx-clue', { delayMs: 320 });
    }
  }

  private showResult(): void {
    this.done = true;
    this.drawMercury(this.targetY);
    this.digits.setText(formatCelsius(this.ctx.finding.celsius));
    this.note.setText(belowScale(this.ctx.finding.celsius) ? 'BELOW THE 35 MARK' : '');
  }

  /** Draw the red column from `topY` (prop pixels) down to the bulb neck. */
  private drawMercury(topY: number): void {
    const x = PROP_LEFT + PROPS.thermometer.channelX;
    const y = this.propTop + topY;
    const h = this.propTop + THERMOMETER_CHANNEL.neck - y;
    this.mercury.clear();
    if (h <= 0) return;
    this.mercury.fillStyle(PAL.red, 1);
    this.mercury.fillRect(x, y, PROPS.thermometer.channelW, h);
    this.mercury.fillStyle(0xf48a9c, 1);
    this.mercury.fillRect(x, y, 1, h);
  }

  onArrow(): void {
    // Arrow keys are not used by this tool.
  }

  destroy(): void {
    this.root.destroy();
  }
}
