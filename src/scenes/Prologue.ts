/**
 * Prologue scene: three short panels from story.json (typewriter text), then the
 * Mayor's letter on paper, then BEGIN SHIFT starts Night 1.
 *
 * Click, tap, Enter or Space shows the full line first and advances on the next
 * press. SKIP jumps to the letter. Everything is stepped (no smooth tweens).
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { runtime } from '../core/runtime';
import { CursorManager } from '../ui/CursorManager';
import { steppedVeil } from '../ui/effects';
import { CSS, PAL } from '../ui/layout';
import { reduceMotion } from '../ui/motion';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';
import { Typewriter } from '../ui/Typewriter';
import { Button, FONT_BODY, FONT_TITLE, addNine, addText } from '../ui/widgets';

/** Background shown behind each panel; the letter lies on the desk. */
const PANEL_BG = ['bg-title', 'bg-clinic'] as const;
/** Text box per panel: in the sky over the town, then on the clinic floor (clear of the window). */
const BOXES = [
  { x: 40, y: 48, w: 400, h: 92 },
  { x: 40, y: 236, w: 560, h: 84 },
] as const;
type Box = (typeof BOXES)[number];
const PAPER_W = 300;

export class Prologue extends Phaser.Scene {
  private panels: readonly { text: string }[] = [];
  private index = 0;
  private inLetter = false;
  /** The letter text has started to type, so a press may skip it or begin the shift. */
  private letterReady = false;
  private leaving = false;
  private bg!: Phaser.GameObjects.Image;
  private box!: Phaser.GameObjects.NineSlice;
  private cur: Box = BOXES[0];
  private body!: Phaser.GameObjects.Text;
  private typer!: Typewriter;
  private arrow!: Phaser.GameObjects.Graphics;
  private arrowTimer: Phaser.Time.TimerEvent | undefined;
  private dots!: Phaser.GameObjects.Graphics;
  private skipButton!: Button;
  private letterParts: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super({ key: 'Prologue' });
  }

  create(): void {
    const { width, height } = BASE_SIZE;
    useBaseCamera(this);
    CursorManager.set('default');
    const rt = runtime();
    rt.ensureRun();
    this.panels = rt.data.story.prologue;
    this.index = 0;
    this.inLetter = false;
    this.letterReady = false;
    this.leaving = false;
    this.letterParts = [];

    this.bg = this.add.image(width / 2, height / 2, PANEL_BG[0]);
    // Anywhere on screen advances. Buttons sit above this zone and take their own clicks.
    this.add
      .zone(0, 0, width, height)
      .setOrigin(0, 0)
      .setInteractive()
      .on('pointerup', () => {
        this.advance();
      });

    this.box = addNine(this, 'ui-panel-dark', 0, 0, 10, 10, 4).setDepth(2);
    this.body = addText(this, 0, 0, '', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.cream,
      wordWrap: { width: 100 },
      lineSpacing: 4,
    })
      .setOrigin(0, 0)
      .setDepth(3);
    this.typer = new Typewriter(this, this.body);
    this.arrow = this.add.graphics().setDepth(3);
    this.dots = this.add.graphics().setDepth(3);

    this.skipButton = new Button(this, {
      x: width - 40,
      y: 16,
      width: 64,
      height: 24,
      label: 'SKIP',
      onClick: () => {
        this.showLetter();
      },
    });
    this.skipButton.setDepth(4);

    const kb = this.input.keyboard;
    kb?.on('keydown-ENTER', () => {
      this.advance();
    });
    kb?.on('keydown-SPACE', () => {
      this.advance();
    });
    kb?.on('keydown-ESC', () => {
      if (!this.inLetter) this.showLetter();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.typer.destroy();
      this.arrowTimer?.remove();
    });

    this.showPanel();
  }

  // ── Panels ─────────────────────────────────────────────────────────────────

  private showPanel(): void {
    const panel = this.panels[this.index];
    if (!panel) {
      this.showLetter();
      return;
    }
    this.bg.setTexture(PANEL_BG[Math.min(this.index, PANEL_BG.length - 1)] ?? PANEL_BG[0]);
    this.placeBox(BOXES[Math.min(this.index, BOXES.length - 1)] ?? BOXES[0]);
    this.drawDots();
    this.say(panel.text);
  }

  private placeBox(b: Box): void {
    this.cur = b;
    this.box.setPosition(b.x, b.y).setSize(b.w, b.h);
    this.body.setPosition(b.x + 14, b.y + 12).setWordWrapWidth(b.w - 28);
  }

  private say(text: string, onDone?: () => void): void {
    this.arrowTimer?.remove();
    this.drawArrow(false);
    this.typer.start(text, () => {
      this.startArrow();
      onDone?.();
    });
  }

  private advance(): void {
    if (this.leaving) return;
    if (this.inLetter && !this.letterReady) return; // the letter is still being laid out
    audioManager.play('sfx-ui-click');
    if (!this.typer.isDone) {
      this.typer.skip();
      return;
    }
    if (this.inLetter) {
      this.begin();
      return;
    }
    this.index += 1;
    this.showPanel();
  }

  private drawDots(): void {
    this.dots.clear();
    for (let i = 0; i < this.panels.length; i++) {
      const x = this.cur.x + this.cur.w - 12 - (this.panels.length - 1 - i) * 10;
      this.dots.fillStyle(PAL.ink, 1);
      this.dots.fillRect(x - 1, this.cur.y - 10, 8, 8);
      this.dots.fillStyle(i <= this.index ? PAL.yellow : PAL.night3, 1);
      this.dots.fillRect(x, this.cur.y - 9, 6, 6);
    }
  }

  /** The "more" arrow blinks in steps (on 400 ms, off 400 ms). */
  private startArrow(): void {
    this.drawArrow(true);
    if (reduceMotion()) return;
    let on = true;
    this.arrowTimer = this.time.addEvent({
      delay: 400,
      loop: true,
      callback: () => {
        on = !on;
        this.drawArrow(on);
      },
    });
  }

  private drawArrow(visible: boolean): void {
    this.arrow.clear();
    if (!visible || this.inLetter) return;
    const x = this.cur.x + this.cur.w - 16;
    const y = this.cur.y + this.cur.h - 14;
    this.arrow.fillStyle(PAL.yellow, 1);
    this.arrow.fillTriangle(x - 4, y - 2, x + 4, y - 2, x, y + 3);
  }

  // ── The letter ─────────────────────────────────────────────────────────────

  private showLetter(): void {
    if (this.inLetter) return;
    this.inLetter = true;
    this.arrowTimer?.remove();
    this.drawArrow(false);
    this.skipButton.setVisible(false);
    this.typer.destroy();
    // Close the panels with a short stepped dip to black, then lay out the letter.
    steppedVeil(this, 0, 1, 240, 4, () => {
      this.buildLetter();
      steppedVeil(this, 1, 0, 240, 4);
    });
  }

  private buildLetter(): void {
    const { width, height } = BASE_SIZE;
    const letter = runtime().data.story.letter;
    for (const o of [...this.children.list]) {
      if (o !== this.bg && o.type !== 'Zone') o.destroy();
    }
    this.bg.setTexture('bg-desk');
    this.add.rectangle(0, 0, width, height, 0x0b0e1a, 0.45).setOrigin(0, 0).setDepth(1);

    const style = {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: '#1a1423',
      wordWrap: { width: PAPER_W - 44 },
      lineSpacing: 2,
    } as const;
    // Measure the whole letter once so the paper does not grow while it is typed.
    const probe = addText(this, 0, 0, letter.text, style).setVisible(false);
    const bodyH = Math.ceil(probe.height);
    probe.destroy();
    const paperH = Math.min(height - 70, bodyH + 54);
    const left = (width - PAPER_W) / 2;
    const top = 20 + Math.floor((height - 70 - paperH) / 2);

    const paper = this.add.container(0, 0).setDepth(3);
    paper.add(addNine(this, 'ui-letter-paper', left, top, PAPER_W, paperH, 12));
    paper.add(
      addText(this, left + 22, top + 14, `FROM · ${letter.from.toUpperCase()}`, { fontFamily: FONT_TITLE, fontSize: '8px', color: '#6e6250' })
        .setLetterSpacing(1)
        .setOrigin(0, 0),
    );
    const body = addText(this, left + 22, top + 30, '', style).setOrigin(0, 0);
    paper.add(body);
    this.letterParts.push(paper);

    // The paper slides up in five steps.
    if (!reduceMotion()) {
      paper.setY(30);
      for (let i = 1; i <= 5; i++) {
        this.time.delayedCall(i * 60, () => {
          paper.setY(30 - i * 6);
        });
      }
    }

    this.typer = new Typewriter(this, body, 90);
    this.time.delayedCall(reduceMotion() ? 0 : 330, () => {
      this.letterReady = true;
      this.typer.start(letter.text, () => {
        this.showBegin();
      });
    });
  }

  private showBegin(): void {
    const { width, height } = BASE_SIZE;
    const go = new Button(this, {
      x: width / 2,
      y: height - 24,
      width: 140,
      height: 24,
      label: 'BEGIN SHIFT',
      variant: 'primary',
      onClick: () => {
        this.begin();
      },
    });
    go.setDepth(4);
    go.setFocused(false);
  }

  private begin(): void {
    if (this.leaving) return;
    this.leaving = true;
    audioManager.play('sfx-ui-click');
    steppedVeil(this, 0, 1, 240, 4, () => {
      this.scene.start('NightCard', { night: 1 });
    });
  }
}
