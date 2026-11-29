# Requirements Document (v2)

## Introduction

Monster Clinic: The Long Fog is a short story-driven browser game. Over three nights the player, a new night doctor in the fog-bound monster town of Hollowmere, treats six patients. For each patient they ask questions, examine with four tools, tie clue cards to a diagnosis on an evidence board, and read a fact card about real human physiology. After Night 3 they use a town map of all cases to find the source of an outbreak. Built with Phaser 3 + TypeScript as a static site for desktop and mobile. Product context: `docs/PRD.md`.

v2 replaces the v1 five-patient quiz. Requirements kept from v1 are marked *(v1)*.

## Glossary

- **Night:** a chapter with 2 patients and a closing letter. There are 3 nights.
- **Case:** one patient: complaint, 3 questions, 4 tool findings, a diagnosis, 2 distractors, a fact card.
- **Clue:** a card produced by a question answer or a tool finding. Each clue may *support* zero or more diagnoses.
- **String:** a link the player ties from a clue to a diagnosis card on the evidence board.
- **Supporting string:** a string whose clue supports that diagnosis.
- **Reputation:** the player's lives, 3 hearts.
- **Town Report:** the two-question deduction on the town map after Night 3.
- **Background case:** a logbook case on the map that the player did not treat.

## Requirements

### Requirement 1: Title, prologue and start

**User Story:** As a player, I want a clear title and a short intro, so that I understand who I am and why the town needs me.

#### Acceptance Criteria

1. WHEN loading finishes THEN the system SHALL show the title screen with the game name, Start, Continue (only if a saved night exists), Settings and the medical disclaimer.
2. WHEN the player activates Start THEN the system SHALL unlock audio and play the prologue of 3 panels with typewriter text.
3. WHEN the player clicks, taps or presses a key during a panel's typewriter THEN the system SHALL show the full text; a second input SHALL advance; a Skip button SHALL jump to Night 1.
4. WHILE assets load THE system SHALL show a progress bar; IF an asset fails THEN it SHALL show a message and Retry. *(v1)*

### Requirement 2: Story progression

**User Story:** As a player, I want the story to unfold night by night, so that each patient feels like part of a mystery.

#### Acceptance Criteria

1. THE system SHALL play nights in a fixed order (Night 1 → 3), each with its 2 cases in the order given in `story.json`.
2. WHEN a night starts THEN the system SHALL show a title card ("Night 2 · 41st night of fog") and the clinic clock.
3. WHEN both cases of a night are finished THEN the system SHALL show the night summary (patients, results, score) and that night's letter.
4. WHEN Night 3's second case is finished THEN the system SHALL open the Town Report.
5. WHEN a night is completed THEN the system SHALL save progress (night index, score, reputation, results) in localStorage, and IF storage is unavailable THEN keep it in memory without errors.

### Requirement 3: Talk (history-taking)

**User Story:** As a player, I want to question the patient, so that I gather clues a machine cannot give me.

#### Acceptance Criteria

1. WHEN a case starts THEN the system SHALL animate the patient in, play the arrival sound, and type out the name, location and complaint.
2. THE system SHALL show 3 questions and allow exactly 2 to be asked; asked and unavailable questions SHALL be shown as used.
3. WHEN a question is asked THEN the system SHALL type the answer and, if the answer has a clue, pop a "+ CLUE" chip and add the clue card.
4. WHEN 2 questions have been asked THEN the system SHALL point the player to Examine.
5. THE player SHALL be able to switch between Talk, Examine and Evidence at any time via a tab bar.

### Requirement 4: Examine (desk and tools)

**User Story:** As a player, I want to examine the patient with real tools on a desk, so that I collect objective evidence.

#### Acceptance Criteria

1. WHEN Examine opens THEN the system SHALL show the desk: patient window, tool tray, lightbox/monitor area and the patient chart.
2. WHEN the player picks up a tool THEN the tool SHALL lift, play its sound, show its result, write the finding on the chart and add a clue card; picking it again SHALL put it down.
3. **X-ray:** the case film SHALL appear on the lightbox with a scan-line sweep; an abnormal region SHALL be marked by shape (gap + ring, or dotted texture), not by colour alone; a normal film SHALL read "Bones look normal".
4. **Stethoscope:** the heartbeat loop for the case rhythm SHALL play at `rate = caseBpm / loopBpm`; an ECG `TileSprite` SHALL scroll at the same factor; BPM text SHALL be shown. *(v1, kept)*
5. **Thermometer:** after a 1-second measuring animation and beep, the reading SHALL show in °C or °F (setting) with a label (low / normal / fever). *(v1)*
6. **Microscope:** the smear (normal / anemia / infection) SHALL focus in over 0.6 s with a caption. *(v1)*
7. THE system SHALL count the distinct tools used for the Sharp Eye bonus.

### Requirement 5: Evidence board and diagnosis

**User Story:** As a player, I want to prove my diagnosis by tying clues to it, so that I reason instead of guessing.

#### Acceptance Criteria

1. WHEN Evidence opens THEN the system SHALL show every clue collected for this case and 3 diagnosis cards (correct + 2 distractors) in a shuffled order.
2. WHEN the player selects a clue and then a diagnosis card THEN the system SHALL tie a string between them with a draw-in animation and a pin sound; selecting the same pair again SHALL remove it.
3. EACH diagnosis card SHALL show the number of strings tied to it.
4. WHEN the player presses Diagnose on a card THEN:
   1. IF it is correct AND has ≥2 supporting strings THEN the system SHALL stamp CURED, play the cure jingle, award points, and open the fact card.
   2. IF it is correct AND has <2 supporting strings THEN the system SHALL show the patient asking for more proof, with no penalty.
   3. IF it is wrong THEN the system SHALL play the "gets worse" animation (tint + lamp flicker unless reduce-motion), remove 1 reputation heart, reveal the correct diagnosis, and open the fact card.
5. IF the player presses Diagnose with no clues collected THEN the system SHALL ask for confirmation first. *(v1)*

### Requirement 6: Fact card

**User Story:** As a player, I want a short real fact after each patient, so that I learn something every time.

#### Acceptance Criteria

1. WHEN a case ends THEN the system SHALL show the diagnosis name, the fact text (max 3 sentences) and the source organisation.
2. WHEN the player continues THEN the system SHALL start the next case, the night summary, or the Town Report.

### Requirement 7: Reputation and failure

**User Story:** As a player, I want mistakes to matter but not end my run harshly.

#### Acceptance Criteria

1. THE system SHALL start with 3 reputation hearts and show them in the HUD.
2. IF reputation reaches 0 THEN the system SHALL show "Clinic Closed" with Retry Night, which restores the score and hearts saved at the start of that night.

### Requirement 8: Town Report and endings

**User Story:** As a player, I want to put all the cases together on a map, so that I solve the town's mystery.

#### Acceptance Criteria

1. WHEN the Town Report opens THEN the system SHALL show the town map with places from `townmap.json` and one pin per case (6 treated + background cases), coloured AND shaped by type (fever, bone, cold, other).
2. THE player SHALL toggle layers (fever, bone, cold, fog); the fog layer SHALL drift and partly hide pins.
3. WHEN the player hovers, focuses or taps a pin THEN the system SHALL show a tooltip (night, patient, finding).
4. THE system SHALL ask two questions, each with 3 options: the fever source and the cause of weak bones.
5. WHEN an answer is chosen THEN the system SHALL ring the chosen place on the map and show right/wrong feedback; a wrong answer SHALL give a hint and allow another try (score only for the first try).
6. WHEN both answers are right THEN the system SHALL show the John Snow history card and the Dawn ending; IF the player gives up after a wrong answer THEN the Partial ending SHALL play.

### Requirement 9: Score, badges and end screen

**User Story:** As a player, I want a summary of how well I did, so that I want to replay.

#### Acceptance Criteria

1. THE system SHALL award 100 per cured patient, +50 Sharp Eye (≤2 tools), +200 per Town Report answer correct on the first try.
2. THE end screen SHALL show score, patients cured, badges (Perfect Night per night, Outbreak Solver), the conditions learned, Play Again and the disclaimer.
3. WHEN Play Again is chosen THEN the system SHALL clear the save and start the prologue.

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

1. THE system SHALL render at base 640×360 scaled by whole numbers with pixels kept sharp.
2. THE system SHALL run at 60 FPS on a mid-range phone in landscape and show a rotate overlay in portrait.
3. Total shipped assets SHALL stay under 8 MB.
