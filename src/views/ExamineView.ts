/**
 * ExamineView: the EXAMINE tab of the Clinic scene.
 *
 * Tray state: four tool cards and the findings gathered so far.
 * Tool state: one tool fills the panel; two message lines and a BACK / action
 * row sit underneath. The patient stays on the left of the scene.
 *
 * Rules live in core/runtime (useTool: clue once, 10 minutes once). This view
 * only renders and forwards input.
 */
import Phaser from 'phaser';
import type { Runtime } from '../core/runtime';
import type { ToolId } from '../core/types';
import { MicroscopeTool } from '../tools/MicroscopeTool';
import { StethoscopeTool } from '../tools/StethoscopeTool';
import { ThermometerTool } from '../tools/ThermometerTool';
import type { ToolContext, ToolPanel } from '../tools/ToolPanel';
import { XRayTool } from '../tools/XRayTool';
import { ToolCard } from '../ui/ToolCard';
import { CSS, EXAMINE } from '../ui/layout';
import { Button, FONT_BODY, FONT_TITLE, addText } from '../ui/widgets';

export interface ExamineHooks {
  /** A tool recorded a new clue (clock and clue counter changed). */
  onUsed: () => void;
}

const TOOLS: readonly { id: ToolId; label: string }[] = [
  { id: 'xray', label: 'X-RAY' },
  { id: 'stethoscope', label: 'HEART' },
  { id: 'thermometer', label: 'TEMP' },
  { id: 'microscope', label: 'BLOOD' },
];

export class ExamineView {
  readonly root: Phaser.GameObjects.Container;

  private readonly tray: Phaser.GameObjects.Container;
  private readonly cards: ToolCard[] = [];
  private readonly usedText: Phaser.GameObjects.Text;
  private readonly findingTexts: Phaser.GameObjects.Text[] = [];
  private readonly footer: Phaser.GameObjects.Text;

  private readonly toolLayer: Phaser.GameObjects.Container;
  private readonly line1: Phaser.GameObjects.Text;
  private readonly line2: Phaser.GameObjects.Text;
  private backButton: Button | undefined;
  private actionButton: Button | undefined;
  private actionHandler: (() => void) | undefined;

  private tool: ToolPanel | undefined;
  private focusIndex = 0;
  /** The focus ring only shows once the keyboard is used. */
  private keyboardMode = false;
  private readonly keyHandlers: [string, () => void][] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly rt: Runtime,
    private readonly hooks: ExamineHooks,
  ) {
    this.root = scene.add.container(0, 0);
    this.tray = scene.add.container(0, 0);
    this.toolLayer = scene.add.container(0, 0).setVisible(false);
    this.root.add([this.tray, this.toolLayer]);

    // ── Tray ────────────────────────────────────────────────────────────────
    this.tray.add(
      addText(scene, EXAMINE.left, EXAMINE.headerY, 'EXAMINE', {
        fontFamily: FONT_TITLE,
        fontSize: '8px',
        color: CSS.yellow,
      })
        .setLetterSpacing(1)
        .setOrigin(0, 0.5),
    );
    this.usedText = addText(scene, EXAMINE.right - 3, EXAMINE.headerY, '', {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.mist,
    })
      .setLetterSpacing(1)
      .setOrigin(1, 0.5);
    this.tray.add(this.usedText);

    const c = EXAMINE.card;
    TOOLS.forEach((t, i) => {
      const card = new ToolCard(scene, EXAMINE.left + i * (c.w + c.gap), c.y, t.id, t.label, () => {
        this.open(i);
      });
      this.cards.push(card);
      this.tray.add(card);
    });

    const f = EXAMINE.findings;
    this.tray.add(
      addText(scene, EXAMINE.left, f.headerY, 'FINDINGS', {
        fontFamily: FONT_TITLE,
        fontSize: '8px',
        color: CSS.mist,
      })
        .setLetterSpacing(1)
        .setOrigin(0, 0.5),
    );
    for (let i = 0; i < f.max; i++) {
      const t = addText(scene, EXAMINE.left, f.firstY + i * f.lineH, '', {
        fontFamily: FONT_BODY,
        fontSize: '10px',
        color: CSS.cream,
      }).setOrigin(0, 0.5);
      this.findingTexts.push(t);
      this.tray.add(t);
    }
    this.footer = addText(scene, EXAMINE.left, EXAMINE.footerY, 'Each new tool costs 10 minutes.', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.mist,
    }).setOrigin(0, 0.5);
    this.tray.add(this.footer);

    // ── Tool state: message lines (the stage and buttons are made per tool) ─
    this.line1 = addText(scene, EXAMINE.left, EXAMINE.line1Y, '', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.cream,
    }).setOrigin(0, 0.5);
    this.line2 = addText(scene, EXAMINE.left, EXAMINE.line2Y, '', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.yellow,
    }).setOrigin(0, 0.5);
    this.toolLayer.add([this.line1, this.line2]);

    this.bindKeys();
    this.refreshTray();
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.destroy();
    });
  }

  // ── Tray ───────────────────────────────────────────────────────────────────

  private refreshTray(): void {
    const used = this.rt.session().usedTools();
    this.cards.forEach((card, i) => {
      card.setUsed(used.includes(card.tool));
      card.setFocused(this.keyboardMode && i === this.focusIndex);
    });
    this.usedText.setText(`USED ${String(used.length)}/${String(TOOLS.length)}`);

    const clues = this.rt.toolClues();
    this.findingTexts.forEach((t, i) => {
      const clue = clues[i];
      if (clue) t.setText(`· ${clue.text}`).setColor(CSS.cream);
      else t.setText(i === 0 && clues.length === 0 ? 'Nothing yet. Pick a tool.' : '').setColor(CSS.mist);
    });
  }

  // ── Tool state ─────────────────────────────────────────────────────────────

  private open(index: number): void {
    const def = TOOLS[index];
    if (!def || this.tool) return;
    this.focusIndex = index;
    this.tray.setVisible(false);
    this.toolLayer.setVisible(true);
    this.say('', undefined);

    this.backButton = new Button(this.scene, {
      x: 0,
      y: EXAMINE.actionY,
      label: 'BACK',
      onClick: () => {
        this.close();
      },
    });
    this.backButton.setPosition(EXAMINE.left + this.backButton.width / 2, EXAMINE.actionY);
    this.toolLayer.add(this.backButton);

    this.tool = this.build(def.id);
    this.toolLayer.add(this.tool.root);
    // Keep the message lines above the stage.
    this.toolLayer.bringToTop(this.line1);
    this.toolLayer.bringToTop(this.line2);
  }

  private close(): void {
    this.tool?.destroy();
    this.tool = undefined;
    this.setAction(null);
    this.backButton?.destroy();
    this.backButton = undefined;
    this.toolLayer.setVisible(false);
    this.tray.setVisible(true);
    this.refreshTray();
  }

  private build(id: ToolId): ToolPanel {
    const findings = this.rt.currentCase().findings;
    const alreadyUsed = this.rt.session().usedTools().includes(id);
    const base = <T extends ToolId>(tool: T): ToolContext<T> => ({
      scene: this.scene,
      finding: findings[tool],
      alreadyUsed,
      say: (a, b) => {
        this.say(a, b);
      },
      commit: () => {
        const { finding, firstUse } = this.rt.useTool(tool);
        this.say(finding.caption, firstUse ? `+ CLUE · ${finding.clue.text}` : 'Already in your notes.');
        if (firstUse) this.hooks.onUsed();
        return firstUse;
      },
      setAction: (label, handler) => {
        this.setAction(label, handler);
      },
    });
    switch (id) {
      case 'xray':
        return new XRayTool(base('xray'));
      case 'stethoscope':
        return new StethoscopeTool(base('stethoscope'));
      case 'thermometer':
        return new ThermometerTool(base('thermometer'));
      case 'microscope':
        return new MicroscopeTool(base('microscope'));
    }
  }

  private say(line1: string, line2: string | undefined): void {
    this.line1.setText(line1);
    this.line2.setText(line2 ?? '');
  }

  private setAction(label: string | null, handler?: () => void): void {
    this.actionButton?.destroy();
    this.actionButton = undefined;
    this.actionHandler = undefined;
    if (label === null || !handler) return;
    const btn = new Button(this.scene, { x: 0, y: EXAMINE.actionY, label, variant: 'primary', onClick: handler });
    btn.setPosition(EXAMINE.right - btn.width / 2, EXAMINE.actionY);
    this.toolLayer.add(btn);
    this.actionButton = btn;
    this.actionHandler = handler;
  }

  // ── Keyboard ───────────────────────────────────────────────────────────────

  /** True while a tool uses the arrow keys itself (the Clinic must not switch tabs). */
  capturesArrows(): boolean {
    return this.root.visible && (this.tool?.capturesArrows ?? false);
  }

  private bindKeys(): void {
    const kb = this.scene.input.keyboard;
    if (!kb) return;
    const on = (key: string, fn: () => void): void => {
      const handler = (): void => {
        if (!this.root.visible) return;
        fn();
      };
      kb.on(key, handler);
      this.keyHandlers.push([key, handler]);
    };
    const arrow = (dx: number, dy: number): void => {
      if (this.tool) {
        if (this.tool.capturesArrows) this.tool.onArrow(dx, dy);
      } else if (dy !== 0) {
        this.keyboardMode = true;
        this.focusIndex = (this.focusIndex + dy + this.cards.length) % this.cards.length;
        this.refreshTray();
      }
    };
    on('keydown-UP', () => {
      arrow(0, -1);
    });
    on('keydown-DOWN', () => {
      arrow(0, 1);
    });
    on('keydown-LEFT', () => {
      arrow(-1, 0);
    });
    on('keydown-RIGHT', () => {
      arrow(1, 0);
    });
    const activate = (): void => {
      if (this.tool) {
        this.actionHandler?.();
      } else {
        this.keyboardMode = true;
        this.open(this.focusIndex);
      }
    };
    on('keydown-ENTER', activate);
    on('keydown-SPACE', activate);
    const back = (): void => {
      if (this.tool) this.close();
    };
    on('keydown-ESC', back);
    on('keydown-BACKSPACE', back);
    ['ONE', 'TWO', 'THREE', 'FOUR'].forEach((k, i) => {
      on(`keydown-${k}`, () => {
        if (!this.tool) this.open(i);
      });
    });
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  update(deltaMs: number): void {
    if (this.root.visible) this.tool?.update(deltaMs);
  }

  show(): void {
    this.root.setVisible(true);
    if (!this.tool) this.refreshTray();
  }

  hide(): void {
    this.root.setVisible(false);
  }

  destroy(): void {
    const kb = this.scene.input.keyboard;
    for (const [key, fn] of this.keyHandlers) kb?.off(key, fn);
    this.keyHandlers.length = 0;
  }
}
