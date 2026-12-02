# Design Document (v2)

## Overview

Monster Clinic: The Long Fog is a Phaser 3 + TypeScript static web game. Rules live in pure TypeScript (`src/core/`) so they can be unit- and property-tested; Phaser scenes render state and forward input. All content (diagnoses, cases with dialogue and clues, story beats, town map) is JSON in `src/data/`, validated with zod in `prebuild` and by an agent hook on save.

Visual reference: the storyboard pages in `docs/concept/` (page1 Talk, page2 Evidence board, page3 Town map). Storyboard pixels × 0.32 = base pixels (the pages are 2000 px wide exports of a 640 px layout); the constants are in `src/ui/layout.ts`. Examine has no storyboard page; it was designed in the same style (patient left, tool tray and results in the right-hand panel).

## Architecture

```mermaid
flowchart LR
  subgraph Scenes
    Boot --> Preload --> Title --> Prologue --> NightCard --> Clinic
    Clinic -->|EVIDENCE tab| EvidenceBoard
    EvidenceBoard -->|BACK| Clinic
    EvidenceBoard -->|cured / worse| FactCard
    FactCard -->|next patient| Clinic
    FactCard -->|night done| NightEnd --> NightCard
    FactCard -->|night 3 done| TownMap
    FactCard -->|reputation 0| Results
    Clinic -->|TOWN MAP tab| TownMap
    TownMap -->|BACK| Clinic
    TownMap -->|report done| Results
    Results -->|Retry night| NightCard
    Results -->|Play again| Title
  end
  subgraph Clinic views
    TalkView --- ExamineView
    ExamineView --- Tools[X-ray, Stethoscope, Thermometer, Microscope]
  end
  subgraph Core (pure TS)
    Runtime --- StoryManager --- CaseSession
    Runtime --- NightClock
    townmap.ts
    scoreRules --- Rng --- SaveStore
  end
  Clinic --> Runtime
  EvidenceBoard --> Runtime
  TownMap --> townmap.ts
  StoryManager --> Data[(diagnoses, cases, story, townmap .json)]
```

`Runtime` (`src/core/runtime.ts`) is the one place scenes get the story, the open `CaseSession` and the clock from. It also owns the rules that span a patient: a tool's clue and 10 minutes count once, `submitDiagnosis` / `finishCase` (a patient can be finished once), `retryNight`, `endRun`.

### Scenes and views

| Scene / view | Responsibility |
| --- | --- |
| Boot, Preload | 640×360 config (AUTO, pixelArt, FIT, integer render scale); wait for fonts; load all assets with progress + Retry; create the six `patient-*-idle` animations |
| Title | Name on the foggy town (`bg-title`), drifting fog, Start, Continue (only for an unfinished saved run, or the report phase), disclaimer; first input unlocks audio |
| Prologue | Three typewriter panels from `story.json` (text box in the sky, then on the clinic floor), Skip, then the Mayor's letter on the desk; BEGIN SHIFT |
| NightCard | "NIGHT 1" over "The 41st night of fog", stepped fade in and out |
| Clinic | HUD (night, clock, hearts, score, fog night), patient + name plate, right-hand panel, tab bar; hosts TalkView and ExamineView |
| TalkView | Dialogue box with typewriter, three question buttons (two allowed), question squares, RESTART |
| ExamineView | Tray of four tool cards and the findings list; one tool at a time fills the panel with BACK and an action button |
| EvidenceBoard | Corkboard scene: clue cards left, three diagnosis cards right, strings, hint box, CURED / WORSE stamp |
| FactCard | Patient portrait with stamp, the right diagnosis if worse, the fact and its source, Continue |
| NightEnd | The night's letter on the desk, Continue starts the next night |
| TownMap | Map, pins, layer rows (Fever, Bone, Cold, Fog), drifting fog; "report" mode adds the two questions and the John Snow card |
| Results | Clinic Closed (Retry the night), Dawn ending, Partial ending (Look at the map); score, hearts, badges, disclaimer |
| Settings (overlay) | Not built yet (Requirement 11) |

### Screen layouts (640×360 base)

All numbers are base pixels and live in `src/ui/layout.ts`. Top bar 0–24; patient frame 128×128 centred at (192, 154); name plate (127, 234, 131×28); right-hand panel (310, 43, 305×256); tab bar at y 340.

```
TALK / EXAMINE (page1 + designed)
┌──────────────────────────────────────────────────────────────┐
│ NIGHT 1/3  22:10       HOLLOWMERE CLINIC    ♥♥♥  SCORE 0  FOG·41│ top bar
│ [window] (lamp) [poster]  ┌───────────────────────────────────┐ │
│        ╭───────╮          │ COUNT PALLOR         QUESTIONS ■■ │ │ panel x310–615
│        │patient│          │ ┌───────────────────────────────┐ │ │
│        │128×128│          │ │ dialogue (typewriter)       ▼ │ │ │ dialogue 326,78 274×72
│        ╰───────╯          │ └───────────────────────────────┘ │ │
│  [name plate]             │ ASK COUNT PALLOR · CHOOSE 2        │ │
│                           │ [question 1] [question 2] [q 3]    │ │ buttons 274×27, 5 apart
│                           │ hint                      RESTART  │ │
│ [TALK][EXAMINE][EVIDENCE · n][TOWN MAP]                         │ tabs y340
└──────────────────────────────────────────────────────────────┘

EXAMINE tray: four cards 64×88 (X-RAY, HEART, TEMP, BLOOD) at y78, x 326 + 70·i;
  "USED n/4" at the top right; FINDINGS list from y198 (4 lines, 14 apart).
EXAMINE tool: stage y50–243, caption line y250, clue line y264,
  BACK (left) and the action button (right) at y283.
  X-ray      light box 288×192 at (319, 50), film window 256×160 at (335, 66)
  Stethoscope monitor 224×112 at (330, 54); chest target (192, 207) on the patient
  Thermometer prop 56×144 at x344; readout at x430
  Microscope ring 160×160 centred in the panel
```

```
EVIDENCE BOARD (page2): full-screen scene, 640×360
  header y13: title, "patient · Night n", step text, BACK, CLEAR STRINGS
  clue cards   x28, y50 + 48·i, 160×44   (up to six: two answers, four tools)
  diagnosis    x436, y58 + 80·i, 176×64  (three, shuffled with the seeded RNG)
  hint box     (211, 306) 208×52          stamp lands at (320, 190)
  strings      cubic curves from a clue card's right edge to a diagnosis card's left edge

TOWN MAP (page3): full-screen scene
  map interior 422×314 at (15, 31); panel (454, 30) 172×318
  layer rows   x463, y51 + 27·i, 154×24
  question     y165 (q2: y162); options y210, 31 apart, 154×25 (q2: y192, 48 apart, 154×44)
  hint box     y306, 154×44
```

Pin positions are map-local pixels (0–422, 0–314) so they line up with the landmarks drawn by `tools/gen_backgrounds.py` (map-local = screen − (15, 31)).

## Components and Interfaces (core, no Phaser)

```ts
// src/core/types.ts (excerpt; unchanged parts are as in v2 of this document)
export type ToolId = 'xray' | 'stethoscope' | 'thermometer' | 'microscope';
export type Rhythm = 'normal' | 'fast' | 'slow' | 'irregular';
export type BloodView = 'normal' | 'anemia' | 'infection';
export type XrayView = 'normal' | 'fracture' | 'porous' | 'empty';
export type PinType = 'fever' | 'bone' | 'cold' | 'other';

export interface Clue { id: string; text: string; source: 'talk' | ToolId; supports: string[] }
export interface Question { id: string; text: string; answer: string; clue?: Clue }

export interface Findings {
  xray: { view: XrayView; film: string; caption: string; region?: { x: number; y: number; r: number }; clue: Clue };
  stethoscope: { rhythm: Rhythm; bpm: number; caption: string; clue: Clue };
  thermometer: { celsius: number; caption: string; clue: Clue };
  microscope: { view: BloodView; caption: string; clue: Clue };
}

export interface Case {
  id: string;
  patient: { name: string; species: string; sprite: string; place: string; complaint: string };
  questions: [Question, Question, Question];
  findings: Findings;            // X-ray region is in film pixels (256×160)
  diagnosis: string;
  distractors: [string, string];
  worse: string;
  fact: { text: string; source: { org: string; url: string }; needsReview?: boolean };
  pin: { type: PinType; x: number; y: number };   // map-local px, 0..422 × 0..314
}

export interface TownPlace { id: string; label: string; x: number; y: number }
export interface BackgroundCase { id: string; type: PinType; x: number; y: number; night: number }  // night 1..3
export interface TownMapData { places: TownPlace[]; background: BackgroundCase[] }
```

```ts
// src/core/CaseSession.ts
export const MAX_STRINGS_PER_DIAGNOSIS = 3;
export type TieResult = 'tied' | 'untied' | 'full' | 'no-such-clue' | 'no-such-diagnosis';

export class CaseSession {
  constructor(c: Case, rng: Rng);
  ask(questionId: string): { answer: string; clue?: Clue };   // throws on a third different question
  asked(): string[]; questionsLeft(): number;
  useTool(tool: ToolId): Findings[ToolId];                    // the clue is added once
  usedTools(): ToolId[];
  options(): DiagnosisDef[];                                  // 3 ids, shuffled once (labels come from Runtime)
  toggleString(clueId: string, dxId: string): TieResult;      // only clues the player has; max 3 per card
  clearStrings(): void;
  stringCount(dxId: string): number;
  strings(): { clueId: string; dxId: string }[];
  supportingCount(dxId: string): number;                      // clues collected that support dxId
  supportingStrings(dxId: string): Clue[];                    // tied clues that support dxId
  attempts(): number;                                         // DIAGNOSE presses so far
  diagnose(dxId: string): 'cured' | 'needs-proof' | 'worse';
}
```

`diagnose` is the proof rule: a wrong id is `worse`; the correct id is `cured` only with **at least two supporting strings, at least one from a tool**, otherwise `needs-proof`. Collected but untied clues do not count.

```ts
// src/core/runtime.ts  (singleton via runtime())
export class Runtime {
  readonly data: LoadedGameData;     // cases, diagnoses, nights, report, story, townMap
  readonly story: StoryManager;
  readonly clock: NightClock;        // starts at 22:00; a new question +10, a new tool +10 minutes
  uiTab: 'talk' | 'examine';         // the clinic tab to return to after Evidence or Town Map
  newRun(seed?: number): RunState;  continueRun(): RunState | null;
  hasRun(): boolean;  ensureRun(): void;  inReport(): boolean;  endRun(): void;   // endRun clears the save
  nextNight(): void;  retryNight(): void;
  nightNumber(): number;  fogNight(): number;  patientNumber(): number;
  currentCase(): Case;  session(): CaseSession;  diagnosisLabel(id: string): string;
  useTool<T extends ToolId>(tool: T): { finding: Findings[T]; firstUse: boolean };   // clue + 10 min once
  toolClues(): Clue[];
  submitDiagnosis(dxId: string): 'cured' | 'needs-proof' | 'worse';
  finishCase(result: 'cured' | 'worse'): CaseOutcome;   // once per patient
}
export interface CaseOutcome {
  next: 'next-case' | 'night-end' | 'report' | 'closed';
  finished: Case;  cured: boolean;  firstTry: boolean;  tools: number;  points: number;
}

// src/core/StoryManager.ts
export class StoryManager {
  constructor(data: GameData, save: SaveStore, rng: Rng);
  newRun(seed?: number): RunState;      // seed defaults to Date.now()
  continueRun(): RunState | null;
  currentCase(): Case;
  finishCase(r: { outcome: 'cured' | 'worse'; firstTry: boolean; tools: number }): 'next-case' | 'night-end' | 'report' | 'closed';
  startNextNight(): void;
  retryNight(): void;                   // restores the snapshot taken at night start
  answerReport(q: 'q1' | 'q2', optionId: string): boolean;   // points only for a correct FIRST answer, once
  ending(): 'dawn' | 'partial';
  badges(): ('perfect-night-1' | 'perfect-night-2' | 'perfect-night-3' | 'outbreak-solver')[];
  snapshot(): RunState;
}

// src/core/townmap.ts  (pure)
export function mapPins(src: { cases; background; treated: string[]; night: number; all?: boolean }): MapPin[];
export const DEFAULT_LAYERS: Layers;                 // fever, bone, fog on; cold off
export function layerShows(type: PinType, layers: Layers): boolean;   // "other" pins always show
export function hiddenByFog(pin, patches: Rect[], layers: Layers): boolean;
export function visiblePins(pins: MapPin[], layers: Layers, patches: Rect[]): MapPin[];
export function nearestPlace(places: TownPlace[], p): TownPlace;

// src/core/scoreRules.ts
export const caseScore = (cured: boolean, tools: number) => (cured ? 100 + (tools <= 2 ? 50 : 0) : 0);
export const reportScore = (correctFirstTry: boolean) => (correctFirstTry ? 200 : 0);
```

Notes:
- A "wrong" diagnosis ends the case (`worse`), costs 1 reputation and still shows the fact card. `needs-proof` does not end the case and costs nothing.
- `firstTry` is true when the first DIAGNOSE press was the final one. It is recorded in the run state; the Perfect Night badge currently counts cured patients only.
- Perfect Night = both cases of that night cured.
- `retryNight` restores `{score, reputation, results}` captured at night start and starts a fresh `CaseSession`.
- A patient can be finished once: `finishCase` and `submitDiagnosis` throw afterwards.
- The scenes keep their own reference to the patient's `CaseSession`, because the runtime moves to the next patient inside `finishCase`.
- The RNG is re-seeded on every `newRun` (v1 decision). Option shuffles (diagnosis cards, report answers) use seeded RNGs, so a run shows the same order every time.

### Views (Phaser)

- **TalkView:** typewriter text, three question buttons → `session.ask` (each new question adds 10 minutes), the question squares and the EVIDENCE badge update. Up/Down/Enter/1–3 on the keyboard; the focus ring shows only after a key is used.
- **ExamineView:** tray of four `ToolCard`s; opening one builds a `ToolPanel` (`src/tools/`) and shows its caption lines, BACK and one action button. A tool calls `ctx.commit()` once its finding is made: `Runtime.useTool` records the clue and the time only on the first use. Keys: 1–4 open a tool, Enter/Space run the action, Esc/Backspace go back; while the X-ray lens is open the arrow keys move the lens instead of switching tabs.
- **Tools** (all drawing is code on top of generated art; pure maths is in `src/tools/toolMath.ts` and unit-tested):
  - *X-ray:* film `xray-<caseId>` (256×160) in the light box; lens glass centre (26, 26), radius 17; the region is found when `distance ≤ glassRadius + region.r / 2`; the dashed ring is drawn from film-local coordinates, never baked in; the lens is put away once a region is found.
  - *Stethoscope:* the chest piece is dragged to (192, 207); the ECG `TileSprite` scrolls at `width · bpm / (60 · beats)` px/s, which equals `rate = caseBpm / loopBpm` times the loop's own speed. A heart icon flashes when an R peak crosses the cursor line. Reduce-motion keeps the strip still but the beats and the BPM text remain.
  - *Thermometer:* the mercury top is `round(112 − (°C − 35) · 13)` clamped to the channel (8–116); 34.2 °C therefore sits at the bulb neck and is labelled "below the 35 mark". The number is always shown as text.
  - *Microscope:* ring `toolbig-microscope` (hole 128) over `blood-<view>`, faded in over 4 steps.

| ECG loop | recorded BPM | beats in the strip | strip width |
| --- | --- | --- | --- |
| normal | 72 | 2 | 192 |
| fast | 120 | 3 | 192 |
| slow | 40 | 1 | 192 |
| irregular | 75 | 5 | 384 |

- **EvidenceBoard:** `ClueCard` and `DiagnosisCard` containers; strings are `Graphics` cubic curves redrawn when strings change and drawn in over 8 steps (50 ms each), then drawn tighter. Keyboard zones: top (BACK, CLEAR STRINGS), clues, diagnosis cards, DIAGNOSE buttons; arrows move, Enter/Space act, Esc goes back. After a verdict the scene keeps its own `CaseSession` reference and disables input while the stamp lands.
- **TownMap:** pins from `mapPins`, drawn at `(15 + x, 31 + y)`; five fog patches bounce between the map edges at 2–4 px/s and hide pins whose centre is under a patch (6 px inset) while the Fog layer is on; `LayerRow` toggles; the report stages are question 1 → feedback → question 2 → feedback → John Snow card → Results. A wrong answer still moves on.
- **Shared effects** (`src/ui/effects.ts`, `fogDrift.ts`): `dropStamp` (2.4× in four steps, camera shake), `lampFlicker`, `steppedVeil`, `FogDrift`. Nothing uses smooth tweens; reduce-motion removes shake, flicker, fog drift and idle animations.
- **Micro-interactions** follow `.kiro/steering/art-and-audio.md` (stepped easing, reduce-motion aware).

### AudioManager and Settings

`AudioManager` is a stub today (`play`, `loop`, `stop`, `music`, `unlock` do nothing); scenes already call it with the sound keys, so wiring real audio only touches that file. Every sound is also shown on screen (BPM text and heart flash, stamps, captions). Planned settings (Requirement 11): `{ musicVolume: 0.5, sfxVolume: 0.8, muted: false, unit: 'C', textScale: 1, reduceMotion: false }` under `monster-clinic:settings`, wrapped in try/catch; the run is saved under `monster-clinic:run`.

## Data Models

The JSON files in `src/data/` are the source of truth for content. They are validated by zod (`schema.ts`, loaded in `gameData.ts`) and by `scripts/validate-cases.ts` (`prebuild`).

### `diagnoses.json`

A flat list of `{ id, label }`: iron-deficiency-anemia, bone-fracture, fever-infection, osteoporosis, arrhythmia, hypothermia. Cases and distractors refer to these ids.

### `story.json`

```json
{
  "prologue": [ { "text": "..." }, { "text": "..." }, { "text": "..." } ],
  "letter":   { "from": "Mayor Ashgrove", "text": "..." },
  "nights": [
    { "id": 1, "title": "Night 1 · The 41st night of fog", "cases": ["vampire-anemia", "mummy-fracture"],
      "letter": { "from": "Mayor Ashgrove", "text": "..." } }
  ],
  "report": {
    "q1": { "text": "...", "answer": "old-well", "lead": "Open lead: ...", "right": "...", "wrong": "...",
            "options": [ { "id": "old-well", "label": "..." } ] },
    "q2": { "text": "...", "answer": "fog-vitamin-d", "right": "...", "wrong": "...", "options": [ ... ] }
  },
  "johnSnow": { "title": "...", "text": "...", "source": { "org": "London Museum", "url": "https://..." } }
}
```

Each question has exactly three options. The ending texts live in `Results.ts`. Report answers about weak bones use the careful wording from `medical-accuracy.md` (less sunlight means less vitamin D, and bones need vitamin D).

### `townmap.json`

Map-local pixels on the 422×314 map interior.

```json
{
  "places": [ { "id": "old-well", "label": "Old Well", "x": 348, "y": 207 } ],
  "background": [ { "id": "bg-fever-1", "type": "fever", "x": 383, "y": 193, "night": 1 } ]
}
```

There are 8 places (castle-hill, old-tombs, graveyard, night-market, old-well, well-lane, lightning-tower, swamp) and 10 background cases (5 fever around the Old Well, 3 bone at the graveyard, 1 cold at the swamp, 1 other). A background case shows from its `night` on. With the 6 patients that makes 6 fever, 5 bone, 2 cold and 3 other pins.

## Cases (`cases.json`)

Six cases; dialogue, clues, captions and wording are in the JSON. Each has at least two clues that support the correct diagnosis, at least one from a tool, and no distractor with two or more supporting clues (checked by `validate-cases` and by a property test).

| Case | Patient · place · night | Tool clues that support the diagnosis | Pin (type, x, y) | Fact source |
| --- | --- | --- | --- | --- |
| `vampire-anemia` | Count Pallor · Castle Hill · 1 | stethoscope fast 110, microscope anemia | other 123, 65 | Mayo Clinic |
| `mummy-fracture` | Ramses · Old Tombs · 1 | X-ray fracture gap (region 64, 94, r 20) | bone 51, 165 | NHS (broken arm) |
| `werewolf-fever` | Lupe · Well Lane · 2 | thermometer 39.4, stethoscope fast 115, microscope infection | fever 322, 191 | NHS (fever in adults) |
| `skeleton-osteoporosis` | Grandma Bonnie · Graveyard · 2 | X-ray porous (region 128, 104, r 40) | bone 50, 251 | NHS (osteoporosis) |
| `frank-arrhythmia` | Franky · Lightning Tower · 3 | stethoscope irregular 78 | other 368, 81 | MedlinePlus (arrhythmia) |
| `ghost-hypothermia` | Boo · Swamp · 3 | thermometer 34.2, stethoscope slow 48 | cold 263, 285 | MedlinePlus (hypothermia) |

Fact cards were rewritten after a source check (each URL opened and compared with the card): each card says only what its one source page says, so some tool findings (for example "small and pale red cells") are true physiology but not on a card. Every fact is at most 3 sentences; wording rules are in `medical-accuracy.md` and enforced by `validate-cases`. Franky is a red herring for the fog story; the Old Well question is answered by the fever cluster on the map, and the weak-bones question by the sunlight clues of Grandma Bonnie.

## Asset Manifest

Generated by the Python scripts in `tools/` (see `.kiro/steering/asset-pipeline.md`): `npm run gen:assets` (backgrounds, tools, X-ray films, blood, ECG, UI), `npm run gen:sprites` (patients), `npm run gen:contact-sheet` (review sheets in `docs/previews/`). Paths are under `public/assets/`; all keys are loaded in `Preload.ts`.

| Key | File | Size |
| --- | --- | --- |
| patient-vampire / mummy / werewolf / frank / skeleton / ghost | sprites/patients/*_128.png | 768×128 (6 frames of 128×128) |
| xray-<caseId> | sprites/xray/<caseId>.png | 256×160 |
| tool-xray / stethoscope / thermometer / microscope | sprites/tools/*.png | 64×64 (chart 32×32) |
| toolbig-stethoscope / thermometer / microscope / xray / ecg | sprites/tools/big_*.png | 96×96 / 56×144 / 160×160 (hole 128) / 288×192 (window 256×160 at 16,16) / 224×112 (screen 192×48 at 16,28) |
| blood-normal / anemia / infection | sprites/blood/*.png | 128×128, round |
| ecg-normal / fast / slow / irregular | sprites/ecg/*.png | 192×48 (irregular 384×48) |
| ui-panel, ui-panel-dark, ui-button (+ hover, pressed, primary), ui-tab (+ active), ui-clue-card, ui-diagnosis-card, ui-letter-paper | sprites/ui/*.png | nine-slice sources |
| ui-pin-red / blue, ui-map-pin-fever / bone / cold / other, ui-heart-full / empty, ui-stamp-cured / worse, ui-xray-lens, ui-fog-a / b / c | sprites/ui/*.png | 12 / 14 / 16 / 78×50 / 64 / 160×40, 112×28, 200×48 |
| bg-clinic, bg-desk, bg-board, bg-townmap, bg-title, bg-dawn | backgrounds/*.png | 640×360 |
| cursors | cursors/*.png | six pixel cursors |
| cover | docs/cover_1280x720.png | 1280×720 |

Fonts (self-hosted, SIL OFL, licence files included): Silkscreen for caps labels, tabs, buttons and the HUD; Pixelify Sans for dialogue and body text. Both are used at 8 px multiples or larger.

## Audio

All sounds are synthesised by `tools/gen_audio.py` (`npm run gen:audio`) and listed with their loudness in `src/audio/manifest.ts`. `AudioManager` takes an injected backend (`phaserBackend.ts`), so it is unit-tested in Node. Comfort rules: soft low-to-mid tones, no sound retriggers within 35 ms, music cross-fades and ducks under jingles, a locked or missing sound is a silent no-op, and a missing audio file never blocks Preload.

| Key used in code | Where |
| --- | --- |
| music-night-shift | Title, Clinic (A minor, 110 BPM, 8 bars) |
| music-map | Town map, ending (D minor, 84 BPM, 8 bars) |
| sfx-ui-click, sfx-tool-select | buttons, tabs, cards |
| sfx-dialog-blip | typewriter (three pitches in rotation) |
| sfx-arrive | door bell, once per patient |
| sfx-xray, sfx-focus, sfx-beep, sfx-thermo-tick | X-ray scan, microscope focus, thermometer ticks and beeps |
| sfx-paper | night-end letter |
| sfx-clue | a tool records a clue |
| sfx-heartbeat (`rate = bpm / loopBpm`) | stethoscope beat |
| sfx-string, sfx-stamp | evidence board |
| sfx-cure, sfx-worse | CURED jingle; a gentle "wah-wah-waaah" for a worse patient |
| sfx-wrong | wrong map answer ("uh-oh") |

Music loops end on a whole bar and echoes wrap around the loop point; the `.mp3` fallback (Safari) may leave a tiny gap at the loop point. Volume and mute live in `AudioManager` (saved in `monster-clinic:settings`); the Settings screen (task 8.1) will expose them.

## Error Handling

Asset load failure → message and Retry. Invalid data → the build fails with the case and field (`validate-cases`, zod at start-up). Audio locked → silent no-op. Storage blocked → memory fallback. Corrupt save → ignore and start fresh. Finishing a patient twice, asking a third question, or tying a clue the player does not have → rejected by the core (throws or returns a `TieResult`). A saved run that already ended is cleared (`endRun`); a saved run in the report phase reopens the Town Report.

## Testing Strategy

- **Unit (Vitest):** scoring, °C→°F, `CaseSession` (question limit, tool clue once, strings, proof rule, attempts), `StoryManager` (night flow, retry snapshot, closed at 0, first-try report points), `Runtime` (tool cost once, diagnosis flow, one finish per patient, retry), `NightClock`, tool maths (ECG rate and beats, mercury height, lens hit), town map (pins by night, layers, fog), integer scaling, save/load.
- **Property (fast-check):** the Correctness Properties below.
- **Data checks:** `npm run validate:cases` (also in `prebuild`; with `NODE_ENV=production` TODO URLs and `needsReview` fail).
- **Browser checks:** `scripts/shot.mjs` takes screenshots with the installed Chrome. In dev only, `window.__clinic` can jump to a patient, the report, an ending or a scene (`src/devTools.ts`, not in the production build).
- **E2E (Playwright):** planned: Night 1 patient 1 end to end (talk 2, use 2 tools, tie 2 strings, diagnose, fact card), by keyboard through the title and prologue, since the dev helpers are not in a production build.

Status: 184 tests pass (4 skipped).

## Correctness Properties

1. **Solvable:** every case has ≥2 clues supporting its correct diagnosis, ≥1 of them from a tool, and no distractor is supported by ≥2 clues of that case.
2. **Options:** for any seed, `options()` returns 3 distinct ids from `diagnoses.json`, including the answer.
3. **Proof rule:** `diagnose(answer)` returns `cured` iff the tied supporting strings number ≥2 and at least one is a tool clue, else `needs-proof`; any other id returns `worse`; clues that are collected but not tied never cure. Every case can be proven by tying its clues.
4. **Question limit:** after any sequence of `ask` calls, at most 2 distinct questions are recorded.
5. **Reputation:** never below 0; decreases by exactly 1 per `worse`; reaching 0 returns `closed`.
6. **Score bounds:** `0 ≤ score ≤ 6 × 150 + 2 × 200`; score never decreases, except that `retryNight` restores the night-start snapshot.
7. **Retry:** `retryNight()` restores exactly the snapshot taken at that night's start and gives a fresh session.
8. **Temperature:** for °C in [30, 45], °C → °F → °C stays within 0.1. *(v1)*
9. **Medical ranges:** BPM matches the rhythm label (normal 60–100, fast > 100, slow < 60); temperature labels match the reference ranges. *(v1)*
10. **References:** every story case id, distractor id, clue `supports` id and map place exists.
11. **Map data:** every pin lies inside the 422×314 map and does not sit on another pin; every case place exists; the six fever pins are within 75 px of the Old Well; bone pins gather at the graveyard and tombs; the first report question's options name places on the map.
12. **Tool maths:** ECG scroll speed scales linearly with BPM; counting the beats of one minute of scrolling gives the case BPM (±1; ±5 for the irregular strip); the mercury never leaves its channel.
13. **Report scoring:** a report question scores 200 only for a correct first answer, and only once.
