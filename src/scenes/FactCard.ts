/**
 * FactCard scene: the patient with a CURED or WORSE stamp, the real-world fact,
 * and CONTINUE. Then on to whatever the story says comes next (another patient,
 * the night's letter, the Town Report, or the Clinic Closed screen).
 */
import Phaser from 'phaser';
import type { CaseOutcome } from '../core/runtime';
import { CursorManager } from '../ui/CursorManager';
import { CSS } from '../ui/layout';
import { reduceMotion } from '../ui/motion';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';
import { Button, FONT_BODY, FONT_TITLE, Panel, addNine, addText } from '../ui/widgets';

export interface FactCardData {
  fact: { text: string; source: { org: string; url: string } };
  patientName: string;
  /** Sprite id of the patient (texture key is patient-<sprite>). */
  sprite: string;
  cured: boolean;
  /** When the patient got worse: the diagnosis that was right. */
  correctLabel?: string | undefined;
  next: CaseOutcome['next'];
}

const TEXT_W = 250;
const PAD = 12;
const GAP = 6;
const PORTRAIT = { x: 124, y: 150 } as const;
const PANEL_CX = 412;

export class FactCard extends Phaser.Scene {
  constructor() {
    super({ key: 'FactCard' });
  }

  create(data?: FactCardData): void {
    const { width, height } = BASE_SIZE;
    useBaseCamera(this);
    CursorManager.set('default');
    if (!data) {
      // Opened without data (development): nothing to show.
      this.scene.start('Clinic');
      return;
    }

    this.add.image(width / 2, height / 2, 'bg-clinic');
    this.add.rectangle(0, 0, width, height, 0x0b0e1a, 0.78).setOrigin(0, 0);
    this.buildPortrait(data);
    const bottom = this.buildFact(data);

    let left = false;
    const advance = (): void => {
      if (left) return;
      left = true;
      this.scene.start(NEXT_SCENE[data.next], data.next === 'report' ? { mode: 'report' } : data.next === 'closed' ? { closed: true } : undefined);
    };
    new Button(this, {
      x: PANEL_CX,
      y: Math.min(bottom + 22, height - 22),
      width: 140,
      height: 24,
      label: 'CONTINUE',
      variant: 'primary',
      onClick: advance,
    });
    this.input.keyboard?.once('keydown-ENTER', advance);
    this.input.keyboard?.once('keydown-SPACE', advance);
  }

  /** The patient on a dark plate, with the stamp laid over the corner. */
  private buildPortrait(data: FactCardData): void {
    const key = `patient-${data.sprite}`;
    addNine(this, 'ui-panel-dark', PORTRAIT.x - 76, PORTRAIT.y - 76, 152, 152, 4);
    const sprite = this.add.sprite(PORTRAIT.x, PORTRAIT.y, key);
    if (reduceMotion()) sprite.setFrame(0);
    else sprite.play(`${key}-idle`);
    this.add.image(PORTRAIT.x + 8, PORTRAIT.y + 58, data.cured ? 'ui-stamp-cured' : 'ui-stamp-worse');
    addText(this, PORTRAIT.x, PORTRAIT.y + 90, data.patientName.toUpperCase(), { fontFamily: FONT_TITLE, fontSize: '8px', color: CSS.yellow })
      .setLetterSpacing(1)
      .setOrigin(0.5);
  }

  /** The fact panel; returns its bottom edge. */
  private buildFact(data: FactCardData): number {
    const body = (s: string, color: string, extra: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}): Phaser.GameObjects.Text =>
      addText(this, 0, 0, s, { fontFamily: FONT_BODY, fontSize: '10px', color, wordWrap: { width: TEXT_W }, align: 'center', ...extra });
    const label = (s: string, color: string): Phaser.GameObjects.Text =>
      addText(this, 0, 0, s, { fontFamily: FONT_TITLE, fontSize: '8px', color }).setLetterSpacing(1);

    const lines: Phaser.GameObjects.Text[] = [label(data.cured ? 'CURED' : 'GOT WORSE', data.cured ? CSS.green : CSS.red)];
    if (data.correctLabel) lines.push(body(`The right diagnosis: ${data.correctLabel}.`, CSS.cream));
    lines.push(label('DID YOU KNOW?', CSS.yellow), body(data.fact.text, CSS.paper, { lineSpacing: 2 }));
    // The organisation is named only when there is a real source to check it against.
    const { org, url } = data.fact.source;
    if (org && url !== 'TODO' && !org.toUpperCase().startsWith('TODO')) lines.push(body(`Source: ${org}`, CSS.mist));

    // Panel sized to its text, then the lines stacked inside it.
    const panelW = Math.ceil(Math.max(...lines.map((l) => l.width))) + PAD * 2;
    const panelH = Math.ceil(lines.reduce((sum, l) => sum + l.height, 0)) + GAP * (lines.length - 1) + PAD * 2;
    const cy = PORTRAIT.y - 6;
    new Panel(this, PANEL_CX, cy, panelW, panelH);
    let y = cy - panelH / 2 + PAD;
    for (const line of lines) {
      line.setOrigin(0.5, 0).setPosition(PANEL_CX, y);
      this.children.bringToTop(line); // texts were created before the panel
      y += line.height + GAP;
    }
    return cy + panelH / 2;
  }
}

/** Scene that follows the fact card for each story step. */
const NEXT_SCENE: Record<CaseOutcome['next'], string> = {
  'next-case': 'Clinic',
  'night-end': 'NightEnd',
  report: 'TownMap',
  closed: 'Results',
};
