/**
 * Task 3.3 — validate-cases.ts
 * Validates src/data/cases.json: zod schema, distractors, diagnosis ids
 * against the top-level diagnoses list, key evidence, source URLs
 * (hard error in production, warning in dev), and BPM/temperature ranges.
 *
 * Prints a pass/fail summary per case. Exit 0 = pass, 1 = fail.
 * Runs automatically via the prebuild hook before vite build.
 *
 * Requirements: 11.2–11.6
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CasesDocSchema } from '../src/data/schema';
import type { CaseRaw } from '../src/data/schema';

const PRODUCTION = process.env.NODE_ENV === 'production';

// ─── Reference ranges (medical-accuracy.md) ─────────────────────────────────

const BPM_RANGES: Record<string, [number, number]> = {
  // inclusive ranges; fast/slow use one-sided checks below
  normal: [60, 100],
  fast: [101, 180],   // > 100
  slow: [30, 59],     // < 60
  irregular: [60, 100], // average rate stays in the normal band
};

const TEMP_RANGES: Record<string, [number, number]> = {
  normal: [36.0, 37.5],
  fever: [38.0, 43.0],      // ≥ 38
  hypothermia: [30.0, 34.9], // < 35
};

// ─── Helpers ────────────────────────────────────────────────────────────────

interface CaseIssues {
  caseId: string;
  errors: string[];
  warnings: string[];
  passed: boolean;
}

function captionHas(caption: string, ...words: string[]): boolean {
  const lower = caption.toLowerCase();
  return words.some((w) => lower.includes(w));
}

function captionAvoids(caption: string, ...words: string[]): boolean {
  return !captionHas(caption, ...words);
}

function checkBpmRange(rhythm: string, bpm: number): string | null {
  const range = BPM_RANGES[rhythm];
  if (!range) return `unknown rhythm "${rhythm}"`;
  if (bpm < range[0] || bpm > range[1]) {
    return `bpm ${bpm} outside the "${rhythm}" range [${range[0]}, ${range[1]}]`;
  }
  return null;
}

function classifyTemp(celsius: number): 'normal' | 'fever' | 'hypothermia' | 'low' {
  if (celsius >= 38) return 'fever';
  if (celsius < 35) return 'hypothermia';
  if (celsius < 36) return 'low';
  return 'normal';
}

function checkTempCaption(celsius: number, caption: string): string | null {
  const label = classifyTemp(celsius);
  if (label === 'fever') {
    if (captionAvoids(caption, 'fever', 'high', '38')) {
      return `caption should mention fever (38 °C+), but says: "${caption}"`;
    }
    return null;
  }
  if (label === 'hypothermia') {
    if (captionAvoids(caption, 'low', 'hypothermia', 'cold', '35')) {
      return `caption should mention low temperature (below 35 °C), but says: "${caption}"`;
    }
    return null;
  }
  if (label === 'low') {
    if (captionAvoids(caption, 'low', 'below')) {
      return `caption should mention low temperature, but says: "${caption}"`;
    }
    return null;
  }
  if (captionHas(caption, 'fever', 'high', 'hypothermia')) {
    return `temperature ${celsius} °C is normal, but caption suggests otherwise: "${caption}"`;
  }
  return null;
}

function hasSourceUrl(url: string): boolean {
  return /^https?:\/\//.test(url);
}

// ─── Validation ─────────────────────────────────────────────────────────────

const casesPath = resolve(process.cwd(), 'src/data/cases.json');
const raw = readFileSync(casesPath, 'utf8');
const doc = JSON.parse(raw);

const issues: CaseIssues[] = [];

// 1. Schema
const parsed = CasesDocSchema.safeParse(doc);
if (!parsed.success) {
  console.error('[validate-cases] schema FAIL:');
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.') || '(root)'}: ${issue.message}`);
  }
  process.exit(1);
}

const data = parsed.data;
const diagnosisIds = new Set(data.diagnoses.map((d) => d.id));

for (const c of data.cases as CaseRaw[]) {
  const ci: CaseIssues = { caseId: c.id, errors: [], warnings: [], passed: true };

  // 2. Distractors: exist in top-level diagnoses, don't repeat, don't equal correct answer
  if (c.distractors[0] === c.distractors[1]) {
    ci.errors.push(`distractors repeat each other: ${c.distractors[0]}`);
  }
  for (const d of c.distractors) {
    if (d === c.diagnosis) ci.errors.push(`distractor "${d}" equals the correct diagnosis`);
    if (!diagnosisIds.has(d)) ci.errors.push(`distractor "${d}" not found in top-level diagnoses list`);
  }
  if (!diagnosisIds.has(c.diagnosis)) {
    ci.errors.push(`diagnosis "${c.diagnosis}" not found in top-level diagnoses list`);
  }

  // 3. Key evidence: at least one entry; must be a valid tool id (schema-enforced)
  if (c.keyEvidence.length === 0) {
    ci.errors.push('no key evidence listed');
  }

  // 4. Source URL: hard error in production, warning in dev
  if (!hasSourceUrl(c.fact.source.url)) {
    const url = c.fact.source.url;
    if (PRODUCTION) {
      ci.errors.push(`source.url is not a valid https URL: "${url}"`);
    } else {
      ci.warnings.push(`source.url is TODO/missing (dev warning): "${url}"`);
    }
  }
  if (c.fact.needsReview !== undefined && c.fact.needsReview) {
    if (PRODUCTION) {
      ci.errors.push('fact.needsReview is true — must be reviewed before production');
    } else {
      ci.warnings.push('fact.needsReview is true (dev warning)');
    }
  }

  // 5. BPM consistency with rhythm label
  const bpmErr = checkBpmRange(c.findings.stethoscope.rhythm, c.findings.stethoscope.bpm);
  if (bpmErr) ci.errors.push(bpmErr);

  // 6. Temperature label vs caption
  const tempErr = checkTempCaption(c.findings.thermometer.celsius, c.findings.thermometer.caption);
  if (tempErr) ci.errors.push(tempErr);

  // 7. X-ray region required for fracture/porous views
  if (c.findings.xray.view === 'fracture' || c.findings.xray.view === 'porous') {
    if (!c.findings.xray.region) {
      ci.errors.push(`xray view "${c.findings.xray.view}" requires a region to find`);
    }
  }

  // 8. Fracture keyEvidence must include xray; infection keyEvidence must include microscope
  if (c.findings.microscope.view === 'anemia' && !c.keyEvidence.includes('microscope')) {
    ci.errors.push('microscope view is "anemia" but microscope not in keyEvidence');
  }
  if (c.findings.microscope.view === 'infection' && !c.keyEvidence.includes('microscope')) {
    ci.errors.push('microscope view is "infection" but microscope not in keyEvidence');
  }
  if ((c.findings.xray.view === 'fracture' || c.findings.xray.view === 'porous') && !c.keyEvidence.includes('xray')) {
    ci.errors.push(`xray view "${c.findings.xray.view}" but xray not in keyEvidence`);
  }

  ci.passed = ci.errors.length === 0;
  issues.push(ci);
}

// ─── Report ─────────────────────────────────────────────────────────────────

let failed = 0;
for (const ci of issues) {
  const status = ci.passed ? (ci.warnings.length > 0 ? 'PASS (warnings)' : 'PASS') : 'FAIL';
  if (!ci.passed) failed++;
  console.log(`  [${status}] ${ci.caseId}`);
  for (const w of ci.warnings) console.log(`    ⚠ ${w}`);
  for (const e of ci.errors) console.log(`    ✗ ${e}`);
}

if (failed > 0) {
  console.error(`[validate-cases] ${failed} case(s) failed validation.`);
  process.exit(1);
}

console.log(`[validate-cases] all ${issues.length} case(s) passed.`);
process.exit(0);
