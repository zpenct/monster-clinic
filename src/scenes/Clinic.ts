/**
 * Clinic scene.
 *
 * Layout (320 × 180 base)
 * ────────────────────────────────────────────────────────────────────────────
 *  Row 0–12     : HUD (hearts left, "PATIENT n/5" centre, score right)
 *  Row 14–110   : Main area — patient sprite left, notes panel top right
 *  Bottom 153   : Dialog box, grows upwards to fit the complaint
 *  Row 155–180  : Tool tray (four slots) + CHART button
 * ────────────────────────────────────────────────────────────────────────────
 *
 * The notes panel and dialog size themselves to their text.
 */
import Phaser from 'phaser';
import casesData from '../data/cases.json';
import { ShiftManager, MemoryCaseRepository } from '../core/ShiftManager';
import { mulberry32 } from '../core/rng';
import { audioManager } from '../audio/AudioManager';
import {
  COLORS, FONT_BODY, SZ,
  addText, Button, Dialog, Panel, ToolTray, createChartButton,
} from '../ui/widgets';
import { CursorManager } from '../ui/CursorManager';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';
import type { Case, DiagnosisDef, ToolId } from '../core/types';

// ── Layout constants (base units) ────────────────────────────────────────────

const HUD_Y        = 12;    // vertical centre of HUD text

const PATIENT_X    = 160;   // centre X
const PATIENT_Y    = 124;   // centre Y (in main area)
const PATIENT_SCL  = 1;

// Notes panel: anchored top right, sized to its text
const NOTES_RIGHT  = 632;
const NOTES_TOP    = 30;
const NOTES_MAX_W  = 240;
const NOTES_PAD    = 12;

// Dialog: above the tool tray, sized to its text
const DIALOG_BOTTOM = 306;
const DIALOG_MAX_W  = 600;

// Tool tray: bottom row
const TRAY_Y       = 334;
const TRAY_X       = 184;
const CHART_X      = 588;
const CHART_Y      = 334;

interface ClinicInitData { seed?: number }

export class Clinic extends Phaser.Scene {
  private manager!: ShiftManager;
  private heartsContainer!: Phaser.GameObjects.Container;
  private patientCountText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private patientSprite!: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;
  private notesPanel!: Panel;
  private notesHeading!: Phaser.GameObjects.Text;
  private notesText!: Phaser.GameObjects.Text;
  private noteLines: string[] = [];
  private dialog: Dialog | undefined;
  private toolTray!: ToolTray;

  constructor() { super({ key: 'Clinic' }); }

  init(data: ClinicInitData): void {
    const repo = new MemoryCaseRepository(
      casesData as unknown as { cases: Case[]; diagnoses: DiagnosisDef[] },
    );
    this.manager = new ShiftManager(repo, mulberry32);
    this.manager.start(data.seed);
  }

  create(): void {
    useBaseCamera(this);
    CursorManager.set('default');
    this.noteLines = [];
    this.drawBackground();
    this.buildHUD();
    this.buildNotesPanel();
    this.buildToolTray();
    this.showCurrentCase();
  }

  // ── Background ───────────────────────────────────────────────────────────

  private drawBackground(): void {
    const { width, height } = BASE_SIZE;
    if (this.textures.exists('bg-clinic')) {
      this.add.image(width / 2, height / 2, 'bg-clinic');
    } else {
      const bg = this.add.graphics();
      bg.fillStyle(COLORS.night1, 1);
      bg.fillRect(0, 0, width, height);
      bg.fillStyle(COLORS.ink, 1);
      bg.fillRect(0, 330, width, 30);
      bg.fillStyle(0xffd23f, 0.06);
      bg.fillTriangle(PATIENT_X, 32, PATIENT_X - 110, 330, PATIENT_X + 110, 330);
    }
  }

  // ── HUD ──────────────────────────────────────────────────────────────────

  private buildHUD(): void {
    this.heartsContainer = this.add.container(6, HUD_Y);
    this.refreshHearts(this.manager.snapshot().hearts);

    this.patientCountText = addText(this, BASE_SIZE.width / 2, HUD_Y, '', {
      fontFamily: FONT_BODY, fontSize: SZ.hud, color: '#e8e0d0', fontStyle: '600',
    }).setOrigin(0.5, 0.5);

    this.scoreText = addText(this, BASE_SIZE.width - 6, HUD_Y, '', {
      fontFamily: FONT_BODY, fontSize: SZ.hud, color: '#ffd23f', fontStyle: '600',
    }).setOrigin(1, 0.5);

    this.refreshHUDTexts();
  }

  private refreshHearts(count: number): void {
    this.heartsContainer.removeAll(true);
    for (let i = 0; i < 3; i++) {
      const full = i < count;
      const key = full ? 'ui-heart-full' : 'ui-heart-empty';
      if (this.textures.exists(key)) {
        this.heartsContainer.add(this.add.image(i * 12, 0, key).setOrigin(0, 0.5));
      } else {
        const g = this.add.graphics();
        g.fillStyle(full ? COLORS.red : COLORS.grey, 1);
        g.fillRect(i * 12, -4, 9, 8);
        this.heartsContainer.add(g);
      }
    }
  }

  private refreshHUDTexts(): void {
    const s = this.manager.snapshot();
    this.patientCountText.setText(`PATIENT ${s.index + 1}/5`);
    this.scoreText.setText(`SCORE ${s.score}`);
  }

  // ── Notes panel ──────────────────────────────────────────────────────────

  private buildNotesPanel(): void {
    this.notesPanel = new Panel(this, 0, 0, NOTES_MAX_W, NOTES_MAX_W);

    this.notesHeading = addText(this, 0, 0, 'CASE NOTES', {
      fontFamily: FONT_BODY, fontSize: SZ.heading, color: '#ffd23f', fontStyle: '600',
    }).setOrigin(0, 0);

    this.notesText = addText(this, 0, 0, '', {
      fontFamily: FONT_BODY,
      fontSize: SZ.body,
      color: '#e8e0d0',
      wordWrap: { width: NOTES_MAX_W - NOTES_PAD * 2 },
      lineSpacing: 1,
    }).setOrigin(0, 0);

    this.layoutNotes();
  }

  /** Fit the notes panel to its heading and lines. */
  private layoutNotes(): void {
    const hasNotes = this.noteLines.length > 0;
    const textWidth = Math.max(this.notesHeading.width, hasNotes ? this.notesText.width : 0);
    const textHeight = this.notesHeading.height + (hasNotes ? this.notesText.height + 2 : 0);
    const width = Math.ceil(textWidth) + NOTES_PAD * 2;
    const height = Math.ceil(textHeight) + NOTES_PAD * 2;
    const left = NOTES_RIGHT - width;

    this.notesPanel.resize(width, height);
    this.notesPanel.setPosition(left + width / 2, NOTES_TOP + height / 2);
    this.notesHeading.setPosition(left + NOTES_PAD, NOTES_TOP + NOTES_PAD);
    this.notesText.setPosition(left + NOTES_PAD, this.notesHeading.y + this.notesHeading.height + 2);
  }

  private pushNote(text: string): void {
    const line = `• ${text}`;
    if (this.noteLines.includes(line)) return;
    this.noteLines.push(line);
    this.notesText.setText(this.noteLines.join('\n'));
    this.layoutNotes();
  }

  private clearNotes(): void {
    this.noteLines = [];
    this.notesText.setText('');
    this.layoutNotes();
  }

  // ── Tool tray ─────────────────────────────────────────────────────────────

  private buildToolTray(): void {
    const deskBg = this.add.graphics();
    deskBg.fillStyle(COLORS.ink, 0.7);
    deskBg.fillRect(0, 310, BASE_SIZE.width, 50);

    this.toolTray = new ToolTray(this, TRAY_X, TRAY_Y, (t) => this.onToolSelected(t));
    createChartButton(this, CHART_X, CHART_Y, () => this.openDiagnosisChart());
  }

  // ── Case loading ─────────────────────────────────────────────────────────

  private showCurrentCase(): void {
    this.clearNotes();
    this.destroyDialog();

    const c = this.manager.current();
    if (this.patientSprite) this.patientSprite.destroy();

    const key = `patient-${c.patient.sprite}`;
    if (this.textures.exists(key)) {
      this.patientSprite = this.add.image(PATIENT_X, PATIENT_Y, key).setScale(PATIENT_SCL).setOrigin(0.5);
    } else {
      this.patientSprite = this.add
        .rectangle(PATIENT_X, PATIENT_Y, 96, 96, COLORS.night2)
        .setStrokeStyle(1, COLORS.night3)
        .setOrigin(0.5);
      addText(this, PATIENT_X, PATIENT_Y, c.patient.sprite, {
        fontFamily: FONT_BODY, fontSize: SZ.body, color: '#8f7fc0',
      }).setOrigin(0.5);
    }

    this.patientSprite.setAlpha(0);
    this.patientSprite.setY(PATIENT_Y + 8);
    audioManager.play('sfx-patient-arrive');

    this.tweens.add({
      targets: this.patientSprite,
      alpha: 1, y: PATIENT_Y,
      ease: 'Cubic.Out', duration: 350,
      onComplete: () => this.startDialog(c.patient.name, c.patient.complaint),
    });

    this.refreshHUDTexts();
  }

  // ── Dialog ───────────────────────────────────────────────────────────────

  private startDialog(name: string, text: string): void {
    this.dialog = new Dialog(this, {
      x: BASE_SIZE.width / 2,
      bottom: DIALOG_BOTTOM,
      maxWidth: DIALOG_MAX_W,
      name, text, charsPerSecond: 30,
    });

    this.input.once('pointerup',         () => { if (!this.dialog?.isDone) this.dialog?.skip(); });
    this.input.keyboard?.once('keydown-ENTER', () => { if (!this.dialog?.isDone) this.dialog?.skip(); });
  }

  private destroyDialog(): void {
    if (this.dialog) {
      this.dialog.destroy();
      (this.dialog as unknown) = undefined;
    }
  }

  // ── Tool handling ─────────────────────────────────────────────────────────

  private onToolSelected(tool: ToolId): void {
    const finding = this.manager.useTool(tool);
    this.toolTray.markUsed(tool);
    this.pushNote(finding.caption);
  }

  // ── Diagnosis chart ──────────────────────────────────────────────────────

  private openDiagnosisChart(): void {
    const { width, height } = BASE_SIZE;
    const overlay = this.add.container(width / 2, height / 2);
    overlay.setDepth(100);

    const bg = this.add.graphics();
    bg.fillStyle(COLORS.ink, 0.92);
    bg.fillRect(-width / 2, -height / 2, width, height);
    overlay.add(bg);

    overlay.add(
      addText(this, 0, -44, 'WHAT IS YOUR DIAGNOSIS?', {
        fontFamily: FONT_BODY, fontSize: SZ.heading, color: '#ffd23f', fontStyle: '600',
      }).setOrigin(0.5),
    );

    const options = this.manager.options();
    const spacing  = 26;
    const startY   = -18;

    options.forEach((opt, i) => {
      overlay.add(
        new Button(this, {
          x: 0, y: startY + i * spacing, label: opt.label,
          onClick: () => {
            CursorManager.set('default');
            overlay.destroy();
            this.onDiagnose(opt.id);
          },
        }),
      );
    });

    this.input.keyboard?.once('keydown-ESC', () => overlay.destroy());
  }

  // ── Outcome ───────────────────────────────────────────────────────────────

  private onDiagnose(diagnosisId: string): void {
    const outcome = this.manager.diagnose(diagnosisId);
    const c = this.manager.current();

    if (outcome.correct) {
      audioManager.play('sfx-correct');
      this.showStamp();
    } else {
      audioManager.play('sfx-wrong');
      this.refreshHearts(outcome.heartsLeft);
    }

    this.time.delayedCall(1100, () => {
      this.manager.next();
      this.scene.start('FactCard', { fact: c.fact });
    });
  }

  private showStamp(): void {
    const { width } = BASE_SIZE;
    if (this.textures.exists('ui-stamp-cured')) {
      const stamp = this.add.image(width / 2, PATIENT_Y, 'ui-stamp-cured').setAlpha(0).setScale(0.5);
      this.tweens.add({ targets: stamp, alpha: 1, scaleX: 1, scaleY: 1, ease: 'Back.Out', duration: 280 });
    } else {
      addText(this, width / 2, PATIENT_Y, 'CURED!', {
        fontFamily: FONT_BODY, fontSize: SZ.title, fontStyle: '600',
        color: '#b8dc6e', stroke: '#1a1423', strokeThickness: 2,
      }).setOrigin(0.5);
    }
  }
}
