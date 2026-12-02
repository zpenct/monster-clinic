/** Connects AudioManager to Phaser's sound manager. The only audio file that imports Phaser. */
import type Phaser from 'phaser';
import type { SoundBackend, SoundHandle } from './AudioManager';

export function phaserBackend(sound: Phaser.Sound.BaseSoundManager): SoundBackend {
  return {
    get locked(): boolean {
      return sound.locked;
    },
    has: (key) => sound.game.cache.audio.exists(key),
    shot: (key, volume, rate) => {
      sound.play(key, { volume, rate });
    },
    create: (key, loop, volume, rate): SoundHandle => {
      const s = sound.add(key, { loop, volume, rate });
      // `volume` and `rate` exist on every sound type but not on the base typings.
      const tunable = s as unknown as { volume: number; rate: number };
      return {
        play: () => {
          s.play();
        },
        stop: () => {
          s.stop();
        },
        destroy: () => {
          s.destroy();
        },
        setVolume: (v) => {
          tunable.volume = v;
        },
        setRate: (r) => {
          tunable.rate = r;
        },
      };
    },
    unlock: () => {
      // Phaser listens for the first click, touch or key on its own and fires 'unlocked'.
      // `unlock` is protected in its typings; calling it again from here is a harmless extra nudge.
      (sound as unknown as { unlock?: () => void }).unlock?.();
    },
    onUnlocked: (cb) => {
      sound.on('unlocked', cb);
    },
  };
}
