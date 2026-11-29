import Phaser from 'phaser';

/**
 * Title scene: game name, Start, Settings, disclaimer.
 * First input unlocks WebAudio (Requirement 1.1, 1.2, 10.4).
 */
export class Title extends Phaser.Scene {
  constructor() {
    super({ key: 'Title' });
  }

  create(): void {
    const { width, height } = this.scale;

    // Background fill (placeholder until bg-clinic art is generated in Task 4)
    this.add.rectangle(0, 0, width, height, 0x0b0e1a).setOrigin(0, 0);

    // Title
    this.add
      .text(width / 2, 48, 'MONSTER CLINIC', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#e8c94b',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 64, 'NIGHT SHIFT', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#c8d4e0',
      })
      .setOrigin(0.5);

    // Start button
    const startBtn = this.add
      .text(width / 2, 100, '[ START ]', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#ffffff',
        backgroundColor: '#3a2a4a',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    startBtn.on('pointerover', () => startBtn.setColor('#e8c94b'));
    startBtn.on('pointerout', () => startBtn.setColor('#ffffff'));
    startBtn.on('pointerup', () => this.startGame());

    // Settings button (overlay wired in Task 10)
    const settingsBtn = this.add
      .text(width / 2, 118, '[ SETTINGS ]', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#c8d4e0',
        backgroundColor: '#2a2d3e',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    settingsBtn.on('pointerover', () => settingsBtn.setColor('#e8c94b'));
    settingsBtn.on('pointerout', () => settingsBtn.setColor('#c8d4e0'));
    settingsBtn.on('pointerup', () => {
      // TODO(Task 10): launch Settings overlay
    });

    // Disclaimer (Requirement 10.4)
    this.add
      .text(
        width / 2,
        height - 8,
        'For entertainment only. Not medical advice.',
        {
          fontFamily: 'monospace',
          fontSize: '5px',
          color: '#6a7a8a',
        },
      )
      .setOrigin(0.5, 1);

    // Keyboard shortcut: Enter or Space to start
    this.input.keyboard?.on('keydown-ENTER', () => this.startGame());
    this.input.keyboard?.on('keydown-SPACE', () => this.startGame());

    // Unlock audio on first pointer interaction (Requirement 1.2)
    this.input.once('pointerup', () => {
      this.sound.unlock();
    });
  }

  private startGame(): void {
    this.sound.unlock();
    this.scene.start('Clinic');
  }
}
