/**
 * Town Map scene (storyboard page3).
 *
 * The map shows a pin for every patient treated so far and for the background
 * cases in the clinic logbook. Fever, bone and cold pins follow their layer;
 * drifting fog hides pins under it until the Fog layer is switched off.
 *
 * mode 'browse': any night, opened from the TOWN MAP tab, BACK returns to the clinic.
 * mode 'report': after the last patient of Night 3: two questions, then the
 *                John Snow card, then the ending.
 * Rules live in core/ (townmap, StoryManager); this scene renders and forwards input.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { runtime, type Runtime } from '../core/runtime';
import { mulberry32 } from '../core/rng';
import { DEFAULT_LAYERS, mapPins, visiblePins, type Layers, type MapPin, type Rect } from '../core/townmap';
import { CursorManager } from '../ui/CursorManager';
import { LayerRow } from '../ui/LayerRow';
import { OptionCard } from '../ui/OptionCard';
import { CSS, TOWN } from '../ui/layout';
import { reduceMotion } from '../ui/motion';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';
import { Button, FONT_BODY, FONT_TITLE, Panel, addNine, addText } from '../ui/widgets';

interface TownMapInit {
  mode?: 'browse' | 'report';
}

type Stage = 'browse' | 'q1' | 'q1-feedback' | 'q2' | 'q2-feedback' | 'snow';

interface FogPatch {
  img: Phaser.GameObjects.Image;
  w: number;
  h: number;
  y: number;
  /** Map-local x of the left edge, as a float. */
  pos: number;
  /** Bounces between 0 and the map width minus the patch width. */
  dir: 1 | -1;
  /** Pixels per second. */
  speed: number;
}

interface Focusable {
  setFocused: (on: boolean) => void;
  activate: () => void;
}

/** Fog patches at the start (map-local px). The art is 160x40, 112x28 and 200x48. */
const FOG_START: readonly { key: string; w: number; h: number; x: number; y: number; speed: number }[] = [
  { key: 'ui-fog-c', w: 200, h: 48, x: 150, y: 185, speed: 3 },
  { key: 'ui-fog-a', w: 160, h: 40, x: 20, y: 40, speed: 2 },
  { key: 'ui-fog-b', w: 112, h: 28, x: 250, y: 110, speed: 4 },
  { key: 'ui-fog-a', w: 160, h: 40, x: 30, y: 215, speed: 2.5 },
  { key: 'ui-fog-b', w: 112, h: 28, x: 230, y: 260, speed: 3.5 },
];
/** The fog art is irregular; only this inset of its box counts as covering a pin. */
const FOG_INSET = 6;

const MAP_PIN_KEY: Record<MapPin['type'], string> = {
  fever: 'ui-map-pin-fever',
  bone: 'ui-map-pin-bone',
  cold: 'ui-map-pin-cold',
  other: 'ui-map-pin-other',
};

export class TownMap extends Phaser.Scene {
  private rt!: Runtime;
  private mode: 'browse' | 'report' = 'browse';
  private stage: Stage = 'browse';
  private layers: Layers = { ...DEFAULT_LAYERS };
  private pins: { pin: MapPin; img: Phaser.GameObjects.Image }[] = [];
  private fog: FogPatch[] = [];
  private rows: LayerRow[] = [];
  private content!: Phaser.GameObjects.Container;
  private backButton: Button | undefined;
  private focusables: Focusable[] = [];
  private focusIndex = 0;
  private keyboardMode = false;

  constructor() {
    super({ key: 'TownMap' });
  }

  create(data?: TownMapInit): void {
    useBaseCamera(this);
    CursorManager.set('default');
    this.rt = runtime();
    this.rt.ensureRun();
    this.mode = data?.mode ?? 'browse';
    audioManager.music('music-map');
    this.layers = { ...DEFAULT_LAYERS };
    this.pins = [];
    this.fog = [];
    this.rows = [];
    this.focusables = [];
    this.focusIndex = 0;
    this.keyboardMode = false;
    this.backButton = undefined;

    this.add.image(BASE_SIZE.width / 2, BASE_SIZE.height / 2, 'bg-townmap');
    this.buildHeader();
    this.buildPins();
    this.buildFog();
    this.buildPanel();
    this.applyLayers();
    this.bindKeys();
  }

  // ── Build ──────────────────────────────────────────────────────────────────

  private buildHeader(): void {
    const title = addText(this, 12, TOWN.headerY, 'HOLLOWMERE · TOWN MAP', {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.yellow,
    })
      .setLetterSpacing(1)
      .setOrigin(0, 0.5);
    addText(this, title.x + title.width + 10, TOWN.headerY, 'Every patient you treat leaves a pin.', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.mist,
    }).setOrigin(0, 0.5);
  }

  private buildPins(): void {
    const d = this.rt.data;
    const list = mapPins({
      cases: d.cases,
      background: d.townMap.background,
      treated: this.rt.story.snapshot().results.map((r) => r.caseId),
      night: this.rt.nightNumber(),
      all: this.mode === 'report',
    });
    for (const pin of list) {
      const img = this.add
        .image(TOWN.map.x + pin.x, TOWN.map.y + pin.y, MAP_PIN_KEY[pin.type])
        .setOrigin(0.5, 0.5)
        .setDepth(10);
      this.pins.push({ pin, img });
    }
  }

  /** Fog sits above the pins and drifts slowly (see update). */
  private buildFog(): void {
    for (const f of FOG_START) {
      const img = this.add.image(TOWN.map.x + f.x, TOWN.map.y + f.y, f.key).setOrigin(0, 0).setDepth(20);
      this.fog.push({ img, w: f.w, h: f.h, y: f.y, pos: f.x, dir: 1, speed: f.speed });
    }
  }

  private buildPanel(): void {
    const p = TOWN.panel;
    const night = this.rt.nightNumber();
    addNine(this, 'ui-panel', p.x, p.y, p.w, p.h, 6).setDepth(30);
    addText(this, TOWN.col.x, TOWN.titleY, this.mode === 'report' ? `TOWN REPORT · NIGHT ${String(night)}` : `LOGBOOK · NIGHT ${String(night)}`, {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.yellow,
    })
      .setLetterSpacing(1)
      .setOrigin(0, 0.5)
      .setDepth(31);

    const defs: { label: string; icon: string | null; key: keyof Layers }[] = [
      { label: 'Fever cases', icon: 'ui-map-pin-fever', key: 'fever' },
      { label: 'Bone cases', icon: 'ui-map-pin-bone', key: 'bone' },
      { label: 'Cold cases', icon: 'ui-map-pin-cold', key: 'cold' },
      { label: 'Fog layer', icon: null, key: 'fog' },
    ];
    defs.forEach((d, i) => {
      const y = TOWN.rows.y + i * TOWN.rows.pitch;
      const row = new LayerRow(this, TOWN.col.x, y, TOWN.col.w, TOWN.rows.h, d.label, d.icon, this.layers[d.key], (on) => {
        this.layers[d.key] = on;
        this.applyLayers();
      });
      row.setDepth(31);
      this.rows.push(row);
    });

    this.content = this.add.container(0, 0).setDepth(31);
    if (this.mode === 'browse') {
      this.backButton = new Button(this, { x: 0, y: TOWN.headerY, label: 'BACK', onClick: () => {
        this.back();
      } });
      this.backButton.setPosition(622 - this.backButton.width / 2, TOWN.headerY).setDepth(31);
    }
    this.showStage(this.mode === 'report' ? 'q1' : 'browse');
  }

  // ── Layers, pins and fog ───────────────────────────────────────────────────

  private applyLayers(): void {
    for (const f of this.fog) f.img.setVisible(this.layers.fog);
    this.updatePinVisibility();
  }

  private fogRects(): Rect[] {
    return this.fog.map((f) => ({
      x: Math.round(f.pos) + FOG_INSET,
      y: f.y + FOG_INSET,
      w: f.w - FOG_INSET * 2,
      h: f.h - FOG_INSET * 2,
    }));
  }

  private updatePinVisibility(): void {
    const shown = new Set(
      visiblePins(
        this.pins.map((p) => p.pin),
        this.layers,
        this.fogRects(),
      ).map((p) => p.id),
    );
    for (const { pin, img } of this.pins) img.setVisible(shown.has(pin.id));
  }

  override update(_time: number, delta: number): void {
    if (reduceMotion() || !this.layers.fog) return;
    let moved = false;
    for (const f of this.fog) {
      const before = Math.round(f.pos);
      f.pos += f.dir * f.speed * (delta / 1000);
      const max = TOWN.map.w - f.w;
      if (f.pos >= max) {
        f.pos = max;
        f.dir = -1;
      } else if (f.pos <= 0) {
        f.pos = 0;
        f.dir = 1;
      }
      const after = Math.round(f.pos);
      if (after !== before) {
        f.img.x = TOWN.map.x + after;
        moved = true;
      }
    }
    if (moved) this.updatePinVisibility();
  }

  // ── Panel content (changes with the stage) ─────────────────────────────────

  /** Remove the stage content; the layer rows (and BACK) stay focusable. */
  private clearContent(): void {
    this.content.removeAll(true);
    this.focusables = this.rows.map((row) => ({
      setFocused: (on: boolean) => {
        row.setFocused(on);
      },
      activate: () => {
        row.toggle();
      },
    }));
    const back = this.backButton;
    if (back) {
      this.focusables.push({
        setFocused: (on: boolean) => {
          back.setFocused(on);
        },
        activate: () => {
          this.back();
        },
      });
    }
  }

  private panelText(y: number, s: string, color: string = CSS.cream): Phaser.GameObjects.Text {
    const t = addText(this, TOWN.col.x, y, s, {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color,
      wordWrap: { width: TOWN.col.w },
      lineSpacing: 2,
    }).setOrigin(0, 0);
    this.content.add(t);
    return t;
  }

  private hintBox(s: string): void {
    const col = TOWN.col;
    this.content.add(addNine(this, 'ui-panel-dark', col.x, TOWN.hint.y, col.w, TOWN.hint.h, 4));
    const t = addText(this, col.x + 8, TOWN.hint.y + 7, s, {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.mist,
      wordWrap: { width: col.w - 16 },
      lineSpacing: -1,
    }).setOrigin(0, 0);
    this.content.add(t);
  }

  // ── Stages ─────────────────────────────────────────────────────────────────

  private showStage(stage: Stage): void {
    this.stage = stage;
    this.clearContent();
    const story = this.rt.data.story;

    if (stage === 'browse') {
      const lastNight = this.rt.nightNumber() >= 3;
      const text = this.rt.inReport()
        ? 'Every patient and every logbook case is a pin. Follow the pins again.'
        : lastNight
          ? 'Treat both patients tonight. Then the Mayor wants your report.'
          : 'Every patient and every logbook case is a pin. Watch for pins that bunch up.';
      this.panelText(165, text);
      this.hintBox('Fog hides some pins. Switch the Fog layer off to see them all.');
    } else if (stage === 'q1' || stage === 'q2') {
      this.showQuestion(stage, stage === 'q1' ? story.report.q1 : story.report.q2);
    } else if (stage === 'snow') {
      this.showSnow();
    }
    this.focusIndex = stage === 'q1' || stage === 'q2' ? this.rows.length : 0;
    this.applyFocus();
  }

  private showQuestion(q: 'q1' | 'q2', question: { text: string; lead?: string | undefined; options: { id: string; label: string }[] }): void {
    const tall = q === 'q2';
    this.panelText(tall ? 162 : TOWN.questionY, question.text);
    const h = tall ? 44 : TOWN.options.h;
    const pitch = tall ? 48 : TOWN.options.pitch;
    const y0 = tall ? 192 : TOWN.options.y;
    // Same shuffle every time this question is shown in a run (the right answer is not always second).
    const options = mulberry32(this.rt.story.snapshot().seed + (q === 'q1' ? 11 : 22)).shuffle([...question.options]);
    options.forEach((o, i) => {
      const card = new OptionCard(this, TOWN.col.x, y0 + i * pitch, TOWN.col.w, h, o.label, () => {
        this.answer(q, o.id);
      });
      this.content.add(card);
      this.focusables.push({
        setFocused: (on: boolean) => {
          card.setFocused(on);
        },
        activate: () => {
          this.answer(q, o.id);
        },
      });
    });
    if (q === 'q1' && question.lead) this.hintBox(question.lead);
  }

  private answer(q: 'q1' | 'q2', optionId: string): void {
    if (this.stage !== q) return;
    const correct = this.rt.story.answerReport(q, optionId);
    audioManager.play(correct ? 'sfx-cure' : 'sfx-wrong');
    const story = this.rt.data.story;
    const question = q === 'q1' ? story.report.q1 : story.report.q2;
    this.stage = q === 'q1' ? 'q1-feedback' : 'q2-feedback';
    this.clearContent();

    const col = TOWN.col;
    const head = addText(this, col.x, TOWN.questionY, correct ? 'RIGHT' : 'NOT QUITE', {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: correct ? CSS.green : CSS.red,
    })
      .setLetterSpacing(1)
      .setOrigin(0, 0);
    const body = this.panelText(TOWN.questionY + 16, correct ? question.right : question.wrong);
    this.content.add(head);

    const go = (): void => {
      this.showStage(q === 'q1' ? 'q2' : 'snow');
    };
    const next = new Button(this, {
      x: col.x + col.w / 2,
      y: Math.min(TOWN.panel.y + TOWN.panel.h - 24, body.y + body.height + 26),
      label: q === 'q1' ? 'NEXT QUESTION' : 'CONTINUE',
      variant: 'primary',
      onClick: go,
    });
    this.content.add(next);
    this.focusables.push({
      setFocused: (on: boolean) => {
        next.setFocused(on);
      },
      activate: go,
    });
    this.focusIndex = this.focusables.length - 1;
    this.applyFocus();
  }

  /** The John Snow card: real history, shown over the whole screen. */
  private showSnow(): void {
    const snow = this.rt.data.story.johnSnow;
    const { width, height } = BASE_SIZE;
    const wrap = 320;
    const style = { fontFamily: FONT_BODY, fontSize: '10px', wordWrap: { width: wrap }, align: 'center' } as const;
    const dim = this.add.rectangle(0, 0, width, height, 0x0b0e1a, 0.8).setOrigin(0, 0).setInteractive();
    const parts: Phaser.GameObjects.Text[] = [
      addText(this, 0, 0, 'REAL HISTORY', { fontFamily: FONT_TITLE, fontSize: '8px', color: CSS.yellow }).setLetterSpacing(1),
      addText(this, 0, 0, snow.title, { ...style, color: CSS.cream }),
      addText(this, 0, 0, snow.text, { ...style, color: CSS.paper, lineSpacing: 2 }),
    ];
    // The organisation is only named once there is a real link to check it against.
    if (snow.source.url !== 'TODO') parts.push(addText(this, 0, 0, `Source: ${snow.source.org}`, { ...style, color: CSS.mist }));

    const gap = 7;
    const pad = 14;
    const panelH = Math.ceil(parts.reduce((s, t) => s + t.height, 0)) + gap * (parts.length - 1) + pad * 2 + 30;
    const cy = Math.round(height / 2) - 6;
    const panel = new Panel(this, width / 2, cy, wrap + pad * 2, panelH);
    let y = cy - panelH / 2 + pad;
    for (const t of parts) {
      t.setOrigin(0.5, 0).setPosition(width / 2, y);
      y += t.height + gap;
    }
    const go = new Button(this, {
      x: width / 2,
      y: cy + panelH / 2 - 20,
      label: 'CONTINUE',
      variant: 'primary',
      onClick: () => {
        this.finish();
      },
    });
    // Above the panel (depth 30/31); added to the stage content so it is cleared with it.
    for (const o of [dim, panel, ...parts, go]) o.setDepth(100);
    this.content.add([dim, panel, ...parts, go]);
    this.focusables = [
      {
        setFocused: (on: boolean) => {
          go.setFocused(on);
        },
        activate: () => {
          this.finish();
        },
      },
    ];
  }

  private finish(): void {
    this.scene.start('Results');
  }

  private back(): void {
    // After the report the story is over: go back to the ending, not to a patient.
    this.scene.start(this.rt.inReport() ? 'Results' : 'Clinic');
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
    const step = (d: number): void => {
      if (this.stage === 'snow' || this.focusables.length === 0) return;
      this.focusIndex = (this.focusIndex + d + this.focusables.length) % this.focusables.length;
      this.applyFocus();
    };
    on('keydown-UP', () => {
      step(-1);
    });
    on('keydown-DOWN', () => {
      step(1);
    });
    const activate = (): void => {
      this.focusables[this.stage === 'snow' ? 0 : this.focusIndex]?.activate();
    };
    on('keydown-ENTER', activate);
    on('keydown-SPACE', activate);
    on('keydown-ESC', () => {
      if (this.mode === 'browse') this.back();
    });
  }

  private applyFocus(): void {
    this.focusables.forEach((f, i) => {
      f.setFocused(this.keyboardMode && i === (this.stage === 'snow' ? 0 : this.focusIndex));
    });
  }
}
