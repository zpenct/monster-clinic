/**
 * Reusable UI widgets.
 *
 * Fonts: Nunito (a plain sans-serif) for all in-game text; Orbitron only for the
 * game name on the title screen. Boxes size themselves to the text they hold.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { CursorManager } from './CursorManager';
import { renderScale } from './renderScale';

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

/** Display font — game name on the title screen only. */
export const FONT_TITLE = '"Orbitron", "Arial Black", sans-serif';

/** Plain font for everything else: HUD, headings, dialogs, notes, buttons. */
export const FONT_BODY = '"Nunito", "Segoe UI", Arial, sans-serif';

/** Size constants (base 320×180). Never below 8px (Requirement 13.6). */
export const SZ = {
  title:    '14px',   // game name
  heading:  '9px',    // section headers like "DID YOU KNOW?"
  body:     '8px',    // normal paragraph text, buttons
  small:    '8px',    // disclaimers, sources
  hud:      '9px',    // HUD counters
} as const;

export const MIN_HIT = 24;

// ─── addText ─────────────────────────────────────────────────────────────────

export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, style).setResolution(renderScale());
}

// ─── Panel ───────────────────────────────────────────────────────────────────

export class Panel extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.NineSlice | Phaser.GameObjects.Graphics;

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
      // All four insets are needed: leaving out top/bottom makes a 3-slice
      // whose height is locked to the texture height.
      this.bg = scene.add
        .nineslice(0, 0, texture, undefined, width, height, 8, 8, 8, 8)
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
    this.bg.fillStyle(COLORS.night2, 0.94);
    this.bg.fillRect(-width / 2, -height / 2, width, height);
    this.bg.lineStyle(1, COLORS.night3, 1);
    this.bg.strokeRect(-width / 2, -height / 2, width, height);
  }
}

// ─── Button ──────────────────────────────────────────────────────────────────

export interface ButtonConfig {
  x: number;
  y: number;
  width?: number;
  height?: number;
  label: string;
  fontSize?: string;
  onClick: () => void;
}

export class Button extends Phaser.GameObjects.Container {
  private onClickCb: () => void;
  private bg!: Phaser.GameObjects.Graphics;
  private labelObj: Phaser.GameObjects.Text;
  private focusRing: Phaser.GameObjects.Graphics | undefined;
  private focused = false;
  private bw: number;
  private bh: number;

  constructor(scene: Phaser.Scene, cfg: ButtonConfig) {
    super(scene, cfg.x, cfg.y);
    scene.add.existing(this);
    this.onClickCb = cfg.onClick;

    this.labelObj = addText(scene, 0, 0, cfg.label, {
      fontFamily: FONT_BODY,
      fontSize: cfg.fontSize ?? SZ.body,
      color: '#fff7e8',
      fontStyle: '600',
    }).setOrigin(0.5);
    this.add(this.labelObj);

    const lw = this.labelObj.width;
    const lh = this.labelObj.height;
    this.bw = cfg.width  ?? Math.ceil(lw) + 12;
    this.bh = cfg.height ?? Math.ceil(lh) + 6;

    this.drawBg(false, false);

    const hitW = Math.max(this.bw, MIN_HIT);
    const hitH = Math.max(this.bh, MIN_HIT);
    this.setSize(hitW, hitH);
    // Container hit areas are measured from the top-left corner.
    this.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, hitW, hitH),
      Phaser.Geom.Rectangle.Contains,
    );

    this.on('pointerover',  () => { this.drawBg(false, true);  CursorManager.set('pointer'); });
    this.on('pointerout',   () => { this.drawBg(false, false); CursorManager.set('default'); });
    this.on('pointerdown',  () => { this.drawBg(true, false); audioManager.play('sfx-ui-click'); });
    this.on('pointerup',    () => { this.drawBg(false, true); this.onClickCb(); });
  }

  private drawBg(pressed: boolean, hovered: boolean): void {
    if (!this.bg) { this.bg = this.scene.add.graphics(); this.addAt(this.bg, 0); }
    this.bg.clear();

    const fill = pressed ? COLORS.red : hovered ? COLORS.lilac : COLORS.night3;
    const border = COLORS.lilac;

    this.bg.fillStyle(fill, 1);
    this.bg.fillRect(-this.bw / 2, -this.bh / 2, this.bw, this.bh);
    this.bg.lineStyle(1, border, 1);
    this.bg.strokeRect(-this.bw / 2, -this.bh / 2, this.bw, this.bh);
  }

  setFocused(on: boolean): void {
    this.focused = on;
    this.labelObj.setColor(on ? '#ffd23f' : '#fff7e8');
    if (on) {
      if (!this.focusRing) { this.focusRing = this.scene.add.graphics(); this.add(this.focusRing); }
      this.focusRing.clear();
      this.focusRing.lineStyle(1, COLORS.yellow, 1);
      this.focusRing.strokeRect(-this.bw / 2 - 2, -this.bh / 2 - 2, this.bw + 4, this.bh + 4);
    } else {
      this.focusRing?.clear();
    }
  }

  get isFocused(): boolean { return this.focused; }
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
      callback: () => this.tick(),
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

// ─── ToolTray ────────────────────────────────────────────────────────────────

export type TrayTool = 'xray' | 'stethoscope' | 'thermometer' | 'microscope';

export class ToolTray extends Phaser.GameObjects.Container {
  private slots: Map<TrayTool, Phaser.GameObjects.Container> = new Map();
  private selected: TrayTool | null = null;
  private selectHandler: (tool: TrayTool) => void;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    onSelect: (tool: TrayTool) => void,
    tools: TrayTool[] = ['xray', 'stethoscope', 'thermometer', 'microscope'],
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    this.selectHandler = onSelect;

    tools.forEach((tool, i) => {
      const slot = this.createSlot(tool, (i - (tools.length - 1) / 2) * 30);
      this.slots.set(tool, slot);
      this.add(slot);
    });
  }

  private createSlot(tool: TrayTool, x: number): Phaser.GameObjects.Container {
    const scene = this.scene;
    const slot = new Phaser.GameObjects.Container(scene, x, 0);

    if (scene.textures.exists(`tool-${tool}`)) {
      slot.add(scene.add.image(0, 0, `tool-${tool}`).setOrigin(0.5));
    } else {
      const box = scene.add.graphics();
      box.fillStyle(COLORS.night2, 1);
      box.fillRect(-10, -10, 20, 20);
      box.lineStyle(1, COLORS.night3, 1);
      box.strokeRect(-10, -10, 20, 20);
      slot.add(box);
      slot.add(
        addText(scene, 0, 0, tool.slice(0, 2).toUpperCase(), {
          fontFamily: FONT_BODY, fontSize: SZ.body, color: '#e8e0d0',
        }).setOrigin(0.5),
      );
    }

    const zone = scene.add.zone(0, 0, MIN_HIT, MIN_HIT).setOrigin(0.5).setInteractive();
    slot.add(zone);
    zone.on('pointerover', () => CursorManager.set('pointer'));
    zone.on('pointerout',  () => CursorManager.set('default'));
    zone.on('pointerdown', () => this.select(tool));
    return slot;
  }

  select(tool: TrayTool): void {
    if (this.selected === tool) return;
    this.selected = tool;
    audioManager.play('sfx-tool-select');
    for (const [t, slot] of this.slots) {
      slot.setScale(t === tool ? 1.2 : 1);
    }
    this.selectHandler(tool);
  }

  markUsed(tool: TrayTool): void {
    this.slots.get(tool)?.setAlpha(0.5);
  }

  get currentSelection(): TrayTool | null { return this.selected; }
}

// ─── Chart button factory ─────────────────────────────────────────────────────

export function createChartButton(scene: Phaser.Scene, x: number, y: number, onClick: () => void): Button {
  return new Button(scene, { x, y, label: 'CHART', onClick });
}
