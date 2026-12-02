/**
 * Results scene: Clinic Closed (reputation 0, retry the night) or the ending.
 *   - dawn: both report answers right. The fog thins away (stepped) over the sunrise.
 *   - partial: the fevers continue; the player may look at the map again.
 * A panel holds the heading, a short text, score, badges and the buttons.
 * Disclaimer at the bottom (product rule: also on the end screens).
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { runtime } from '../core/runtime';
import { CursorManager } from '../ui/CursorManager';
import { FogDrift } from '../ui/fogDrift';
import { CSS } from '../ui/layout';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';
import { Button, FONT_BODY, FONT_TITLE, Panel, addText } from '../ui/widgets';

interface ResultsInit {
  closed?: boolean;
}

type Kind = 'closed' | 'dawn' | 'partial';

const BADGE_LABEL: Record<string, string> = {
  'perfect-night-1': 'Perfect Night 1',
  'perfect-night-2': 'Perfect Night 2',
  'perfect-night-3': 'Perfect Night 3',
  'outbreak-solver': 'Outbreak Solver',
};

const COPY: Record<Kind, { heading: string; body: string }> = {
  closed: {
    heading: 'CLINIC CLOSED',
    body: 'Too many patients got worse, and the town stopped trusting the clinic. Try the night again.',
  },
  dawn: {
    heading: 'THE FOG THINS AT DAWN',
    body: 'The old well is sealed and lamps are lit in the square. The fog thins, and the sun finds Hollowmere.',
  },
  partial: {
    heading: 'THE FEVERS CONTINUE',
    body: 'The mystery is not solved yet. Look at the map again and follow the pins.',
  },
};

export class Results extends Phaser.Scene {
  private fog!: FogDrift;
  private buttons: Button[] = [];
  private focusIndex = 0;
  private keyboardMode = false;

  constructor() {
    super({ key: 'Results' });
  }

  create(data?: ResultsInit): void {
    const { width, height } = BASE_SIZE;
    useBaseCamera(this);
    CursorManager.set('default');
    const rt = runtime();
    rt.ensureRun();
    this.buttons = [];
    this.focusIndex = 0;
    this.keyboardMode = false;

    const kind: Kind = data?.closed === true ? 'closed' : rt.story.ending();
    audioManager.music('music-map');
    this.add.image(width / 2, height / 2, kind === 'dawn' ? 'bg-dawn' : 'bg-title');
    if (kind !== 'dawn') this.add.rectangle(0, 0, width, height, 0x0b0e1a, 0.5).setOrigin(0, 0);
    this.fog = new FogDrift(
      this,
      kind === 'dawn'
        ? [
            { key: 'ui-fog-c', x: 60, y: 262, speed: 3 },
            { key: 'ui-fog-a', x: 330, y: 272, speed: 2 },
            { key: 'ui-fog-b', x: 520, y: 258, speed: 4 },
          ]
        : [
            { key: 'ui-fog-c', x: 40, y: 250, speed: 3 },
            { key: 'ui-fog-a', x: 400, y: 276, speed: 2 },
          ],
    );
    if (kind === 'dawn') this.fog.thinOut(3200);
    // The story is over: CONTINUE on the title screen must not offer this run again.
    if (kind !== 'closed') rt.endRun();

    const snap = rt.story.snapshot();
    const badges = kind === 'closed' ? [] : rt.story.badges().map((b) => BADGE_LABEL[b] ?? b);
    this.buildPanel(kind, `SCORE ${String(snap.score)}   HEARTS ${String(snap.reputation)}/3`, badges);

    addText(this, width / 2, height - 6, 'For entertainment only. Not medical advice. If you feel unwell, talk to a real doctor.', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.paper,
    }).setOrigin(0.5, 1);

    const key = (name: string, fn: () => void): void => {
      this.input.keyboard?.on(name, () => {
        this.keyboardMode = true;
        fn();
      });
    };
    key('keydown-UP', () => {
      this.moveFocus(-1);
    });
    key('keydown-DOWN', () => {
      this.moveFocus(1);
    });
    key('keydown-ENTER', () => {
      this.buttons[this.focusIndex]?.emit('pointerup');
    });
    key('keydown-SPACE', () => {
      this.buttons[this.focusIndex]?.emit('pointerup');
    });
  }

  override update(_time: number, delta: number): void {
    this.fog.update(delta);
  }

  private moveFocus(d: number): void {
    this.focusIndex = (this.focusIndex + d + this.buttons.length) % this.buttons.length;
    this.applyFocus();
  }

  private applyFocus(): void {
    this.buttons.forEach((b, i) => {
      b.setFocused(this.keyboardMode && i === this.focusIndex);
    });
  }

  /** The panel: heading, text, score, badges, then the buttons. */
  private buildPanel(kind: Kind, stats: string, badges: string[]): void {
    const { width, height } = BASE_SIZE;
    const rt = runtime();
    const wrap = 300;
    const gap = 8;
    const pad = 16;

    const texts: Phaser.GameObjects.Text[] = [
      addText(this, 0, 0, COPY[kind].heading, { fontFamily: FONT_TITLE, fontSize: '16px', color: CSS.yellow, stroke: '#1a1423', strokeThickness: 2 }),
      addText(this, 0, 0, COPY[kind].body, { fontFamily: FONT_BODY, fontSize: '10px', color: CSS.cream, wordWrap: { width: wrap }, align: 'center', lineSpacing: 2 }),
      addText(this, 0, 0, stats, { fontFamily: FONT_TITLE, fontSize: '8px', color: CSS.mist }).setLetterSpacing(1),
    ];
    if (badges.length > 0) {
      texts.push(addText(this, 0, 0, `Badges: ${badges.join(', ')}`, { fontFamily: FONT_BODY, fontSize: '10px', color: CSS.paper, wordWrap: { width: wrap }, align: 'center' }));
    }

    const actions: { label: string; primary: boolean; go: () => void }[] = [];
    if (kind === 'closed') {
      actions.push({
        label: 'RETRY THE NIGHT',
        primary: true,
        go: () => {
          rt.retryNight();
          this.scene.start('NightCard', { night: rt.nightNumber() });
        },
      });
    } else {
      if (kind === 'partial') {
        actions.push({
          label: 'LOOK AT THE MAP',
          primary: true,
          go: () => {
            this.scene.start('TownMap', { mode: 'browse' });
          },
        });
      }
      actions.push({
        label: 'PLAY AGAIN',
        primary: kind === 'dawn',
        go: () => {
          this.scene.start('Title');
        },
      });
    }

    const buttonH = 24;
    const textsH = Math.ceil(texts.reduce((s, t) => s + t.height, 0)) + gap * texts.length;
    const panelH = pad * 2 + textsH + actions.length * buttonH + (actions.length - 1) * 6;
    const cy = Math.round((height - 24) / 2);
    const panelW = Math.max(wrap, ...texts.map((t) => Math.ceil(t.width))) + pad * 2;
    new Panel(this, width / 2, cy, panelW, panelH);

    let y = cy - panelH / 2 + pad;
    for (const t of texts) {
      t.setOrigin(0.5, 0).setPosition(width / 2, y);
      this.children.bringToTop(t);
      y += t.height + gap;
    }
    actions.forEach((a, i) => {
      const b = new Button(this, {
        x: width / 2,
        y: y + buttonH / 2 + i * (buttonH + 6),
        width: 160,
        height: buttonH,
        label: a.label,
        variant: a.primary ? 'primary' : 'normal',
        onClick: a.go,
      });
      this.buttons.push(b);
    });
    this.applyFocus();
  }
}
