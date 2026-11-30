/**
 * Typewriter: reveals a Text object one character at a time.
 *
 * Wraps the full text once up front so words never jump lines while typing.
 * With reduce-motion on, the full text appears at once.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { reduceMotion } from './motion';

export class Typewriter {
  private full = '';
  private revealed = 0;
  private timer: Phaser.Time.TimerEvent | undefined;
  private finished = true;
  private onDone: (() => void) | undefined;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly target: Phaser.GameObjects.Text,
    private readonly charsPerSecond = 45,
  ) {}

  /** Start typing `text`. `onDone` runs once when all characters are shown. */
  start(text: string, onDone?: () => void): void {
    this.stopTimer();
    this.onDone = onDone;
    this.full = this.target
      .getWrappedText(text)
      .map((l) => l.trimEnd())
      .join('\n');
    this.revealed = 0;
    this.finished = false;
    if (reduceMotion()) {
      this.skip();
      return;
    }
    this.target.setText('');
    this.timer = this.scene.time.addEvent({
      delay: 1000 / this.charsPerSecond,
      loop: true,
      callback: () => {
        this.tick();
      },
    });
  }

  private tick(): void {
    if (this.finished) return;
    this.revealed += 1;
    this.target.setText(this.full.slice(0, this.revealed));
    if (this.revealed % 3 === 0) audioManager.play('sfx-dialog-blip');
    if (this.revealed >= this.full.length) this.finish();
  }

  /** Show everything now. */
  skip(): void {
    if (this.finished) return;
    this.revealed = this.full.length;
    this.target.setText(this.full);
    this.finish();
  }

  private finish(): void {
    this.finished = true;
    this.stopTimer();
    this.onDone?.();
  }

  private stopTimer(): void {
    this.timer?.remove();
    this.timer = undefined;
  }

  get isDone(): boolean {
    return this.finished;
  }

  destroy(): void {
    this.stopTimer();
  }
}
