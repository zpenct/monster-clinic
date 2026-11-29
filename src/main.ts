import Phaser from 'phaser';
import './style.css';
import { Boot } from './scenes/Boot';
import { Preload } from './scenes/Preload';
import { Title } from './scenes/Title';
import { Clinic } from './scenes/Clinic';
import { FactCard } from './scenes/FactCard';
import { Results } from './scenes/Results';
import { CursorManager } from './ui/CursorManager';
import { integerScaleFactor, integerScaleSize } from './ui/integerScale';
import { BASE_SIZE, renderScale, setRenderScale } from './ui/renderScale';

/**
 * Size #game to a whole multiple of the base resolution (FIT then fills it) and
 * pick the matching canvas render scale.
 */
function sizeGameContainer(): void {
  const available = { width: window.innerWidth, height: window.innerHeight };
  setRenderScale(integerScaleFactor(BASE_SIZE, available, window.devicePixelRatio));

  const container = document.getElementById('game');
  if (!container) return;
  const { width, height } = integerScaleSize(BASE_SIZE, available, window.devicePixelRatio);
  container.style.width = `${String(width)}px`;
  container.style.height = `${String(height)}px`;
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
  scene: [Boot, Preload, Title, Clinic, FactCard, Results],
};

const game = new Phaser.Game(config);

window.addEventListener('resize', () => {
  sizeGameContainer();
  // The scale manager lays out from the cached parent size, so re-measure first.
  game.scale.getParentBounds();
  game.scale.setGameSize(BASE_SIZE.width * renderScale(), BASE_SIZE.height * renderScale());
});

// Initialise cursor manager once Phaser has created its canvas.
game.events.once(Phaser.Core.Events.READY, () => {
  CursorManager.init(game);
  // Start with default pixel cursor.
  CursorManager.set('default');
});
