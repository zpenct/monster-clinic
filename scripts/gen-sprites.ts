/**
 * scripts/gen-sprites.ts
 * Wrapper that calls the Python patient sprite generator.
 * Run via: npm run gen:sprites
 *
 * On Windows: uses "python" (or "py" if python not on PATH)
 * On macOS/Linux: uses "python3"
 */

import { execSync } from "child_process";
import * as path from "path";

const isWindows = process.platform === "win32";
const pythonCmd = isWindows ? "python" : "python3";
const patientsPath = path.resolve("public/assets/sprites/patients");

const cmd = `${pythonCmd} tools/gen_patients.py ${patientsPath}`;

console.log(`Generating patient sprites...\n`);
try {
  execSync(cmd, { stdio: "inherit" });
  console.log("\nPatient sprites generated successfully.");
} catch (err) {
  console.error("Failed to generate sprites. Ensure Python 3, numpy and Pillow are installed:");
  console.error("  pip install numpy pillow");
  process.exit(1);
}
