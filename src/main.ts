import Phaser from 'phaser';
import './style.css';
import { Boot } from './scenes/Boot';
import { Preload } from './scenes/Preload';
import { Title } from './scenes/Title';
import { Prologue } from './scenes/Prologue';
import { NightCard } from './scenes/NightCard';
import { Clinic } from './scenes/Clinic';
import { EvidenceBoard } from './scenes/EvidenceBoard';
import { FactCard } from './scenes/FactCard';
import { NightEnd } from './scenes/NightEnd';
import { TownMap } from './scenes/TownMap';
import { Results } from './scenes/Results';
import { audioManager } from './audio/AudioManager';
import { phaserBackend } from './audio/phaserBackend';
import { CursorManager } from './ui/CursorManager';
import { fitSize, isExactScale, renderFactor } from './ui/integerScale';
import { BASE_SIZE, renderScale, setRenderScale } from './ui/renderScale';

/**
 * Show the game in the largest 16:9 box that fits the window and render the
 * canvas at a whole multiple of 640x360 (see integerScale.ts).
 */
function sizeGameContainer(): void {
  const available = { width: window.innerWidth, height: window.innerHeight };
  const ratio = window.devicePixelRatio;
  setRenderScale(renderFactor(BASE_SIZE, available, ratio));

  const container = document.getElementById('game');
  if (!container) return;
  const { width, height } = fitSize(BASE_SIZE, available);
  container.style.width = `${String(width)}px`;
  container.style.height = `${String(height)}px`;
  // Crisp nearest-neighbour only when each canvas pixel maps to whole screen pixels;
  // otherwise let the browser smooth the small downscale.
  const canvas = container.querySelector('canvas');
  if (canvas) {
    canvas.style.imageRendering = isExactScale(BASE_SIZE, available, ratio) ? 'pixelated' : 'auto';
  }
}

sizeGameContainer();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: BASE_SIZE.width * renderScale(),
  height: BASE_SIZE.height * renderScale(),
  backgroundColor: '#0b0e1a',
  pixelArt: true,
  parent: 'game',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // Hide the default Phaser cursor — we handle it in CSS.
  disableContextMenu: false,
  scene: [Boot, Preload, Title, Prologue, NightCard, Clinic, EvidenceBoard, FactCard, NightEnd, TownMap, Results],
};

const game = new Phaser.Game(config);

window.addEventListener('resize', () => {
  sizeGameContainer();
  // The scale manager lays out from the cached parent size, so re-measure first.
  game.scale.getParentBounds();
  game.scale.setGameSize(BASE_SIZE.width * renderScale(), BASE_SIZE.height * renderScale());
  sizeGameContainer();
});

if (import.meta.env.DEV) {
  void import('./devTools').then((m) => {
    m.installDevTools(game);
  });
}

// Initialise cursor manager once Phaser has created its canvas.
game.events.once(Phaser.Core.Events.READY, () => {
  sizeGameContainer();
  CursorManager.init(game);
  audioManager.attach(phaserBackend(game.sound));
  // Start with default pixel cursor.
  CursorManager.set('default');
});
