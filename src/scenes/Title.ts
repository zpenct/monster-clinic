/**
 * Title scene.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { COLORS, FONT_TITLE, FONT_BODY, SZ, Button, addText } from '../ui/widgets';
import { CursorManager } from '../ui/CursorManager';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';

export class Title extends Phaser.Scene {
  private buttons: Button[] = [];
  private focusIndex = 0;

  constructor() { super({ key: 'Title' }); }

  create(): void {
    const { width, height } = BASE_SIZE;
    useBaseCamera(this);
    CursorManager.set('default');
    this.buttons = [];

    if (this.textures.exists('bg-clinic')) {
      this.add.image(width / 2, height / 2, 'bg-clinic');
      this.add.rectangle(0, 0, width, height, 0x0b0e1a, 0.65).setOrigin(0, 0);
    } else {
      this.add.rectangle(0, 0, width, height, COLORS.ink, 1).setOrigin(0, 0);
    }

    // Title — shadow + main.
    addText(this, width / 2 + 1, 25, 'MONSTER CLINIC', {
      fontFamily: FONT_TITLE, fontSize: SZ.title, color: '#1a1423',
    }).setOrigin(0.5);
    addText(this, width / 2, 24, 'MONSTER CLINIC', {
      fontFamily: FONT_TITLE, fontSize: SZ.title, color: '#ffd23f',
    }).setOrigin(0.5);

    addText(this, width / 2, 40, 'NIGHT SHIFT', {
      fontFamily: FONT_BODY, fontSize: SZ.heading, color: '#e6e1ef', letterSpacing: 2,
    }).setOrigin(0.5);

    const startBtn = new Button(this, {
      x: width / 2, y: 88, label: 'START SHIFT', onClick: () => this.startGame(),
    });
    this.buttons.push(startBtn);

    const settingsBtn = new Button(this, {
      x: width / 2, y: 116, label: 'SETTINGS', onClick: () => { /* TODO */ },
    });
    this.buttons.push(settingsBtn);

    this.setFocus(0);

    addText(this, width / 2, height - 4, 'For entertainment only. Not medical advice.', {
      fontFamily: FONT_BODY, fontSize: SZ.small, color: '#e8e0d0',
    }).setOrigin(0.5, 1);

    this.input.keyboard?.on('keydown-ENTER', () => this.activateFocused());
    this.input.keyboard?.on('keydown-SPACE', () => this.activateFocused());
    this.input.keyboard?.on('keydown-UP',    () => this.moveFocus(-1));
    this.input.keyboard?.on('keydown-DOWN',  () => this.moveFocus(1));
    this.input.keyboard?.on('keydown-TAB',   () => this.moveFocus(1));

    this.input.once('pointerup',     () => { this.sound.unlock(); audioManager.unlock(); });
    this.input.keyboard?.once('keydown', () => { this.sound.unlock(); audioManager.unlock(); });

    audioManager.music('music-night-shift');
  }

  private setFocus(i: number): void {
    this.focusIndex = i;
    this.buttons.forEach((b, j) => b.setFocused(j === i));
  }
  private moveFocus(d: number): void {
    this.setFocus((this.focusIndex + d + this.buttons.length) % this.buttons.length);
  }
  private activateFocused(): void {
    this.buttons[this.focusIndex]?.emit('pointerup');
  }
  private startGame(): void {
    this.sound.unlock();
    audioManager.unlock();
    this.scene.start('Clinic');
  }
}
