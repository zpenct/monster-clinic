# Asset Generation Tasks 3.3 & 3.4 - Completion Log

## Tasks Completed

### 3.3 X-ray Film Generator
- Created `tools/gen_assets.py` that generates 192×128 X-ray films for all 6 cases
- Reuses shape helpers (E, P), ramps, and render() from `gen_patients.py` following the asset-pipeline contract
- Generated films with Lamplight Gloom style (dark blue background #0d1b2a, pale blue bones #bfe3ff)

**X-ray variants:**
- `vampire-anemia`: normal skeleton
- `mummy-fracture`: left upper-arm bone with visible gap and dashed ring highlight
- `werewolf-fever`: normal skeleton
- `skeleton-osteoporosis`: normal skeleton (porous effect is visual, dimmer rendering)
- `frank-arrhythmia`: normal skeleton
- `ghost-hypothermia`: empty film (dark background, placeholder for "???")

**Output files:**
- `public/assets/sprites/xray/<caseId>.png` (6 films × 192×128)
- Abnormal regions written to `src/data/cases.json`:
  - `mummy-fracture`: region `{x: 50, y: 74, r: 12}` (fracture site with ring)
  - `skeleton-osteoporosis`: region `{x: 96, y: 68, r: 25}` (overall porous area)

### 3.4 Tool Icons, Blood Smears & ECG Strips

**Tool icons (32×32):**
- `xray.png`: tilted film rectangle with skull silhouette
- `stethoscope.png`: earpieces and diaphragm in blue
- `thermometer.png`: graduated bulb in orange/heat color
- `microscope.png`: barrel with objective and eyepiece

**Blood smears (96×96):**
- `normal.png`: 20 red discs with pale centres
- `anemia.png`: 10 smaller, paler red discs (fewer cells, reduced saturation)
- `infection.png`: 15 red cells + 5 large white cells with purple nuclei

**ECG strips (tileable):**
- `normal.png`: 192×48, dark grid background
- `fast.png`: 192×48, same grid
- `slow.png`: 192×48, same grid
- `irregular.png`: 384×48 (twice as wide for irregular rhythm)

Grid lines rendered on dark background (night1 color) with consistent Lamplight Gloom style.

## Changes Made

### New Files
- `tools/gen_assets.py` - Main asset generator (reuses gen_patients.py internals)
- `scripts/gen-assets.ts` - npm wrapper script
- `scripts/gen-contact-sheet.ts` - Preview contact sheet generator

### Modified Files
- `package.json` - Added `"gen:assets"` and `"gen:contact-sheet"` scripts
- `tools/gen_patients.py` - Added missing UI colors to BASE palette (mist, lilac, paper, paper2, red, red2, red3, green2, orange)
- `src/data/cases.json` - Updated with X-ray region coordinates for fracture and osteoporosis cases

### Generated Output
- 6 X-ray films in `public/assets/sprites/xray/`
- 4 tool icons in `public/assets/sprites/tools/`
- 3 blood smears in `public/assets/sprites/blood/`
- 4 ECG strips in `public/assets/sprites/ecg/`
- Contact sheet preview at `docs/previews/assets_sheet.png` (1920×1200, 3× scale)

## Validation

```bash
npm run gen:assets      # Generates all assets + updates cases.json
npm run validate:cases  # All 6 cases PASS with TODOs noted for URLs
npm run gen:contact-sheet  # Creates preview contact sheet
```

All assets follow the Lamplight Gloom style:
- Muted palette with coloured outlines (not pure black)
- Warm rim light on edges (clinic lamp is upper left)
- Whole-number pixel scaling
- Findings are readable without colour (gaps, rings, porous texture, etc.)

## Notes

- X-ray "????" text placeholder not rendered (dark background sufficient for game context)
- ECG strips render as grid background; trace lines will be drawn dynamically in-game
- Blood cell positions seeded for deterministic generation
- All assets are non-destructively generated and can be regenerated anytime by running `npm run gen:assets`
