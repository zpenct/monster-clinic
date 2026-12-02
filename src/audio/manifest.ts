/**
 * Audio manifest: every sound key, its folder and its relative loudness.
 * Files are written by `tools/gen_audio.py` (all are peak-normalised, so loudness
 * lives here). Frequent sounds (click, typing, thermometer tick) are the quietest.
 */
export interface SoundDef {
  /** Gain relative to the SFX or music volume, 0..1. */
  volume: number;
  /** Optional playback rates, cycled one per play, so repeats do not sound identical. */
  rates?: readonly number[];
  /** Lowers the music while this plays (jingles). Milliseconds. */
  duckMs?: number;
}

export const SFX: Readonly<Record<string, SoundDef>> = {
  'sfx-ui-click': { volume: 0.5 },
  'sfx-tool-select': { volume: 0.7 },
  'sfx-dialog-blip': { volume: 0.28, rates: [1, 1.12, 0.94] },
  'sfx-clue': { volume: 0.8 },
  'sfx-heartbeat': { volume: 0.9 },
  'sfx-string': { volume: 0.75 },
  'sfx-stamp': { volume: 0.95 },
  'sfx-cure': { volume: 0.85, duckMs: 1000 },
  'sfx-worse': { volume: 0.8, duckMs: 1100 },
  'sfx-wrong': { volume: 0.7 },
  'sfx-arrive': { volume: 0.75, duckMs: 900 },
  'sfx-xray': { volume: 0.65 },
  'sfx-beep': { volume: 0.55 },
  'sfx-thermo-tick': { volume: 0.35 },
  'sfx-focus': { volume: 0.65 },
  'sfx-paper': { volume: 0.55 },
};

export const MUSIC: Readonly<Record<string, SoundDef>> = {
  'music-night-shift': { volume: 0.5 },
  'music-map': { volume: 0.5 },
};

/** [key, [ogg, mp3]] for every file Preload must load. */
export function audioFiles(): readonly (readonly [string, readonly string[]])[] {
  const files: (readonly [string, readonly string[]])[] = [];
  for (const key of Object.keys(SFX)) files.push([key, [`assets/audio/sfx/${key}.ogg`, `assets/audio/sfx/${key}.mp3`]]);
  for (const key of Object.keys(MUSIC)) files.push([key, [`assets/audio/music/${key}.ogg`, `assets/audio/music/${key}.mp3`]]);
  return files;
}
