import Phaser from 'phaser';

/**
 * FactCard scene: fact text, source org, Continue.
 * Full implementation in Task 8.4.
 */
export class FactCard extends Phaser.Scene {
  constructor() {
    super({ key: 'FactCard' });
  }

  create(): void {
    const { width, height } = this.scale;

    this.add.rectangle(0, 0, width, height, 0x0b0e1a).setOrigin(0, 0);

    this.add
      .text(width / 2, height / 2 - 16, 'FACT CARD — coming soon', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#c8d4e0',
      })
      .setOrigin(0.5);

    const continueBtn = this.add
      .text(width / 2, height / 2 + 16, '[ CONTINUE ]', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#e8c94b',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    continueBtn.on('pointerup', () => this.scene.start('Results'));
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Results'));
  }
}
