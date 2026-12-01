# Requirements Document (v2)

## Introduction

Monster Clinic: The Long Fog is a short story-driven browser game. Over three nights the player, a new night doctor in the fog-bound monster town of Hollowmere, treats six patients. For each patient they ask questions, examine with four tools, tie clue cards to a diagnosis on an evidence board, and read a fact card about real human physiology. After Night 3 they use a town map of all cases to find the source of an outbreak. Built with Phaser 3 + TypeScript as a static site for desktop and mobile. Product context: `docs/PRD.md`.

v2 replaces the v1 five-patient quiz. Requirements kept from v1 are marked *(v1)*.

## Glossary

- **Night:** a chapter with 2 patients and a closing letter. There are 3 nights.
- **Case:** one patient: complaint, 3 questions, 4 tool findings, a diagnosis, 2 distractors, a fact card.
- **Clue:** a card produced by a question answer or a tool finding. Each clue may *support* zero or more diagnoses.
- **String:** a link the player ties from a clue to a diagnosis card on the evidence board.
- **Supporting string** (also "strong string"): a string whose clue supports that diagnosis. A diagnosis is *proven* by at least two supporting strings, at least one of them from a tool.
- **Night clock:** the HUD clock. A night starts at 22:00; each new question and each new tool adds 10 minutes. It is cosmetic: no rule depends on it.
- **Reputation:** the player's lives, 3 hearts.
- **Town Report:** the two-question deduction on the town map after Night 3.
- **Background case:** a logbook case on the map that the player did not treat.

## Requirements

### Requirement 1: Title, prologue and start

**User Story:** As a player, I want a clear title and a short intro, so that I understand who I am and why the town needs me.

#### Acceptance Criteria

1. WHEN loading finishes THEN the system SHALL show the title screen with the game name, Start, Continue (only if an unfinished run is saved) and the medical disclaimer. Settings is added with Requirement 11.
2. WHEN the player activates Start THEN the system SHALL unlock audio and play the prologue of 3 panels with typewriter text.
3. WHEN the player clicks, taps or presses a key during a panel's typewriter THEN the system SHALL show the full text; a second input SHALL advance; a Skip button (or Esc) SHALL jump to the Mayor's letter, and BEGIN SHIFT SHALL start Night 1.
4. WHILE assets load THE system SHALL show a progress bar; IF an asset fails THEN it SHALL show a message and Retry. *(v1)*

### Requirement 2: Story progression

**User Story:** As a player, I want the story to unfold night by night, so that each patient feels like part of a mystery.

#### Acceptance Criteria

1. THE system SHALL play nights in a fixed order (Night 1 → 3), each with its 2 cases in the order given in `story.json`.
2. WHEN a night starts THEN the system SHALL show a title card ("Night 2 · 41st night of fog") and the clinic clock.
3. WHEN both cases of a night are finished THEN the system SHALL show the night summary (patients, results, score) and that night's letter.
4. WHEN Night 3's second case is finished THEN the system SHALL open the Town Report.
5. WHEN a night is completed THEN the system SHALL save progress (night index, score, reputation, results) in localStorage, and IF storage is unavailable THEN keep it in memory without errors.
6. THE HUD clock SHALL follow the night clock rule in the Glossary, and RESTART or Retry Night SHALL reset it to 22:00.
7. WHEN the ending is reached THEN the system SHALL clear the saved run so that Continue is not offered for a finished story.

### Requirement 3: Talk (history-taking)

**User Story:** As a player, I want to question the patient, so that I gather clues a machine cannot give me.

#### Acceptance Criteria

1. WHEN a case starts THEN the system SHALL animate the patient in, play the arrival sound, and type out the name, location and complaint.
2. THE system SHALL show 3 questions and allow exactly 2 to be asked; asked and unavailable questions SHALL be shown as used.
3. WHEN a question is asked THEN the system SHALL type the answer and, if the answer has a clue, pop a "+ CLUE" chip and add the clue card.
4. WHEN 2 questions have been asked THEN the system SHALL point the player to Examine.
5. THE player SHALL be able to switch between Talk, Examine, Evidence · n and Town Map at any time via a tab bar. Talk and Examine are views inside the clinic scene; Evidence and Town Map open as full-screen scenes, and BACK returns to the tab the player left.

### Requirement 4: Examine (desk and tools)

**User Story:** As a player, I want to examine the patient with real tools on a desk, so that I collect objective evidence.

#### Acceptance Criteria

1. WHEN Examine opens THEN the system SHALL show, in the right-hand panel and with the patient staying on the left, a tray of four tool cards (X-RAY, HEART, TEMP, BLOOD), a counter "USED n/4" and the findings collected so far.
2. WHEN the player opens a tool THEN the panel SHALL show that tool's stage, a caption line, BACK and one action button. The first use SHALL add the clue card, add 10 minutes to the clock and update the EVIDENCE badge; later uses SHALL be free and add nothing.
3. **X-ray:** the case film SHALL sit on a light box and the player SHALL slide a lens over it (mouse, touch or arrow keys). WHEN the glass covers the marked region THEN code SHALL draw a dashed ring (never baked into the image) and record the clue. Films with nothing to find are read with READ FILM; a normal film SHALL read "Bones look normal". Findings SHALL be shown by shape (gap + ring, or dotted texture), not by colour alone.
4. **Stethoscope:** the player SHALL drag the chest piece onto the patient's chest (or press PLACE ON CHEST). The monitor SHALL scroll the ECG strip at `rate = caseBpm / loopBpm` (loops recorded at normal 72, fast 120, slow 40, irregular 75 BPM), SHALL show BPM and the rhythm name as text, and SHALL flash a heart icon on every beat, so the finding reads without sound. The beat sound SHALL use the same rate.
5. **Thermometer:** the mercury column SHALL be drawn by code in 8 steps up the 35–42 °C scale and the number SHALL also be shown as text; a reading below 35 °C SHALL be labelled "below the 35 mark". °F follows the setting once settings exist.
6. **Microscope:** after PLACE SLIDE the smear (normal / anemia / infection) SHALL fade in over 4 steps with a caption.
7. THE system SHALL count the distinct tools used for the Sharp Eye bonus.

### Requirement 5: Evidence board and diagnosis

**User Story:** As a player, I want to prove my diagnosis by tying clues to it, so that I reason instead of guessing.

#### Acceptance Criteria

1. WHEN Evidence opens THEN the system SHALL show every clue collected for this case and 3 diagnosis cards (correct + 2 distractors) in a shuffled order.
2. WHEN the player selects a clue and then a diagnosis card THEN the system SHALL tie a string between them with a draw-in animation (8 steps) and a pin sound; selecting the same pair again SHALL remove it. A card holds at most 3 strings, and CLEAR STRINGS removes all of them.
3. EACH diagnosis card SHALL show the number of strings tied to it.
4. WHEN the player presses Diagnose on a card THEN:
   1. IF it is correct AND has ≥2 supporting strings, at least one of them from a tool, THEN the system SHALL stamp CURED, play the cure jingle, award points, and open the fact card.
   2. IF it is correct without that proof THEN the system SHALL show the patient asking for more proof, with no penalty; the case stays open.
   3. IF it is wrong THEN the system SHALL play the "gets worse" animation (tint + lamp flicker unless reduce-motion), remove 1 reputation heart, reveal the correct diagnosis, and open the fact card.
5. THE system SHALL NOT ask for confirmation before Diagnose. A wrong choice costs a heart by design; the proof rule (4.2) protects a correct but unproven choice.

### Requirement 6: Fact card

**User Story:** As a player, I want a short real fact after each patient, so that I learn something every time.

#### Acceptance Criteria

1. WHEN a case ends THEN the system SHALL show the patient with a CURED or WORSE stamp, the right diagnosis when the patient got worse, the fact text (max 3 sentences) and the source organisation (named only when the source has a real URL).
2. WHEN the player continues THEN the system SHALL start the next case, the night summary, or the Town Report.

### Requirement 7: Reputation and failure

**User Story:** As a player, I want mistakes to matter but not end my run harshly.

#### Acceptance Criteria

1. THE system SHALL start with 3 reputation hearts and show them in the HUD.
2. IF reputation reaches 0 THEN the system SHALL show "Clinic Closed" with Retry Night, which restores the score and hearts saved at the start of that night.

### Requirement 8: Town Report and endings

**User Story:** As a player, I want to put all the cases together on a map, so that I solve the town's mystery.

#### Acceptance Criteria

1. WHEN the Town Report opens THEN the system SHALL show the town map with places from `townmap.json` and one pin per case (6 treated + 10 background cases), coloured AND shaped by type (fever, bone, cold, other). From the TOWN MAP tab the map also opens on any night ("browse" mode) with the patients treated so far and the background cases logged up to that night; the questions appear only in the Town Report after Night 3.
2. THE player SHALL toggle layers (fever, bone, cold, fog); the fog layer SHALL drift and partly hide pins.
3. WHEN the player hovers, focuses or taps a pin THEN the system SHALL show a tooltip (night, patient, finding).
4. THE system SHALL ask two questions, each with 3 options: the fever source and the cause of weak bones.
5. WHEN an answer is chosen THEN the system SHALL show right/wrong feedback and move on. Each question is answered once and scores only when right. The options SHALL be shuffled with the seeded RNG (the same order every time within a run).
6. WHEN both questions are answered THEN the system SHALL show the John Snow history card, then the Dawn ending if both answers were right, otherwise the Partial ending, which offers to look at the map again.

### Requirement 9: Score, badges and end screen

**User Story:** As a player, I want a summary of how well I did, so that I want to replay.

#### Acceptance Criteria

1. THE system SHALL award 100 per cured patient, +50 Sharp Eye (≤2 tools), +200 per Town Report answer correct on the first try.
2. THE end screen SHALL show score, hearts, badges (Perfect Night per night, Outbreak Solver), Play Again, LOOK AT THE MAP (Partial ending) and the disclaimer. A list of the conditions learned is planned.
3. WHEN Play Again is chosen THEN the system SHALL return to the title screen. The saved run was already cleared at the ending (Requirement 2.7), so Start begins a new run.

### Requirement 10: Content data integrity

**User Story:** As a developer, I want all content to be data-driven and validated, so that edits never break the game or teach something wrong.

#### Acceptance Criteria

1. THE system SHALL load `diagnoses.json`, `cases.json`, `story.json` and `townmap.json` and validate them with zod at build time (`prebuild`). *(v1, extended)*
2. IF a case lacks a question set of exactly 3, any tool finding, a fact, or a source THEN validation SHALL fail naming the case and field.
3. IF a diagnosis or distractor id is not in `diagnoses.json`, or a distractor equals the answer, or distractors repeat THEN validation SHALL fail. *(v1)*
4. IF a case has fewer than 2 clues supporting its correct diagnosis, or none of them is a tool finding THEN validation SHALL fail.
5. IF a clue `supports` an unknown diagnosis id THEN validation SHALL fail.
6. IF a story night references an unknown case, or a map pin references an unknown place THEN validation SHALL fail.
7. `TODO` source URLs SHALL warn in dev and fail when `NODE_ENV=production`. *(v1)*
8. IF a fact text has more than 3 sentences, a frightening word (deadly, fatal, dying, death, kill) or an exclamation mark, or the John Snow card says the pump handle stopped the outbreak, THEN validation SHALL fail.
9. IF a case pin lies outside the 422×314 map, a case place is not in `townmap.json`, or a fever pin is more than 75 px from the Old Well, THEN validation SHALL fail.

### Requirement 11: Audio and settings *(v1, extended)*

#### Acceptance Criteria

1. THE system SHALL loop the night music in clinic scenes and the map theme on the Town Report.
2. Settings (music, SFX, mute, °C/°F, text size, reduce motion) SHALL apply immediately and persist with a localStorage fallback.
3. WHEN the tab is hidden THEN audio SHALL pause and resume when visible.

### Requirement 12: Accessibility *(v1, extended)*

#### Acceptance Criteria

1. Every action SHALL be possible by mouse, touch and keyboard; the evidence board SHALL support selecting a clue and a diagnosis with arrow keys + Enter.
2. Focus SHALL be visible (yellow ring).
3. Hit areas SHALL be at least 24×24 px at base resolution.
4. WHERE reduce-motion is on THE system SHALL disable shake, flicker, fog drift and idle animations (frame 0).
5. Findings and pin types SHALL never be conveyed by colour alone.
6. Text SHALL be at least 8 px at base resolution with contrast ≥ 4.5:1.

### Requirement 13: Performance and platforms *(v1, updated)*

#### Acceptance Criteria

1. THE system SHALL fill the window at 16:9 and render the canvas at a whole multiple (1–4×) of 640×360 that is at least the on-screen scale: nearest-neighbour when the on-screen scale is whole, a small smooth downscale otherwise.
2. THE system SHALL run at 60 FPS on a mid-range phone in landscape and show a rotate overlay in portrait.
3. Total shipped assets SHALL stay under 8 MB.

## Status notes (30 Nov 2026)

Requirements 1–10 are built and checked in the browser unless listed here. Criteria that are **not yet met**:

| Criterion | State |
| --- | --- |
| 1.1 Settings button | Not on the title screen yet; comes with Requirement 11 |
| 2.3 Night summary (patients, results, score) | The night-end screen shows the letter only |
| 3.1, 4.x, 5.4, 11.1 Sounds (arrival, tools, stamp, jingles, music) | `AudioManager` is a stub; every sound is also shown on screen |
| 3.3 "+ CLUE" chip | Not built; the EVIDENCE tab badge counts and pops instead |
| 4.5 °F | Needs the settings overlay |
| 8.3 Pin tooltips | Not built |
| 9.2 Conditions learned | Not built |
| 11 Settings, mute, pause on hidden tab | Not built |
| 12.6 Contrast audit | Not done |
| 13.2 Rotate overlay in portrait, 60 FPS on a phone | Not built or measured |

Checked: 13.3 (shipped assets are about 0.4 MB, audio not included yet).
