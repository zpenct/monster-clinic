/**
 * NightEnd scene: the letter that arrives at the end of a night (Mayor, then an
 * unsigned note). CONTINUE starts the next night.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { runtime } from '../core/runtime';
import { CursorManager } from '../ui/CursorManager';
import { CSS } from '../ui/layout';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';
import { Button, FONT_BODY, FONT_TITLE, addNine, addText } from '../ui/widgets';

const PAPER_W = 300;
const INK = '#1a1423';

export class NightEnd extends Phaser.Scene {
  constructor() {
    super({ key: 'NightEnd' });
  }

  create(): void {
    const { width, height } = BASE_SIZE;
    useBaseCamera(this);
    CursorManager.set('default');
    const rt = runtime();
    rt.ensureRun();

    audioManager.play('sfx-paper');
    this.add.image(width / 2, height / 2, 'bg-desk');
    this.add.rectangle(0, 0, width, height, 0x0b0e1a, 0.45).setOrigin(0, 0);

    // The night that just ended (the story moves on when the player continues).
    const night = rt.data.story.nights[rt.story.snapshot().night];
    const letter = night?.letter;
    const heading = addText(this, 0, 0, `NIGHT ${String(rt.nightNumber())} IS OVER`, {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.yellow,
    }).setLetterSpacing(1);
    const from = addText(this, 0, 0, letter ? `From: ${letter.from}` : '', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: '#6e6250',
    });
    const body = addText(this, 0, 0, letter?.text ?? 'The night is quiet.', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: INK,
      wordWrap: { width: PAPER_W - 40 },
      lineSpacing: 2,
    });

    const paperH = Math.min(height - 70, Math.ceil(from.height + body.height) + 46);
    const top = 22 + Math.floor((height - 70 - paperH) / 2);
    heading.setOrigin(0.5, 0.5).setPosition(width / 2, 12);
    addNine(this, 'ui-letter-paper', (width - PAPER_W) / 2, top, PAPER_W, paperH, 12);
    from.setOrigin(0, 0).setPosition((width - PAPER_W) / 2 + 20, top + 16);
    body.setOrigin(0, 0).setPosition((width - PAPER_W) / 2 + 20, top + 24 + from.height);
    for (const t of [heading, from, body]) this.children.bringToTop(t);

    let left = false;
    const next = (): void => {
      if (left) return;
      left = true;
      rt.nextNight();
      this.scene.start('NightCard', { night: rt.nightNumber() });
    };
    new Button(this, { x: width / 2, y: height - 24, label: 'CONTINUE', variant: 'primary', onClick: next });
    this.input.keyboard?.once('keydown-ENTER', next);
    this.input.keyboard?.once('keydown-SPACE', next);
  }
}
