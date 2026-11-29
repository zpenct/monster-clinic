/**
 * Core domain types — no Phaser imports.
 */

export type ToolId = 'xray' | 'stethoscope' | 'thermometer' | 'microscope';
export type Rhythm = 'normal' | 'fast' | 'slow' | 'irregular';
export type BloodView = 'normal' | 'anemia' | 'infection';
export type XrayView = 'normal' | 'fracture' | 'porous' | 'empty';

export interface Findings {
  xray: { view: XrayView; caption: string; region?: { x: number; y: number; r: number } };
  stethoscope: { rhythm: Rhythm; bpm: number; caption: string };
  thermometer: { celsius: number; caption: string };
  microscope: { view: BloodView; caption: string };
}

export interface Case {
  id: string; // e.g. "vampire-anemia"
  patient: { name: string; sprite: string; complaint: string };
  findings: Findings;
  keyEvidence: ToolId[]; // tools whose finding points to the answer
  diagnosis: string; // diagnosis id, defined in the top-level "diagnoses" list
  distractors: [string, string]; // diagnosis ids, also in the top-level "diagnoses" list
  fact: { text: string; source: { org: string; url: string }; needsReview?: boolean };
  stretch?: boolean; // excluded from MVP pool
}

export interface DiagnosisDef {
  id: string;
  label: string;
}

export interface ShiftState {
  cases: Case[]; // 5 selected
  index: number; // 0..4
  hearts: number; // 0..3
  score: number;
  results: { caseId: string; correct: boolean; toolsUsed: ToolId[] }[];
}
