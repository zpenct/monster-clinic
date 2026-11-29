import { PNG } from "pngjs";
import fs from "fs";
const checks = [
  ["public/assets/sprites/patients/vampire.png", 48, 48],
  ["public/assets/sprites/patients/vampire_xray.png", 48, 48],
  ["public/assets/sprites/patients/mummy_xray.png", 48, 48],
  ["public/assets/sprites/patients/skeleton_xray.png", 48, 48],
  ["public/assets/sprites/tools/xray.png", 16, 16],
  ["public/assets/sprites/blood/normal.png", 64, 64],
  ["public/assets/sprites/ecg/normal.png", 96, 24],
  ["public/assets/sprites/ecg/irregular.png", 192, 24],
  ["public/assets/sprites/ui/panel.png", 24, 24],
  ["public/assets/sprites/ui/heart_full.png", 9, 8],
  ["public/assets/backgrounds/clinic_night.png", 320, 180],
  ["docs/cover_1280x720.png", 1280, 720],
  ["docs/previews/sprites_4x.png", null, null],
];
let ok = true;
for (const [f, ew, eh] of checks) {
  const buf = fs.readFileSync(f);
  const png = PNG.sync.read(buf);
  const pass = ew === null || (png.width === ew && png.height === eh);
  console.log(`${pass?"✓":"✗"} ${f}  ${png.width}x${png.height}${ew ? ` (want ${ew}x${eh})` : "  (contact sheet)"}`);
  if (!pass) ok = false;
}
console.log(ok ? "\nAll sizes correct." : "\nSome sizes wrong!");
