/**
 * AudioManager: the only place that touches sound. Scenes call `play`, `loop`,
 * `stop`, `music` and `unlock`; they never use `this.sound`.
 *
 * Comfort rules:
 *  - Nothing plays before the first user input (browser autoplay rule); the
 *    requested music starts as soon as audio unlocks.
 *  - Music cross-fades, and ducks under jingles, so a jingle never fights it.
 *  - The same sound cannot retrigger within 35 ms (no machine-gun clicks).
 *  - A missing file or a locked context is a silent no-op, never an error.
 *  - Everything audible also has an on-screen equivalent (game is playable muted).
 *
 * The backend is injected, so this class has no Phaser dependency and runs in Node tests.
 */
import { MUSIC, SFX, type SoundDef } from './manifest';

export interface SoundHandle {
  play(): void;
  stop(): void;
  destroy(): void;
  setVolume(v: number): void;
  setRate(r: number): void;
}

export interface SoundBackend {
  readonly locked: boolean;
  has(key: string): boolean;
  /** Fire-and-forget one-shot. */
  shot(key: string, volume: number, rate: number): void;
  create(key: string, loop: boolean, volume: number, rate: number): SoundHandle;
  unlock(): void;
  onUnlocked(cb: () => void): void;
}

export interface AudioSettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = { musicVolume: 0.5, sfxVolume: 0.8, muted: false };
const STORAGE_KEY = 'monster-clinic:settings';
const MIN_GAP_MS = 35;
const TICK_MS = 40;
const FADE_IN_MS = 700;
const FADE_OUT_MS = 450;
const DUCK_LEVEL = 0.35;
const DUCK_RELEASE_MS = 600;

interface Track {
  key: string;
  handle: SoundHandle;
  gain: number;
  target: number;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export class AudioManager {
  private backend: SoundBackend | null = null;
  private settings: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };
  private wantedMusic: string | null = null;
  private tracks: Track[] = [];
  private loops = new Map<string, SoundHandle>();
  private lastPlayed = new Map<string, number>();
  private rateIndex = new Map<string, number>();
  private duck = 1;
  private duckTarget = 1;
  private duckTimer: ReturnType<typeof setTimeout> | undefined;
  private ticker: ReturnType<typeof setInterval> | undefined;
  private now: () => number = () => Date.now();

  /** Connect the sound engine. Called once from main.ts. */
  attach(backend: SoundBackend, now?: () => number): void {
    this.backend = backend;
    if (now) this.now = now;
    this.settings = this.readSettings();
    backend.onUnlocked(() => {
      this.applyMusic();
    });
  }

  // ── Settings ───────────────────────────────────────────────────────────

  getSettings(): Readonly<AudioSettings> {
    return this.settings;
  }
  setMusicVolume(v: number): void {
    this.settings.musicVolume = clamp01(v);
    this.saveSettings();
    this.refreshVolumes();
  }
  setSfxVolume(v: number): void {
    this.settings.sfxVolume = clamp01(v);
    this.saveSettings();
  }
  setMuted(m: boolean): void {
    this.settings.muted = m;
    if (m) this.stopLoops();
    this.saveSettings();
    this.refreshVolumes();
  }
  toggleMuted(): boolean {
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  // ── Playback ───────────────────────────────────────────────────────────

  /** Play a one-shot. `delayMs` waits before playing (e.g. a ding after a scan). */
  play(key: string, opts?: { volume?: number; rate?: number; delayMs?: number }): void {
    if (opts?.delayMs && opts.delayMs > 0) {
      setTimeout(() => {
        this.play(key, { ...opts, delayMs: 0 });
      }, opts.delayMs);
      return;
    }
    const b = this.backend;
    const def = SFX[key];
    if (!b || !def || b.locked || this.settings.muted || !b.has(key)) return;
    const t = this.now();
    const last = this.lastPlayed.get(key);
    if (last !== undefined && t - last < MIN_GAP_MS) return;
    this.lastPlayed.set(key, t);
    const volume = clamp01(this.settings.sfxVolume * def.volume * (opts?.volume ?? 1));
    b.shot(key, volume, this.pickRate(key, def, opts?.rate));
    if (def.duckMs) this.duckMusic(def.duckMs);
  }

  /** Start a looping sound (no manifest loops yet; kept for tools that need one). */
  loop(key: string, opts?: { volume?: number; rate?: number }): void {
    const b = this.backend;
    const def = SFX[key];
    if (!b || !def || b.locked || this.settings.muted || !b.has(key) || this.loops.has(key)) return;
    const h = b.create(key, true, clamp01(this.settings.sfxVolume * def.volume * (opts?.volume ?? 1)), opts?.rate ?? 1);
    this.loops.set(key, h);
    h.play();
  }

  stop(key: string): void {
    const h = this.loops.get(key);
    if (!h) return;
    h.stop();
    h.destroy();
    this.loops.delete(key);
  }

  /**
   * Cross-fade to a music track. The same key again does nothing, so scenes can
   * ask for their music on every create(). Pass null to fade the music out.
   */
  music(key: string | null | undefined): void {
    this.wantedMusic = key ?? null;
    this.applyMusic();
  }

  /** Call on the first user input. */
  unlock(): void {
    this.backend?.unlock();
  }

  // ── Internals ──────────────────────────────────────────────────────────

  private pickRate(key: string, def: SoundDef, rate?: number): number {
    if (rate !== undefined) return Math.min(2, Math.max(0.5, rate));
    if (!def.rates?.length) return 1;
    const i = this.rateIndex.get(key) ?? 0;
    this.rateIndex.set(key, (i + 1) % def.rates.length);
    return def.rates[i] ?? 1;
  }

  private applyMusic(): void {
    const b = this.backend;
    if (!b || b.locked) return; // retried from the "unlocked" event
    const want = this.wantedMusic;
    const current = this.tracks.find((t) => t.target > 0);
    if (current?.key === want) return;
    for (const t of this.tracks) t.target = 0;
    const def = want ? MUSIC[want] : undefined;
    if (want && def && b.has(want)) {
      const handle = b.create(want, true, 0, 1);
      handle.play();
      this.tracks.push({ key: want, handle, gain: 0, target: 1 });
    }
    this.startTicker();
  }

  private duckMusic(ms: number): void {
    this.duckTarget = DUCK_LEVEL;
    if (this.duckTimer) clearTimeout(this.duckTimer);
    this.duckTimer = setTimeout(() => {
      this.duckTarget = 1;
      this.startTicker();
    }, ms);
    this.startTicker();
  }

  private musicVolume(t: Track): number {
    if (this.settings.muted) return 0;
    const def = MUSIC[t.key];
    return clamp01(this.settings.musicVolume * (def?.volume ?? 1) * t.gain * this.duck);
  }

  private refreshVolumes(): void {
    for (const t of this.tracks) t.handle.setVolume(this.musicVolume(t));
  }

  private startTicker(): void {
    if (this.ticker) return;
    this.ticker = setInterval(() => {
      this.tick();
    }, TICK_MS);
  }

  private tick(): void {
    let busy = false;
    const duckStep = ((1 - DUCK_LEVEL) * TICK_MS) / DUCK_RELEASE_MS;
    if (this.duck !== this.duckTarget) {
      // Ducks down quickly, comes back slowly.
      const step = this.duckTarget < this.duck ? 0.25 : duckStep;
      this.duck = this.duckTarget < this.duck ? Math.max(this.duckTarget, this.duck - step) : Math.min(this.duckTarget, this.duck + step);
      busy = true;
    }
    for (const t of this.tracks) {
      if (t.gain !== t.target) {
        const ms = t.target > t.gain ? FADE_IN_MS : FADE_OUT_MS;
        const step = TICK_MS / ms;
        t.gain = t.target > t.gain ? Math.min(t.target, t.gain + step) : Math.max(t.target, t.gain - step);
        busy = true;
      }
      t.handle.setVolume(this.musicVolume(t));
    }
    for (const t of this.tracks.filter((x) => x.target === 0 && x.gain === 0)) {
      t.handle.stop();
      t.handle.destroy();
    }
    this.tracks = this.tracks.filter((x) => !(x.target === 0 && x.gain === 0));
    if (!busy && this.ticker) {
      clearInterval(this.ticker);
      this.ticker = undefined;
    }
  }

  private stopLoops(): void {
    for (const key of [...this.loops.keys()]) this.stop(key);
  }

  private readSettings(): AudioSettings {
    const s = { ...DEFAULT_AUDIO_SETTINGS };
    try {
      const raw: unknown = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY) ?? 'null');
      if (raw && typeof raw === 'object') {
        const r = raw as Record<string, unknown>;
        if (typeof r.musicVolume === 'number') s.musicVolume = clamp01(r.musicVolume);
        if (typeof r.sfxVolume === 'number') s.sfxVolume = clamp01(r.sfxVolume);
        if (typeof r.muted === 'boolean') s.muted = r.muted;
      }
    } catch {
      // Storage blocked or corrupt: use the defaults.
    }
    return s;
  }

  /** Merges into the shared settings object so other settings (units, text size) survive. */
  private saveSettings(): void {
    try {
      const raw: unknown = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY) ?? 'null');
      const base = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
      globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...base, ...this.settings }));
    } catch {
      // Storage blocked: the setting lasts for this session only.
    }
  }
}

/** Singleton shared across all scenes. */
export const audioManager = new AudioManager();
