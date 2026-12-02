/**
 * Preload scene: loads every texture, then starts Title.
 * Asset keys follow structure.md: bg-*, patient-*, tool-*, toolbig-*, xray-*,
 * blood-*, ecg-*, ui-*.
 */
import Phaser from 'phaser';
import { audioFiles } from '../audio/manifest';
import { FONT_BODY, SZ, addText } from '../ui/widgets';
import { CursorManager } from '../ui/CursorManager';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';

const PATIENTS = ['vampire', 'mummy', 'werewolf', 'frank', 'skeleton', 'ghost'] as const;
const CASE_IDS = [
  'vampire-anemia',
  'mummy-fracture',
  'werewolf-fever',
  'skeleton-osteoporosis',
  'frank-arrhythmia',
  'ghost-hypothermia',
] as const;
const BACKGROUNDS = ['clinic', 'desk', 'board', 'townmap', 'title', 'dawn'] as const;
const TOOLS = ['xray', 'stethoscope', 'thermometer', 'microscope', 'chart'] as const;
const BIG_TOOLS = ['stethoscope', 'thermometer', 'microscope', 'xray', 'ecg'] as const;
const BLOOD = ['normal', 'anemia', 'infection'] as const;
const ECG = ['normal', 'fast', 'slow', 'irregular'] as const;
/** [texture key, file name in sprites/ui/] */
const UI: readonly (readonly [string, string])[] = [
  ['ui-panel', 'panel'],
  ['ui-panel-dark', 'panel_dark'],
  ['ui-button', 'button'],
  ['ui-button-hover', 'button_hover'],
  ['ui-button-pressed', 'button_pressed'],
  ['ui-button-primary', 'button_primary'],
  ['ui-button-primary-pressed', 'button_primary_pressed'],
  ['ui-tab', 'tab'],
  ['ui-tab-active', 'tab_active'],
  ['ui-clue-card', 'clue_card'],
  ['ui-diagnosis-card', 'diagnosis_card'],
  ['ui-letter-paper', 'letter_paper'],
  ['ui-pin-red', 'pin_red'],
  ['ui-pin-blue', 'pin_blue'],
  ['ui-map-pin-fever', 'map_pin_fever'],
  ['ui-map-pin-bone', 'map_pin_bone'],
  ['ui-map-pin-cold', 'map_pin_cold'],
  ['ui-map-pin-other', 'map_pin_other'],
  ['ui-heart-full', 'heart_full'],
  ['ui-heart-empty', 'heart_empty'],
  ['ui-stamp-cured', 'stamp_cured'],
  ['ui-stamp-worse', 'stamp_worse'],
  ['ui-xray-lens', 'xray_lens'],
  ['ui-fog-a', 'fog_patch_a'],
  ['ui-fog-b', 'fog_patch_b'],
  ['ui-fog-c', 'fog_patch_c'],
];

export class Preload extends Phaser.Scene {
  private progressBar!: Phaser.GameObjects.Graphics;
  private progressBox!: Phaser.GameObjects.Graphics;
  private loadingText!: Phaser.GameObjects.Text;
  private hasError = false;

  constructor() {
    super({ key: 'Preload' });
  }

  preload(): void {
    useBaseCamera(this);
    CursorManager.set('wait');
    this.createProgressBar();

    const barX = BASE_SIZE.width / 2 - 100;
    const barY = BASE_SIZE.height / 2;
    this.load.on('progress', (v: number) => {
      this.progressBar.clear();
      this.progressBar.fillStyle(0xffd23f, 1);
      this.progressBar.fillRect(barX, barY, 200 * v, 8);
    });

    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      console.warn(`[Preload] Failed: ${file.key}`);
      // The game is fully playable muted, so a missing sound never blocks the start.
      if (file.type === 'audio') return;
      this.hasError = true;
      this.showRetry();
    });

    this.load.on('complete', () => {
      if (!this.hasError) this.loadingText.setText('Ready');
      CursorManager.set('default');
    });

    for (const n of BACKGROUNDS) this.load.image(`bg-${n}`, `assets/backgrounds/${n}.png`);

    // Patients: 6 frames of 128x128.
    for (const p of PATIENTS) {
      this.load.spritesheet(`patient-${p}`, `assets/sprites/patients/${p}_128.png`, {
        frameWidth: 128,
        frameHeight: 128,
      });
    }

    // Tool icons (64x64) and the larger in-use props.
    for (const t of TOOLS) this.load.image(`tool-${t}`, `assets/sprites/tools/${t}.png`);
    for (const t of BIG_TOOLS) this.load.image(`toolbig-${t}`, `assets/sprites/tools/big_${t}.png`);

    // Findings.
    for (const b of BLOOD) this.load.image(`blood-${b}`, `assets/sprites/blood/${b}.png`);
    for (const e of ECG) this.load.image(`ecg-${e}`, `assets/sprites/ecg/${e}.png`);
    for (const c of CASE_IDS) this.load.image(`xray-${c}`, `assets/sprites/xray/${c}.png`);

    for (const [key, file] of UI) this.load.image(key, `assets/sprites/ui/${file}.png`);

    for (const [key, urls] of audioFiles()) this.load.audio(key, [...urls]);
  }

  create(): void {
    if (this.hasError) return;
    // Patient idle animations (6 fps, loop).
    for (const p of PATIENTS) {
      this.anims.create({
        key: `patient-${p}-idle`,
        frames: this.anims.generateFrameNumbers(`patient-${p}`, { start: 0, end: 5 }),
        frameRate: 6,
        repeat: -1,
      });
    }
    this.scene.start('Title');
  }

  private createProgressBar(): void {
    const { width, height } = BASE_SIZE;
    this.progressBox = this.add.graphics();
    this.progressBox.fillStyle(0x3d2f5c, 1);
    this.progressBox.fillRect(width / 2 - 102, height / 2 - 2, 204, 12);
    this.progressBar = this.add.graphics();
    this.loadingText = addText(this, width / 2, height / 2 - 20, 'Loading', {
      fontFamily: FONT_BODY,
      fontSize: SZ.body,
      color: '#b9b0cf',
    }).setOrigin(0.5);
  }

  private showRetry(): void {
    const { width, height } = BASE_SIZE;
    addText(this, width / 2, height / 2 + 30, 'Failed to load assets.', {
      fontFamily: FONT_BODY,
      fontSize: SZ.body,
      color: '#e0435b',
    }).setOrigin(0.5);
    const btn = addText(this, width / 2, height / 2 + 50, '[ Retry ]', {
      fontFamily: FONT_BODY,
      fontSize: SZ.body,
      color: '#ffd23f',
    })
      .setOrigin(0.5)
      .setInteractive();
    btn.on('pointerover', () => {
      CursorManager.set('pointer');
    });
    btn.on('pointerout', () => {
      CursorManager.set('default');
    });
    btn.on('pointerup', () => {
      this.hasError = false;
      this.scene.restart();
    });
  }
}
