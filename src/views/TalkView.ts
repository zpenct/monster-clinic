/**
 * TalkView: the right-hand dialogue panel of the Clinic scene (storyboard page1).
 *
 * Shows the patient's complaint, then lets the player ask 2 of 3 questions.
 * Rules live in CaseSession; this view only renders and forwards input.
 */
import Phaser from 'phaser';
import type { Runtime } from '../core/runtime';
import type { CaseSession } from '../core/CaseSession';
import type { Case } from '../core/types';
import { TALK } from '../ui/layout';
import { CSS, PAL } from '../ui/layout';
import { Button, FONT_BODY, FONT_TITLE, MIN_HIT, addNine, addText } from '../ui/widgets';
import { Typewriter } from '../ui/Typewriter';
import { CursorManager } from '../ui/CursorManager';
import { reduceMotion } from '../ui/motion';

export interface TalkHooks {
  /** A question was asked for the first time (clock and clue counter changed). */
  onAsked: () => void;
  onRestart: () => void;
}

export class TalkView {
  readonly root: Phaser.GameObjects.Container;
  private readonly session: CaseSession;
  private readonly questions: Case['questions'];
  private readonly buttons: Button[] = [];
  private readonly squares: Phaser.GameObjects.Graphics;
  private readonly askLabel: Phaser.GameObjects.Text;
  private readonly footer: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly arrow: Phaser.GameObjects.Graphics;
  private readonly typer: Typewriter;
  private focusIndex = 0;
  /** The focus ring only shows once the keyboard is used. */
  private keyboardMode = false;
  private arrowTimer: Phaser.Time.TimerEvent | undefined;
  private readonly keyHandlers: [string, () => void][] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly rt: Runtime,
    private readonly hooks: TalkHooks,
  ) {
    const c = rt.currentCase();
    this.session = rt.session();
    this.questions = c.questions;
    this.root = scene.add.container(0, 0);

    // Header: patient name (left) and the question counter (right).
    this.root.add(
      addText(scene, TALK.left, TALK.headerY, c.patient.name.toUpperCase(), {
        fontFamily: FONT_TITLE,
        fontSize: '8px',
        color: CSS.yellow,
      })
        .setLetterSpacing(1)
        .setOrigin(0, 0.5),
    );
    this.root.add(
      addText(scene, TALK.squares.x - 5, TALK.headerY, 'QUESTIONS', {
        fontFamily: FONT_TITLE,
        fontSize: '8px',
        color: CSS.mist,
      })
        .setLetterSpacing(1)
        .setOrigin(1, 0.5),
    );
    this.squares = scene.add.graphics();
    this.root.add(this.squares);

    // Dialogue box.
    const d = TALK.dialog;
    this.root.add(addNine(scene, 'ui-panel-dark', d.x, d.y, d.w, d.h, 4));
    this.body = addText(scene, d.x + d.pad, d.y + 8, '', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.cream,
      wordWrap: { width: d.w - d.pad * 2 },
      lineSpacing: 4,
    }).setOrigin(0, 0);
    this.root.add(this.body);
    this.arrow = scene.add.graphics();
    this.root.add(this.arrow);
    this.drawArrow(false);

    // Hit zone over the dialogue box: click to skip the typewriter.
    const zone = scene.add.zone(d.x, d.y, d.w, d.h).setOrigin(0, 0).setInteractive();
    zone.on('pointerup', () => {
      this.typer.skip();
    });
    this.root.add(zone);

    this.typer = new Typewriter(scene, this.body);

    // "ASK <NAME> · CHOOSE n"
    this.askLabel = addText(scene, TALK.left, TALK.askY, '', {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.mist,
    })
      .setLetterSpacing(1)
      .setOrigin(0, 0.5);
    this.root.add(this.askLabel);

    // Question buttons.
    const b = TALK.buttons;
    this.questions.forEach((q, i) => {
      const btn = new Button(scene, {
        x: b.x + b.w / 2,
        y: b.y + b.h / 2 + i * (b.h + b.gap),
        width: b.w,
        height: b.h,
        label: q.text,
        align: 'left',
        font: 'body',
        onClick: () => {
          this.ask(i);
        },
      });
      this.buttons.push(btn);
      this.root.add(btn);
    });

    // Footer: hint (left) and RESTART (right).
    this.footer = addText(scene, TALK.left, TALK.footerY, '', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.mist,
    }).setOrigin(0, 0.5);
    this.root.add(this.footer);
    this.root.add(this.makeRestart());

    this.bindKeys();
    this.refresh();
    this.say(c.patient.complaint);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.destroy();
    });
  }

  // ── Behaviour ──────────────────────────────────────────────────────────────

  private ask(i: number): void {
    const q = this.questions[i];
    if (!q) return;
    const already = this.session.asked().includes(q.id);
    if (!already && this.session.questionsLeft() === 0) return;
    this.session.ask(q.id);
    if (!already) {
      this.rt.clock.spend('question');
      this.hooks.onAsked();
    }
    this.focusIndex = i;
    this.refresh();
    this.say(q.answer);
  }

  private say(text: string): void {
    this.drawArrow(false);
    this.arrowTimer?.remove();
    this.typer.start(text, () => {
      this.startArrow();
    });
  }

  private startArrow(): void {
    this.drawArrow(true);
    if (reduceMotion()) return;
    let on = true;
    this.arrowTimer = this.scene.time.addEvent({
      delay: 400,
      loop: true,
      callback: () => {
        on = !on;
        this.drawArrow(on);
      },
    });
  }

  private drawArrow(visible: boolean): void {
    const d = TALK.dialog;
    const x = d.x + d.w - 14;
    const y = d.y + d.h - 12;
    this.arrow.clear();
    if (!visible) return;
    this.arrow.fillStyle(PAL.yellow, 1);
    this.arrow.fillTriangle(x - 4, y - 2, x + 4, y - 2, x, y + 3);
  }

  /** Redraw counters, button states and hints from the session. */
  private refresh(): void {
    const left = this.session.questionsLeft();
    const asked = this.session.asked();
    const name = this.rt.currentCase().patient.name.toUpperCase();

    // Question squares: yellow = still available.
    const s = TALK.squares;
    this.squares.clear();
    for (let i = 0; i < 2; i++) {
      const x = s.x + i * (s.size + s.gap);
      const avail = i < left;
      this.squares.fillStyle(PAL.ink, 1);
      this.squares.fillRect(x - 1, s.y - 1, s.size + 2, s.size + 2);
      this.squares.fillStyle(avail ? PAL.yellow : PAL.night2, 1);
      this.squares.fillRect(x, s.y, s.size, s.size);
    }

    this.askLabel.setText(left > 0 ? `ASK ${name} · CHOOSE ${String(left)}` : `ASKED ${name} · DONE`);

    this.buttons.forEach((btn, i) => {
      const q = this.questions[i];
      const used = q ? asked.includes(q.id) : false;
      btn.setLabelColor(used ? CSS.mist : CSS.cream);
      btn.setEnabled(used || left > 0);
      btn.setFocused(this.keyboardMode && i === this.focusIndex && (used || left > 0));
    });

    this.footer.setText(left > 0 ? 'Every question costs time. Choose wisely.' : 'No questions left. Use EXAMINE next.');
  }

  private makeRestart(): Phaser.GameObjects.Text {
    const t = addText(this.scene, TALK.right - 3, TALK.footerY, 'RESTART', {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.mist,
    })
      .setLetterSpacing(1)
      .setOrigin(1, 0.5);
    t.setInteractive(new Phaser.Geom.Rectangle(-8, -(MIN_HIT - t.height) / 2, t.width + 16, MIN_HIT), (rect: Phaser.Geom.Rectangle, x: number, y: number): boolean => Phaser.Geom.Rectangle.Contains(rect, x, y));
    t.on('pointerover', () => {
      t.setColor(CSS.yellow);
      CursorManager.set('pointer');
    });
    t.on('pointerout', () => {
      t.setColor(CSS.mist);
      CursorManager.set('default');
    });
    t.on('pointerup', () => {
      this.hooks.onRestart();
    });
    return t;
  }

  // ── Keyboard ───────────────────────────────────────────────────────────────

  private bindKeys(): void {
    const kb = this.scene.input.keyboard;
    if (!kb) return;
    const on = (key: string, fn: () => void): void => {
      const handler = (): void => {
        if (!this.root.visible) return;
        this.keyboardMode = true;
        fn();
      };
      kb.on(key, handler);
      this.keyHandlers.push([key, handler]);
    };
    on('keydown-UP', () => {
      this.moveFocus(-1);
    });
    on('keydown-DOWN', () => {
      this.moveFocus(1);
    });
    const activate = (): void => {
      if (!this.typer.isDone) this.typer.skip();
      else this.ask(this.focusIndex);
    };
    on('keydown-ENTER', activate);
    on('keydown-SPACE', activate);
    ['ONE', 'TWO', 'THREE'].forEach((k, i) => {
      on(`keydown-${k}`, () => {
        this.ask(i);
      });
    });
  }

  private moveFocus(dir: 1 | -1): void {
    this.focusIndex = (this.focusIndex + dir + this.buttons.length) % this.buttons.length;
    this.refresh();
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  show(): void {
    this.root.setVisible(true);
  }

  hide(): void {
    this.root.setVisible(false);
  }

  destroy(): void {
    this.typer.destroy();
    this.arrowTimer?.remove();
    const kb = this.scene.input.keyboard;
    for (const [key, fn] of this.keyHandlers) kb?.off(key, fn);
    this.keyHandlers.length = 0;
  }
}
