/**
 * Loads and validates the game content (cases, diagnoses, story) once.
 *
 * Content lives in src/data/*.json (see tech.md). Parsing with zod here means
 * a typo in the JSON fails loudly at start-up instead of deep inside a scene.
 */
import { z } from 'zod';
import casesJson from './cases.json';
import diagnosesJson from './diagnoses.json';
import storyJson from './story.json';
import townMapJson from './townmap.json';
import { CasesArraySchema, DiagnosisDefSchema, TownMapSchema } from './schema';
import type { Case, DiagnosisDef, Night, TownMapData } from '../core/types';
import type { GameData } from '../core/StoryManager';

const LetterSchema = z.object({ from: z.string(), text: z.string() });

const ReportQuestionSchema = z.object({
  text: z.string(),
  answer: z.string(),
  /** Shown under the options while the question is open (optional). */
  lead: z.string().optional(),
  /** Feedback after a right or wrong answer. */
  right: z.string(),
  wrong: z.string(),
  options: z.array(z.object({ id: z.string(), label: z.string() })).length(3),
});

const StorySchema = z.object({
  prologue: z.array(z.object({ text: z.string().min(1) })).min(1),
  letter: LetterSchema,
  nights: z
    .array(
      z.object({
        id: z.number(),
        title: z.string(),
        cases: z.tuple([z.string(), z.string()]),
        letter: LetterSchema,
      }),
    )
    .length(3),
  report: z.object({ q1: ReportQuestionSchema, q2: ReportQuestionSchema }),
  johnSnow: z.object({
    title: z.string(),
    text: z.string(),
    source: z.object({ org: z.string(), url: z.string() }),
  }),
});

export type Story = z.infer<typeof StorySchema>;

export interface LoadedGameData extends GameData {
  story: Story;
  townMap: TownMapData;
}

let cached: LoadedGameData | null = null;

export function loadGameData(): LoadedGameData {
  if (cached) return cached;
  const cases = CasesArraySchema.parse(casesJson) as unknown as Case[];
  const diagnoses = z.array(DiagnosisDefSchema).parse(diagnosesJson) as DiagnosisDef[];
  const story = StorySchema.parse(storyJson);
  const townMap = TownMapSchema.parse(townMapJson);

  const caseIds = new Set(cases.map((c) => c.id));
  for (const n of story.nights) {
    for (const id of n.cases) {
      if (!caseIds.has(id)) throw new Error(`story.json: night ${String(n.id)} uses unknown case "${id}"`);
    }
  }

  cached = {
    cases,
    diagnoses,
    nights: story.nights as unknown as Night[],
    report: story.report,
    story,
    townMap,
  };
  return cached;
}
