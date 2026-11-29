/**
 * validate-cases.ts
 * Validates src/data/cases.json against the zod schema.
 * Full implementation in Task 3.3.
 *
 * Exit codes: 0 = pass, 1 = fail.
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';

const casesPath = resolve(process.cwd(), 'src/data/cases.json');

try {
  const raw = readFileSync(casesPath, 'utf8');
  JSON.parse(raw); // basic JSON parse check
  console.log('[validate-cases] cases.json parsed OK (schema validation coming in Task 3.3)');
  process.exit(0);
} catch (err) {
  if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
    console.log('[validate-cases] src/data/cases.json not found — skipping (will be created in Task 3.2)');
    process.exit(0);
  }
  console.error('[validate-cases] FAIL:', err);
  process.exit(1);
}
