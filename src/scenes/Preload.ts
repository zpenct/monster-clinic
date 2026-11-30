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

    // Backgrounds
    this.load.image('bg-clinic',   'assets/backgrounds/clinic.png');
    this.load.image('bg-desk',     'assets/backgrounds/desk.png');
    this.load.image('bg-board',    'assets/backgrounds/board.png');
    this.load.image('bg-townmap',  'assets/backgrounds/townmap.png');
    this.load.image('bg-dawn',     'assets/backgrounds/dawn.png');

    // Patient sprites (6 frames each, 128×128)
    for (const p of ['vampire','mummy','werewolf','frank','skeleton','ghost']) {
      this.load.spritesheet(`patient-${p}`, `assets/sprites/patients/${p}_128.png`, {
        frameWidth: 128,
        frameHeight: 128,
      });
      this.load.image(`xray-${p}`, `assets/sprites/patients/${p}_xray.png`);
    }

    // Tools
    this.load.image('tool-xray',        'assets/sprites/tools/xray.png');
    this.load.image('tool-stethoscope', 'assets/sprites/tools/stethoscope.png');
    this.load.image('tool-thermometer', 'assets/sprites/tools/thermometer.png');
    this.load.image('tool-microscope',  'assets/sprites/tools/microscope.png');
    this.load.image('tool-chart',       'assets/sprites/tools/chart.png');

    // Medical findings
    this.load.image('blood-normal',     'assets/sprites/blood/normal.png');
    this.load.image('blood-anemia',     'assets/sprites/blood/anemia.png');
    this.load.image('blood-infection',  'assets/sprites/blood/infection.png');
    this.load.image('ecg-normal',       'assets/sprites/ecg/normal.png');
    this.load.image('ecg-fast',         'assets/sprites/ecg/fast.png');
    this.load.image('ecg-slow',         'assets/sprites/ecg/slow.png');
    this.load.image('ecg-irregular',    'assets/sprites/ecg/irregular.png');

    // X-ray films
    this.load.image('xray-vampire-anemia',      'assets/sprites/xray/vampire-anemia.png');
    this.load.image('xray-mummy-fracture',      'assets/sprites/xray/mummy-fracture.png');
    this.load.image('xray-werewolf-fever',      'assets/sprites/xray/werewolf-fever.png');
    this.load.image('xray-skeleton-osteoporosis', 'assets/sprites/xray/skeleton-osteoporosis.png');
    this.load.image('xray-frank-arrhythmia',    'assets/sprites/xray/frank-arrhythmia.png');
    this.load.image('xray-ghost-hypothermia',   'assets/sprites/xray/ghost-hypothermia.png');

    // UI
    this.load.image('ui-panel',          'assets/sprites/ui/panel.png');
    this.load.image('ui-button',         'assets/sprites/ui/button.png');
    this.load.image('ui-button-pressed', 'assets/sprites/ui/button_pressed.png');
    this.load.image('ui-clue-card',      'assets/sprites/ui/clue_card.png');
    this.load.image('ui-diagnosis-card', 'assets/sprites/ui/diagnosis_card.png');
    this.load.image('ui-pin',            'assets/sprites/ui/pin.png');
    this.load.image('ui-stamp-cured',    'assets/sprites/ui/stamp_cured.png');
    this.load.image('ui-stamp-worse',    'assets/sprites/ui/stamp_worse.png');
    this.load.image('ui-heart-full',     'assets/sprites/ui/heart_full.png');
    this.load.image('ui-heart-empty',    'assets/sprites/ui/heart_empty.png');
    this.load.image('ui-letter-paper',   'assets/sprites/ui/letter_paper.png');
  }

  create(): void {
    if (!this.hasError) {
      // Create patient idle animations (6 fps, loop)
      const patients = ['vampire', 'mummy', 'werewolf', 'frank', 'skeleton', 'ghost'];
      for (const p of patients) {
        this.anims.create({
          key: `patient-${p}-idle`,
          frames: this.anims.generateFrameNumbers(`patient-${p}`, { start: 0, end: 5 }),
          frameRate: 6,
          repeat: -1,
        });
      }
      this.scene.start('Title');
    }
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
