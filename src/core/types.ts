/**
 * Core domain types — no Phaser imports.
 */

export type ToolId = 'xray' | 'stethoscope' | 'thermometer' | 'microscope';
export type Rhythm = 'normal' | 'fast' | 'slow' | 'irregular';
export type BloodView = 'normal' | 'anemia' | 'infection';
export type XrayView = 'normal' | 'fracture' | 'porous' | 'empty';
export type PinType = 'fever' | 'bone' | 'cold' | 'other';

export interface DiagnosisDef {
  id: string;
  label: string;
}

export interface Clue {
  id: string;            // "<caseId>:<short>"
  text: string;          // shown on the card
  source: 'talk' | ToolId;
  supports: string[];    // diagnosis ids this clue supports
}

export interface Question {
  id: string;
  text: string;
  answer: string;
  clue?: Clue;
}

export interface Findings {
  xray: { view: XrayView; film: string; caption: string; region?: { x: number; y: number; r: number }; clue: Clue };
  stethoscope: { rhythm: Rhythm; bpm: number; caption: string; clue: Clue };
  thermometer: { celsius: number; caption: string; clue: Clue };
  microscope: { view: BloodView; caption: string; clue: Clue };
}

export interface Case {
  id: string;
  patient: { name: string; species: string; sprite: string; place: string; complaint: string };
  questions: [Question, Question, Question];
  findings: Findings;
  diagnosis: string;               // id in diagnoses.json
  distractors: [string, string];   // ids in diagnoses.json
  worse: string;                   // one line shown when misdiagnosed
  fact: { text: string; source: { org: string; url: string }; needsReview?: boolean };
  pin: { type: PinType; x: number; y: number };   // town map, map-local px
}

/** A named place on the town map. x, y are map-local pixels (the map interior is 422x314). */
export interface TownPlace {
  id: string;
  label: string;
  x: number;
  y: number;
}

/** A case from another night that already sits in the clinic logbook (a pin only). */
export interface BackgroundCase {
  id: string;
  type: PinType;
  x: number;
  y: number;
  /** Night (1..3) when the case was logged; it shows from that night on. */
  night: number;
}

export interface TownMapData {
  places: TownPlace[];
  background: BackgroundCase[];
}

export interface Night {
  id: number;
  title: string;
  cases: [string, string];
  letter: { from: string; text: string };
}

export interface SessionState {
  caseId: string;
  asked: string[];                 // question ids, max 2
  toolsUsed: ToolId[];
  clues: Clue[];
  strings: { clueId: string; dxId: string }[];
  outcome: null | 'cured' | 'needs-proof' | 'worse';
}

export interface RunState {
  night: number;                   // 0..2, 3 = report
  caseIndex: number;               // 0..1
  reputation: number;              // 0..3
  score: number;
  results: { caseId: string; correct: boolean; firstTry: boolean; tools: number }[];
  report: { q1?: string; q2?: string; q1First?: boolean; q2First?: boolean };
  seed: number;
}
