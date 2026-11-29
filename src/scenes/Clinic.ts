import Phaser from 'phaser';

/**
 * Clinic scene: main gameplay loop.
 * Full implementation in Tasks 6–8; this stub satisfies Task 1 wiring.
 */
export class Clinic extends Phaser.Scene {
  constructor() {
    super({ key: 'Clinic' });
  }

  create(): void {
    const { width, height } = this.scale;

    this.add.rectangle(0, 0, width, height, 0x0b0e1a).setOrigin(0, 0);

    this.add
      .text(width / 2, height / 2, 'CLINIC — coming soon', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#c8d4e0',
      })
      .setOrigin(0.5);

    // Placeholder: advance to FactCard after a keypress (Task 6+ replaces this)
    this.input.keyboard?.once('keydown-ENTER', () => {
      this.scene.start('FactCard');
    });
  }
}
