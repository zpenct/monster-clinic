import { describe, expect, it } from 'vitest';
import { NightClock, TIME_COST, formatClock, NIGHT_START_MINUTES } from '../../src/core/clock';
import { Runtime, placeLabel } from '../../src/core/runtime';
import type { SaveStore } from '../../src/core/SaveStore';
import type { RunState } from '../../src/core/types';

class MemoryStore implements SaveStore {
  private state: RunState | null = null;
  save(s: RunState): void {
    this.state = { ...s };
  }
  load(): RunState | null {
    return this.state ? { ...this.state } : null;
  }
  clear(): void {
    this.state = null;
  }
}

describe('formatClock', () => {
  it('pads hours and minutes', () => {
    expect(formatClock(5 * 60 + 7)).toBe('05:07');
    expect(formatClock(23 * 60 + 40)).toBe('23:40');
  });

  it('wraps past midnight', () => {
    expect(formatClock(24 * 60 + 15)).toBe('00:15');
  });
});

describe('NightClock', () => {
  it('starts at 22:00 and advances by the cost of each action', () => {
    const c = new NightClock();
    expect(c.text()).toBe('22:00');
    c.spend('question');
    c.spend('question');
    c.spend('tool');
    expect(c.now).toBe(NIGHT_START_MINUTES + TIME_COST.question * 2 + TIME_COST.tool);
    expect(c.text()).toBe('22:30');
  });

  it('resets', () => {
    const c = new NightClock();
    c.spend('nextPatient');
    c.reset();
    expect(c.text()).toBe('22:00');
  });
});

describe('placeLabel', () => {
  it('title-cases kebab ids', () => {
    expect(placeLabel('castle-hill')).toBe('Castle Hill');
    expect(placeLabel('swamp')).toBe('Swamp');
  });
});

describe('Runtime', () => {
  it('loads the content and starts on night 1, patient 1', () => {
    const rt = new Runtime(new MemoryStore());
    expect(rt.hasRun()).toBe(false);
    rt.ensureRun();
    expect(rt.nightNumber()).toBe(1);
    expect(rt.patientNumber()).toBe(1);
    expect(rt.fogNight()).toBe(41);
    expect(rt.currentCase().id).toBe('vampire-anemia');
  });

  it('keeps one session per case and a new one for the next case', () => {
    const rt = new Runtime(new MemoryStore());
    rt.newRun(42);
    const a = rt.session();
    expect(rt.session()).toBe(a);
    rt.story.finishCase({ outcome: 'cured', firstTry: true, tools: 2 });
    expect(rt.currentCase().id).toBe('mummy-fracture');
    expect(rt.session()).not.toBe(a);
  });

  it('allows two questions and refuses a third', () => {
    const rt = new Runtime(new MemoryStore());
    rt.newRun(1);
    const c = rt.currentCase();
    const s = rt.session();
    s.ask(c.questions[0].id);
    s.ask(c.questions[1].id);
    expect(() => s.ask(c.questions[2].id)).toThrow();
    // Re-reading an answer that was already asked is fine.
    expect(() => s.ask(c.questions[0].id)).not.toThrow();
  });

  it('retryNight gives a fresh session and a fresh clock', () => {
    const rt = new Runtime(new MemoryStore());
    rt.newRun(5);
    const first = rt.session();
    first.ask(rt.currentCase().questions[0].id);
    rt.clock.spend('question');
    rt.retryNight();
    expect(rt.clock.text()).toBe('22:00');
    expect(rt.session()).not.toBe(first);
    expect(rt.session().asked()).toEqual([]);
    expect(rt.session().questionsLeft()).toBe(2);
  });

  it('useTool records the clue and the 10 minutes only on the first use', () => {
    const rt = new Runtime(new MemoryStore());
    rt.newRun(9);
    const first = rt.useTool('stethoscope');
    expect(first.firstUse).toBe(true);
    expect(first.finding.rhythm).toBe('fast');
    expect(rt.clock.text()).toBe('22:10');
    expect(rt.toolClues().map((c) => c.id)).toEqual(['vampire-anemia:stethoscope']);

    const again = rt.useTool('stethoscope');
    expect(again.firstUse).toBe(false);
    expect(rt.clock.text()).toBe('22:10');
    expect(rt.toolClues()).toHaveLength(1);

    rt.useTool('microscope');
    expect(rt.clock.text()).toBe('22:20');
    expect(rt.session().usedTools()).toEqual(['stethoscope', 'microscope']);
  });

  it('toolClues leaves out clues from talking', () => {
    const rt = new Runtime(new MemoryStore());
    rt.newRun(9);
    const c = rt.currentCase();
    rt.session().ask(c.questions[0].id);
    rt.useTool('thermometer');
    expect(rt.toolClues().every((x) => x.source !== 'talk')).toBe(true);
  });

  describe('diagnosis flow', () => {
    /** Vampire (anemia): examine two tools and tie them to the right diagnosis. */
    function proveAnemia(rt: Runtime): string {
      const dx = rt.currentCase().diagnosis;
      rt.useTool('stethoscope');
      rt.useTool('microscope');
      const s = rt.session();
      s.toggleString('vampire-anemia:stethoscope', dx);
      s.toggleString('vampire-anemia:microscope', dx);
      return dx;
    }

    it('a proven correct diagnosis cures the patient and scores 150 with two tools', () => {
      const rt = new Runtime(new MemoryStore());
      rt.newRun(3);
      const dx = proveAnemia(rt);
      expect(rt.submitDiagnosis(dx)).toBe('cured');
      const out = rt.finishCase('cured');
      expect(out).toMatchObject({ next: 'next-case', cured: true, firstTry: true, tools: 2, points: 150 });
      expect(out.finished.id).toBe('vampire-anemia');
      expect(rt.story.snapshot().score).toBe(150);
      expect(rt.currentCase().id).toBe('mummy-fracture');
    });

    it('"needs-proof" costs nothing and the case stays open; the cure is then not a first try', () => {
      const rt = new Runtime(new MemoryStore());
      rt.newRun(3);
      const dx = rt.currentCase().diagnosis;
      rt.useTool('stethoscope');
      rt.useTool('microscope');
      expect(rt.submitDiagnosis(dx)).toBe('needs-proof');
      expect(rt.story.snapshot().reputation).toBe(3);
      expect(rt.currentCase().id).toBe('vampire-anemia');
      rt.session().toggleString('vampire-anemia:stethoscope', dx);
      rt.session().toggleString('vampire-anemia:microscope', dx);
      expect(rt.submitDiagnosis(dx)).toBe('cured');
      expect(rt.finishCase('cured').firstTry).toBe(false);
    });

    it('a wrong diagnosis costs a heart and scores nothing', () => {
      const rt = new Runtime(new MemoryStore());
      rt.newRun(3);
      const wrong = rt.currentCase().distractors[0];
      expect(rt.submitDiagnosis(wrong)).toBe('worse');
      const out = rt.finishCase('worse');
      expect(out).toMatchObject({ cured: false, points: 0, next: 'next-case' });
      const snap = rt.story.snapshot();
      expect(snap.reputation).toBe(2);
      expect(snap.score).toBe(0);
    });

    it('a patient can only be finished once', () => {
      const rt = new Runtime(new MemoryStore());
      rt.newRun(3);
      rt.finishCase('worse');
      rt.finishCase('worse'); // second patient of the night: night-end
      expect(() => rt.finishCase('worse')).toThrow();
      expect(() => rt.submitDiagnosis('anything')).toThrow();
    });

    it('reports where the story goes: night-end after the second patient, closed at 0 hearts', () => {
      const rt = new Runtime(new MemoryStore());
      rt.newRun(3);
      expect(rt.finishCase('cured').next).toBe('next-case');
      expect(rt.finishCase('cured').next).toBe('night-end');
      rt.nextNight();
      expect(rt.currentCase().id).toBe('werewolf-fever');
      expect(rt.finishCase('worse').next).toBe('next-case');
      expect(rt.finishCase('worse').next).toBe('night-end');
      rt.nextNight();
      expect(rt.finishCase('worse').next).toBe('closed');
    });

    it('retryNight lets the same patient be diagnosed again', () => {
      const rt = new Runtime(new MemoryStore());
      rt.newRun(3);
      rt.finishCase('worse');
      rt.retryNight();
      expect(rt.currentCase().id).toBe('vampire-anemia');
      expect(rt.story.snapshot().reputation).toBe(3);
      expect(rt.session().attempts()).toBe(0);
      expect(() => rt.finishCase('cured')).not.toThrow();
    });
  });

  it('resolves diagnosis labels', () => {
    const rt = new Runtime(new MemoryStore());
    expect(rt.diagnosisLabel('hypothermia')).toBe('Hypothermia');
    expect(rt.diagnosisLabel('nope')).toBe('nope');
  });

  it('plays the three nights in story order', () => {
    const rt = new Runtime(new MemoryStore());
    rt.newRun(3);
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      seen.push(rt.currentCase().id);
      const r = rt.story.finishCase({ outcome: 'cured', firstTry: true, tools: 2 });
      if (r === 'night-end') rt.nextNight();
    }
    expect(seen).toEqual([
      'vampire-anemia',
      'mummy-fracture',
      'werewolf-fever',
      'skeleton-osteoporosis',
      'frank-arrhythmia',
      'ghost-hypothermia',
    ]);
  });
});
