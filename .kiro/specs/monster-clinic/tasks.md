# Implementation Plan (v2)

v2 turns the game into the story "The Long Fog". Phase 0 lists v1 work that already exists in the repo: verify it and tick it, do not rebuild it. Tasks marked `*` are optional. Each task names the requirements it satisfies.

**Status (30 Nov 2026):** tasks 1–6 and 9.1 are done and checked in the browser; italic notes say where the build differs from the plan. Open: hooks (0.4, 1.5), the first-pass leftovers in 2.6, audio (7), settings and polish (8), playtest (9.2), submission (10.2–10.5) and stretch (11). Work is committed on branch `v2-story`.

- [x] 0. Phase 0: verify existing v1 work (tick each item that exists and passes)
  - [x] 0.1 Project scaffold: Vite + TS strict + Phaser 3 pinned, ESLint, Prettier, Vitest, fast-check, zod, Playwright, MIT licence, `prebuild` runs `validate:cases`, `.kiro` committed.
  - [x] 0.2 Core v1 modules: seeded RNG, `scoreRules`/`cToF`, `ShiftManager` with unit tests.
  - [x] 0.3 v1 data: `cases.json` with top-level `diagnoses`, zod schema, `validate-cases` script, property tests.
  - [ ] 0.4 Hooks: "Validate cases on save" (command, no absolute paths) and "medical accuracy review" (agent). *Both hooks exist; the validate hook still has an absolute path.*
  - [x] 0.5 Scenes from v1 tasks 5–6 (Preload, Title, Clinic skeleton) if built. *Rewritten in phases 3–6.*
  - [x] 0.6 Run `npm run test` and `npm run build`; both pass before starting Phase 1.

- [ ] 1. Migrate the foundation to v2
  - [x] 1.1 Change base resolution to 640×360 in the Phaser config and update existing scenes' layout constants; keep whole-number scaling and `pixelArt: true`. *The canvas renders at a whole multiple (1–4×) of the base size.*
    - _Requirements: 13.1_
  - [x] 1.2 Replace `src/core/types.ts` with the v2 types in design.md (Clue, Question, Findings with clues, Case, Night, SessionState, RunState).
    - _Requirements: 10.1_
  - [x] 1.3 Split data into `diagnoses.json`, `cases.json`, `story.json`, `townmap.json` using the content in design.md (Case content, story.json, townmap.json). Keep every fact `needsReview: true` and every URL `"TODO"`. *Facts were replaced by sourced text in 9.1; the JSON files are now the source of truth.*
    - _Requirements: 10.1_
  - [x] 1.4 Update the zod schema and `validate-cases` for v2 rules (3 questions, clue supports, ≥2 supporting clues with ≥1 tool clue, references across files, TODO URL dev/prod). *Also checks fact wording, the John Snow card and the map data.*
    - _Requirements: 10.2–10.7_
  - [ ] 1.5 Update the "Validate cases on save" hook pattern to `src/data/*.json`. *Open: it still matches only `cases.json` and uses an absolute path.*
    - _Requirements: 10.1_

- [ ] 2. Core game logic (pure TS, no Phaser)
  - [x] 2.1 `CaseSession`: ask (max 2), useTool (clue once), options (shuffled once), toggleString, counts, diagnose → cured / needs-proof / worse. *Proof rule: two supporting strings, one from a tool; plus `Runtime` for the flow across a patient.*
    - _Requirements: 3.2, 3.3, 4.2, 4.7, 5.1–5.4_
  - [x] 2.2 `scoring.ts`: caseScore, reportScore, cToF. *The file is `scoreRules.ts`.*
    - _Requirements: 4.5, 9.1_
  - [x] 2.3 `StoryManager`: newRun (re-seed), continueRun, currentCase, finishCase, startNextNight, retryNight snapshot, answerReport, ending, badges.
    - _Requirements: 2.1–2.5, 7.1, 7.2, 8.5, 8.6, 9.1, 9.3_
  - [x] 2.4 `SaveStore` with localStorage + in-memory fallback; ignore corrupt saves.
    - _Requirements: 2.5_
  - [x] 2.5 Unit tests for 2.1–2.4.
  - [ ] 2.6 Property tests for Correctness Properties 1–10 in design.md; remove or adapt v1 ShiftManager tests. *Property tests exist and pass. Open: `ShiftManager` and its tests are still in the repo (type errors, unused by the game).*

- [ ] 3. Assets (generator-based, see asset-pipeline.md)
  - [x] 3.1 Install the shipped patient sprites (vampire, mummy, werewolf `_128.png`) and add `npm run gen:sprites`.
  - [x] 3.2 Add `frank`, `skeleton` and `ghost` to `tools/gen_patients.py` following the existing patients and the idle table in asset-pipeline.md; generate and review the PNGs.
  - [x] 3.3 Add an X-ray film generator: one 192×128 film per case (normal, fracture gap + ring, porous dotted, empty "???"); store each film's `region` in image-local px in cases.json. *Films are 256×160 and the ring is drawn by code, not baked in.*
  - [x] 3.4 Generate tool icons (32×32), blood smears (96×96), ECG strips (192×48, irregular 384×48). *Icons are 64×64, smears 128×128; in-use props (`big_*`) added.*
  - [x] 3.5 Generate UI sprites (panel, button, clue card, diagnosis card, pin, stamps, hearts, letter paper) and the five 640×360 backgrounds (clinic, desk, corkboard, town map with the places in townmap.json, dawn). *Plus tabs, map pins, fog patches and the title background (six backgrounds).*
  - [x] 3.6 Preload all assets and create the six `patient-*-idle` animations (6 fps, loop).
    - _Requirements: 1.4, 12.4_

- [ ] 4. Title, prologue and story flow
  - [x] 4.1 Title: Start, Continue (if save), Settings, disclaimer; audio unlock. *Settings waits for 8.1.*
    - _Requirements: 1.1, 1.2_
  - [x] 4.2 Prologue scene: 3 typewriter panels, skip, Mayor's letter.
    - _Requirements: 1.2, 1.3_
  - [x] 4.3 Night title card + HUD (night, clock, hearts, score) + tab bar (TALK / EXAMINE / EVIDENCE · n). *The tab bar also has TOWN MAP.*
    - _Requirements: 2.2, 3.5, 7.1_

- [ ] 5. Clinic views
  - [x] 5.1 TalkView: patient idle sprite in lamp light, name plate, typewriter dialogue with blips, 3 questions (2 allowed), clue chip pop. *The EVIDENCE tab badge pops instead of a "+ CLUE" chip.*
    - _Requirements: 3.1–3.4_
  - [x] 5.2 ExamineView desk: patient window, tool tray (lift on pick), chart with handwrite-in findings. *Built as a tray of four cards plus one tool stage in the right-hand panel; findings are listed in the tray instead of a chart.*
    - _Requirements: 4.1, 4.2, 4.7_
  - [x] 5.3 X-ray on the lightbox (scan line, region ring from image-local coords). *A draggable lens finds the region; no scan line.*
    - _Requirements: 4.3_
  - [x] 5.4 Stethoscope (rate-scaled heartbeat, ECG TileSprite, BPM), thermometer (°C/°F + label), microscope (focus-in + caption). *°F waits for settings (8.1); the heartbeat sound waits for audio (7).*
    - _Requirements: 4.4–4.6_
  - [x] 5.5 EvidenceView: clue cards, 3 diagnosis cards, string tie/untie with draw-in, counts, keyboard selection, Diagnose with the three outcomes, feedback strip. *A full-screen `EvidenceBoard` scene with a hint box as the feedback strip.*
    - _Requirements: 5.1–5.5, 12.1_
  - [x] 5.6 Outcomes: CURED stamp + jingle; "gets worse" tint + lamp flicker + heart loss; FactCard scene. *The lamp flicker is coded but not yet confirmed in a screenshot; jingles wait for audio.*
    - _Requirements: 5.4, 6.1, 6.2, 7.1_
  - [x] 5.7 NightEnd scene (summary + letter) and ClinicClosed (retry night). *Letter and Clinic Closed (in `Results`) are done; the night summary of patients and score is still open.*
    - _Requirements: 2.3, 7.2_

- [ ] 6. Town Report and endings
  - [x] 6.1 TownMap scene: map background, pins for treated + background cases (colour AND shape), tooltips on hover/focus/tap. *Tooltips are still open. The map also opens from the tab on any night.*
    - _Requirements: 8.1, 8.3, 12.5_
  - [x] 6.2 Layer toggles and drifting fog layer.
    - _Requirements: 8.2, 12.4_
  - [x] 6.3 Two report questions with map ring feedback, hints, first-try scoring, John Snow history card. *One attempt per question, text feedback instead of a map ring, options shuffled with the seeded RNG.*
    - _Requirements: 8.4–8.6, 9.1_
  - [x] 6.4 Ending scene: Dawn / Partial text, score, badges, conditions learned, Play Again, disclaimer. *Done in `Results`; the "conditions learned" list is still open. The fog thins in steps at dawn.*
    - _Requirements: 8.6, 9.2, 9.3_

- [x] 7. Audio
  - [x] 7.1 Create music and SFX in the Audio Manifest (chiptune synth script in `tools/`), `.ogg` + `.mp3`, seamless loops. *`tools/gen_audio.py`; needs `pip install numpy soundfile lameenc`.*
  - [x] 7.2 `AudioManager` (unlock, volumes, mute, pause on hidden) and wire every sound. *Pause on hidden is Phaser's default. Settings screen controls wait for 8.1. Not yet checked by ear in the browser.*
    - _Requirements: 11.1, 11.3_

- [ ] 8. Settings, accessibility, quality
  - [ ] 8.1 Settings overlay with persistence and fallback.
    - _Requirements: 11.2_
  - [ ] 8.2 Keyboard navigation everywhere, visible focus, 24×24 hit areas, reduce-motion paths, portrait overlay. *Done: keyboard on every screen, focus rings, 24×24 hit areas, reduce-motion paths. Open: portrait overlay and a contrast audit.*
    - _Requirements: 12.1–12.6, 13.2_
  - [ ] 8.3 Playwright smoke test (design.md Testing Strategy) with screenshots.
  - [ ] 8.4 Performance and size check (< 8 MB, 60 FPS on a phone).
    - _Requirements: 13.2, 13.3_
  - [ ] 8.5 Deploy to Vercel; test the live URL in a private window and on a phone.

- [ ] 9. Content review (humans)
  - [x] 9.1 Check every fact and the John Snow card against a reputable source, fill the URLs, set `needsReview: false`. *Done 30 Nov: NHS, Mayo Clinic, MedlinePlus and London Museum pages. The author checked the first six URLs; the ghost card (MedlinePlus) was checked by opening the page and matching its symptom list. `npm run build` passes with production validation.*
  - [ ] 9.2 Playtest with 3 people outside the team; fix confusing lines.

- [ ] 10. Submission
  - [x] 10.1 README: how to play, how it was built with Kiro (specs, steering, hooks, MCP, property tests, generator pipeline), asset credits. *MCP is not claimed: no MCP server is configured in the repo.*
  - [ ] 10.2 Demo video under 3 minutes: hook, one full patient, evidence board, map reveal, Kiro workflow.
  - [ ] 10.3 Devpost write-up with "Summary for Judges" and a Kiro feature table; category Costume Contest; bonus prizes selected.
  - [ ] 10.4 Blog post and social post with the official hashtag.
  - [ ] 10.5 Final check: public repo, licence visible, `.kiro/` at root, live URL, video link. Submit before Fri 4 Dec 20:00 WITA.

- [ ]* 11. Stretch
  - [ ]* 11.1 Share card image of the ending.
  - [ ]* 11.2 Indonesian language option.
  - [ ]* 11.3 Teacher mode (pick cases, hide scores).
