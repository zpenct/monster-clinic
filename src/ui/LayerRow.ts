/**
 * LayerRow: one switch in the Town Map panel (storyboard page3):
 * a colour swatch or pin icon, a label, and ON / OFF on the right.
 * The whole row is the hit area (at least 24 px high).
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { CursorManager } from './CursorManager';
import { CSS, PAL } from './layout';
import { FONT_BODY, FONT_TITLE, MIN_HIT, addNine, addText } from './widgets';

export class LayerRow extends Phaser.GameObjects.Container {
  private readonly stateText: Phaser.GameObjects.Text;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly rw: number;
  private readonly rh: number;
  private isOn: boolean;

  /**
   * `x`, `y` are the top-left corner. `icon` is a texture key for a pin, or null
   * for a plain lilac square (the fog layer).
   */
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    icon: string | null,
    initial: boolean,
    private readonly onToggle: (on: boolean) => void,
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    this.rw = w;
    this.rh = h;
    this.isOn = initial;

    this.add(addNine(scene, 'ui-panel-dark', 0, 0, w, h, 4));
    if (icon) {
      this.add(scene.add.image(15, h / 2, icon).setOrigin(0.5, 0.5));
    } else {
      const g = scene.add.graphics();
      g.fillStyle(PAL.ink, 1);
      g.fillRect(9, h / 2 - 6, 12, 12);
      g.fillStyle(PAL.lilac, 1);
      g.fillRect(10, h / 2 - 5, 10, 10);
      this.add(g);
    }
    this.add(addText(scene, 30, h / 2, label, { fontFamily: FONT_BODY, fontSize: '10px', color: CSS.cream }).setOrigin(0, 0.5));
    this.stateText = addText(scene, w - 8, h / 2, '', { fontFamily: FONT_TITLE, fontSize: '8px', color: CSS.green })
      .setLetterSpacing(1)
      .setOrigin(1, 0.5);
    this.add(this.stateText);
    this.ring = scene.add.graphics();
    this.add(this.ring);
    this.render();

    const hitH = Math.max(h, MIN_HIT);
    this.setSize(w, hitH);
    this.setInteractive(
      new Phaser.Geom.Rectangle(0, (h - hitH) / 2, w, hitH),
      (rect: Phaser.Geom.Rectangle, px: number, py: number): boolean => Phaser.Geom.Rectangle.Contains(rect, px, py),
    );
    this.on('pointerover', () => {
      CursorManager.set('pointer');
    });
    this.on('pointerout', () => {
      CursorManager.set('default');
    });
    this.on('pointerup', () => {
      this.toggle();
    });
  }

  toggle(): void {
    this.isOn = !this.isOn;
    audioManager.play('sfx-ui-click');
    this.render();
    this.onToggle(this.isOn);
  }

  setFocused(focused: boolean): void {
    this.ring.clear();
    if (!focused) return;
    this.ring.lineStyle(2, PAL.yellow, 1);
    this.ring.strokeRect(-1, -1, this.rw + 2, this.rh + 2);
  }

  private render(): void {
    this.stateText.setText(this.isOn ? 'ON' : 'OFF');
    this.stateText.setColor(this.isOn ? CSS.green : CSS.mist);
  }
}
