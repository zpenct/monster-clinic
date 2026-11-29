# Requirements Document

## Introduction

Monster Clinic: Night Shift is a browser game in which the player acts as the night-shift doctor at a clinic for monsters. For each patient the player gathers evidence with four tools (X-ray, stethoscope, thermometer, microscope), chooses a diagnosis from three options, and sees a fact card about real human physiology. A night shift has five patients, three hearts, and a score. The game is built with Phaser 3 and TypeScript, runs as a static site on desktop and mobile, and targets the Kiroween 2026 Costume Contest category. Product context: `docs/PRD.md`.

## Glossary

- **Case:** one patient with a complaint, tool findings, three diagnosis options and a fact card.
- **Finding:** what one tool reveals for a case (e.g. heart rhythm "fast, 110 BPM").
- **Night shift:** one play session of 5 cases.
- **Hearts:** the player's lives (clinic reputation), starting at 3.
- **Sharp Eye bonus:** extra points when a case is solved correctly with 2 tools or fewer.
- **Lens:** the circular area that reveals the X-ray sprite over the normal patient sprite.

## Requirements

### Requirement 1: Title screen and start

**User Story:** As a player, I want a clear title screen, so that I know what the game is and can start quickly.

#### Acceptance Criteria

1. WHEN the game finishes loading THEN the system SHALL show the title screen with the game name, a Start button, a Settings button and the medical disclaimer.
2. WHEN the player activates Start by click, tap, Enter or Space THEN the system SHALL unlock audio and begin a new night shift.
3. WHILE assets are loading THE system SHALL show a progress bar.
4. IF an asset fails to load THEN the system SHALL show a friendly error message with a Retry button.

### Requirement 2: Patient arrival and complaint

**User Story:** As a player, I want each patient to introduce their problem, so that I know what to investigate.

#### Acceptance Criteria

1. WHEN a case starts THEN the system SHALL play the arrival sound and animate the patient into the exam spot.
2. WHEN the patient arrives THEN the system SHALL show the patient's name and complaint in a dialog box with typewriter text.
3. WHEN the player clicks, taps or presses a key during the typewriter effect THEN the system SHALL show the full text immediately.
4. WHEN the complaint is fully shown THEN the system SHALL enable the tool tray and the diagnosis chart button.

### Requirement 3: X-ray tool

**User Story:** As a player, I want to look through the patient with an X-ray lens, so that I can check their bones.

#### Acceptance Criteria

1. WHEN the player selects the X-ray tool THEN the system SHALL show a circular lens that reveals the patient's X-ray sprite only inside the lens.
2. WHILE the X-ray tool is active THE system SHALL move the lens with the pointer, finger, or arrow keys and play a looping hum.
3. WHEN the lens covers the case's abnormal region for at least 0.5 seconds THEN the system SHALL highlight the finding and add it to the case notes.
4. IF the case has no abnormal X-ray finding THEN the system SHALL add "Bones look normal" to the case notes after the player has scanned for 2 seconds.
5. WHEN the player deselects the X-ray tool THEN the system SHALL hide the lens and stop the hum.

### Requirement 4: Stethoscope tool

**User Story:** As a player, I want to listen to the heart, so that I can tell if its rhythm is normal.

#### Acceptance Criteria

1. WHEN the player uses the stethoscope THEN the system SHALL loop the heartbeat sound for the case's rhythm (normal, fast, slow or irregular).
2. WHEN the heartbeat plays THEN the system SHALL show an animated ECG strip and the BPM value as text.
3. WHEN the stethoscope is used THEN the system SHALL add the rhythm and BPM to the case notes.
4. WHERE sound is muted THE system SHALL still show the ECG strip and BPM text.

### Requirement 5: Thermometer tool

**User Story:** As a player, I want to measure body temperature, so that I can spot fever or cold.

#### Acceptance Criteria

1. WHEN the player uses the thermometer THEN the system SHALL play the beep sound and show the reading in °C after a 1-second measuring animation.
2. WHERE the player has chosen °F in settings THE system SHALL show the reading in °F, converted from the same value.
3. WHEN the reading is shown THEN the system SHALL add it to the case notes with a label (normal, fever or low).

### Requirement 6: Microscope tool

**User Story:** As a player, I want to see a blood sample, so that I can check the blood cells.

#### Acceptance Criteria

1. WHEN the player uses the microscope THEN the system SHALL show the case's blood smear (normal, anemia or infection) with a focusing animation and sound.
2. WHEN the smear is in focus THEN the system SHALL show a one-line caption describing what is visible (e.g. "Red cells look small and pale").
3. WHEN the microscope is used THEN the system SHALL add the caption to the case notes.

### Requirement 7: Diagnosis chart

**User Story:** As a player, I want to choose a diagnosis after gathering evidence, so that I can treat the patient.

#### Acceptance Criteria

1. WHEN the player opens the diagnosis chart THEN the system SHALL show exactly three options (the correct diagnosis and two distractors) in a shuffled order and the case notes collected so far.
2. WHEN the player confirms an option THEN the system SHALL lock the choice and evaluate it.
3. IF the player opens the chart without using any tool THEN the system SHALL ask "Diagnose without examining?" and require a second confirmation.

### Requirement 8: Outcome and fact card

**User Story:** As a player, I want feedback and a real fact after each patient, so that I learn something whether I was right or wrong.

#### Acceptance Criteria

1. WHEN the diagnosis is correct THEN the system SHALL play the cure animation, stamp "CURED", play the correct sound and award points.
2. WHEN the diagnosis is wrong THEN the system SHALL play the "gets worse" animation, play the wrong sound, remove one heart, and show the correct diagnosis.
3. WHEN the outcome animation ends THEN the system SHALL show the case's fact card with the source organisation name.
4. WHEN the player dismisses the fact card THEN the system SHALL start the next case or the results screen.

### Requirement 9: Night shift progression and scoring

**User Story:** As a player, I want a short shift with a score, so that I feel progress and want to replay.

#### Acceptance Criteria

1. WHEN a night shift starts THEN the system SHALL select 5 distinct cases from the case pool using the RNG and set hearts to 3 and score to 0.
2. WHEN a case is solved correctly THEN the system SHALL add 100 points, plus a Sharp Eye bonus of 50 points if 2 or fewer tools were used. The Sharp Eye bonus is a scoring bonus only; it is not shown as a badge on the results screen.
3. IF hearts reach 0 THEN the system SHALL end the shift and show the results screen.
4. WHEN all 5 cases are finished THEN the system SHALL show the results screen.
5. THE system SHALL show current hearts, score and patient number (e.g. 2/5) during the shift.

### Requirement 10: Results screen

**User Story:** As a player, I want a summary at the end, so that I can see what I learned and play again.

#### Acceptance Criteria

1. WHEN the results screen opens THEN the system SHALL play the end-of-shift jingle and show score, correct count, the Perfect Shift badge if earned, and the list of conditions seen.
2. WHEN all 5 cases were correct THEN the system SHALL award the "Perfect Shift" badge.
3. WHEN the player activates Play Again THEN the system SHALL start a new night shift with a new RNG seed (derived from the current time) so the case order differs from the previous shift.
4. THE results screen SHALL show the medical disclaimer.

### Requirement 11: Case data integrity

**User Story:** As a developer, I want case content to be data-driven and validated, so that adding a patient never breaks the game or teaches something wrong.

#### Acceptance Criteria

1. THE system SHALL load all cases from `src/data/cases.json` (which includes a top-level `diagnoses` list of id + label pairs) and validate them against a schema at build time.
2. IF a case is missing a finding for any tool, a fact, or a source URL THEN validation SHALL fail with a message naming the case and field. In development builds (`NODE_ENV` ≠ `production`) a `TODO` source URL is a warning; in production builds it is a hard error.
3. IF a case's distractors include its correct diagnosis id or repeat each other THEN validation SHALL fail.
4. IF a case's `diagnosis` id or any id in `distractors` is not present in the top-level `diagnoses` list THEN validation SHALL fail.
5. IF no finding in a case is marked as key evidence for the correct diagnosis THEN validation SHALL fail.
6. WHEN `npm run validate:cases` runs THEN the system SHALL print a pass/fail summary per case.

### Requirement 12: Audio and settings

**User Story:** As a player, I want to control sound and units, so that I can play in class or at home.

#### Acceptance Criteria

1. THE system SHALL loop the background music during the title and clinic scenes.
2. WHEN the player changes music volume, SFX volume, mute, temperature unit, text size or reduce-motion THEN the system SHALL apply the change immediately and save it in localStorage.
3. IF localStorage is unavailable THEN the system SHALL keep settings in memory without errors.
4. WHEN the browser tab is hidden THEN the system SHALL pause all audio and resume it when visible.

### Requirement 13: Accessibility

**User Story:** As a player with different abilities or devices, I want to play comfortably, so that no one is left out.

#### Acceptance Criteria

1. THE system SHALL make every action available by mouse, touch and keyboard alone.
2. THE system SHALL provide every interactive element with a touch hit area of at least 24×24 base pixels (48 device pixels at 2× scale); visual icons may be smaller, with padded interactive zones.
3. THE system SHALL show a visible focus indicator on the focused element.
4. WHERE reduce-motion is on THE system SHALL disable screen shake and lamp flicker.
5. THE system SHALL never convey a finding by colour alone.
6. THE system SHALL keep text at least 8 px at base resolution and contrast at least 4.5:1 against its panel.

### Requirement 14: Performance and platforms

**User Story:** As a player on any device, I want the game to load fast and run smoothly.

#### Acceptance Criteria

1. THE system SHALL run at 60 FPS on a mid-range phone in landscape.
2. THE system SHALL keep total shipped assets under 5 MB.
3. WHEN the device is in portrait THEN the system SHALL show a "Rotate your device" overlay.
4. THE system SHALL scale the 320×180 canvas by whole-number factors and keep pixels sharp.
