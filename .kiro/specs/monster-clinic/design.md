# Design Document (v2)

## Overview

Monster Clinic: The Long Fog is a Phaser 3 + TypeScript static web game. Rules live in pure TypeScript (`src/core/`) so they can be unit- and property-tested; Phaser scenes render state and forward input. All content (diagnoses, cases with dialogue and clues, story beats, town map) is JSON in `src/data/`, validated with zod in `prebuild` and by an agent hook on save.

Visual reference: the design canvas mock-ups (Talk, Evidence board, Town map, Night Desk). Export them as PNG into `docs/mockups/` so the agent can open them.

## Architecture

```mermaid
flowchart LR
  subgraph Scenes
    Boot --> Preload --> Title --> Prologue --> Clinic
    Clinic -->|case done| FactCard
    FactCard -->|next case| Clinic
    FactCard -->|night done| NightEnd
    NightEnd -->|next night| Clinic
    FactCard -->|night 3 done| TownMap
    TownMap --> Ending
    Clinic -->|reputation 0| ClinicClosed
  end
  subgraph Clinic views
    TalkView --- ExamineView --- EvidenceView
  end
  subgraph Core (pure TS)
    StoryManager --- CaseSession --- Evidence --- Scoring --- Report --- Rng --- SaveStore
  end
  Clinic --> CaseSession
  Clinic --> AudioManager
  StoryManager --> Data[(diagnoses, cases, story, townmap .json)]
```

### Scenes and views

| Scene / view | Responsibility |
| --- | --- |
| Boot, Preload | Config (640×360, AUTO, pixelArt, FIT); load all assets with progress + Retry; create animations |
| Title | Name, Start, Continue (if save), Settings, disclaimer; first input unlocks audio |
| Prologue | 3 typewriter panels + Mayor's letter; Skip |
| Clinic | HUD (night, clock, hearts, score), tab bar (TALK / EXAMINE / EVIDENCE · n), hosts the three views |
| TalkView | Patient sprite in lamp light, name plate, dialogue box, 3 question buttons, clue chip |
| ExamineView | Desk: patient window, tool tray, lightbox/monitor, patient chart |
| EvidenceView | Corkboard: clue cards left, 3 diagnosis cards right, strings, Diagnose buttons, feedback strip |
| FactCard | Overlay: diagnosis, fact, source, CURED/outcome stamp, Continue |
| NightEnd | Summary of the night + letter (paper slides in), Continue |
| TownMap | Map, pins, layer toggles, two report questions, history card |
| Ending | Dawn or Partial ending, score, badges, conditions learned, Play Again, disclaimer |
| ClinicClosed | Reputation 0: Retry Night |
| Settings (overlay) | Music, SFX, mute, °C/°F, text size, reduce motion |

### Screen layouts (640×360 base)

```
TALK
┌──────────────────────────────────────────────────────────────┐
│ NIGHT 1/3  23:40        HOLLOWMERE CLINIC        ♥♥♥  SCORE 0 │ HUD 0–24
│ [window]   (lamp)                                             │
│        ╭───────╮      ┌─────────────────────────────────────┐ │
│        │patient│      │ COUNT PALLOR            QUESTIONS ■■│ │ dialogue panel x310–616, y42–302
│        │128×128│      │ "Forgive the hour, Doctor..." ▼     │ │
│        ╰───────╯      │ [+ CLUE  No market food for weeks]  │ │
│     [Count Pallor]    │ > What have you been eating lately? │ │
│                       │ > When did this start?              │ │
│                       │ > Do you feel hot or cold?          │ │
│                       └─────────────────────────────────────┘ │
│ [TALK][EXAMINE][EVIDENCE · 3][MAP🔒]                           │ tabs y336–360
└──────────────────────────────────────────────────────────────┘

EXAMINE (desk)
┌───────────────┬─────────────────────────┬────────────────────┐
│ patient window│ lightbox / ECG monitor   │ PATIENT CHART      │
│ (sprite 1×)   │ (X-ray film, smear, ECG) │ findings lines     │
│ speech bubble │                          │ (handwrite in)     │
├───────────────┴─────────────────────────┤                    │
│ TOOL TRAY  [XRAY][STETH][THERMO][MICRO] │                    │
└─────────────────────────────────────────┴────────────────────┘

EVIDENCE (corkboard)
┌──────────────────────────────────────────────────────────────┐
│ EVIDENCE BOARD · Count Pallor          Step 1: pick a clue    │
│ [clue] ─────────╮                         ┌───────────────┐   │
│ [clue]          ╰──────────────string────▶│ Diagnosis A ■■□│  │
│ [clue]                                    │     [DIAGNOSE] │  │
│ [clue]                                    ├───────────────┤   │
│ [clue]                                    │ Diagnosis B    │  │
│ [clue]          [feedback strip]          │ Diagnosis C    │  │
└──────────────────────────────────────────────────────────────┘
Up to 7 clue cards (3 talk + 4 tools), 2 columns of 160×40 if more than 5.

TOWN MAP
┌──────────────────────────────────────────┬───────────────────┐
│ map 432×336 (places, roads, river, fog)   │ TOWN REPORT       │
│ pins: ■ fever  ● bone  ◆ cold  ▲ other    │ [layer toggles]   │
│                                           │ Q1 / Q2 + options │
│                                           │ result + history  │
└──────────────────────────────────────────┴───────────────────┘
```

## Components and Interfaces (core, no Phaser)

```ts
// src/core/types.ts
export type ToolId = 'xray' | 'stethoscope' | 'thermometer' | 'microscope';
export type Rhythm = 'normal' | 'fast' | 'slow' | 'irregular';
export type BloodView = 'normal' | 'anemia' | 'infection';
export type XrayView = 'normal' | 'fracture' | 'porous' | 'empty';
export type PinType = 'fever' | 'bone' | 'cold' | 'other';

export interface DiagnosisDef { id: string; label: string }

export interface Clue {
  id: string;            // "<caseId>:<short>"
  text: string;          // shown on the card
  source: 'talk' | ToolId;
  supports: string[];    // diagnosis ids this clue supports
}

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
  findings: Findings;
  diagnosis: string;               // id in diagnoses.json
  distractors: [string, string];   // ids in diagnoses.json
  worse: string;                   // one line shown when misdiagnosed
  fact: { text: string; source: { org: string; url: string }; needsReview?: boolean };
  pin: { type: PinType; x: number; y: number };   // town map, map-local px
}

export interface Night { id: number; title: string; cases: [string, string]; letter: { from: string; text: string } }

export interface SessionState {
  caseId: string;
  asked: string[];                 // question ids, max 2
  toolsUsed: ToolId[];
  clues: Clue[];
  strings: { clueId: string; dxId: string }[];
  outcome: null | 'cured' | 'needs-proof' | 'worse';
}

export interface RunState {
  night: number;                   // 0..2, 3 = report
  caseIndex: number;               // 0..1
  reputation: number;              // 0..3
  score: number;
  results: { caseId: string; correct: boolean; firstTry: boolean; tools: number }[];
  report: { q1?: string; q2?: string; q1First?: boolean; q2First?: boolean };
  seed: number;
}
```

```ts
// src/core/CaseSession.ts
export class CaseSession {
  constructor(c: Case, rng: Rng);
  ask(questionId: string): { answer: string; clue?: Clue };      // throws after 2
  useTool(tool: ToolId): Findings[ToolId];                         // adds clue once
  options(): DiagnosisDef[];                                       // 3, shuffled once per session
  toggleString(clueId: string, dxId: string): void;
  stringCount(dxId: string): number;
  supportingCount(dxId: string): number;
  diagnose(dxId: string): 'cured' | 'needs-proof' | 'worse';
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
  answerReport(q: 'q1' | 'q2', optionId: string): boolean;
  ending(): 'dawn' | 'partial';
  badges(): ('perfect-night-1' | 'perfect-night-2' | 'perfect-night-3' | 'outbreak-solver')[];
}

// src/core/scoring.ts
export const caseScore = (cured: boolean, tools: number) => (cured ? 100 + (tools <= 2 ? 50 : 0) : 0);
export const reportScore = (correctFirstTry: boolean) => (correctFirstTry ? 200 : 0);
export const cToF = (c: number) => Math.round((c * 9 / 5 + 32) * 10) / 10;
```

Notes:
- A "wrong" diagnosis ends the case (`worse`), costs 1 reputation, still shows the fact card. `needs-proof` does not end the case.
- `firstTry` means the case ended without `worse`; a `needs-proof` result is free and does not affect it.
- Perfect Night = both cases of that night cured with no `worse`.
- `retryNight` restores `{score, reputation, results}` captured at night start.
- Re-seed the RNG on every `newRun` (v1 decision).

### Views (Phaser)

- **TalkView:** sprite `patient-<sprite>` playing `-idle` (frame 0 if reduce-motion), typewriter text with per-letter `sfx-dialog-blip` (random pitch), question buttons → `session.ask`.
- **ExamineView:** tool buttons (32×32 icon in a ≥48×48 hit area) → `session.useTool`. X-ray: film `xray-<caseId>` on the lightbox, scan line sweep, region ring drawn from image-local `region` converted to world space. Stethoscope: `sfx-heart-<rhythm>` at `rate = bpm / loopBpm`, `TileSprite` ECG with `tilePositionX += speed * rate`. Chart lines appear with a 3-step "handwrite" reveal.
- **EvidenceView:** clue cards and diagnosis cards are interactive containers; strings are `Graphics` quadratic curves redrawn when strings change, animated with a stepped draw-in; keyboard: arrows move focus, Enter selects.
- **Micro-interactions** follow `.kiro/steering/art-and-audio.md` (stepped easing, reduce-motion aware).

### AudioManager and Settings *(v1)*

Single owner of all sounds; unlock on first input; pause on `visibilitychange`; `play/loop/stop/music`. Settings `{ musicVolume: 0.5, sfxVolume: 0.8, muted: false, unit: 'C', textScale: 1, reduceMotion: false }` under `monster-clinic:settings`, wrapped in try/catch. Save game under `monster-clinic:run`.

## Data Models

### `diagnoses.json`

```json
[
  { "id": "iron-deficiency-anemia", "label": "Iron-deficiency anemia" },
  { "id": "bone-fracture", "label": "Bone fracture" },
  { "id": "fever-infection", "label": "Fever from an infection" },
  { "id": "osteoporosis", "label": "Osteoporosis" },
  { "id": "arrhythmia", "label": "Arrhythmia (irregular heartbeat)" },
  { "id": "hypothermia", "label": "Hypothermia" }
]
```

### `story.json`

```json
{
  "prologue": [
    "Forty nights ago, a fog rolled into Hollowmere and never left.",
    "The night market closed. The sun stopped reaching the streets. The clinic's last doctor packed a bag and fled.",
    "Doctor, thank you for coming. Keep the clinic open at night. Something is wrong with this town, and I need someone who looks for proof. — Mayor Ashgrove"
  ],
  "nights": [
    { "id": 1, "title": "Night 1 · The 41st night of fog", "cases": ["vampire-anemia", "mummy-fracture"],
      "letter": { "from": "Mayor Ashgrove", "text": "Two patients, two answers. Good work. But more fevers keep coming from Well Lane. Keep your eyes open. — A." } },
    { "id": 2, "title": "Night 2 · The 42nd night of fog", "cases": ["werewolf-fever", "skeleton-osteoporosis"],
      "letter": { "from": "(unsigned)", "text": "Ask them where they drink." } },
    { "id": 3, "title": "Night 3 · The 43rd night of fog", "cases": ["frank-arrhythmia", "ghost-hypothermia"],
      "letter": { "from": "Mayor Ashgrove", "text": "The council meets at dawn. Bring me your map, Doctor. Tell me what is making Hollowmere sick." } }
  ],
  "report": {
    "q1": { "text": "Where are the fevers coming from?", "answer": "old-well",
            "options": [ { "id": "old-well", "label": "The Old Well" }, { "id": "market", "label": "The Night Market" }, { "id": "graveyard", "label": "The Graveyard" } ],
            "hint": "Look at where the square red pins gather. Which place do those patients share?" },
    "q2": { "text": "Why are more monsters getting weak bones?", "answer": "no-sun",
            "options": [ { "id": "no-sun", "label": "The fog blocks sunlight, so skin makes less vitamin D" }, { "id": "well-water", "label": "Something in the Old Well water" }, { "id": "lightning", "label": "The lightning storms" } ],
            "hint": "Read the bone patients' notes. What have they all been missing since the fog came?" },
    "history": { "text": "In 1854, Dr John Snow mapped cholera cases in Soho, London, and traced them to one water pump on Broad Street. The pump's handle was removed.",
                 "source": { "org": "TODO verify (museum or university page)", "url": "TODO" }, "needsReview": true }
  },
  "endings": {
    "dawn": "The Old Well is sealed and fresh water comes down from the hills. Lamps are lit in the square, the market reopens, and Grandma Bonnie sits in the first patch of sun in forty-three days.",
    "partial": "The fevers keep coming from Well Lane. Something on that map still doesn't add up."
  }
}
```

### `townmap.json`

Map-local pixel coordinates for a 432×336 map area.

```json
{
  "places": [
    { "id": "castle-hill", "label": "Castle Hill", "x": 70, "y": 64 },
    { "id": "lightning-tower", "label": "Lightning Tower", "x": 180, "y": 52 },
    { "id": "market", "label": "Night Market (closed)", "x": 300, "y": 88 },
    { "id": "clinic", "label": "Clinic", "x": 214, "y": 176 },
    { "id": "old-well", "label": "Old Well", "x": 344, "y": 236 },
    { "id": "well-lane", "label": "Well Lane", "x": 372, "y": 276 },
    { "id": "old-tombs", "label": "Old Tombs", "x": 120, "y": 200 },
    { "id": "graveyard", "label": "Graveyard", "x": 80, "y": 276 },
    { "id": "swamp", "label": "Swamp", "x": 230, "y": 312 }
  ],
  "background": [
    { "type": "fever", "place": "well-lane", "x": 360, "y": 262, "label": "Night 2 · Gorm, troll · 38.9 °C" },
    { "type": "fever", "place": "well-lane", "x": 384, "y": 250, "label": "Night 2 · Mira, witch · 38.6 °C" },
    { "type": "fever", "place": "well-lane", "x": 392, "y": 290, "label": "Night 3 · Bram, werewolf · 39.1 °C" },
    { "type": "fever", "place": "old-well", "x": 330, "y": 252, "label": "Night 3 · Pip, imp · 38.4 °C" },
    { "type": "fever", "place": "market", "x": 286, "y": 104, "label": "Night 2 · Ivo, ogre · 38.2 °C · filled a bucket at the Old Well" },
    { "type": "bone", "place": "graveyard", "x": 66, "y": 262, "label": "Night 1 · Rattle, skeleton · wrist fracture · indoors since the fog" },
    { "type": "bone", "place": "castle-hill", "x": 86, "y": 84, "label": "Night 2 · Old Mossy, troll · aching bones · no sun for weeks" },
    { "type": "cold", "place": "swamp", "x": 250, "y": 300, "label": "Night 2 · Wisp, ghost · 34.6 °C" },
    { "type": "cold", "place": "swamp", "x": 212, "y": 326, "label": "Night 3 · Shade, ghost · 34.8 °C" },
    { "type": "other", "place": "castle-hill", "x": 54, "y": 76, "label": "Night 1 · Igor, butler · tired and pale" }
  ]
}
```

## Case content (`cases.json`)

All six cases. Clue `supports` lists diagnosis ids. Facts stay `needsReview: true` with `"url": "TODO"` until a human checks a source (task 9.1). Each case has ≥2 supporting clues, at least one from a tool.

### 1. `vampire-anemia` · Count Pallor (vampire) · Castle Hill · Night 1

- **Complaint:** "Forgive the hour, Doctor. I climb the castle stairs and my heart pounds like a drum. And look at me: paler than a fog-ghost."
- **Questions:**
  - `diet` "What have you been eating lately?" → "The night market closed when the fog came. I have lived on mushroom broth for weeks." · clue "No market food for weeks" · supports anemia
  - `onset` "When did this start?" → "Around the time the fog rolled in. Forty nights ago." · clue "Started when the fog arrived" · supports none
  - `temp` "Do you feel hot or cold?" → "Neither. Just drained, like an empty goblet." · clue "Feels neither hot nor cold" · supports none
- **Findings:** X-ray normal "Bones look normal" · Stethoscope fast 110 "Heart 110 BPM: fast but steady" (supports anemia) · Thermometer 36.8 "Normal temperature" · Microscope anemia "Red cells look small and pale" (supports anemia)
- **Diagnosis:** iron-deficiency-anemia · **Distractors:** hypothermia, arrhythmia
- **Worse:** "Count Pallor sways and sits down hard. 'Was that... really it, Doctor?'"
- **Fact:** "Red blood cells use hemoglobin, which needs iron, to carry oxygen. With too little iron, red cells become small and pale, so the heart beats faster to deliver enough oxygen."
- **Pin:** other, x 76, y 70

### 2. `mummy-fracture` · Ramses (mummy) · Old Tombs · Night 1

- **Complaint:** "I tripped on a loose stone in the fog and fell out of my sarcophagus. My left arm hurts when I lift it."
- **Questions:**
  - `where` "Where exactly does it hurt?" → "Here, halfway between my shoulder and my elbow. It is swollen under the bandages." · clue "Swollen, painful upper arm" · supports fracture
  - `sound` "Did you hear anything when you fell?" → "A crack, like a dry twig." · clue "Heard a crack when he fell" · supports fracture
  - `weak` "Have your bones felt weak before?" → "Never. Three thousand years and not one complaint." · clue "Bones never felt weak before" · supports none
- **Findings:** X-ray fracture, film `xray-mummy-fracture`, "A gap in the upper-arm bone" (supports fracture), region set on the film · Stethoscope normal 72 · Thermometer 36.9 · Microscope normal
- **Diagnosis:** bone-fracture · **Distractors:** osteoporosis, arrhythmia
- **Worse:** "Ramses tries to lift his arm and yelps. Bandages unravel everywhere."
- **Fact:** "An X-ray shows bones because they absorb more X-rays than soft tissue. A broken bone heals by growing new bone across the gap, and a sling or cast keeps the ends still while it heals."
- **Pin:** bone, x 126, y 206

### 3. `werewolf-fever` · Lupe (werewolf) · Well Lane · Night 2

- **Complaint:** "Doctor, I am burning up. My whole body aches and I can't stop panting."
- **Questions:**
  - `water` "Where do you get your water?" → "From the Old Well, like everyone on Well Lane." · clue "Drinks from the Old Well" · supports none (map clue)
  - `others` "Is anyone else sick?" → "My neighbour has the same fever. And the troll across the lane." · clue "Neighbours have the same fever" · supports fever-infection
  - `cold` "Have you been out in the cold fog?" → "No. I have been in bed under three blankets." · clue "Has stayed warm indoors" · supports none
- **Findings:** X-ray normal · Stethoscope fast 115 "Heart 115 BPM: fast" (supports fever-infection) · Thermometer 39.4 "39.4 °C: fever" (supports fever-infection) · Microscope infection "Many white blood cells" (supports fever-infection)
- **Diagnosis:** fever-infection · **Distractors:** hypothermia, iron-deficiency-anemia
- **Worse:** "Lupe's fur stands on end and steam rises off her ears."
- **Fact:** "A fever, about 38 °C or higher, is one way the body fights an infection. White blood cells multiply to attack the germs, and the heart beats faster when body temperature rises."
- **Pin:** fever, x 376, y 268

### 4. `skeleton-osteoporosis` · Grandma Bonnie (skeleton) · Graveyard · Night 2

- **Complaint:** "My bones feel brittle, dear. I bumped the gate yesterday and my wrist ached all night."
- **Questions:**
  - `sun` "When were you last out in the sunshine?" → "Sunshine? Not since the fog came. Forty nights indoors with my knitting." · clue "No sunlight for forty nights" · supports osteoporosis
  - `diet` "What do you eat these days?" → "Tea and toast. I can't get milk since the market closed." · clue "Little milk or calcium lately" · supports osteoporosis
  - `heart` "Does your heart ever race?" → "No, dear. It ticks along like an old clock." · clue "Heart feels steady" · supports none
- **Findings:** X-ray porous, film `xray-skeleton-osteoporosis`, "Bones look thin and porous" (supports osteoporosis) · Stethoscope normal 68 · Thermometer 36.6 · Microscope normal
- **Diagnosis:** osteoporosis · **Distractors:** bone-fracture, hypothermia
- **Worse:** "Grandma Bonnie sighs, and something in her knee goes 'click'."
- **Fact:** "Bone is living tissue that is rebuilt all the time. In osteoporosis, bones lose density and become thin and porous, so they break more easily. Calcium, vitamin D (made by the skin in sunlight) and exercise help keep bones strong."
- **Pin:** bone, x 92, y 284

### 5. `frank-arrhythmia` · Franky (Frankenstein's monster) · Lightning Tower · Night 3

- **Complaint:** "Since the last lightning storm my heart goes thump... thump-thump... ... thump."
- **Questions:**
  - `pattern` "Does it skip or race?" → "It skips, then rushes, then waits. Like a band with no drummer." · clue "Heart skips, rushes, then waits" · supports arrhythmia
  - `dizzy` "Do you feel dizzy?" → "A little, right when it skips." · clue "Dizzy when the heart skips" · supports arrhythmia
  - `fever` "Have you had a fever?" → "No. I am cool as a lab bench." · clue "No fever" · supports none
- **Findings:** X-ray normal · Stethoscope irregular 78 "Irregular rhythm, about 78 BPM" (supports arrhythmia) · Thermometer 36.7 · Microscope normal
- **Diagnosis:** arrhythmia · **Distractors:** iron-deficiency-anemia, fever-infection
- **Worse:** "Franky's bolts spark. The lamp flickers in sympathy."
- **Fact:** "The heart has a natural pacemaker, the sinoatrial (SA) node, that sends the electrical signal for each beat. An ECG records those signals, and an irregular pattern means the beats are not evenly spaced."
- **Pin:** other, x 186, y 66 (red herring: not fog-related)

### 6. `ghost-hypothermia` · Boo (ghost) · Swamp · Night 3

- **Complaint:** "I c-can't stop sh-shivering. The f-fog by the swamp is so c-cold."
- **Questions:**
  - `outside` "How long were you outside?" → "All night. I got lost in the fog and couldn't find my tree." · clue "Lost in the cold fog all night" · supports hypothermia
  - `numb` "Do your hands and feet feel numb?" → "I don't have feet. But my edges feel numb." · clue "Edges feel numb" · supports hypothermia
  - `well` "Did you drink from the Old Well?" → "Ghosts don't drink, Doctor." · clue "Never drank from the Old Well" · supports none
- **Findings:** X-ray empty "Nothing to see: it's a ghost" · Stethoscope slow 48 "Heart 48 BPM: slow" (supports hypothermia) · Thermometer 34.2 "34.2 °C: too low" (supports hypothermia) · Microscope normal
- **Diagnosis:** hypothermia · **Distractors:** fever-infection, arrhythmia
- **Worse:** "Boo turns a shade bluer and frost forms on the window."
- **Fact:** "Hypothermia means body temperature has dropped below 35 °C. Shivering is the body making heat, and the heart slows as the body gets colder. Doctors warm the body up gradually."
- **Pin:** cold, x 236, y 318

## Asset Manifest

Generated per `.kiro/steering/asset-pipeline.md` (Lamplight Gloom, palette in `art-and-audio.md`). Paths under `public/assets/`.

| Key | File | Size | Status |
| --- | --- | --- | --- |
| patient-vampire / mummy / werewolf | sprites/patients/*_128.png | 768×128 (6 frames) | done |
| patient-frank / skeleton / ghost | sprites/patients/*_128.png | 768×128 | to add |
| xray-<caseId> | sprites/xray/*.png | 192×128 | to add |
| tool-* | sprites/tools/*.png | 32×32 | to add |
| blood-normal / anemia / infection | sprites/blood/*.png | 96×96 | to add |
| ecg-normal / fast / slow / irregular | sprites/ecg/*.png | 192×48 (irregular 384×48) | to add |
| ui-panel, ui-button, ui-card-clue, ui-card-dx, ui-pin, ui-stamp-cured, ui-stamp-worse, ui-heart-full/empty, ui-letter | sprites/ui/*.png | 9-slice / small | to add |
| bg-clinic, bg-desk, bg-board, bg-townmap, bg-dawn | backgrounds/*.png | 640×360 | to add |
| cover | docs/cover_1280x720.png | 1280×720 | to add |

Fonts: Press Start 2P (titles/labels) and Pixelify Sans (body), both SIL OFL; include licence files.

## Audio Manifest

| Key | Type | Notes |
| --- | --- | --- |
| music-night | loop ~35 s | A minor, 110 BPM, triangle bass, 25 % pulse lead, noise hats |
| music-map | loop ~30 s | slower (90 BPM), sparse arpeggios, fog pad |
| music-dawn | jingle ~6 s | A major resolve |
| sfx-ui-click, sfx-tool-pick, sfx-dialog-blip | sfx | short |
| sfx-patient-arrive | sfx 0.9 s | door bell |
| sfx-clue | sfx 0.3 s | rising two-note "+ clue" |
| sfx-xray-scan | sfx 0.8 s | buzz sweep |
| sfx-heart-normal / fast / slow / irregular | loops | base BPM 72 / 120 / 40 / ~75 |
| sfx-thermo-beep, sfx-micro-focus | sfx | |
| sfx-pin, sfx-string | sfx | tick + short stretch |
| sfx-stamp | sfx 0.4 s | thump |
| sfx-cured, sfx-worse | sfx | fanfare / wobbly descent |
| sfx-paper, sfx-letter | sfx | rustle, slide |
| sfx-map-pin, sfx-ring | sfx | map interactions |

## Error Handling *(v1, extended)*

Asset load failure → Retry. Invalid data → build fails with case/field. Audio locked → silent no-op. Storage blocked → memory fallback. Portrait → rotate overlay. Corrupt save → ignore and start fresh.

## Testing Strategy

- **Unit (Vitest):** scoring, °C→°F, `CaseSession` (2-question limit, tool clue added once, strings toggle, three diagnose outcomes), `StoryManager` (night flow, night-end, report, retry snapshot, closed at 0), save/load.
- **Property (fast-check):** see below.
- **Schema test:** every data file validates; production build rejects `TODO` URLs.
- **E2E (Playwright):** Night 1 case 1 end to end (talk 2, use 2 tools, tie 2 strings, diagnose, fact card), then jump to Town Report via a debug query `?night=3&report=1` and answer both questions.

## Correctness Properties

1. **Solvable:** every case has ≥2 clues supporting its correct diagnosis, ≥1 of them from a tool, and no distractor is supported by ≥2 clues of that case.
2. **Options:** for any seed, `options()` returns 3 distinct ids from `diagnoses.json`, including the answer.
3. **Proof rule:** `diagnose(answer)` returns `cured` iff `supportingCount(answer) ≥ 2`, else `needs-proof`; any other id returns `worse`.
4. **Question limit:** after any sequence of `ask` calls, at most 2 distinct questions are recorded.
5. **Reputation:** never below 0; decreases by exactly 1 per `worse`; reaching 0 returns `closed`.
6. **Score bounds:** `0 ≤ score ≤ 6 × 150 + 2 × 200`; score never decreases.
7. **Retry:** `retryNight()` restores exactly the snapshot taken at that night's start.
8. **Temperature:** for °C in [30, 45], °C → °F → °C stays within 0.1. *(v1)*
9. **Medical ranges:** BPM matches the rhythm label (normal 60–100, fast > 100, slow < 60); temperature labels match the reference ranges. *(v1)*
10. **References:** every story case id, distractor id, clue `supports` id and map pin place exists.
