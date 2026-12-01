/**
 * TabBar: the bottom tab row (TALK / EXAMINE / EVIDENCE · n / TOWN MAP).
 *
 * Tabs are 20 px tall and sit on the bottom edge; the hit area is stretched
 * upwards to 24 px (tech.md: hit areas at least 24x24).
 */
import Phaser from 'phaser';
import { CursorManager } from './CursorManager';
import { CSS } from './layout';
import { FONT_TITLE, MIN_HIT, addNine, addText } from './widgets';
import { audioManager } from '../audio/AudioManager';
import { reduceMotion } from './motion';

export interface TabDef {
  id: string;
  label: string;
  /** Optional counter shown as "LABEL · n". */
  badge?: number;
}

interface TabItem {
  def: TabDef;
  root: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.NineSlice;
  text: Phaser.GameObjects.Text;
  width: number;
}

const TAB_H = 20;
/** Container origin, measured from the top of the tab: centre of the 24 px hit box. */
const ROOT_Y = TAB_H - MIN_HIT / 2;
const PAD_X = 16;
const GAP = 5;

export class TabBar extends Phaser.GameObjects.Container {
  private items: TabItem[] = [];
  private activeId: string;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    tabs: TabDef[],
    active: string,
    private readonly onChange: (id: string) => void,
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    this.activeId = active;

    let cursor = 0;
    for (const def of tabs) {
      const text = addText(scene, 0, 0, this.labelFor(def), {
        fontFamily: FONT_TITLE,
        fontSize: '8px',
        color: CSS.mist,
      })
        .setLetterSpacing(1)
        .setOrigin(0.5, 0.5);
      const width = Math.ceil(text.width) + PAD_X * 2;
      // The container is centred on a 24 px high hit box whose bottom edge is the
      // tab's bottom edge, so the hit area extends above the 20 px tab.
      const bg = addNine(scene, 'ui-tab', -width / 2, -ROOT_Y, width, TAB_H);
      const root = scene.add.container(cursor + width / 2, ROOT_Y, [bg, text]);
      text.setPosition(0, TAB_H - ROOT_Y - TAB_H / 2 + 1);
      root.setSize(width, MIN_HIT);
      root.setInteractive(
        new Phaser.Geom.Rectangle(0, 0, width, MIN_HIT),
        (rect: Phaser.Geom.Rectangle, x: number, y: number): boolean => Phaser.Geom.Rectangle.Contains(rect, x, y),
      );
      root.on('pointerover', () => {
        CursorManager.set('pointer');
      });
      root.on('pointerout', () => {
        CursorManager.set('default');
      });
      root.on('pointerup', () => {
        this.select(def.id);
      });
      this.add(root);
      this.items.push({ def: { ...def }, root, bg, text, width });
      cursor += width + GAP;
    }
    this.refresh();
  }

  private labelFor(def: TabDef): string {
    return def.badge === undefined ? def.label : `${def.label} · ${String(def.badge)}`;
  }

  private refresh(): void {
    for (const it of this.items) {
      const on = it.def.id === this.activeId;
      it.bg.setTexture(on ? 'ui-tab-active' : 'ui-tab');
      it.text.setColor(on ? CSS.yellow : CSS.mist);
      it.bg.setSize(it.width, on ? TAB_H + 3 : TAB_H);
      it.bg.y = on ? -ROOT_Y - 3 : -ROOT_Y;
    }
  }

  /** Switch tab (also fires onChange). */
  select(id: string): void {
    if (id === this.activeId) return;
    this.activeId = id;
    audioManager.play('sfx-ui-click');
    this.refresh();
    this.onChange(id);
  }

  /** Move to the next (+1) or previous (-1) tab. */
  cycle(dir: 1 | -1): void {
    const i = this.items.findIndex((it) => it.def.id === this.activeId);
    const next = this.items[(i + dir + this.items.length) % this.items.length];
    if (next) this.select(next.def.id);
  }

  get activeTab(): string {
    return this.activeId;
  }

  /** Update the counter on a tab and give it a small stepped pop. */
  setBadge(id: string, value: number, pop = false): void {
    const it = this.items.find((t) => t.def.id === id);
    if (!it) return;
    it.def.badge = value;
    it.text.setText(this.labelFor(it.def));
    if (pop && !reduceMotion()) {
      const steps = [0.8, 1.15, 1];
      steps.forEach((s, i) => {
        this.scene.time.delayedCall(i * 70, () => {
          it.text.setScale(s);
        });
      });
    }
  }
}
