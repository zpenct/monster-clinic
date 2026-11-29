import Phaser from 'phaser';

/**
 * Preload scene: loads every game asset with a progress bar.
 * On error, shows a friendly message and a Retry button (Requirement 1.4).
 */
export class Preload extends Phaser.Scene {
  private progressBar!: Phaser.GameObjects.Graphics;
  private progressBox!: Phaser.GameObjects.Graphics;
  private loadingText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'Preload' });
  }

  preload(): void {
    this.createProgressBar();

    this.load.on('progress', (value: number) => {
      this.progressBar.clear();
      this.progressBar.fillStyle(0xe8c94b, 1);
      this.progressBar.fillRect(60, 86, 200 * value, 8);
    });

    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      // Dev build: surface the failed key; in production the asset list will be complete.
      console.warn(`[Preload] Failed to load asset: ${file.key} (${file.url as string})`);
      this.showRetry();
    });

    this.load.on('complete', () => {
      this.loadingText.setText('Ready!');
    });

    // Assets are loaded here in Task 5+ once sprites/audio are generated.
    // For now the queue is empty and 'complete' fires immediately.
  }

  create(): void {
    this.scene.start('Title');
  }

  private createProgressBar(): void {
    const { width, height } = this.scale;

    this.progressBox = this.add.graphics();
    this.progressBox.fillStyle(0x2a2d3e, 1);
    this.progressBox.fillRect(58, 84, 204, 12);

    this.progressBar = this.add.graphics();

    this.loadingText = this.add
      .text(width / 2, height / 2 - 20, 'Loading…', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#c8d4e0',
      })
      .setOrigin(0.5);
  }

  private showRetry(): void {
    const { width, height } = this.scale;

    this.add
      .text(width / 2, height / 2, 'Failed to load some assets.', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#ff6b6b',
      })
      .setOrigin(0.5);

    const retryBtn = this.add
      .text(width / 2, height / 2 + 16, '[ Retry ]', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#e8c94b',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    retryBtn.on('pointerup', () => {
      this.scene.restart();
    });
  }
}
