/**
 * scripts/gen-contact-sheet.ts
 * Builds review sheets of all generated assets in docs/previews/.
 * Run via: npm run gen:contact-sheet
 */
import { execSync } from "child_process";

const python = process.platform === "win32" ? "python" : "python3";

try {
  execSync(`${python} tools/contact_sheet.py`, { stdio: "inherit" });
} catch {
  console.error("Failed to build contact sheets. Ensure Python 3, numpy and Pillow are installed.");
  process.exit(1);
}
