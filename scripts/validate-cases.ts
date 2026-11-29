/**
 * Task 2.5 — validate-cases.ts
 * Validates src/data/cases.json and src/data/diagnoses.json.
 *
 * Checks:
 *  - diagnoses and distractors reference valid diagnosis ids
 *  - distractors don't repeat or equal the correct diagnosis
 *  - source URL: hard error in production, warning in dev if TODO or missing
 *  - BPM consistency with rhythm label
 *  - Temperature caption matches reference ranges
 *
 * Prints a pass/fail summary per case. Exit 0 = pass, 1 = fail.
 * Runs automatically via the prebuild hook before vite build.
 *
 * Requirements: 10.2–10.7
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PRODUCTION = process.env.NODE_ENV === 'production';

// ─── Reference ranges (medical-accuracy.md) ─────────────────────────────────

const BPM_RANGES: Record<string, [number, number]> = {
  normal: [60, 100],
  fast: [101, 180],
  slow: [30, 59],
  irregular: [30, 220],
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
const diagnosesPath = resolve(process.cwd(), 'src/data/diagnoses.json');

const casesRaw = readFileSync(casesPath, 'utf8');
const diagnosesRaw = readFileSync(diagnosesPath, 'utf8');

let casesDoc: any;
let diagnosesList: any;

try {
  casesDoc = JSON.parse(casesRaw);
  diagnosesList = JSON.parse(diagnosesRaw);
} catch (e) {
  console.error('[validate-cases] JSON parse error:', e);
  process.exit(1);
}

// Extract cases array
let cases: any[] = [];
if (Array.isArray(casesDoc)) {
  cases = casesDoc;
} else if (casesDoc.cases && Array.isArray(casesDoc.cases)) {
  cases = casesDoc.cases;
} else {
  console.error('[validate-cases] cases.json is neither an array nor has a .cases property');
  process.exit(1);
}

// Extract diagnoses
if (!Array.isArray(diagnosesList)) {
  console.error('[validate-cases] diagnoses.json is not an array');
  process.exit(1);
}

const diagnosisIds = new Set(diagnosesList.map((d: any) => d.id));
const issues: CaseIssues[] = [];

for (const c of cases) {
  const ci: CaseIssues = { caseId: c.id, errors: [], warnings: [], passed: true };

  // Check diagnosis exists
  if (!diagnosisIds.has(c.diagnosis)) {
    ci.errors.push(`diagnosis "${c.diagnosis}" not found in diagnoses.json`);
  }

  // Check distractors
  if (!Array.isArray(c.distractors) || c.distractors.length !== 2) {
    ci.errors.push('distractors must be an array of exactly 2 ids');
  } else {
    if (c.distractors[0] === c.distractors[1]) {
      ci.errors.push(`distractors repeat each other: ${c.distractors[0]}`);
    }
    for (const d of c.distractors) {
      if (d === c.diagnosis) {
        ci.errors.push(`distractor "${d}" equals the correct diagnosis`);
      }
      if (!diagnosisIds.has(d)) {
        ci.errors.push(`distractor "${d}" not found in diagnoses.json`);
      }
    }
  }

  // Check source URL
  if (c.fact && c.fact.source) {
    const url = c.fact.source.url;
    if (url === 'TODO' || !url) {
      if (PRODUCTION) {
        ci.errors.push(`source.url is TODO (must be filled for production)`);
      } else {
        ci.warnings.push(`source.url is TODO (dev warning)`);
      }
    } else if (!hasSourceUrl(url)) {
      if (PRODUCTION) {
        ci.errors.push(`source.url is not a valid https URL: "${url}"`);
      } else {
        ci.warnings.push(`source.url may not be valid: "${url}"`);
      }
    }
  }

  // Check needsReview flag
  if (c.fact && c.fact.needsReview) {
    if (PRODUCTION) {
      ci.errors.push('fact.needsReview is true — must be reviewed before production');
    } else {
      ci.warnings.push('fact.needsReview is true (dev warning)');
    }
  }

  // Check BPM consistency with rhythm
  if (c.findings && c.findings.stethoscope) {
    const bpmErr = checkBpmRange(c.findings.stethoscope.rhythm, c.findings.stethoscope.bpm);
    if (bpmErr) ci.errors.push(bpmErr);
  }

  // Check temperature caption matches the value
  if (c.findings && c.findings.thermometer) {
    const tempErr = checkTempCaption(c.findings.thermometer.celsius, c.findings.thermometer.caption);
    if (tempErr) ci.errors.push(tempErr);
  }

  // Check X-ray region for fracture/porous
  if (c.findings && c.findings.xray) {
    if ((c.findings.xray.view === 'fracture' || c.findings.xray.view === 'porous') && !c.findings.xray.region) {
      ci.errors.push(`xray view "${c.findings.xray.view}" requires a region to be marked`);
    }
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
  console.error(`\n[validate-cases] ${failed} case(s) failed validation.`);
  process.exit(1);
}

console.log(`\n[validate-cases] all ${issues.length} case(s) passed. ✓`);
process.exit(0);
