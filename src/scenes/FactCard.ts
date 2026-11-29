/**
 * FactCard scene — shows the medical fact after each case.
 */
import Phaser from 'phaser';
import { COLORS, FONT_BODY, SZ, Button, Panel, addText } from '../ui/widgets';
import { CursorManager } from '../ui/CursorManager';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';

interface FactCardData {
  fact?: { text: string; source: { org: string; url: string } };
  nextResult?: 'next-case' | 'results';
}

const MAX_TEXT_W = 220;
const PAD = 10;
const GAP = 5;
const CENTRE_Y = 78;

export class FactCard extends Phaser.Scene {
  constructor() { super({ key: 'FactCard' }); }

  create(data: FactCardData): void {
    const { width, height } = BASE_SIZE;
    useBaseCamera(this);
    CursorManager.set('default');

    if (this.textures.exists('bg-clinic')) {
      this.add.image(width / 2, height / 2, 'bg-clinic');
      this.add.rectangle(0, 0, width, height, 0x0b0e1a, 0.75).setOrigin(0, 0);
    } else {
      this.add.rectangle(0, 0, width, height, COLORS.ink, 1).setOrigin(0, 0);
    }

    const lines = [
      addText(this, 0, 0, 'DID YOU KNOW?', {
        fontFamily: FONT_BODY, fontSize: SZ.heading, color: '#ffd23f', fontStyle: '600',
      }),
      addText(this, 0, 0, data.fact?.text ?? 'An interesting medical fact goes here.', {
        fontFamily: FONT_BODY,
        fontSize: SZ.body,
        color: '#e8e0d0',
        wordWrap: { width: MAX_TEXT_W },
        lineSpacing: 1,
        align: 'center',
      }),
    ];

    const org = data.fact?.source.org ?? '';
    if (org && !org.startsWith('TODO')) {
      lines.push(
        addText(this, 0, 0, `— ${org}`, {
          fontFamily: FONT_BODY, fontSize: SZ.small, color: '#b9b0cf',
          wordWrap: { width: MAX_TEXT_W }, align: 'center',
        }),
      );
    }

    // Panel sized to its text, then the lines stacked inside it.
    const panelW = Math.ceil(Math.max(...lines.map((l) => l.width))) + PAD * 2;
    const panelH =
      Math.ceil(lines.reduce((sum, l) => sum + l.height, 0)) + GAP * (lines.length - 1) + PAD * 2;
    new Panel(this, width / 2, CENTRE_Y, panelW, panelH);

    let y = CENTRE_Y - panelH / 2 + PAD;
    for (const line of lines) {
      line.setOrigin(0.5, 0).setPosition(width / 2, y);
      this.children.bringToTop(line); // texts were created before the panel
      y += line.height + GAP;
    }

    const advance = (): void => {
      if (data.nextResult === 'results') this.scene.start('Results');
      else this.scene.start('Clinic');
    };
    new Button(this, {
      x: width / 2, y: CENTRE_Y + panelH / 2 + 16, label: 'CONTINUE  ▶', onClick: advance,
    });
    this.input.keyboard?.once('keydown-ENTER', advance);
    this.input.keyboard?.once('keydown-SPACE', advance);
  }
}
