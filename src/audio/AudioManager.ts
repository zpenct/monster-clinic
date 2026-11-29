/**
 * AudioManager stub — Task 5/6 placeholder.
 *
 * Full implementation in Task 9. Scenes must never call `this.sound` directly;
 * they always go through this manager so wiring real audio later only requires
 * changes here.
 *
 * Requirements: 12.1, 12.4
 */
export class AudioManager {
  /**
   * Play a one-shot sound effect by key.
   * No-ops until Task 9 wires real audio.
   */
  play(
    _key: string,
    _opts?: { volume?: number; rate?: number },
  ): void {
    // stub — Task 9 implementation
  }

  /**
   * Start a looping sound by key.
   */
  loop(
    _key: string,
    _opts?: { volume?: number; rate?: number },
  ): void {
    // stub — Task 9 implementation
  }

  /**
   * Stop a playing or looping sound by key.
   */
  stop(_key: string): void {
    // stub — Task 9 implementation
  }

  /**
   * Start (or cross-fade to) a background music track.
   * Pass null/undefined to stop music.
   */
  music(_key: string | null | undefined): void {
    // stub — Task 9 implementation
  }

  /**
   * Unlock WebAudio after the first user gesture.
   * Called from Title on first pointer or key interaction.
   */
  unlock(): void {
    // stub — Task 9 implementation
  }
}

/** Singleton shared across all scenes. */
export const audioManager = new AudioManager();
