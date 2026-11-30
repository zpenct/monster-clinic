/**
 * NightClock: the in-game clock shown in the HUD. Pure TypeScript, no Phaser.
 *
 * Every question and every tool costs time, so the clock only moves when the
 * player acts. It is cosmetic: no rule depends on it.
 */

/** A night starts at 22:00. */
export const NIGHT_START_MINUTES = 22 * 60;

/** Minutes spent per action. */
export const TIME_COST = {
  question: 10,
  tool: 10,
  nextPatient: 30,
} as const;

const DAY_MINUTES = 24 * 60;

/** "23:40" for 1420 minutes after midnight. Wraps past 24:00. */
export function formatClock(minutes: number): string {
  const m = ((Math.floor(minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export class NightClock {
  private minutes: number;

  constructor(start: number = NIGHT_START_MINUTES) {
    this.minutes = start;
  }

  spend(kind: keyof typeof TIME_COST): void {
    this.minutes += TIME_COST[kind];
  }

  reset(start: number = NIGHT_START_MINUTES): void {
    this.minutes = start;
  }

  get now(): number {
    return this.minutes;
  }

  text(): string {
    return formatClock(this.minutes);
  }
}
