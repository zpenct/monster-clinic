import Phaser from 'phaser';

/**
 * Results scene: score, badges, Play Again.
 * Full implementation in Task 8.5.
 */
export class Results extends Phaser.Scene {
  constructor() {
    super({ key: 'Results' });
  }

  create(): void {
    const { width, height } = this.scale;

    this.add.rectangle(0, 0, width, height, 0x0b0e1a).setOrigin(0, 0);

    this.add
      .text(width / 2, height / 2 - 24, 'RESULTS — coming soon', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#c8d4e0',
      })
      .setOrigin(0.5);

    const playAgainBtn = this.add
      .text(width / 2, height / 2 + 8, '[ PLAY AGAIN ]', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#ffffff',
        backgroundColor: '#3a2a4a',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    playAgainBtn.on('pointerup', () => this.scene.start('Clinic'));
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Clinic'));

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
  }
}
