import Phaser from 'phaser';
import { Boot } from './scenes/Boot';
import { Preload } from './scenes/Preload';
import { Title } from './scenes/Title';
import { Clinic } from './scenes/Clinic';
import { FactCard } from './scenes/FactCard';
import { Results } from './scenes/Results';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: 320,
  height: 180,
  backgroundColor: '#0b0e1a',
  pixelArt: true,
  parent: 'game',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [Boot, Preload, Title, Clinic, FactCard, Results],
};

new Phaser.Game(config);
