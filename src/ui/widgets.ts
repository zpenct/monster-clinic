/**
 * Reusable UI widgets.
 *
 * Fonts (OFL, self-hosted): Silkscreen for caps headings and labels, Pixelify Sans
 * for body text. Boxes size themselves to the text they hold.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { CursorManager } from './CursorManager';
import { renderScale } from './renderScale';
import { reduceMotion } from './motion';

// ─── Palette ─────────────────────────────────────────────────────────────────

export const COLORS = {
  ink:    0x1a1423,
  night0: 0x16213e,
  night1: 0x2b2140,
  night2: 0x3d2f5c,
  night3: 0x574a7d,
  lilac:  0x8f7fc0,
  paper:  0xe8e0d0,
  white:  0xfff7e8,
  yellow: 0xffd23f,
  red:    0xe0435b,
  green:  0xb8dc6e,
  grey:   0x6a7a8a,
} as const;

// ─── Fonts ───────────────────────────────────────────────────────────────────

/** Caps font for headings, tabs and labels (Silkscreen). Display font — game name on the title screen only. */
export const FONT_TITLE = '"Silkscreen", "Courier New", monospace';

/** Body font for dialogue, notes and card text (Pixelify Sans). */
export const FONT_BODY = '"Pixelify Sans", "Courier New", monospace';

/** Size constants (base 640×360). Never below 8px (Requirement 13.6). */
export const SZ = {
  title:    '16px',   // game name (Silkscreen)
  heading:  '8px',    // caps labels, tabs, buttons (Silkscreen)
  body:     '10px',   // dialogue, notes, card text (Pixelify Sans)
  small:    '10px',   // hints, disclaimers, sources
  hud:      '8px',    // HUD counters (Silkscreen)
} as const;

export const MIN_HIT = 24;

/** CSS colour strings for Text styles. */
const COLORS_CSS = { cream: '#fff7e8', yellow: '#ffd23f', mist: '#b9b0cf' } as const;

// ─── addText ─────────────────────────────────────────────────────────────────

export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, text, style).setResolution(renderScale());
  // Pixelify Sans draws the "fi" ligature as a glyph that reads like "A" ("film" -> "Alm").
  // Browsers skip ligatures when letter spacing is not zero, so use a tiny spacing.
  if (style.fontFamily === FONT_BODY && style.letterSpacing === undefined) t.setLetterSpacing(0.01);
  return t;
}

// ─── Nine-slice helper ───────────────────────────────────────────────────────

/** Nine-slice box with its origin at the top-left corner. */
export function addNine(
  scene: Phaser.Scene,
  key: string,
  x: number,
  y: number,
  width: number,
  height: number,
  inset = 6,
): Phaser.GameObjects.NineSlice {
  return scene.add.nineslice(x, y, key, undefined, width, height, inset, inset, inset, inset).setOrigin(0, 0);
}

// ─── Panel ───────────────────────────────────────────────────────────────────

export class Panel extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.NineSlice | Phaser.GameObjects.Graphics;

  /** Centre-origin panel. `texture` is 'ui-panel' (inset 6) or 'ui-panel-dark' (inset 4). */
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    texture = 'ui-panel',
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    if (scene.textures.exists(texture)) {
      const inset = texture === 'ui-panel-dark' ? 4 : 6;
      this.bg = scene.add
        .nineslice(0, 0, texture, undefined, width, height, inset, inset, inset, inset)
        .setOrigin(0.5);
    } else {
      this.bg = scene.add.graphics();
    }
    this.add(this.bg);
    this.resize(width, height);
  }

  /** Resize around the panel centre. */
  resize(width: number, height: number): void {
    if (this.bg instanceof Phaser.GameObjects.NineSlice) {
      this.bg.setSize(width, height);
      return;
    }
    this.bg.clear();
    this.bg.fillStyle(COLORS.night1, 1);
    this.bg.fillRect(-width / 2, -height / 2, width, height);
    this.bg.lineStyle(2, COLORS.night3, 1);
    this.bg.strokeRect(-width / 2, -height / 2, width, height);
  }
}

// ─── Button ──────────────────────────────────────────────────────────────────

export interface ButtonConfig {
  /** Centre of the button. */
  x: number;
  y: number;
  width?: number;
  height?: number;
  label: string;
  fontSize?: string;
  onClick: () => void;
  /** Text alignment inside the button. Default 'center'. */
  align?: 'center' | 'left';
  /** 'primary' is the red call-to-action look (DIAGNOSE). */
  variant?: 'normal' | 'primary';
  /** 'caps' = Silkscreen (default), 'body' = Pixelify Sans. */
  font?: 'caps' | 'body';
}

type ButtonState = 'normal' | 'hover' | 'pressed';

export class Button extends Phaser.GameObjects.Container {
  private onClickCb: () => void;
  private inner: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.NineSlice | Phaser.GameObjects.Graphics;
  private labelObj: Phaser.GameObjects.Text;
  private focusRing: Phaser.GameObjects.Graphics | undefined;
  private focused = false;
  private enabled = true;
  private labelColor: string = COLORS_CSS.cream;
  private readonly bw: number;
  private readonly bh: number;
  private readonly align: 'center' | 'left';
  private readonly variant: 'normal' | 'primary';

  constructor(scene: Phaser.Scene, cfg: ButtonConfig) {
    super(scene, cfg.x, cfg.y);
    scene.add.existing(this);
    this.onClickCb = cfg.onClick;
    this.align = cfg.align ?? 'center';
    this.variant = cfg.variant ?? 'normal';
    const caps = cfg.font !== 'body';

    this.labelObj = addText(scene, 0, 0, cfg.label, {
      fontFamily: caps ? FONT_TITLE : FONT_BODY,
      fontSize: cfg.fontSize ?? (caps ? SZ.heading : SZ.body),
      color: this.labelColor,
    });
    if (caps) this.labelObj.setLetterSpacing(1);

    this.bw = cfg.width ?? Math.ceil(this.labelObj.width) + 20;
    this.bh = cfg.height ?? Math.max(20, Math.ceil(this.labelObj.height) + 10);

    this.inner = scene.add.container(0, 0);
    this.add(this.inner);
    if (scene.textures.exists('ui-button')) {
      this.bg = addNine(scene, 'ui-button', -this.bw / 2, -this.bh / 2, this.bw, this.bh);
    } else {
      this.bg = scene.add.graphics();
    }
    this.inner.add(this.bg);

    if (this.align === 'left') this.labelObj.setOrigin(0, 0.5).setPosition(-this.bw / 2 + 12, -1);
    else this.labelObj.setOrigin(0.5, 0.5).setPosition(0, -1);
    this.inner.add(this.labelObj);

    this.render('normal');

    const hitW = Math.max(this.bw, MIN_HIT);
    const hitH = Math.max(this.bh, MIN_HIT);
    this.setSize(hitW, hitH);
    // Container hit areas are measured from the top-left corner.
    this.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, hitW, hitH),
      (rect: Phaser.Geom.Rectangle, x: number, y: number): boolean => Phaser.Geom.Rectangle.Contains(rect, x, y),
    );
    this.on('pointerover', () => {
      CursorManager.set(this.enabled ? 'pointer' : 'not-allowed');
      if (this.enabled) this.render('hover');
    });
    this.on('pointerout', () => {
      CursorManager.set('default');
      this.render('normal');
    });
    this.on('pointerdown', () => {
      if (!this.enabled) return;
      this.render('pressed');
      audioManager.play('sfx-ui-click');
    });
    this.on('pointerup', () => {
      if (!this.enabled) return;
      this.render('hover');
      this.onClickCb();
    });
  }

  private textureFor(state: ButtonState): string {
    if (this.variant === 'primary') return state === 'pressed' ? 'ui-button-primary-pressed' : 'ui-button-primary';
    if (state === 'pressed') return 'ui-button-pressed';
    return state === 'hover' ? 'ui-button-hover' : 'ui-button';
  }

  private render(state: ButtonState): void {
    const moving = !reduceMotion();
    if (this.bg instanceof Phaser.GameObjects.NineSlice) {
      this.bg.setTexture(this.textureFor(state));
    } else {
      this.bg.clear();
      const fill = state === 'pressed' ? COLORS.red : state === 'hover' ? COLORS.lilac : COLORS.night2;
      this.bg.fillStyle(fill, 1);
      this.bg.fillRect(-this.bw / 2, -this.bh / 2, this.bw, this.bh);
      this.bg.lineStyle(2, COLORS.ink, 1);
      this.bg.strokeRect(-this.bw / 2, -this.bh / 2, this.bw, this.bh);
    }
    // Stepped nudge: lift on hover, push down on press.
    let dx = 0;
    let dy = 0;
    if (moving && state === 'hover') {
      if (this.align === 'left') dx = 3;
      else dy = -2;
    }
    if (moving && state === 'pressed') dy = this.bh >= 24 ? 3 : 2;
    this.inner.setPosition(dx, dy);
  }

  setFocused(on: boolean): void {
    this.focused = on;
    this.labelObj.setColor(on && this.enabled ? COLORS_CSS.yellow : this.labelColor);
    if (on) {
      if (!this.focusRing) {
        this.focusRing = this.scene.add.graphics();
        this.add(this.focusRing);
      }
      this.focusRing.clear();
      this.focusRing.lineStyle(2, COLORS.yellow, 1);
      this.focusRing.strokeRect(-this.bw / 2 - 2, -this.bh / 2 - 2, this.bw + 4, this.bh + 4);
    } else {
      this.focusRing?.clear();
    }
  }
  get isFocused(): boolean {
    return this.focused;
  }

  /** Disabled buttons ignore clicks and look dimmed. */
  setEnabled(on: boolean): this {
    this.enabled = on;
    this.setAlpha(on ? 1 : 0.55);
    return this;
  }
  get isEnabled(): boolean {
    return this.enabled;
  }

  setLabel(text: string): this {
    this.labelObj.setText(text);
    return this;
  }

  /** Resting label colour (for example a dimmer colour once a question is used). */
  setLabelColor(css: string): this {
    this.labelColor = css;
    this.labelObj.setColor(this.focused && this.enabled ? COLORS_CSS.yellow : css);
    return this;
  }
}
// ─── Dialog ──────────────────────────────────────────────────────────────────

export interface DialogConfig {
  /** Horizontal centre. */
  x: number;
  /** Bottom edge; the box grows upwards to fit its text. */
  bottom: number;
  maxWidth: number;
  name?: string;
  text: string;
  charsPerSecond?: number;
  onComplete?: () => void;
}

/**
 * Typewriter dialog box, sized to the full text before typing starts.
 */
export class Dialog extends Phaser.GameObjects.Container {
  private panel: Panel;
  private nameText: Phaser.GameObjects.Text | undefined;
  private bodyText: Phaser.GameObjects.Text;
  private fullText: string;
  private revealed = 0;
  private charsPerSecond: number;
  private timerEvent: Phaser.Time.TimerEvent;
  private completeCallback: (() => void) | undefined;
  private done = false;

  private static readonly PAD_X = 8;
  private static readonly PAD_Y = 5;
  private static readonly NAME_GAP = 1;

  constructor(scene: Phaser.Scene, cfg: DialogConfig) {
    super(scene, cfg.x, cfg.bottom);
    scene.add.existing(this);

    this.charsPerSecond = cfg.charsPerSecond ?? 30;
    this.completeCallback = cfg.onComplete;

    if (cfg.name) {
      this.nameText = addText(scene, 0, 0, cfg.name, {
        fontFamily: FONT_BODY, fontSize: SZ.body, color: '#ffd23f', fontStyle: '600',
      }).setOrigin(0, 0);
    }

    this.bodyText = addText(scene, 0, 0, '', {
      fontFamily: FONT_BODY,
      fontSize: SZ.body,
      color: '#e8e0d0',
      wordWrap: { width: cfg.maxWidth - Dialog.PAD_X * 2 },
      lineSpacing: 1,
    }).setOrigin(0, 0);

    // Wrap once up front so words do not jump lines while being typed.
    this.fullText = this.bodyText.getWrappedText(cfg.text).map((l) => l.trimEnd()).join('\n');
    this.bodyText.setText(this.fullText);

    const nameHeight = this.nameText ? this.nameText.height + Dialog.NAME_GAP : 0;
    const textWidth = Math.max(this.bodyText.width, this.nameText?.width ?? 0);
    const width = Math.ceil(textWidth) + Dialog.PAD_X * 2;
    const height = Math.ceil(nameHeight + this.bodyText.height) + Dialog.PAD_Y * 2;
    this.bodyText.setText('');

    const left = -width / 2 + Dialog.PAD_X;
    const top  = -height / 2 + Dialog.PAD_Y;

    this.y = cfg.bottom - height / 2;
    this.panel = new Panel(scene, 0, 0, width, height);
    this.add(this.panel);
    if (this.nameText) this.add(this.nameText.setPosition(left, top));
    this.add(this.bodyText.setPosition(left, top + nameHeight));

    this.timerEvent = scene.time.addEvent({
      delay: 1000 / this.charsPerSecond,
      loop: true,
      callback: () => {
        this.tick();
      },
    });
  }

  private tick(): void {
    if (this.done) return;
    if (this.revealed >= this.fullText.length) { this.finish(); return; }
    this.revealed++;
    this.bodyText.setText(this.fullText.slice(0, this.revealed));
    if (this.revealed < this.fullText.length) audioManager.play('sfx-dialog-blip');
  }

  skip(): void {
    if (this.done) return;
    this.revealed = this.fullText.length;
    this.bodyText.setText(this.fullText);
    this.finish();
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.timerEvent.remove();
    this.completeCallback?.();
  }

  get isDone(): boolean { return this.done; }

  override destroy(fromScene?: boolean): void {
    this.timerEvent.remove();
    super.destroy(fromScene);
  }
}
