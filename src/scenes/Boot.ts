import Phaser from 'phaser';

/**
 * Boot scene: apply game config and kick off the Preload scene.
 * Loads only the loading-bar sprite needed by Preload itself.
 */
export class Boot extends Phaser.Scene {
  constructor() {
    super({ key: 'Boot' });
  }

  preload(): void {
    // Minimal asset needed before Preload can draw its own progress bar.
    // Add the loading-bar sprite here when the asset is generated (Task 4).
  }

  create(): void {
    this.scene.start('Preload');
  }
}
