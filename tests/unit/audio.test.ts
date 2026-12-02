import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioManager, type SoundBackend, type SoundHandle } from '../../src/audio/AudioManager';
import { MUSIC, SFX, audioFiles } from '../../src/audio/manifest';

interface Shot {
  key: string;
  volume: number;
  rate: number;
}

function fake(locked: boolean, missing: string[] = []) {
  const shots: Shot[] = [];
  const created: { key: string; volume: number; stopped: boolean }[] = [];
  let unlocked: () => void = () => undefined;
  const state = { locked };
  const backend: SoundBackend = {
    get locked() {
      return state.locked;
    },
    has: (key) => !missing.includes(key),
    shot: (key, volume, rate) => shots.push({ key, volume, rate }),
    create: (key, _loop, volume): SoundHandle => {
      const rec = { key, volume, stopped: false };
      created.push(rec);
      return {
        play: () => undefined,
        stop: () => {
          rec.stopped = true;
        },
        destroy: () => undefined,
        setVolume: (v) => {
          rec.volume = v;
        },
        setRate: () => undefined,
      };
    },
    unlock: () => undefined,
    onUnlocked: (cb) => {
      unlocked = cb;
    },
  };
  return {
    backend,
    shots,
    created,
    unlock: () => {
      state.locked = false;
      unlocked();
    },
  };
}

describe('AudioManager', () => {
  let t = 0;
  const clock = (): number => t;
  beforeEach(() => {
    t = 1000;
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is silent while audio is locked, and plays after unlock', () => {
    const f = fake(true);
    const a = new AudioManager();
    a.attach(f.backend, clock);
    a.play('sfx-clue');
    expect(f.shots).toHaveLength(0);
    f.unlock();
    a.play('sfx-clue');
    expect(f.shots).toHaveLength(1);
    expect(f.shots[0]?.volume).toBeCloseTo(0.8 * (SFX['sfx-clue']?.volume ?? 0));
  });

  it('ignores unknown keys and missing files without throwing', () => {
    const f = fake(false, ['sfx-clue']);
    const a = new AudioManager();
    a.attach(f.backend, clock);
    expect(() => {
      a.play('nope');
      a.play('sfx-clue');
    }).not.toThrow();
    expect(f.shots).toHaveLength(0);
  });

  it('does not retrigger the same sound within 35 ms', () => {
    const f = fake(false);
    const a = new AudioManager();
    a.attach(f.backend, clock);
    a.play('sfx-ui-click');
    t += 10;
    a.play('sfx-ui-click');
    t += 40;
    a.play('sfx-ui-click');
    expect(f.shots).toHaveLength(2);
  });

  it('cycles the typing blip pitch and clamps explicit rates', () => {
    const f = fake(false);
    const a = new AudioManager();
    a.attach(f.backend, clock);
    for (let i = 0; i < 3; i++) {
      a.play('sfx-dialog-blip');
      t += 100;
    }
    expect(f.shots.map((s) => s.rate)).toEqual([1, 1.12, 0.94]);
    a.play('sfx-heartbeat', { rate: 9 });
    expect(f.shots.at(-1)?.rate).toBe(2);
  });

  it('plays nothing when muted', () => {
    const f = fake(false);
    const a = new AudioManager();
    a.attach(f.backend, clock);
    a.setMuted(true);
    a.play('sfx-clue');
    expect(f.shots).toHaveLength(0);
  });

  it('starts the requested music once audio unlocks, and keeps it on repeat requests', () => {
    const f = fake(true);
    const a = new AudioManager();
    a.attach(f.backend, clock);
    a.music('music-night-shift');
    expect(f.created).toHaveLength(0);
    f.unlock();
    expect(f.created).toHaveLength(1);
    a.music('music-night-shift');
    expect(f.created).toHaveLength(1);
  });

  it('cross-fades to a new track and stops the old one', () => {
    const f = fake(false);
    const a = new AudioManager();
    a.attach(f.backend, clock);
    a.music('music-night-shift');
    vi.advanceTimersByTime(1000);
    const first = f.created[0];
    expect(first?.volume).toBeGreaterThan(0);
    a.music('music-map');
    vi.advanceTimersByTime(1000);
    expect(first?.stopped).toBe(true);
    expect(f.created).toHaveLength(2);
    a.music(null);
    vi.advanceTimersByTime(1000);
    expect(f.created[1]?.stopped).toBe(true);
  });

  it('lowers the music under a jingle and brings it back', () => {
    const f = fake(false);
    const a = new AudioManager();
    a.attach(f.backend, clock);
    a.music('music-night-shift');
    vi.advanceTimersByTime(1000);
    const full = f.created[0]?.volume ?? 0;
    a.play('sfx-cure');
    vi.advanceTimersByTime(300);
    expect(f.created[0]?.volume ?? 1).toBeLessThan(full * 0.5);
    vi.advanceTimersByTime(3000);
    expect(f.created[0]?.volume).toBeCloseTo(full);
  });
});

describe('audio manifest', () => {
  it('lists an ogg and an mp3 for every sound', () => {
    const files = audioFiles();
    expect(files).toHaveLength(Object.keys(SFX).length + Object.keys(MUSIC).length);
    for (const [, urls] of files) expect(urls.map((u) => u.split('.').pop())).toEqual(['ogg', 'mp3']);
  });
});
