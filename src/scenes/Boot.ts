import Phaser from 'phaser';

/** Longest wait for web fonts before starting with fallback fonts. */
const FONT_TIMEOUT_MS = 2000;

/**
 * Boot scene: wait for the web fonts, then kick off the Preload scene.
 * Phaser draws text once, so a font that arrives late would never appear.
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
    const fonts = Promise.allSettled(
      ['400 8px Nunito', '600 8px Nunito', '700 14px Orbitron'].map((f) => document.fonts.load(f)),
    );
    const timeout = new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS));
    void Promise.race([fonts, timeout]).then(() => {
      this.scene.start('Preload');
    });
  }
}
