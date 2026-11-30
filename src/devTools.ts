/**
 * Development-only helpers (loaded from main.ts only when `import.meta.env.DEV`).
 * They let screenshot scripts and manual testing jump to a patient.
 *
 *   window.__clinic.jumpToCase(2)   // 0-based, story order (0 = vampire-anemia ... 5 = ghost-hypothermia)
 *   window.__clinic.jumpToReport()  // all six patients cured, straight to the Town Report
 */
import type Phaser from 'phaser';
import { runtime } from './core/runtime';

declare global {
  interface Window {
    __clinic?: { jumpToCase: (index: number) => string; jumpToReport: () => void; startScene: (key: string, data?: object) => void; finishCurrent: (result: 'cured' | 'worse') => void; jumpToEnding: (dawn: boolean) => void };
  }
}

export function installDevTools(game: Phaser.Game): void {
  window.__clinic = {
    jumpToCase: (index: number): string => {
      const rt = runtime();
      rt.newRun(1);
      for (let i = 0; i < index; i++) {
        const next = rt.story.finishCase({ outcome: 'cured', firstTry: true, tools: 2 });
        if (next === 'night-end') rt.nextNight();
      }
      for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.scene.key);
      game.scene.start('Clinic');
      return rt.currentCase().id;
    },
    startScene: (key: string, data?: object): void => {
      runtime().ensureRun();
      for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.scene.key);
      game.scene.start(key, data);
    },
    /** Finish the current patient as the Evidence Board would, then show the fact card. */
    finishCurrent: (result: 'cured' | 'worse'): void => {
      const rt = runtime();
      const outcome = rt.finishCase(result);
      const c = outcome.finished;
      for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.scene.key);
      game.scene.start('FactCard', {
        fact: c.fact,
        patientName: c.patient.name,
        sprite: c.patient.sprite,
        cured: outcome.cured,
        correctLabel: outcome.cured ? undefined : rt.diagnosisLabel(c.diagnosis),
        next: outcome.next,
      });
    },
    /** All six patients cured and both report questions answered (right or wrong), then the ending. */
    jumpToEnding: (dawn: boolean): void => {
      const rt = runtime();
      window.__clinic?.jumpToReport();
      rt.story.answerReport('q1', dawn ? 'old-well' : 'graveyard');
      rt.story.answerReport('q2', dawn ? 'fog-vitamin-d' : 'lightning');
      for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.scene.key);
      game.scene.start('Results');
    },
    jumpToReport: (): void => {
      const rt = runtime();
      rt.newRun(1);
      for (let i = 0; i < 6; i++) {
        const next = rt.story.finishCase({ outcome: 'cured', firstTry: true, tools: 3 });
        if (next === 'night-end') rt.nextNight();
      }
      for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.scene.key);
      game.scene.start('TownMap', { mode: 'report' });
    },
  };
}
