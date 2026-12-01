/**
 * FogDrift: translucent fog patches that drift sideways in whole pixels and
 * wrap around the screen (title and ending). `thinOut` fades them away in
 * steps, as the fog does at dawn. Drift stops with reduce-motion.
 */
import type Phaser from 'phaser';
import { BASE } from './layout';
import { reduceMotion } from './motion';

export interface FogSpec {
  /** Texture key: ui-fog-a (160x40), ui-fog-b (112x28) or ui-fog-c (200x48). */
  key: string;
  x: number;
  y: number;
  /** Pixels per second, to the right. */
  speed: number;
}

interface Patch {
  img: Phaser.GameObjects.Image;
  pos: number;
  speed: number;
}

export class FogDrift {
  private readonly patches: Patch[] = [];
  private thinning = false;

  constructor(
    private readonly scene: Phaser.Scene,
    specs: readonly FogSpec[],
    depth = 5,
  ) {
    for (const s of specs) {
      const img = scene.add.image(s.x, s.y, s.key).setOrigin(0, 0).setDepth(depth);
      this.patches.push({ img, pos: s.x, speed: s.speed });
    }
  }

  update(deltaMs: number): void {
    if (reduceMotion()) return;
    for (const p of this.patches) {
      p.pos += (p.speed * deltaMs) / 1000;
      if (p.pos > BASE.width) p.pos = -p.img.width;
      p.img.x = Math.round(p.pos);
    }
  }

  /** Fade every patch out in `steps` equal steps over `ms`. Stays thin afterwards. */
  thinOut(ms: number, steps = 8): void {
    if (this.thinning) return;
    this.thinning = true;
    if (reduceMotion()) {
      for (const p of this.patches) p.img.setAlpha(0);
      return;
    }
    for (let i = 1; i <= steps; i++) {
      this.scene.time.delayedCall((ms / steps) * i, () => {
        for (const p of this.patches) p.img.setAlpha(1 - i / steps);
      });
    }
  }
}
