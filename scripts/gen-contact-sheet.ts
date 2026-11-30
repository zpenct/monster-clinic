/**
 * scripts/gen-contact-sheet.ts
 * Generate a contact sheet preview of all generated assets at 3× scale.
 * Run via: npm run gen:contact-sheet
 */

import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";

const contactSheetScript = `
import os
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

out_dir = Path("docs/previews")
out_dir.mkdir(parents=True, exist_ok=True)

# Create a large contact sheet (1920x1200)
sheet = Image.new("RGBA", (1920, 1200), (45, 47, 70, 255))  # #2d2f46 (dark)
draw = ImageDraw.Draw(sheet)

scale = 3
x, y = 20, 20
row_h = 0

# Helper to load and paste images
def add_asset(name, path, w, h, label=""):
    global x, y, row_h
    if path and os.path.exists(path):
        img = Image.open(path).convert("RGBA")
        scaled = img.resize((w * scale, h * scale), Image.Resampling.NEAREST)
        sheet.paste(scaled, (x, y), scaled)
        
        # Label
        if label:
            try:
                draw.text((x, y + h * scale + 4), label, fill=(255, 247, 232, 255))
            except:
                pass
        
        x += w * scale + 20
        row_h = max(row_h, h * scale + 20)
        
        if x > 1900:
            x = 20
            y += row_h
            row_h = 0

# X-ray films (192×128)
draw.text((20, y - 20), "X-RAY FILMS (192×128)", fill=(255, 247, 232, 255))
x, y = 20, 50
for case in ["vampire-anemia", "mummy-fracture", "werewolf-fever", 
             "skeleton-osteoporosis", "frank-arrhythmia", "ghost-hypothermia"]:
    add_asset(case, f"public/assets/sprites/xray/{case}.png", 192, 128, case)
    
y += 500
x = 20

# Tool icons (32×32)
draw.text((20, y - 20), "TOOL ICONS (32×32)", fill=(255, 247, 232, 255))
x, y = 20, y
for tool in ["xray", "stethoscope", "thermometer", "microscope"]:
    add_asset(tool, f"public/assets/sprites/tools/{tool}.png", 32, 32, tool)
    
y += 160
x = 20

# Blood smears (96×96)
draw.text((20, y - 20), "BLOOD SMEARS (96×96)", fill=(255, 247, 232, 255))
x, y = 20, y
for view in ["normal", "anemia", "infection"]:
    add_asset(view, f"public/assets/sprites/blood/{view}.png", 96, 96, view)
    
y += 350
x = 20

# ECG strips (192/384×48)
draw.text((20, y - 20), "ECG STRIPS (192 or 384 × 48)", fill=(255, 247, 232, 255))
x, y = 20, y
for rhythm in ["normal", "fast", "slow"]:
    add_asset(rhythm, f"public/assets/sprites/ecg/{rhythm}.png", 192, 48, rhythm)
x = 20
y += 200
add_asset("irregular", f"public/assets/sprites/ecg/irregular.png", 384, 48, "irregular")

sheet.save(str(out_dir / "assets_sheet.png"))
print(f"Contact sheet saved to {out_dir / 'assets_sheet.png'}")
`;

// Write the script and run it
const scriptPath = "scripts/gen-contact-sheet.py";
fs.writeFileSync(scriptPath, contactSheetScript);

console.log("Generating contact sheet...");
try {
  const isWindows = process.platform === "win32";
  const pythonCmd = isWindows ? "python" : "python3";
  execSync(`${pythonCmd} ${scriptPath}`, { stdio: "inherit" });
  console.log("Contact sheet generated successfully.");
  // Clean up script
  fs.unlinkSync(scriptPath);
} catch (err) {
  console.error("Failed to generate contact sheet.");
  process.exit(1);
}
