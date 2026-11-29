/**
 * Preload scene.
 */
import Phaser from 'phaser';
import { FONT_BODY, SZ, addText } from '../ui/widgets';
import { CursorManager } from '../ui/CursorManager';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';

export class Preload extends Phaser.Scene {
  private progressBar!: Phaser.GameObjects.Graphics;
  private progressBox!: Phaser.GameObjects.Graphics;
  private loadingText!: Phaser.GameObjects.Text;
  private hasError = false;

  constructor() { super({ key: 'Preload' }); }

  preload(): void {
    useBaseCamera(this);
    CursorManager.set('wait');
    this.createProgressBar();

    this.load.on('progress', (v: number) => {
      this.progressBar.clear();
      this.progressBar.fillStyle(0xe8c94b, 1);
      this.progressBar.fillRect(60, 86, 200 * v, 8);
    });

    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      console.warn(`[Preload] Failed: ${file.key}`);
      this.hasError = true;
      this.showRetry();
    });

    this.load.on('complete', () => {
      if (!this.hasError) this.loadingText.setText('Ready!');
      CursorManager.set('default');
    });

    // Assets.
    this.load.image('bg-clinic', 'assets/backgrounds/clinic_night.png');
    for (const p of ['vampire','mummy','werewolf','frank','skeleton','ghost']) {
      this.load.image(`patient-${p}`,      `assets/sprites/patients/${p}.png`);
      this.load.image(`patient-${p}-xray`, `assets/sprites/patients/${p}_xray.png`);
    }
    this.load.image('tool-xray',        'assets/sprites/tools/xray.png');
    this.load.image('tool-stethoscope', 'assets/sprites/tools/stethoscope.png');
    this.load.image('tool-thermometer', 'assets/sprites/tools/thermometer.png');
    this.load.image('tool-microscope',  'assets/sprites/tools/microscope.png');
    this.load.image('tool-chart',       'assets/sprites/tools/chart.png');
    this.load.image('blood-normal',     'assets/sprites/blood/normal.png');
    this.load.image('blood-anemia',     'assets/sprites/blood/anemia.png');
    this.load.image('blood-infection',  'assets/sprites/blood/infection.png');
    this.load.image('ecg-normal',       'assets/sprites/ecg/normal.png');
    this.load.image('ecg-fast',         'assets/sprites/ecg/fast.png');
    this.load.image('ecg-slow',         'assets/sprites/ecg/slow.png');
    this.load.image('ecg-irregular',    'assets/sprites/ecg/irregular.png');
    this.load.image('ui-panel',         'assets/sprites/ui/panel.png');
    this.load.image('ui-button',        'assets/sprites/ui/button.png');
    this.load.image('ui-button-pressed','assets/sprites/ui/button_pressed.png');
    this.load.image('ui-stamp-cured',   'assets/sprites/ui/stamp_cured.png');
    this.load.image('ui-xray-lens',     'assets/sprites/ui/xray_lens.png');
    this.load.image('ui-heart-full',    'assets/sprites/ui/heart_full.png');
    this.load.image('ui-heart-empty',   'assets/sprites/ui/heart_empty.png');
  }

  create(): void {
    if (!this.hasError) this.scene.start('Title');
  }

  private createProgressBar(): void {
    const { width, height } = BASE_SIZE;
    this.progressBox = this.add.graphics();
    this.progressBox.fillStyle(0x2a2d3e, 1);
    this.progressBox.fillRect(58, 84, 204, 12);
    this.progressBar = this.add.graphics();
    this.loadingText = addText(this, width / 2, height / 2 - 20, 'Loading…', {
      fontFamily: FONT_BODY, fontSize: SZ.body, color: '#c8d4e0',
    }).setOrigin(0.5);
  }

  private showRetry(): void {
    const { width, height } = BASE_SIZE;
    addText(this, width / 2, height / 2, 'Failed to load assets.', {
      fontFamily: FONT_BODY, fontSize: SZ.body, color: '#ff6b6b',
    }).setOrigin(0.5);
    const btn = addText(this, width / 2, height / 2 + 20, '[ Retry ]', {
      fontFamily: FONT_BODY, fontSize: SZ.body, color: '#e8c94b',
    }).setOrigin(0.5).setInteractive();
    btn.on('pointerover', () => CursorManager.set('pointer'));
    btn.on('pointerout',  () => CursorManager.set('default'));
    btn.on('pointerup',   () => { this.hasError = false; this.scene.restart(); });
  }
}
