/**
 * scripts/gen-assets.ts
 * Runs the Python asset generators (backgrounds, then tools/X-ray/blood/ECG/UI).
 * Run via: npm run gen:assets
 *
 * Patients have their own script: npm run gen:sprites.
 * Requires Python 3 with numpy and Pillow (pip install numpy pillow).
 * On Windows uses "python"; on macOS/Linux uses "python3".
 */
import { execSync } from "child_process";

const python = process.platform === "win32" ? "python" : "python3";
const steps = ["tools/gen_backgrounds.py", "tools/gen_items.py"];

console.log("Generating backgrounds, tools, X-ray films, blood views, ECG strips and UI...\n");
try {
  for (const step of steps) {
    execSync(`${python} ${step}`, { stdio: "inherit" });
  }
  console.log("\nAssets generated successfully.");
} catch {
  console.error("Failed to generate assets. Ensure Python 3, numpy and Pillow are installed:");
  console.error("  pip install numpy pillow");
  process.exit(1);
}
