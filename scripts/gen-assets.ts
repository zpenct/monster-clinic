/**
 * scripts/gen-assets.ts
 * Wrapper that calls the Python asset generator.
 * Run via: npm run gen:assets
 *
 * Generates X-ray films, tool icons, blood smears, and ECG strips.
 *
 * On Windows: uses "python" (or "py" if python not on PATH)
 * On macOS/Linux: uses "python3"
 */

import { execSync } from "child_process";
import * as path from "path";

const isWindows = process.platform === "win32";
const pythonCmd = isWindows ? "python" : "python3";

const cmd = `${pythonCmd} tools/gen_assets.py`;

console.log(`Generating UI and medical assets...\n`);
try {
  execSync(cmd, { stdio: "inherit" });
  console.log("\nAssets generated successfully.");
} catch (err) {
  console.error("Failed to generate assets. Ensure Python 3, numpy and Pillow are installed:");
  console.error("  pip install numpy pillow");
  process.exit(1);
}
