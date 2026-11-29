# Implementation Plan (v2)

v2 turns the game into the story "The Long Fog". Phase 0 lists v1 work that already exists in the repo: verify it and tick it, do not rebuild it. Tasks marked `*` are optional. Each task names the requirements it satisfies.

- [x] 0. Phase 0: verify existing v1 work (tick each item that exists and passes)
  - [x] 0.1 Project scaffold: Vite + TS strict + Phaser 3 pinned, ESLint, Prettier, Vitest, fast-check, zod, Playwright, MIT licence, `prebuild` runs `validate:cases`, `.kiro` committed.
  - [x] 0.2 Core v1 modules: seeded RNG, `scoreRules`/`cToF`, `ShiftManager` with unit tests.
  - [x] 0.3 v1 data: `cases.json` with top-level `diagnoses`, zod schema, `validate-cases` script, property tests.
  - [ ] 0.4 Hooks: "Validate cases on save" (command, no absolute paths) and "medical accuracy review" (agent).
  - [ ] 0.5 Scenes from v1 tasks 5–6 (Preload, Title, Clinic skeleton) if built.
  - [x] 0.6 Run `npm run test` and `npm run build`; both pass before starting Phase 1.

- [ ] 1. Migrate the foundation to v2
  - [ ] 1.1 Change base resolution to 640×360 in the Phaser config and update existing scenes' layout constants; keep whole-number scaling and `pixelArt: true`.
    - _Requirements: 13.1_
  - [ ] 1.2 Replace `src/core/types.ts` with the v2 types in design.md (Clue, Question, Findings with clues, Case, Night, SessionState, RunState).
    - _Requirements: 10.1_
  - [ ] 1.3 Split data into `diagnoses.json`, `cases.json`, `story.json`, `townmap.json` using the content in design.md (Case content, story.json, townmap.json). Keep every fact `needsReview: true` and every URL `"TODO"`.
    - _Requirements: 10.1_
  - [ ] 1.4 Update the zod schema and `validate-cases` for v2 rules (3 questions, clue supports, ≥2 supporting clues with ≥1 tool clue, references across files, TODO URL dev/prod).
    - _Requirements: 10.2–10.7_
  - [ ] 1.5 Update the "Validate cases on save" hook pattern to `src/data/*.json`.
    - _Requirements: 10.1_

- [ ] 2. Core game logic (pure TS, no Phaser)
  - [ ] 2.1 `CaseSession`: ask (max 2), useTool (clue once), options (shuffled once), toggleString, counts, diagnose → cured / needs-proof / worse.
    - _Requirements: 3.2, 3.3, 4.2, 4.7, 5.1–5.4_
  - [ ] 2.2 `scoring.ts`: caseScore, reportScore, cToF.
    - _Requirements: 4.5, 9.1_
  - [ ] 2.3 `StoryManager`: newRun (re-seed), continueRun, currentCase, finishCase, startNextNight, retryNight snapshot, answerReport, ending, badges.
    - _Requirements: 2.1–2.5, 7.1, 7.2, 8.5, 8.6, 9.1, 9.3_
  - [ ] 2.4 `SaveStore` with localStorage + in-memory fallback; ignore corrupt saves.
    - _Requirements: 2.5_
  - [ ] 2.5 Unit tests for 2.1–2.4.
  - [ ] 2.6 Property tests for Correctness Properties 1–10 in design.md; remove or adapt v1 ShiftManager tests.

- [ ] 3. Assets (generator-based, see asset-pipeline.md)
  - [ ] 3.1 Install the shipped patient sprites (vampire, mummy, werewolf `_128.png`) and add `npm run gen:sprites`.
  - [ ] 3.2 Add `frank`, `skeleton` and `ghost` to `tools/gen_patients.py` following the existing patients and the idle table in asset-pipeline.md; generate and review the PNGs.
  - [ ] 3.3 Add an X-ray film generator: one 192×128 film per case (normal, fracture gap + ring, porous dotted, empty "???"); store each film's `region` in image-local px in cases.json.
  - [ ] 3.4 Generate tool icons (32×32), blood smears (96×96), ECG strips (192×48, irregular 384×48).
  - [ ] 3.5 Generate UI sprites (panel, button, clue card, diagnosis card, pin, stamps, hearts, letter paper) and the five 640×360 backgrounds (clinic, desk, corkboard, town map with the places in townmap.json, dawn).
  - [ ] 3.6 Preload all assets and create the six `patient-*-idle` animations (6 fps, loop).
    - _Requirements: 1.4, 12.4_

- [ ] 4. Title, prologue and story flow
  - [ ] 4.1 Title: Start, Continue (if save), Settings, disclaimer; audio unlock.
    - _Requirements: 1.1, 1.2_
  - [ ] 4.2 Prologue scene: 3 typewriter panels, skip, Mayor's letter.
    - _Requirements: 1.2, 1.3_
  - [ ] 4.3 Night title card + HUD (night, clock, hearts, score) + tab bar (TALK / EXAMINE / EVIDENCE · n).
    - _Requirements: 2.2, 3.5, 7.1_

- [ ] 5. Clinic views
  - [ ] 5.1 TalkView: patient idle sprite in lamp light, name plate, typewriter dialogue with blips, 3 questions (2 allowed), clue chip pop.
    - _Requirements: 3.1–3.4_
  - [ ] 5.2 ExamineView desk: patient window, tool tray (lift on pick), chart with handwrite-in findings.
    - _Requirements: 4.1, 4.2, 4.7_
  - [ ] 5.3 X-ray on the lightbox (scan line, region ring from image-local coords).
    - _Requirements: 4.3_
  - [ ] 5.4 Stethoscope (rate-scaled heartbeat, ECG TileSprite, BPM), thermometer (°C/°F + label), microscope (focus-in + caption).
    - _Requirements: 4.4–4.6_
  - [ ] 5.5 EvidenceView: clue cards, 3 diagnosis cards, string tie/untie with draw-in, counts, keyboard selection, Diagnose with the three outcomes, feedback strip.
    - _Requirements: 5.1–5.5, 12.1_
  - [ ] 5.6 Outcomes: CURED stamp + jingle; "gets worse" tint + lamp flicker + heart loss; FactCard scene.
    - _Requirements: 5.4, 6.1, 6.2, 7.1_
  - [ ] 5.7 NightEnd scene (summary + letter) and ClinicClosed (retry night).
    - _Requirements: 2.3, 7.2_

- [ ] 6. Town Report and endings
  - [ ] 6.1 TownMap scene: map background, pins for treated + background cases (colour AND shape), tooltips on hover/focus/tap.
    - _Requirements: 8.1, 8.3, 12.5_
  - [ ] 6.2 Layer toggles and drifting fog layer.
    - _Requirements: 8.2, 12.4_
  - [ ] 6.3 Two report questions with map ring feedback, hints, first-try scoring, John Snow history card.
    - _Requirements: 8.4–8.6, 9.1_
  - [ ] 6.4 Ending scene: Dawn / Partial text, score, badges, conditions learned, Play Again, disclaimer.
    - _Requirements: 8.6, 9.2, 9.3_

- [ ] 7. Audio
  - [ ] 7.1 Create music and SFX in the Audio Manifest (chiptune synth script in `tools/` or jsfxr), `.ogg` + `.mp3`, seamless loops.
  - [ ] 7.2 `AudioManager` (unlock, volumes, mute, pause on hidden) and wire every sound.
    - _Requirements: 11.1, 11.3_

- [ ] 8. Settings, accessibility, quality
  - [ ] 8.1 Settings overlay with persistence and fallback.
    - _Requirements: 11.2_
  - [ ] 8.2 Keyboard navigation everywhere, visible focus, 24×24 hit areas, reduce-motion paths, portrait overlay.
    - _Requirements: 12.1–12.6, 13.2_
  - [ ] 8.3 Playwright smoke test (design.md Testing Strategy) with screenshots.
  - [ ] 8.4 Performance and size check (< 8 MB, 60 FPS on a phone).
    - _Requirements: 13.2, 13.3_
  - [ ] 8.5 Deploy to Vercel; test the live URL in a private window and on a phone.

- [ ] 9. Content review (humans)
  - [ ] 9.1 Check every fact and the John Snow card against a reputable source, fill the URLs, set `needsReview: false`.
  - [ ] 9.2 Playtest with 3 people outside the team; fix confusing lines.

- [ ] 10. Submission
  - [ ] 10.1 README: how to play, how it was built with Kiro (specs, steering, hooks, MCP, property tests, generator pipeline), asset credits.
  - [ ] 10.2 Demo video under 3 minutes: hook, one full patient, evidence board, map reveal, Kiro workflow.
  - [ ] 10.3 Devpost write-up with "Summary for Judges" and a Kiro feature table; category Costume Contest; bonus prizes selected.
  - [ ] 10.4 Blog post and social post with the official hashtag.
  - [ ] 10.5 Final check: public repo, licence visible, `.kiro/` at root, live URL, video link. Submit before Fri 4 Dec 20:00 WITA.

- [ ]* 11. Stretch
  - [ ]* 11.1 Share card image of the ending.
  - [ ]* 11.2 Indonesian language option.
  - [ ]* 11.3 Teacher mode (pick cases, hide scores).
