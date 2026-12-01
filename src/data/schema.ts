/**
 * Task 2.5 — Zod schema for src/data/cases.json.
 *
 * Validates:
 *  - v2 case structure with questions and findings containing clues
 *  - each case has 3 questions and 4 findings (xray, stethoscope, thermometer, microscope)
 *  - each question and finding may have a clue with supports list
 *  - distractors and diagnosis ids
 *  - fact text and source
 *  - source URL: TODO is legal; validate-cases handles full URL check
 *
 * Requirements: 10.2–10.7
 */

import { z } from 'zod';

// ─── Leaf types ─────────────────────────────────────────────────────────────

export const ToolIdSchema = z.enum(['xray', 'stethoscope', 'thermometer', 'microscope']);
export const RhythmSchema = z.enum(['normal', 'fast', 'slow', 'irregular']);
export const BloodViewSchema = z.enum(['normal', 'anemia', 'infection']);
export const XrayViewSchema = z.enum(['normal', 'fracture', 'porous', 'empty']);
export const PinTypeSchema = z.enum(['fever', 'bone', 'cold', 'other']);

// ─── Region (map-local px) ───────────────────────────────────────────────────

export const RegionSchema = z.object({
  x: z.number(),
  y: z.number(),
  r: z.number().positive(),
});

// ─── Clue ────────────────────────────────────────────────────────────────────

export const ClueSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  source: z.union([z.literal('talk'), ToolIdSchema]),
  supports: z.array(z.string()).default([]),
});

// ─── Question ────────────────────────────────────────────────────────────────

export const QuestionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  answer: z.string().min(1),
  clue: ClueSchema.optional(),
});

// ─── Findings ────────────────────────────────────────────────────────────────

export const XrayFindingSchema = z.object({
  view: XrayViewSchema,
  film: z.string().min(1),
  caption: z.string().min(1),
  region: RegionSchema.optional(),
  clue: ClueSchema,
});

export const StethoscopeFindingSchema = z.object({
  rhythm: RhythmSchema,
  bpm: z.number().int().positive(),
  caption: z.string().min(1),
  clue: ClueSchema,
});

export const ThermometerFindingSchema = z.object({
  celsius: z.number(),
  caption: z.string().min(1),
  clue: ClueSchema,
});

export const MicroscopeFindingSchema = z.object({
  view: BloodViewSchema,
  caption: z.string().min(1),
  clue: ClueSchema,
});

export const FindingsSchema = z.object({
  xray: XrayFindingSchema,
  stethoscope: StethoscopeFindingSchema,
  thermometer: ThermometerFindingSchema,
  microscope: MicroscopeFindingSchema,
});

// ─── Fact card ───────────────────────────────────────────────────────────────

export const SourceSchema = z.object({
  org: z.string().min(1),
  url: z.string().min(1),
});

export const FactSchema = z.object({
  text: z.string().min(1).max(500),
  source: SourceSchema,
  needsReview: z.boolean().optional(),
});

// ─── Pin (town map) ──────────────────────────────────────────────────────────

export const PinSchema = z.object({
  type: PinTypeSchema,
  x: z.number().min(0).max(422),
  y: z.number().min(0).max(314),
});

// ─── Town map data (townmap.json) ─────────────────────────────────────────────

/** Map interior in pixels (see layout.ts, TOWN.map). */
export const MAP_W = 422;
export const MAP_H = 314;

const MapXSchema = z.number().min(0).max(MAP_W);
const MapYSchema = z.number().min(0).max(MAP_H);

export const TownPlaceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  x: MapXSchema,
  y: MapYSchema,
});

export const BackgroundCaseSchema = z.object({
  id: z.string().min(1),
  type: PinTypeSchema,
  x: MapXSchema,
  y: MapYSchema,
  night: z.number().int().min(1).max(3),
});

export const TownMapSchema = z.object({
  places: z.array(TownPlaceSchema).min(1),
  background: z.array(BackgroundCaseSchema),
});

// ─── Diagnosis definition (top-level list) ───────────────────────────────────

export const DiagnosisDefSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

// ─── Patient info ────────────────────────────────────────────────────────────

export const PatientSchema = z.object({
  name: z.string().min(1),
  species: z.string().min(1),
  sprite: z.string().min(1),
  place: z.string().min(1),
  complaint: z.string().min(1),
});

// ─── Case ────────────────────────────────────────────────────────────────────

export const CaseSchema = z.object({
  id: z.string().min(1),
  patient: PatientSchema,
  questions: z.tuple([QuestionSchema, QuestionSchema, QuestionSchema]),
  findings: FindingsSchema,
  diagnosis: z.string().min(1),
  distractors: z.tuple([z.string(), z.string()]),
  worse: z.string().min(1),
  fact: FactSchema,
  pin: PinSchema,
  stretch: z.boolean().optional(),
});

// ─── Top-level document ──────────────────────────────────────────────────────

export const CasesArraySchema = z.array(CaseSchema).min(1);

export const CasesDocSchema = z.union([
  z.array(CaseSchema).min(1), // cases.json as array
  z.object({
    // or as a document with diagnoses
    diagnoses: z.array(DiagnosisDefSchema).min(1),
    cases: z.array(CaseSchema).min(1),
  }),
]);

// Inferred TypeScript types (mirror src/core/types.ts; kept in sync here)
export type CasesDoc = z.infer<typeof CasesDocSchema>;
export type CaseRaw = z.infer<typeof CaseSchema>;
export type DiagnosisDefRaw = z.infer<typeof DiagnosisDefSchema>;
