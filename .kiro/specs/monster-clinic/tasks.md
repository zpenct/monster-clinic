# Implementation Plan

Tasks are ordered so the game is playable as early as possible. Tasks marked `*` are optional/stretch. Each task lists the requirements it satisfies.

- [x] 1. Set up the project
  - Create a Vite + TypeScript (strict) project with Phaser 3, ESLint, Prettier, Vitest, fast-check, zod and Playwright.
  - Add scripts: `dev`, `build`, `test`, `test:e2e`, `validate:cases`. Add `"prebuild": "npm run validate:cases"` so case validation runs automatically before every production build.
  - Add MIT `LICENSE`, `README.md`, and make sure `.kiro/` is committed and not in `.gitignore`.
  - Configure Phaser: 320×180, `pixelArt: true`, `Scale.FIT`, `autoCenter`, `Phaser.AUTO` renderer, scenes Boot, Preload, Title, Clinic, FactCard, Results.
  - _Requirements: 14.4_

- [ ] 2. Build the core game rules (no Phaser)
  - [ ] 2.1 Create `src/core/types.ts` with `Case`, `Findings`, `ShiftState`, `ToolId`, and a `DiagnosisDef` (id + label) type as in design.md. `Case.diagnosis` is a diagnosis id string; labels resolve from the top-level `diagnoses` list.
    - _Requirements: 11.1_
  - [ ] 2.2 Implement a seeded RNG (`mulberry32`) with `next`, `pick`, `shuffle`.
    - _Requirements: 9.1_
  - [ ] 2.3 Implement `scoreRules.ts` (`pointsFor`) and °C→°F conversion.
    - _Requirements: 5.2, 9.2_
  - [ ] 2.4 Implement `ShiftManager`: start (accepts optional seed, re-seeds RNG each call with `Date.now()` by default), current, useTool, options (resolves labels from the top-level `diagnoses` list), diagnose, next, badges (perfect-shift only).
    - _Requirements: 7.1, 8.1, 8.2, 9.1–9.4, 10.2_
  - [ ]* 2.5 Unit tests for scoring, conversion and every ShiftManager transition.
    - _Requirements: 9.2, 9.3, 9.4_

- [ ] 3. Case data and validation
  - [ ] 3.1 Write the zod schema in `src/data/schema.ts` matching design.md, including the top-level `diagnoses` array (id + label) and the per-case fields.
    - _Requirements: 11.1, 11.2_
  - [ ] 3.2 Write `src/data/cases.json` with the top-level `diagnoses` list, the 5 MVP cases and the ghost stretch case using the case pool table in design.md and fact drafts from `docs/PRD.md` §9. Mark every fact `needsReview: true` with `TODO` source URLs.
    - _Requirements: 11.1_
  - [ ] 3.3 Implement `scripts/validate-cases.ts` (`npm run validate:cases`): schema, distractors, diagnosis/distractor ids exist in the `diagnoses` list, key evidence, source URL (hard error when `NODE_ENV=production`, warning in dev), BPM/temperature label ranges; print pass/fail per case. Runs automatically via the `prebuild` hook before `vite build`.
    - _Requirements: 11.2–11.6_
  - [ ] 3.4 Property-based tests for Correctness Properties 1–7 in design.md.
    - _Requirements: 7.1, 9.1, 9.2, 9.3, 11.3, 11.4_
  - [ ] 3.5 Create agent hook "Validate cases on save": when `src/data/cases.json` is saved, run `npm run validate:cases`, then review changed facts against `.kiro/steering/medical-accuracy.md` and report problems.
    - _Requirements: 11.2–11.6_

- [ ] 4. Art assets (pixel art, project palette)
  - [ ] 4.1 Write `scripts/gen-sprites.ts` (or `.py`) that draws sprites procedurally from the palette in `.kiro/steering/art-and-audio.md`, so assets can be regenerated after tweaks.
  - [ ] 4.2 Generate the 6 patient sprites and their X-ray versions with identical silhouettes (design.md Asset Manifest).
  - [ ] 4.3 Generate tool icons, blood smears, ECG strips, UI panel/buttons, stamp, lens and hearts.
  - [ ] 4.4 Generate the clinic background (320×180) and the 1280×720 cover image.
  - [ ] 4.5 Use the browser MCP to screenshot a contact sheet and review readability at 1× and 4×; fix anything unclear.
  - _Requirements: 3.1, 3.3, 6.1, 13.4_

- [ ] 5. Preload, Boot and Title scenes
  - [ ] 5.1 Preload every asset by key with a progress bar and a Retry on error.
    - _Requirements: 1.3, 1.4_
  - [ ] 5.2 Title scene: background, title, Start, Settings, disclaimer; first input unlocks audio.
    - _Requirements: 1.1, 1.2, 10.4_

- [ ] 6. Clinic scene skeleton
  - [ ] 6.1 Layout: background, HUD (hearts, score, n/5), patient at 2× in the lamp light, case notes panel, dialog box, tool tray, chart button (see layout in design.md).
    - _Requirements: 9.5_
  - [ ] 6.2 Patient arrival animation + sound and typewriter complaint with skip.
    - _Requirements: 2.1–2.4_
  - [ ] 6.3 Reusable widgets: 9-slice Panel, Button (keyboard focus ring), Dialog, ToolTray.
    - _Requirements: 13.1, 13.2_

- [ ] 7. Tools
  - [ ] 7.1 `ClinicTool` interface and tool switching in the tray.
    - _Requirements: 3.5_
  - [ ] 7.2 XRayTool: GeometryMask lens over the X-ray sprite. Create a `Graphics` object pre-drawn as a filled circle (radius 20 base px) and call `createGeometryMask()` on it; move the lens by updating `graphics.x` / `graphics.y` on pointer move and arrow key input (no redraw needed). Verify the exact mask API with Context7 before implementing. Pointer/touch/arrow control, hum loop, region detection (region coordinates stored in 48×48 sprite-local px; XRayTool converts to world space using the patient sprite's position and scale at activation time), "Bones look normal" note.
    - _Requirements: 3.1–3.5_
  - [ ] 7.3 StethoscopeTool: heartbeat loop per rhythm played at `rate = caseBpm / loopBpm` (loop base BPMs: normal 72, fast 120, slow 40, irregular ~75). ECG monitor is a `TileSprite` using `ecg-<rhythm>` texture; advance `tilePositionX` each frame scaled by the same rate factor. BPM text, note.
    - _Requirements: 4.1–4.4_
  - [ ] 7.4 ThermometerTool: measuring animation, beep, °C/°F reading with label, note.
    - _Requirements: 5.1–5.3_
  - [ ] 7.5 MicroscopeTool: focusing animation, smear view, caption, note.
    - _Requirements: 6.1–6.3_

- [ ] 8. Diagnosis, outcome and progression
  - [ ] 8.1 Diagnosis chart overlay with 3 shuffled options, case notes, confirm, and the "Diagnose without examining?" check.
    - _Requirements: 7.1–7.3_
  - [ ] 8.2 Correct outcome: cure animation, CURED stamp, sound, points (+ Sharp Eye +50 bonus shown in-scene if earned, not as a results badge).
    - _Requirements: 8.1, 9.2_
  - [ ] 8.3 Wrong outcome: "gets worse" animation (patient tints greener, lamp flickers unless reduce-motion), sound, heart lost, correct answer shown.
    - _Requirements: 8.2, 13.3_
  - [ ] 8.4 FactCard scene: fact text, source org, Continue → next case or Results.
    - _Requirements: 8.3, 8.4_
  - [ ] 8.5 Results scene: jingle, score, correct count, Perfect Shift badge if earned, conditions seen, Play Again (re-seeds RNG with new `Date.now()` seed), disclaimer.
    - _Requirements: 9.3, 9.4, 10.1–10.4_

- [ ] 9. Audio
  - [ ] 9.1 Create all SFX and the music loop listed in the Audio Manifest (chiptune; e.g. a small WebAudio/numpy synth script in `scripts/gen-audio.*`, or jsfxr for SFX). Export `.ogg` + `.mp3`; loops must be seamless.
  - [ ] 9.2 `AudioManager`: play/loop/stop/music, volumes, mute, unlock on first input, pause on tab hidden.
    - _Requirements: 12.1, 12.4_
  - [ ] 9.3 Wire sounds into every scene and tool; dialog blip with random pitch.
    - _Requirements: 2.1, 3.2, 4.1, 5.1, 6.1, 8.1, 8.2, 10.1_

- [ ] 10. Settings and accessibility
  - [ ] 10.1 Settings overlay: music/SFX volume, mute, °C/°F, text size, reduce motion; persist with localStorage fallback.
    - _Requirements: 5.2, 12.2, 12.3, 13.3_
  - [ ] 10.2 Full keyboard navigation and visible focus; X-ray lens movable with arrow keys (updates `graphics.x/y`, no redraw).
    - _Requirements: 13.1, 13.2_
  - [ ] 10.3 Contrast and minimum text size check on all panels.
    - _Requirements: 13.6_
  - [ ] 10.4 Portrait "Rotate your device" overlay; touch hit areas at least 24×24 base px for every interactive element.
    - _Requirements: 13.2, 14.3_

- [ ] 11. Quality, performance and deploy
  - [ ] 11.1 Playwright smoke test for one full shift with screenshots.
    - _Requirements: 1.1–10.4_
  - [ ] 11.2 Check FPS on a phone and asset size under 5 MB; compress PNG/OGG if needed.
    - _Requirements: 14.1, 14.2_
  - [ ] 11.3 Agent hook "Test on scene save": when a file in `src/scenes/` or `src/core/` is saved, run the related Vitest tests.
  - [ ] 11.4 Deploy to Vercel; confirm the live URL works in a private window and on a phone.

- [ ] 12. Content review (humans)
  - [ ] 12.1 Verify every fact against a reputable source, fill in `source.url`, set `needsReview: false`.
    - _Requirements: 11.2_
  - [ ] 12.2 Playtest with 3 people outside the team (ideally one 10–14-year-old); fix confusing text.

- [ ] 13. Submission
  - [ ] 13.1 Record a demo video under 3 minutes: hook (10 s), one full case end to end, quick montage of other patients, then the Kiro workflow (specs, steering, hooks, MCP, property tests). Upload public to YouTube.
  - [ ] 13.2 Write the Devpost write-up with a "Summary for Judges" section, a Kiro feature table, and links to `.kiro/` evidence.
  - [ ] 13.3 Publish a blog post and a social post with the official hashtag during the submission period.
  - [ ] 13.4 Final checklist: public GitHub repo, MIT licence visible, `.kiro/` at root, live URL, video link, category Costume Contest, bonus categories selected. Submit before Thu 3 Dec.

- [ ]* 14. Stretch
  - [ ]* 14.1 Enable the ghost hypothermia case.
  - [ ]* 14.2 Shareable result card image.
  - [ ]* 14.3 Teacher mode: choose which cases appear.
  - [ ]* 14.4 Additional language (e.g. Indonesian) for in-game text.
