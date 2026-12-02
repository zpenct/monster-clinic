/**
 * Evidence Board scene (storyboard page2).
 *
 * Clue cards on the left, three diagnosis cards on the right. The player picks a
 * clue, then a diagnosis, to tie a string. DIAGNOSE asks for the verdict:
 *   - needs-proof: the patient asks for more proof, nothing is lost;
 *   - cured: CURED stamp, points, then the fact card;
 *   - worse: the lamp flickers, WORSE stamp, a heart is lost, then the fact card.
 * Rules live in core/ (CaseSession, runtime); this scene renders and forwards input.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { CaseSession } from '../core/CaseSession';
import { runtime, type Runtime } from '../core/runtime';
import type { Clue } from '../core/types';
import { ClueCard } from '../ui/ClueCard';
import { CursorManager } from '../ui/CursorManager';
import { DiagnosisCard } from '../ui/DiagnosisCard';
import { dropStamp, lampFlicker } from '../ui/effects';
import { BOARD, CSS } from '../ui/layout';
import { reduceMotion } from '../ui/motion';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';
import { Button, FONT_BODY, FONT_TITLE, addNine, addText } from '../ui/widgets';
import type { FactCardData } from './FactCard';

type Zone = 'top' | 'clue' | 'dx' | 'btn';

const HINT_DEFAULT = 'Pick a clue, then pick a diagnosis to tie them with string. Two strong strings make a diagnosis.';
const STRING_STEPS = 8;
const STRING_STEP_MS = 50;
const STRING_RED = 0xe0435b;
const STRING_INK = 0x1a1423;

export class EvidenceBoard extends Phaser.Scene {
  private rt!: Runtime;
  /** The patient's session, kept because the runtime moves on to the next patient after finishCase(). */
  private session!: CaseSession;
  private clueCards: ClueCard[] = [];
  private dxCards: DiagnosisCard[] = [];
  private stringsGfx!: Phaser.GameObjects.Graphics;
  private hintText!: Phaser.GameObjects.Text;
  private stepText!: Phaser.GameObjects.Text;
  private backButton!: Button;
  private clearButton!: Button;

  private selected: Clue | null = null;
  private busy = false;
  /** Draw-in progress (0..8) of strings tied a moment ago, by "clueId|dxId". */
  private drawing = new Map<string, number>();
  private drawMs = 0;

  private zone: Zone = 'clue';
  private index = 0;
  private keyboardMode = false;

  constructor() {
    super({ key: 'EvidenceBoard' });
  }

  create(): void {
    useBaseCamera(this);
    CursorManager.set('default');
    this.rt = runtime();
    this.rt.ensureRun();
    this.session = this.rt.session();
    const session = this.session;
    const c = this.rt.currentCase();

    this.clueCards = [];
    this.dxCards = [];
    this.selected = null;
    this.busy = false;
    this.drawing = new Map();
    this.drawMs = 0;
    this.keyboardMode = false;

    this.add.image(BASE_SIZE.width / 2, BASE_SIZE.height / 2, 'bg-board');
    this.stringsGfx = this.add.graphics();

    // ── Header ──────────────────────────────────────────────────────────────
    const title = addText(this, 15, BOARD.headerY, 'EVIDENCE BOARD', {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.yellow,
    })
      .setLetterSpacing(1)
      .setOrigin(0, 0.5);
    addText(this, title.x + title.width + 8, BOARD.headerY, `${c.patient.name} · Night ${String(this.rt.nightNumber())}`, {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.paper,
    }).setOrigin(0, 0.5);

    this.clearButton = new Button(this, { x: 0, y: BOARD.headerY, label: 'CLEAR STRINGS', onClick: () => {
      this.clearStrings();
    } });
    this.clearButton.setPosition(622 - this.clearButton.width / 2, BOARD.headerY);
    this.backButton = new Button(this, { x: 0, y: BOARD.headerY, label: 'BACK', onClick: () => {
      this.back();
    } });
    this.backButton.setPosition(this.clearButton.x - this.clearButton.width / 2 - 6 - this.backButton.width / 2, BOARD.headerY);
    this.stepText = addText(this, this.backButton.x - this.backButton.width / 2 - 10, BOARD.headerY, '', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.paper,
    }).setOrigin(1, 0.5);

    // ── Cards ───────────────────────────────────────────────────────────────
    const clues = session.getClues();
    clues.forEach((clue, i) => {
      const card = new ClueCard(this, BOARD.clue.x, BOARD.clue.y + i * BOARD.clue.pitch, BOARD.clue.w, BOARD.clue.h, clue, (picked) => {
        this.pickClue(picked);
      });
      this.clueCards.push(card);
    });
    if (clues.length === 0) {
      addText(this, 108, 190, 'No clues yet.\nTalk to the patient or\nuse a tool first.', {
        fontFamily: FONT_BODY,
        fontSize: '10px',
        color: CSS.paper,
        align: 'center',
      }).setOrigin(0.5);
    }

    session.options().forEach((o, i) => {
      const card = new DiagnosisCard(
        this,
        BOARD.dx.x,
        BOARD.dx.y + i * BOARD.dx.pitch,
        BOARD.dx.w,
        BOARD.dx.h,
        o.id,
        this.rt.diagnosisLabel(o.id),
        (id) => {
          this.tie(id);
        },
        (id) => {
          this.diagnose(id);
        },
      );
      this.dxCards.push(card);
    });

    // ── Hint box ────────────────────────────────────────────────────────────
    const h = BOARD.hint;
    addNine(this, 'ui-panel-dark', h.x, h.y, h.w, h.h, 4).setDepth(5);
    this.hintText = addText(this, h.x + 10, h.y + 8, HINT_DEFAULT, {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.cream,
      wordWrap: { width: h.w - 20 },
      lineSpacing: -1,
    })
      .setOrigin(0, 0)
      .setDepth(6);

    this.zone = this.clueCards.length > 0 ? 'clue' : 'dx';
    this.index = 0;
    this.refreshAll();
    this.bindKeys();
  }

  // ── Actions ────────────────────────────────────────────────────────────────

  private pickClue(clue: Clue): void {
    if (this.busy) return;
    this.selected = this.selected?.id === clue.id ? null : clue;
    this.setHint(this.selected ? `Picked: "${this.selected.text}". Now pick a diagnosis.` : HINT_DEFAULT);
    this.refreshAll();
  }

  private tie(dxId: string): void {
    if (this.busy) return;
    if (!this.selected) {
      this.setHint('Pick a clue first, then pick a diagnosis.');
      return;
    }
    const session = this.session;
    const clueId = this.selected.id;
    const result = session.toggleString(clueId, dxId);
    if (result === 'tied') {
      audioManager.play('sfx-string');
      this.drawing.set(`${clueId}|${dxId}`, reduceMotion() ? STRING_STEPS : 0);
      this.setHint('String tied. Pick another clue, or press DIAGNOSE.');
      this.selected = null;
    } else if (result === 'untied') {
      this.drawing.delete(`${clueId}|${dxId}`);
      this.setHint('String removed.');
      this.selected = null;
    } else if (result === 'full') {
      this.setHint('That card already holds three strings. Remove one first.');
    }
    this.refreshAll();
  }

  private clearStrings(): void {
    if (this.busy) return;
    const session = this.session;
    if (session.strings().length === 0) {
      this.setHint('There are no strings to clear.');
      return;
    }
    session.clearStrings();
    this.drawing.clear();
    this.selected = null;
    this.setHint('All strings removed.');
    this.refreshAll();
  }

  private diagnose(dxId: string): void {
    if (this.busy) return;
    const result = this.rt.submitDiagnosis(dxId);
    if (result === 'needs-proof') {
      const name = this.rt.currentCase().patient.name;
      this.setHint(`${name} frowns: "Show me more proof, Doctor." Tie two clues that fit, one of them from an exam.`);
      return;
    }
    this.busy = true;
    this.selected = null;
    const outcome = this.rt.finishCase(result);
    const c = outcome.finished;
    this.refreshAll();

    const data: FactCardData = {
      fact: c.fact,
      patientName: c.patient.name,
      sprite: c.patient.sprite,
      cured: outcome.cured,
      correctLabel: outcome.cured ? undefined : this.rt.diagnosisLabel(c.diagnosis),
      next: outcome.next,
    };

    if (outcome.cured) {
      dropStamp(this, 'ui-stamp-cured', BOARD.stamp.x, BOARD.stamp.y, 2);
      audioManager.play('sfx-cure', { delayMs: 450 });
      const bonus = outcome.tools <= 2 ? ' That includes the Sharp Eye bonus.' : '';
      this.setHint(`Cured. +${String(outcome.points)} points.${bonus}`);
      this.time.delayedCall(2200, () => {
        this.scene.start('FactCard', data);
      });
    } else {
      lampFlicker(this);
      dropStamp(this, 'ui-stamp-worse', BOARD.stamp.x, BOARD.stamp.y, 2);
      audioManager.play('sfx-worse', { delayMs: 450 });
      this.setHint(`${c.worse} Reputation -1.`);
      this.time.delayedCall(3000, () => {
        this.scene.start('FactCard', data);
      });
    }
  }

  private back(): void {
    if (this.busy) return;
    this.scene.start('Clinic');
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private setHint(text: string): void {
    this.hintText.setText(text);
  }

  /** Redraw everything that depends on the session: strings, counters, selection, focus. */
  private refreshAll(): void {
    const session = this.session;
    for (const card of this.clueCards) {
      card.setSelected(this.selected?.id === card.clue.id);
      card.setEnabled(!this.busy);
    }
    for (const card of this.dxCards) {
      card.setTied(session.stringCount(card.dxId));
      card.setEnabled(!this.busy);
    }
    this.backButton.setEnabled(!this.busy);
    this.clearButton.setEnabled(!this.busy);
    this.stepText.setText(this.busy ? '' : this.selected ? 'Step 2: pick a diagnosis' : 'Step 1: pick a clue');
    this.drawStrings();
    this.applyFocus();
  }

  private drawStrings(): void {
    const g = this.stringsGfx;
    g.clear();
    for (const { clueId, dxId } of this.session.strings()) {
      const from = this.clueCards.find((c) => c.clue.id === clueId)?.anchor;
      const to = this.dxCards.find((d) => d.dxId === dxId)?.anchor;
      if (!from || !to) continue;
      const step = this.drawing.get(`${clueId}|${dxId}`) ?? STRING_STEPS;
      // While it is drawn in the string sags; when it lands it snaps tighter.
      const sag = step < STRING_STEPS ? 18 : 7;
      const pts = bezier(from, to, sag, 32);
      const count = Math.max(2, Math.ceil((pts.length * step) / STRING_STEPS));
      const shown = pts.slice(0, count);
      for (const [width, colour] of [[4, STRING_INK], [2, STRING_RED]] as const) {
        g.lineStyle(width, colour, 1);
        g.beginPath();
        shown.forEach((p, i) => {
          if (i === 0) g.moveTo(p.x, p.y);
          else g.lineTo(p.x, p.y);
        });
        g.strokePath();
      }
    }
  }

  override update(_time: number, delta: number): void {
    if (this.drawing.size === 0) return;
    this.drawMs += delta;
    let changed = false;
    while (this.drawMs >= STRING_STEP_MS) {
      this.drawMs -= STRING_STEP_MS;
      for (const [key, step] of this.drawing) {
        if (step + 1 >= STRING_STEPS) this.drawing.delete(key);
        else this.drawing.set(key, step + 1);
        changed = true;
      }
    }
    if (changed) this.drawStrings();
  }

  // ── Keyboard ───────────────────────────────────────────────────────────────

  private bindKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    const on = (key: string, fn: () => void): void => {
      kb.on(key, () => {
        this.keyboardMode = true;
        fn();
      });
    };
    on('keydown-UP', () => {
      this.move(0, -1);
    });
    on('keydown-DOWN', () => {
      this.move(0, 1);
    });
    on('keydown-LEFT', () => {
      this.move(-1, 0);
    });
    on('keydown-RIGHT', () => {
      this.move(1, 0);
    });
    on('keydown-ENTER', () => {
      this.activate();
    });
    on('keydown-SPACE', () => {
      this.activate();
    });
    on('keydown-ESC', () => {
      this.back();
    });
  }

  private move(dx: number, dy: number): void {
    const nClue = this.clueCards.length;
    const nDx = this.dxCards.length;
    switch (this.zone) {
      case 'top':
        if (dx !== 0) this.index = Math.min(1, Math.max(0, this.index + dx));
        else if (dy > 0) {
          const toClue = this.index === 0 && nClue > 0;
          this.zone = toClue ? 'clue' : 'dx';
          this.index = 0;
        }
        break;
      case 'clue':
        if (dy !== 0) {
          const n = this.index + dy;
          if (n < 0) {
            this.zone = 'top';
            this.index = 0;
          } else this.index = Math.min(n, nClue - 1);
        }
        else if (dx > 0) {
          this.zone = 'dx';
          this.index = Math.min(this.index, nDx - 1);
        }
        break;
      case 'dx':
        if (dy !== 0) {
          const n = this.index + dy;
          if (n < 0) {
            this.zone = 'top';
            this.index = 1;
          } else this.index = Math.min(n, nDx - 1);
        } else if (dx < 0 && nClue > 0) {
          this.zone = 'clue';
          this.index = Math.min(this.index, nClue - 1);
        } else if (dx > 0) this.zone = 'btn';
        break;
      case 'btn':
        if (dy !== 0) {
          const n = this.index + dy;
          if (n < 0) {
            this.zone = 'top';
            this.index = 1;
          } else this.index = Math.min(n, nDx - 1);
        } else if (dx < 0) this.zone = 'dx';
        break;
    }
    this.applyFocus();
  }

  private activate(): void {
    if (this.busy) return;
    switch (this.zone) {
      case 'top':
        if (this.index === 0) this.back();
        else this.clearStrings();
        break;
      case 'clue': {
        const card = this.clueCards[this.index];
        if (card) this.pickClue(card.clue);
        break;
      }
      case 'dx': {
        const card = this.dxCards[this.index];
        if (card) this.tie(card.dxId);
        break;
      }
      case 'btn': {
        const card = this.dxCards[this.index];
        if (card) this.diagnose(card.dxId);
        break;
      }
    }
  }

  private applyFocus(): void {
    const show = this.keyboardMode && !this.busy;
    this.backButton.setFocused(show && this.zone === 'top' && this.index === 0);
    this.clearButton.setFocused(show && this.zone === 'top' && this.index === 1);
    this.clueCards.forEach((c, i) => {
      c.setFocused(show && this.zone === 'clue' && i === this.index);
    });
    this.dxCards.forEach((d, i) => {
      const zone = show && i === this.index && (this.zone === 'dx' || this.zone === 'btn') ? (this.zone === 'dx' ? 'card' : 'button') : null;
      d.setFocused(zone);
    });
  }
}

/** Points along a cubic curve from `a` to `b` that sags by `sag` px in the middle. */
function bezier(a: { x: number; y: number }, b: { x: number; y: number }, sag: number, n: number): { x: number; y: number }[] {
  const p1 = { x: a.x + (b.x - a.x) * 0.35, y: a.y + sag * 2 };
  const p2 = { x: a.x + (b.x - a.x) * 0.65, y: b.y + sag * 2 };
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      x: Math.round(u * u * u * a.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * b.x),
      y: Math.round(u * u * u * a.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * b.y),
    });
  }
  return out;
}
