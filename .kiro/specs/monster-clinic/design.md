# Design Document

## Overview

Monster Clinic is a Phaser 3 + TypeScript static web game. Game rules live in pure TypeScript modules (`src/core/`) that know nothing about Phaser, so they can be covered by unit and property-based tests. Phaser scenes render state and forward input. All patient content is data in `src/data/cases.json`, validated with a zod schema at build time and by an agent hook on save.

## Architecture

```mermaid
flowchart LR
  subgraph Phaser scenes
    Boot --> Preload --> Title --> Clinic
    Clinic -->|case finished| FactCard
    FactCard -->|next case| Clinic
    FactCard -->|shift over| Results
    Results -->|play again| Clinic
  end
  subgraph Core (pure TS)
    ShiftManager --- ScoreRules
    ShiftManager --- CaseRepository
    ShiftManager --- Rng
  end
  Clinic --> ShiftManager
  Clinic --> Tools[XRay / Stethoscope / Thermometer / Microscope]
  Clinic --> AudioManager
  CaseRepository --> cases.json
```

### Scenes

| Scene | Responsibility |
| --- | --- |
| Boot | Game config, scale mode, load the loading-bar sprite |
| Preload | Load all assets with a progress bar; on error show Retry |
| Title | Title, Start, Settings, disclaimer; first input unlocks audio |
| Clinic | Background, patient, dialog, tool tray, HUD (hearts, score, n/5), diagnosis chart, outcome animation |
| FactCard | Overlay with the fact, source name and Continue |
| Results | Score, badges, conditions seen, Play Again, disclaimer |
| Settings (overlay) | Volumes, mute, °C/°F, text size, reduce motion |

### Screen layout (320×180 base)

```
┌──────────────────────────────────────────────┐
│ ♥♥♥            PATIENT 2/5        SCORE 250  │  HUD (y 0–12)
│  [window]        [lamp]          [cabinet]   │
│                 ┌──────┐   ┌───────────────┐ │
│                 │patient│  │ case notes    │ │  patient 96×96 (48×48 at 2×), centre (160,102)
│                 │ 2×    │  │ • 110 BPM fast│ │  notes panel right (x 214–314)
│                 └──────┘   └───────────────┘ │
│ [dialog box: name + complaint text ........] │  dialog (y 122–148)
│ [XRAY][STETH][THERMO][MICRO]      [CHART ▶]  │  tool tray on desk (y 152–178)
└──────────────────────────────────────────────┘
```

## Components and Interfaces

### Core (no Phaser)

```ts
// src/core/types.ts
export type ToolId = 'xray' | 'stethoscope' | 'thermometer' | 'microscope';
export type Rhythm = 'normal' | 'fast' | 'slow' | 'irregular';
export type BloodView = 'normal' | 'anemia' | 'infection';
export type XrayView = 'normal' | 'fracture' | 'porous' | 'empty';

export interface Findings {
  xray: { view: XrayView; caption: string; region?: { x: number; y: number; r: number } };
  stethoscope: { rhythm: Rhythm; bpm: number; caption: string };
  thermometer: { celsius: number; caption: string };
  microscope: { view: BloodView; caption: string };
}

export interface Case {
  id: string;                 // e.g. "vampire-anemia"
  patient: { name: string; sprite: string; complaint: string };
  findings: Findings;
  keyEvidence: ToolId[];      // tools whose finding points to the answer
  diagnosis: string;          // diagnosis id, defined in the top-level "diagnoses" list
  distractors: [string, string]; // diagnosis ids, also defined in the top-level "diagnoses" list
  fact: { text: string; source: { org: string; url: string }; needsReview?: boolean };
  stretch?: boolean;          // excluded from MVP pool
}

export interface ShiftState {
  cases: Case[];              // 5 selected
  index: number;              // 0..4
  hearts: number;             // 0..3
  score: number;
  results: { caseId: string; correct: boolean; toolsUsed: ToolId[] }[];
}
```

```ts
// src/core/ShiftManager.ts
export class ShiftManager {
  constructor(repo: CaseRepository, rng: Rng);
  start(seed?: number): ShiftState; // picks 5 distinct non-stretch cases; re-seeds the RNG each call (seed defaults to Date.now()). With exactly 5 non-stretch MVP cases, start() always uses all 5, shuffled. The selection logic uses filter(c => !c.stretch) so it generalises when more cases are added.
  current(): Case;
  useTool(tool: ToolId): Findings[ToolId];              // records tool, returns finding
  options(): { id: string; label: string }[];           // 3 shuffled options resolved from the top-level "diagnoses" list
  diagnose(diagnosisId: string): { correct: boolean; points: number; heartsLeft: number };
  next(): 'next-case' | 'results';
  badges(): ('perfect-shift')[]; // perfect-shift: all 5 cases correct. Sharp Eye is a per-case scoring bonus only (+50 pts for ≤2 tools used), not a badge.
}

// src/core/scoreRules.ts
// Sharp Eye bonus (+50) is a per-case scoring bonus only, not a badge.
export const pointsFor = (correct: boolean, toolsUsed: number) =>
  correct ? 100 + (toolsUsed <= 2 ? 50 : 0) : 0;

// src/core/rng.ts — mulberry32 seeded RNG; Math.random only in production seeding
export interface Rng { next(): number; pick<T>(a: T[]): T; shuffle<T>(a: T[]): T[] }
```

### Tools (Phaser)

Every tool implements one interface so the Clinic scene treats them the same way:

```ts
interface ClinicTool {
  id: ToolId;
  activate(scene: Phaser.Scene, c: Case): void;   // show UI, start sound
  deactivate(): void;                             // hide UI, stop sound
  onNote: (text: string) => void;                 // pushes a line to case notes
}
```

- **XRayTool:** draws `patient-<id>-xray` exactly on top of `patient-<id>` and masks it with a `GeometryMask` whose source is a `Graphics` object pre-drawn as a filled circle (radius 20 px at base resolution). To move the lens each frame, update the Graphics object's `x` / `y` properties — Phaser 3 GeometryMask tracks the Graphics game-object transform, so repositioning it moves the mask without redrawing. The game uses `Phaser.AUTO` renderer; no Canvas fallback is needed. Verify the exact mask API (e.g. `createGeometryMask`, `setMask`) with Context7 before implementing. The `xray_lens` ring sprite is positioned on top of the Graphics object and moves with it. A timer checks whether the lens centre is within `findings.xray.region` for 0.5 s.

  Region coordinates are stored in sprite-local pixels (the 48×48 sprite coordinate space, origin at the sprite's top-left corner). The XRayTool converts them to world space at activation time: `worldX = sprite.x - sprite.displayWidth/2 + region.x * sprite.scaleX`, and likewise for Y and R, using the patient sprite's current world position and scale (2× in the clinic scene).
- **StethoscopeTool:** plays `sfx-heart-<rhythm>` in a loop, at a playback rate of `caseBpm / loopBpm` for the case's rhythm (loop base BPMs: normal 72, fast 120, slow 40, irregular ~75; e.g. the vampire's 110 BPM plays `sfx-heart-fast` at rate 110/120 ≈ 0.917). The ECG is a `Phaser.GameObjects.TileSprite` sized to the monitor's visible area, with `ecg-<rhythm>` as its texture; advance `tilePositionX` each frame at a scroll speed scaled by the same `caseBpm / loopBpm` factor so the trace, the sound, and the displayed `<bpm> BPM` text all agree.
- **ThermometerTool:** 1 s fill animation, `sfx-thermo-beep`, shows °C or °F (`F = C × 9/5 + 32`, one decimal).
- **MicroscopeTool:** shows `blood-<view>` inside a circular frame, starting blurred (scaled 0.9, alpha 0.4) and focusing over 0.6 s with `sfx-micro-focus`.

### AudioManager

Single owner of all sounds. Reads volumes and mute from settings, unlocks on first input, pauses on `visibilitychange`, exposes `play(key, opts)`, `loop(key)`, `stop(key)`, `music(key)`.

### Settings

`{ musicVolume: 0.5, sfxVolume: 0.8, muted: false, unit: 'C', textScale: 1, reduceMotion: false }` saved under `monster-clinic:settings` in localStorage, wrapped in try/catch.

### Touch targets

Every interactive element has a touch hit area of at least 24×24 base pixels (= 48 device pixels at 2× scale). Visual icons may be smaller (e.g. 16×16 tool icons) but their `setInteractive` zone is padded to meet this minimum. This applies to tool tray buttons, diagnosis options, dialog dismiss areas and all HUD controls.

## Data Models

### Case pool (MVP + stretch)

`cases.json` has a top-level `"diagnoses"` array — a flat lookup of every diagnosis id used across all cases and distractors:

```json
"diagnoses": [
  { "id": "iron-deficiency-anemia", "label": "Iron-deficiency anemia" },
  { "id": "bone-fracture",          "label": "Bone fracture" },
  { "id": "fever-infection",        "label": "Fever from an infection" },
  { "id": "arrhythmia",             "label": "Irregular heartbeat (arrhythmia)" },
  { "id": "osteoporosis",           "label": "Osteoporosis" },
  { "id": "hypothermia",            "label": "Hypothermia" }
]
```

Each case's `distractors` field stays as `[string, string]` (diagnosis ids). The validation script checks that every id in every case's `diagnosis.id` and `distractors` array exists in the top-level `diagnoses` list. `ShiftManager.options()` resolves labels from that list at runtime.

| id | Patient | Sprite | X-ray | Rhythm / BPM | Temp °C | Blood | Diagnosis id | Key evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| vampire-anemia | Count Pallor | vampire | normal | fast / 110 | 36.8 | anemia | iron-deficiency-anemia | microscope, stethoscope |
| mummy-fracture | Ramses | mummy | fracture | normal / 72 | 36.9 | normal | bone-fracture | xray |
| werewolf-fever | Lupe | werewolf | normal | fast / 115 | 39.4 | infection | fever-infection | thermometer, microscope |
| frank-arrhythmia | Franky | frank | normal | irregular / 78 | 36.7 | normal | arrhythmia | stethoscope |
| skeleton-osteoporosis | Grandma Bonnie | skeleton | porous | normal / 68 | 36.6 | normal | osteoporosis | xray |
| ghost-hypothermia (stretch) | Boo | ghost | empty | slow / 48 | 34.2 | normal | hypothermia | thermometer |

Distractors: pick two other diagnosis ids per case, choosing ones that a careless player might confuse (e.g. vampire → `hypothermia`, `arrhythmia`; werewolf → `iron-deficiency-anemia`, `hypothermia`).

### Example case (`src/data/cases.json`)

```json
{
  "diagnoses": [
    { "id": "iron-deficiency-anemia", "label": "Iron-deficiency anemia" },
    { "id": "bone-fracture",          "label": "Bone fracture" },
    { "id": "fever-infection",        "label": "Fever from an infection" },
    { "id": "arrhythmia",             "label": "Irregular heartbeat (arrhythmia)" },
    { "id": "osteoporosis",           "label": "Osteoporosis" },
    { "id": "hypothermia",            "label": "Hypothermia" }
  ],
  "cases": [
    {
      "id": "vampire-anemia",
      "patient": {
        "name": "Count Pallor",
        "sprite": "vampire",
        "complaint": "I am always tired, even at midnight. I get out of breath on the castle stairs, and I look paler than usual!"
      },
      "findings": {
        "xray": { "view": "normal", "caption": "Bones look normal." },
        "stethoscope": { "rhythm": "fast", "bpm": 110, "caption": "Heart is beating fast: 110 BPM." },
        "thermometer": { "celsius": 36.8, "caption": "Normal temperature." },
        "microscope": { "view": "anemia", "caption": "Fewer red cells, and they look small and pale." }
      },
      "keyEvidence": ["microscope", "stethoscope"],
      "diagnosis": "iron-deficiency-anemia",
      "distractors": ["hypothermia", "arrhythmia"],
      "fact": {
        "text": "Red blood cells use hemoglobin, which needs iron, to carry oxygen. With too little iron, red cells become small and pale, so the heart beats faster to deliver enough oxygen.",
        "source": { "org": "TODO verify: MedlinePlus / NHS", "url": "TODO" },
        "needsReview": true
      }
    }
  ]
}
```

The top-level `diagnoses` list is the single source of truth for diagnosis labels. `ShiftManager.options()` reads from it. The validation script checks that every `diagnosis` id and every entry in `distractors` resolves to an entry in `diagnoses`.

Fact text drafts for all cases are in `docs/PRD.md` §9. They stay `needsReview: true` until a human checks the source and fills in the URL.

## Asset Manifest

All art is original pixel art in the project palette (`.kiro/steering/art-and-audio.md`). Paths are under `public/assets/`.

| Key | File | Size | Description |
| --- | --- | --- | --- |
| patient-vampire | sprites/patients/vampire.png | 48×48 | Pale lavender face, black slicked hair with widow's peak, tired red eyes with dark circles, tiny fangs, high red collar and black cape |
| patient-vampire-xray | sprites/patients/vampire_xray.png | 48×48 | Same silhouette, dark blue body, normal skull, spine, clavicles, ribs, upper-arm bones |
| patient-mummy | sprites/patients/mummy.png | 48×48 | Bandaged head and body, yellow glowing eyes in a dark slit, left arm in a blue sling (visual hint) |
| patient-mummy-xray | sprites/patients/mummy_xray.png | 48×48 | Skeleton with a visible gap and offset in the left upper-arm bone, circled |
| patient-werewolf | sprites/patients/werewolf.png | 48×48 | Brown fur, pointed ears, pale snout, yellow eyes, flushed red cheeks, a sweat drop, purple plaid shirt |
| patient-werewolf-xray | … | 48×48 | Normal skeleton, ear silhouette kept |
| patient-frank | sprites/patients/frank.png | 48×48 | Green flat-top head, stitched scar, neck bolts, dark jacket, small lightning-bolt pin |
| patient-frank-xray | … | 48×48 | Normal skeleton |
| patient-skeleton | sprites/patients/skeleton.png | 48×48 | Elderly skeleton with grey hair bun, reading glasses, purple shawl |
| patient-skeleton-xray | … | 48×48 | Skeleton drawn dimmer with a dotted, porous texture |
| patient-ghost (stretch) | sprites/patients/ghost.png | 48×48 | White sheet ghost, blue scarf, shiver marks |
| patient-ghost-xray (stretch) | … | 48×48 | Empty silhouette with "???" |
| tool-xray / stethoscope / thermometer / microscope / chart | sprites/tools/*.png | 16×16 | Tool tray icons with 1 px outline |
| blood-normal / anemia / infection | sprites/blood/*.png | 64×64 | Round slide. Normal: many red discs with pale centres. Anemia: fewer, smaller, paler discs. Infection: red discs plus several larger purple-nucleus white cells |
| ecg-normal / fast / slow / irregular | sprites/ecg/*.png | 96×24 (irregular: 192×24) | Green trace on dark grid; tileable horizontally. The irregular strip is 192 px wide so the repeating boundary is not obvious at typical display sizes, while still tiling correctly in a TileSprite. |
| bg-clinic | backgrounds/clinic_night.png | 320×180 | Night clinic: moonlit window left, hanging red lamp with soft light cone centre, eye chart, wooden cabinet with jars and a skull ornament right, checker floor, wooden desk along the bottom (tool tray) |
| ui-panel | sprites/ui/panel.png | 24×24 | 9-slice panel, 8 px corners |
| ui-button / ui-button-pressed | sprites/ui/button*.png | 24×16 | 9-slice red button |
| ui-stamp-cured | sprites/ui/stamp_cured.png | ~40×20 | Green rubber stamp "CURED", slightly rotated |
| ui-xray-lens | sprites/ui/xray_lens.png | 48×48 | Ring with handle, inner radius 20 |
| ui-heart-full / ui-heart-empty | sprites/ui/heart_*.png | 9×8 | HUD hearts |
| cover | (repo) docs/cover_1280x720.png | 1280×720 | Devpost/YouTube thumbnail: all patients in a row, title "MONSTER CLINIC", subtitle "NIGHT SHIFT" |

Fonts: Orbitron (SIL OFL) for the game name on the title screen only; Nunito (SIL OFL), a plain non-pixel sans-serif, for all other text. Sizes at base resolution: title 14 px, headings and HUD 9 px, body 8 px. Text boxes size themselves to their text. Include the font licence files.

## Audio Manifest

All chiptune, original, generated or composed by the team. `.ogg` + `.mp3` in `public/assets/audio/`.

| Key | Type | Length | Description |
| --- | --- | --- | --- |
| music-night-shift | music, loop | ~35 s (16 bars, 110 BPM, A minor) | Spooky-cute: triangle bass on roots, 25% pulse lead melody using the harmonic-minor G#, 12.5% pulse arpeggios in bars 9–16, noise hi-hat and kick/snare. Chords: Am F C E · Am Dm E Am · F C Dm E · Am F E Am |
| music-results | jingle | ~4 s | Short triumphant cadence in A major |
| sfx-ui-click | sfx | 40 ms | Tiny square tick |
| sfx-tool-select | sfx | 90 ms | Two-note upward blip |
| sfx-dialog-blip | sfx | 30 ms | Very short pulse; pitch varied in code per letter |
| sfx-patient-arrive | sfx | 0.9 s | Doorbell "ding-dong" (E5 → C5) |
| sfx-xray-on | sfx | 0.3 s | Rising zap |
| sfx-xray-hum | loop | 1.0 s | Low buzz at 110 Hz with soft tremolo; seamless |
| sfx-heart-normal | loop | 3.33 s | 4 lub-dub beats at 72 BPM, soft triangle thumps. **Loop base BPM: 72** |
| sfx-heart-fast | loop | 2.0 s | 4 beats at 120 BPM. **Loop base BPM: 120** |
| sfx-heart-slow | loop | 3.0 s | 2 beats at 40 BPM. **Loop base BPM: 40** |
| sfx-heart-irregular | loop | 4.0 s | Uneven gaps between beats. **Loop base BPM: ~75** |

**Heartbeat playback rate:** each case keeps its own BPM (110, 115, etc.) and plays the loop for its rhythm at `rate = caseBpm / loopBpm` (e.g. the vampire's 110 BPM plays `sfx-heart-fast` at 110/120 ≈ 0.917). The ECG scroll speed is scaled by the same factor, so the sound, the trace, and the displayed BPM text always agree.
| sfx-thermo-beep | sfx | 0.5 s | Three short 2 kHz beeps |
| sfx-micro-focus | sfx | 0.6 s | Upward sweep with two clicks |
| sfx-correct | sfx | 0.5 s | Rising arpeggio C5–E5–G5–C6 |
| sfx-wrong | sfx | 0.6 s | Descending two-note buzzer |
| sfx-cured | sfx | 1.2 s | Mini fanfare + stamp thud |
| sfx-worse | sfx | 0.8 s | Wobbly descending "uh-oh" |

## Error Handling

- **Asset load failure:** Preload catches `loaderror`, lists the failed key in dev builds, and shows a Retry button.
- **Invalid case data:** the build fails (zod) and the agent hook reports which case and field. A `TODO` or missing source URL is a hard error in production builds (`NODE_ENV=production`) and a warning in dev builds, so content work can proceed before sources are verified.
- **Audio locked / unsupported:** AudioManager no-ops silently; captions keep the game playable.
- **localStorage blocked:** settings fall back to memory.
- **Portrait orientation:** overlay asks to rotate; the game pauses.

## Testing Strategy

- **Unit (Vitest):** `pointsFor`, °C→°F conversion, `ShiftManager` transitions (correct, wrong, hearts to 0, last case → results), RNG determinism with a fixed seed.
- **Property-based (fast-check):** see Correctness Properties below; run on every `npm run test`.
- **Schema test:** load `cases.json`, validate every case, assert all `diagnosis` and `distractors` ids resolve in the top-level `diagnoses` list, and assert no `TODO` URLs in production builds (warning in dev).
- **E2E smoke (Playwright):** start game, use all four tools on case 1, diagnose, see fact card, finish shift, see results. Screenshots saved for visual review.
- **Manual QA:** keyboard-only playthrough, muted playthrough, phone in landscape, reduce-motion on.

## Correctness Properties

1. **Solvable:** for every case, at least one tool in `keyEvidence` has a non-normal finding, and no distractor's own case shares that exact set of abnormal findings.
2. **Valid options:** for every case and any RNG seed, `options()` returns exactly 3 distinct ids, one of which is the correct diagnosis, and every id resolves to a label in the top-level `diagnoses` list.
3. **Shift selection:** for any seed, `start()` returns 5 distinct non-stretch cases. With exactly 5 non-stretch cases in the MVP pool, this is always all 5 shuffled; the filter-based logic generalises when more cases are added.
4. **Score bounds:** for any sequence of diagnoses, `0 ≤ score ≤ 5 × 150` and score only increases on correct answers.
5. **Hearts:** hearts never go below 0 and decrease by exactly 1 per wrong answer; the shift ends when hearts reach 0.
6. **Temperature conversion:** for any °C in [30, 45], converting to °F and back stays within 0.1.
7. **Medical ranges:** every `bpm` is consistent with its rhythm label (normal 60–100, fast > 100, slow < 60), and every temperature caption label matches the reference ranges in `medical-accuracy.md`.
