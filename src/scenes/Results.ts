/**
 * Results scene.
 */
import Phaser from 'phaser';
import { COLORS, FONT_BODY, SZ, Button, addText } from '../ui/widgets';
import { CursorManager } from '../ui/CursorManager';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';

export class Results extends Phaser.Scene {
  constructor() { super({ key: 'Results' }); }

  create(): void {
    const { width, height } = BASE_SIZE;
    useBaseCamera(this);
    CursorManager.set('default');

    if (this.textures.exists('bg-clinic')) {
      this.add.image(width / 2, height / 2, 'bg-clinic');
      this.add.rectangle(0, 0, width, height, 0x0b0e1a, 0.75).setOrigin(0, 0);
    } else {
      this.add.rectangle(0, 0, width, height, COLORS.ink, 1).setOrigin(0, 0);
    }

    addText(this, width / 2, 32, 'SHIFT OVER', {
      fontFamily: FONT_BODY, fontSize: SZ.title, fontStyle: '600',
      color: '#ffd23f', stroke: '#1a1423', strokeThickness: 2,
    }).setOrigin(0.5);

    addText(this, width / 2, 58, 'Full results coming in Task 8.5', {
      fontFamily: FONT_BODY, fontSize: SZ.body, color: '#c8d4e0',
    }).setOrigin(0.5);

    new Button(this, {
      x: width / 2, y: 90, label: 'PLAY AGAIN',
      onClick: () => { this.scene.start('Clinic'); },
    });
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Clinic'));

    addText(this, width / 2, height - 4, 'For entertainment only. Not medical advice.', {
      fontFamily: FONT_BODY, fontSize: SZ.small, color: '#e8e0d0',
    }).setOrigin(0.5, 1);
  }
}
