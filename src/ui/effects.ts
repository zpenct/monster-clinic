/**
 * Small stepped effects shared by scenes (art-and-audio.md: stepped, never smooth;
 * all of them respect reduce-motion).
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { BASE } from './layout';
import { reduceMotion } from './motion';

/**
 * A stamp drops from 2.4x its final size in four steps and "thumps".
 * Returns the stamp image. With reduce-motion it simply appears.
 */
export function dropStamp(
  scene: Phaser.Scene,
  key: string,
  x: number,
  y: number,
  finalScale: number,
  onDone?: () => void,
): Phaser.GameObjects.Image {
  const stamp = scene.add.image(x, y, key).setDepth(50);
  const land = (): void => {
    stamp.setScale(finalScale).setAlpha(1);
    audioManager.play('sfx-stamp');
    if (!reduceMotion()) scene.cameras.main.shake(90, 0.004);
    onDone?.();
  };
  if (reduceMotion()) {
    land();
    return stamp;
  }
  const factors = [2.4, 1.8, 1.35];
  stamp.setAlpha(0);
  factors.forEach((f, i) => {
    scene.time.delayedCall(i * 70, () => {
      stamp.setScale(finalScale * f).setAlpha(0.5 + i * 0.2);
    });
  });
  scene.time.delayedCall(factors.length * 70, land);
  return stamp;
}

/**
 * Fade a black veil in or out in equal steps (no smooth tween).
 * `from` and `to` are opacities 0..1. The veil is removed once it is fully clear.
 */
export function steppedVeil(scene: Phaser.Scene, from: number, to: number, ms: number, steps: number, onDone?: () => void): void {
  if (reduceMotion()) {
    // No fade: the change simply happens.
    onDone?.();
    return;
  }
  const veil = scene.add.rectangle(0, 0, BASE.width, BASE.height, 0x000000, from).setOrigin(0, 0).setDepth(90);
  for (let i = 1; i <= steps; i++) {
    scene.time.delayedCall((ms / steps) * i, () => {
      veil.setFillStyle(0x000000, from + ((to - from) * i) / steps);
      if (i === steps) {
        if (to === 0) veil.destroy();
        onDone?.();
      }
    });
  }
}

/** The clinic lamp flickers after a wrong diagnosis: the screen dims in a few uneven steps. */
export function lampFlicker(scene: Phaser.Scene): void {
  if (reduceMotion()) return;
  const veil = scene.add.rectangle(0, 0, BASE.width, BASE.height, 0x000000, 0).setOrigin(0, 0).setDepth(40);
  [0.65, 0, 0.5, 0.1, 0.7, 0].forEach((a, i) => {
    scene.time.delayedCall(i * 90, () => {
      veil.setFillStyle(0x000000, a);
    });
  });
  scene.time.delayedCall(6 * 90, () => {
    veil.destroy();
  });
}
