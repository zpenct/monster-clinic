/**
 * Task 3.1 — Zod schema for src/data/cases.json.
 *
 * Validates:
 *  - top-level "diagnoses" array (id + label)
 *  - each case's fields, including all four findings, keyEvidence, distractors,
 *    fact text and source
 *  - cross-references: every diagnosis/distractor id must exist in "diagnoses"
 *  - distractors must not equal the correct diagnosis or each other
 *  - at least one keyEvidence entry per case
 *  - source URL: TODO is a warning in dev, hard error in production
 *
 * Requirements: 11.1, 11.2
 */

import { z } from 'zod';

// ─── Leaf types ─────────────────────────────────────────────────────────────

export const ToolIdSchema = z.enum(['xray', 'stethoscope', 'thermometer', 'microscope']);
export const RhythmSchema = z.enum(['normal', 'fast', 'slow', 'irregular']);
export const BloodViewSchema = z.enum(['normal', 'anemia', 'infection']);
export const XrayViewSchema = z.enum(['normal', 'fracture', 'porous', 'empty']);

// ─── Region (sprite-local px, stored in the 48×48 coordinate space) ─────────

export const RegionSchema = z.object({
  x: z.number(),
  y: z.number(),
  r: z.number().positive(),
});

// ─── Findings ────────────────────────────────────────────────────────────────

export const XrayFindingSchema = z.object({
  view: XrayViewSchema,
  caption: z.string().min(1),
  region: RegionSchema.optional(),
});

export const StethoscopeFindingSchema = z.object({
  rhythm: RhythmSchema,
  bpm: z.number().int().positive(),
  caption: z.string().min(1),
});

export const ThermometerFindingSchema = z.object({
  celsius: z.number(),
  caption: z.string().min(1),
});

export const MicroscopeFindingSchema = z.object({
  view: BloodViewSchema,
  caption: z.string().min(1),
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
  url: z.string().min(1), // "TODO" is legal here; validate-cases handles the URL check
});

export const FactSchema = z.object({
  text: z.string().min(1).max(500),
  source: SourceSchema,
  needsReview: z.boolean().optional(),
});

// ─── Diagnosis definition (top-level list) ───────────────────────────────────

export const DiagnosisDefSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

// ─── Case ────────────────────────────────────────────────────────────────────

export const CaseSchema = z.object({
  id: z.string().min(1),
  patient: z.object({
    name: z.string().min(1),
    sprite: z.string().min(1),
    complaint: z.string().min(1),
  }),
  findings: FindingsSchema,
  keyEvidence: z.array(ToolIdSchema).min(1),
  diagnosis: z.string().min(1),         // id; cross-ref checked by validate-cases
  distractors: z.tuple([z.string(), z.string()]),  // ids; cross-ref checked
  fact: FactSchema,
  stretch: z.boolean().optional(),
});

// ─── Top-level document ──────────────────────────────────────────────────────

export const CasesDocSchema = z.object({
  diagnoses: z.array(DiagnosisDefSchema).min(1),
  cases: z.array(CaseSchema).min(1),
});

// Inferred TypeScript types (mirror src/core/types.ts; kept in sync here)
export type CasesDoc = z.infer<typeof CasesDocSchema>;
export type CaseRaw = z.infer<typeof CaseSchema>;
export type DiagnosisDefRaw = z.infer<typeof DiagnosisDefSchema>;
