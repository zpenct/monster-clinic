// Asset size check. Run: node scripts/_check-sizes.mjs
import { PNG } from "pngjs";
import fs from "fs";

const A = "public/assets";
const S = `${A}/sprites`;
const patients = ["vampire", "mummy", "werewolf", "frank", "skeleton", "ghost"];
const cases = [
  "vampire-anemia",
  "mummy-fracture",
  "werewolf-fever",
  "skeleton-osteoporosis",
  "frank-arrhythmia",
  "ghost-hypothermia",
];

const checks = [
  // full 640x360 screens
  ...["clinic", "desk", "board", "townmap", "title", "dawn"].map((n) => [`${A}/backgrounds/${n}.png`, 640, 360]),
  // patients: 6 frames of 128x128
  ...patients.map((n) => [`${S}/patients/${n}_128.png`, 768, 128]),
  // tool icons and in-use props
  ...["xray", "stethoscope", "thermometer", "microscope"].map((n) => [`${S}/tools/${n}.png`, 64, 64]),
  [`${S}/tools/big_stethoscope.png`, 96, 96],
  [`${S}/tools/big_thermometer.png`, 56, 144],
  [`${S}/tools/big_microscope.png`, 160, 160],
  [`${S}/tools/big_xray.png`, 288, 192],
  [`${S}/tools/big_ecg.png`, 224, 112],
  // X-ray films, blood views, ECG strips
  ...cases.map((c) => [`${S}/xray/${c}.png`, 256, 160]),
  ...["normal", "anemia", "infection"].map((n) => [`${S}/blood/${n}.png`, 128, 128]),
  ...["normal", "fast", "slow"].map((n) => [`${S}/ecg/${n}.png`, 192, 48]),
  [`${S}/ecg/irregular.png`, 384, 48],
  // UI nine-slice sources
  [`${S}/ui/panel.png`, 24, 24],
  [`${S}/ui/button.png`, 24, 24],
  [`${S}/ui/clue_card.png`, 32, 32],
  [`${S}/ui/heart_full.png`, 16, 16],
  ["docs/cover_1280x720.png", 1280, 720],
];

let ok = true;
for (const [f, ew, eh] of checks) {
  const png = PNG.sync.read(fs.readFileSync(f));
  const pass = png.width === ew && png.height === eh;
  console.log(`${pass ? "OK " : "BAD"} ${f}  ${png.width}x${png.height}${pass ? "" : ` (want ${ew}x${eh})`}`);
  if (!pass) ok = false;
}
console.log(ok ? "\nAll sizes correct." : "\nSome sizes wrong!");
process.exit(ok ? 0 : 1);
