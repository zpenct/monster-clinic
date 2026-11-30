/**
 * Title scene: the town under the fog (bg-title), the game name, START and
 * CONTINUE, and the disclaimer. Fog patches drift slowly over the rooftops.
 * Mouse, touch and keyboard (Up/Down, Enter/Space) all work.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { runtime } from '../core/runtime';
import { LocalSaveStore } from '../core/SaveStore';
import { CursorManager } from '../ui/CursorManager';
import { FogDrift } from '../ui/fogDrift';
import { CSS } from '../ui/layout';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';
import { Button, FONT_BODY, FONT_TITLE, addText } from '../ui/widgets';

const LEFT = 48;
const BUTTON_W = 120;

export class Title extends Phaser.Scene {
  private buttons: Button[] = [];
  private focusIndex = 0;
  private keyboardMode = false;
  private fog!: FogDrift;
  private readonly saveStore = new LocalSaveStore();

  constructor() {
    super({ key: 'Title' });
  }

  create(): void {
    const { width, height } = BASE_SIZE;
    useBaseCamera(this);
    CursorManager.set('default');
    this.buttons = [];
    this.focusIndex = 0;
    this.keyboardMode = false;

    this.add.image(width / 2, height / 2, 'bg-title');
    this.fog = new FogDrift(this, [
      { key: 'ui-fog-a', x: 40, y: 246, speed: 3 },
      { key: 'ui-fog-c', x: 260, y: 268, speed: 2 },
      { key: 'ui-fog-b', x: 470, y: 252, speed: 4 },
      { key: 'ui-fog-a', x: 360, y: 300, speed: 2.5 },
    ]);

    // Game name: ink shadow under the yellow letters.
    for (const [dx, color] of [[1, '#1a1423'], [0, CSS.yellow]] as const) {
      addText(this, LEFT + dx, 62 + dx, 'MONSTER CLINIC', { fontFamily: FONT_TITLE, fontSize: '16px', color }).setOrigin(0, 0.5);
    }
    addText(this, LEFT, 86, 'THE LONG FOG', { fontFamily: FONT_TITLE, fontSize: '8px', color: CSS.mist })
      .setLetterSpacing(3)
      .setOrigin(0, 0.5);

    const saveExists = this.saveStore.load() !== null;
    const entries: { label: string; go: () => void }[] = [
      {
        label: 'START',
        go: () => {
          this.startGame();
        },
      },
    ];
    if (saveExists) {
      entries.push({
        label: 'CONTINUE',
        go: () => {
          this.continueGame();
        },
      });
    }
    entries.forEach((e, i) => {
      this.buttons.push(
        new Button(this, { x: LEFT + BUTTON_W / 2, y: 128 + i * 30, width: BUTTON_W, height: 24, label: e.label, variant: i === 0 ? 'primary' : 'normal', onClick: e.go }),
      );
    });
    this.applyFocus();

    addText(this, width / 2, height - 6, 'Monster Clinic is a game for learning. It is not medical advice. If you feel unwell, talk to a real doctor.', {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.paper,
    }).setOrigin(0.5, 1);

    const kb = this.input.keyboard;
    const key = (name: string, fn: () => void): void => {
      kb?.on(name, () => {
        this.keyboardMode = true;
        fn();
      });
    };
    key('keydown-ENTER', () => {
      this.activateFocused();
    });
    key('keydown-SPACE', () => {
      this.activateFocused();
    });
    key('keydown-UP', () => {
      this.moveFocus(-1);
    });
    key('keydown-DOWN', () => {
      this.moveFocus(1);
    });

    // The first input unlocks audio.
    this.input.once('pointerup', () => {
      this.sound.unlock();
      audioManager.unlock();
    });
    kb?.once('keydown', () => {
      this.sound.unlock();
      audioManager.unlock();
    });
    audioManager.music('music-night-shift');
  }

  override update(_time: number, delta: number): void {
    this.fog.update(delta);
  }

  private applyFocus(): void {
    this.buttons.forEach((b, i) => {
      b.setFocused(this.keyboardMode && i === this.focusIndex);
    });
  }

  private moveFocus(d: number): void {
    this.focusIndex = (this.focusIndex + d + this.buttons.length) % this.buttons.length;
    this.applyFocus();
  }

  private activateFocused(): void {
    this.applyFocus();
    this.buttons[this.focusIndex]?.emit('pointerup');
  }

  private startGame(): void {
    this.sound.unlock();
    audioManager.unlock();
    runtime().newRun();
    this.scene.start('Prologue');
  }

  private continueGame(): void {
    this.sound.unlock();
    audioManager.unlock();
    const rt = runtime();
    if (!rt.continueRun()) this.scene.start('Prologue');
    else if (rt.inReport()) this.scene.start('TownMap', { mode: 'report' });
    else this.scene.start('NightCard', { night: rt.nightNumber() });
  }
}
