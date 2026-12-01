/**
 * Seeded RNG (mulberry32). Pure TypeScript, no Phaser.
 * All game randomness goes through an injectable Rng so tests are deterministic.
 */

export interface Rng {
  next(): number; // uniform float in [0, 1)
  pick<T>(a: readonly T[]): T; // uniform choice from a non-empty array
  shuffle<T>(a: readonly T[]): T[]; // Fisher–Yates, returns a new array
}

/** mulberry32: deterministic, fast, good enough distribution for a game. */
export function mulberry32(seed: number): Rng {
  let s = seed >>> 0; // force to uint32
  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // [0, 1)
  };
  return {
    next,
    pick<T>(a: readonly T[]): T {
      if (a.length === 0) throw new Error('rng.pick: empty array');
      return a[Math.floor(next() * a.length)] as T;
    },
    shuffle<T>(a: readonly T[]): T[] {
      const out = [...a];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = out[i] as T;
        out[i] = out[j] as T;
        out[j] = tmp;
      }
      return out;
    },
  };
}
