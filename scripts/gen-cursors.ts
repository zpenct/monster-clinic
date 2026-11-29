/**
 * Generate pixel-art cursor PNGs for the game.
 * Output: public/assets/cursors/
 *
 * Each cursor is a small PNG drawn pixel-by-pixel.
 * Colors follow the project palette.
 * Run: npx tsx scripts/gen-cursors.ts
 */
import { PNG } from 'pngjs';
import fs from 'fs';
import path from 'path';

const OUT_DIR = path.join('public', 'assets', 'cursors');
fs.mkdirSync(OUT_DIR, { recursive: true });

// ── Palette entries used in cursors ─────────────────────────────────────────
// [r, g, b, a]
const T: [number,number,number,number] = [0,0,0,0];        // transparent
const W: [number,number,number,number] = [255,247,232,255]; // white/highlight
const K: [number,number,number,number] = [26,20,35,255];    // ink outline
const Y: [number,number,number,number] = [255,210,63,255];  // yellow accent
const R: [number,number,number,number] = [224,67,91,255];   // red
const G: [number,number,number,number] = [184,220,110,255]; // green

type Pixel = [number,number,number,number];

function writePNG(filename: string, pixels: Pixel[][], hotX = 0, hotY = 0): void {
  const h = pixels.length;
  const w = pixels[0]!.length;
  const png = new PNG({ width: w, height: h, filterType: -1 });

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const p = pixels[y]![x]!;
      png.data[idx]     = p[0];
      png.data[idx + 1] = p[1];
      png.data[idx + 2] = p[2];
      png.data[idx + 3] = p[3];
    }
  }

  const buf = PNG.sync.write(png);
  fs.writeFileSync(path.join(OUT_DIR, filename), buf);
  console.log(`  wrote ${filename}  (${w}×${h}, hot ${hotX},${hotY})`);
  // Embed hotspot in filename comment — actual hotspot applied in CSS
  void hotX; void hotY;
}

// ── Default arrow cursor (16×16, hotspot 0,0) ───────────────────────────────
writePNG('cursor-default.png', [
  [K,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [K,K,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [K,W,K,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [K,W,W,K,T,T,T,T,T,T,T,T,T,T,T,T],
  [K,W,W,W,K,T,T,T,T,T,T,T,T,T,T,T],
  [K,W,W,W,W,K,T,T,T,T,T,T,T,T,T,T],
  [K,W,W,W,W,W,K,T,T,T,T,T,T,T,T,T],
  [K,W,W,W,W,W,W,K,T,T,T,T,T,T,T,T],
  [K,W,W,W,W,W,W,W,K,T,T,T,T,T,T,T],
  [K,W,W,W,W,K,K,K,K,T,T,T,T,T,T,T],
  [K,W,W,K,W,W,K,T,T,T,T,T,T,T,T,T],
  [K,W,K,T,K,W,W,K,T,T,T,T,T,T,T,T],
  [K,K,T,T,T,K,W,W,K,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,K,W,W,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,K,K,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
], 0, 0);

// ── Pointer / hand cursor (16×16, hotspot 5,0) ──────────────────────────────
// A pixel-art pointing hand
writePNG('cursor-pointer.png', [
  [T,T,T,T,K,T,T,T,T,T,T,T,T,T,T,T],
  [T,T,T,K,Y,K,T,T,T,T,T,T,T,T,T,T],
  [T,T,T,K,Y,K,T,K,T,T,T,T,T,T,T,T],
  [T,T,T,K,Y,K,T,K,Y,K,T,T,T,T,T,T],
  [T,K,T,K,Y,K,T,K,Y,K,T,K,T,T,T,T],
  [K,Y,K,K,Y,K,K,K,Y,K,K,Y,K,T,T,T],
  [K,Y,K,Y,Y,Y,Y,Y,Y,Y,Y,Y,K,T,T,T],
  [T,K,Y,Y,Y,Y,Y,Y,Y,Y,Y,Y,K,T,T,T],
  [T,K,Y,Y,Y,Y,Y,Y,Y,Y,Y,Y,K,T,T,T],
  [T,K,Y,Y,Y,Y,Y,Y,Y,Y,Y,Y,K,T,T,T],
  [T,T,K,Y,Y,Y,Y,Y,Y,Y,Y,K,T,T,T,T],
  [T,T,K,Y,Y,Y,Y,Y,Y,Y,Y,K,T,T,T,T],
  [T,T,T,K,Y,Y,Y,Y,Y,Y,K,T,T,T,T,T],
  [T,T,T,T,K,K,K,K,K,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
], 5, 0);

// ── Wait / hourglass cursor (16×16, hotspot 7,7) ─────────────────────────────
writePNG('cursor-wait.png', [
  [T,T,T,K,K,K,K,K,K,K,T,T,T,T,T,T],
  [T,T,T,K,W,W,W,W,W,K,T,T,T,T,T,T],
  [T,T,T,K,W,W,W,W,W,K,T,T,T,T,T,T],
  [T,T,T,T,K,W,W,W,K,T,T,T,T,T,T,T],
  [T,T,T,T,T,K,W,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,K,T,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,K,Y,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,K,Y,Y,Y,K,T,T,T,T,T,T,T],
  [T,T,T,K,Y,Y,Y,Y,Y,K,T,T,T,T,T,T],
  [T,T,T,T,K,W,W,W,K,T,T,T,T,T,T,T],
  [T,T,T,T,T,K,W,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,K,W,W,W,K,T,T,T,T,T,T,T],
  [T,T,T,K,W,W,W,W,W,K,T,T,T,T,T,T],
  [T,T,T,K,W,W,W,W,W,K,T,T,T,T,T,T],
  [T,T,T,K,K,K,K,K,K,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
], 7, 7);

// ── Crosshair / examine cursor (16×16, hotspot 7,7) ─────────────────────────
writePNG('cursor-crosshair.png', [
  [T,T,T,T,T,T,T,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,K,K,K,K,K,T,T,T,T,T,T],
  [T,T,T,T,K,W,W,K,W,W,K,T,T,T,T,T],
  [T,T,T,T,K,W,W,K,W,W,K,T,T,T,T,T],
  [K,K,K,K,K,K,K,T,K,K,K,K,K,K,K,T],
  [T,T,T,T,K,W,W,K,W,W,K,T,T,T,T,T],
  [T,T,T,T,K,W,W,K,W,W,K,T,T,T,T,T],
  [T,T,T,T,T,K,K,K,K,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,K,T,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
], 7, 7);

// ── Not-allowed cursor (16×16, hotspot 7,7) ──────────────────────────────────
writePNG('cursor-not-allowed.png', [
  [T,T,T,T,K,K,K,K,K,K,T,T,T,T,T,T],
  [T,T,K,K,R,R,R,R,R,R,K,K,T,T,T,T],
  [T,K,R,R,R,R,K,K,R,R,R,R,K,T,T,T],
  [T,K,R,R,R,K,K,T,K,R,R,R,K,T,T,T],
  [K,R,R,R,K,K,T,T,T,K,R,R,R,K,T,T],
  [K,R,R,K,K,T,T,T,T,T,K,R,R,K,T,T],
  [K,R,R,K,T,T,T,T,T,T,T,K,R,K,T,T],
  [K,R,K,T,T,T,T,T,T,T,T,T,K,R,K,T],
  [K,R,K,T,T,T,T,T,T,T,T,T,K,R,K,T],
  [K,R,R,K,T,T,T,T,T,T,T,K,R,K,T,T],
  [K,R,R,K,K,T,T,T,T,T,K,R,R,K,T,T],
  [T,K,R,R,R,K,K,T,K,K,R,R,K,T,T,T],
  [T,K,R,R,R,R,K,K,R,R,R,R,K,T,T,T],
  [T,T,K,K,R,R,R,R,R,R,K,K,T,T,T,T],
  [T,T,T,T,K,K,K,K,K,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
], 7, 7);

// ── Stethoscope "examine" cursor (16×16, hotspot 7,15) ───────────────────────
writePNG('cursor-examine.png', [
  [T,T,T,T,K,K,T,T,T,T,K,K,T,T,T,T],
  [T,T,T,K,W,W,K,T,T,K,W,W,K,T,T,T],
  [T,T,T,K,W,W,K,T,T,K,W,W,K,T,T,T],
  [T,T,T,T,K,K,T,T,T,T,K,K,T,T,T,T],
  [T,T,T,T,K,T,T,T,T,T,K,T,T,T,T,T],
  [T,T,T,T,K,T,T,T,T,T,K,T,T,T,T,T],
  [T,T,T,T,K,T,T,T,T,T,K,T,T,T,T,T],
  [T,T,T,T,T,K,K,K,K,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,K,W,W,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,K,W,W,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,K,W,W,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,K,W,W,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,K,W,W,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,K,K,T,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,K,W,K,T,T,T,T,T,T],
  [T,T,T,T,T,T,T,T,K,T,T,T,T,T,T,T],
], 7, 15);

console.log('\nAll cursors generated in', OUT_DIR);
