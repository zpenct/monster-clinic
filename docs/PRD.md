# Monster Clinic: The Long Fog — Product Requirements Document

**Version:** 2.0 (story redesign, "Option A") · **Date:** 29 Nov 2026
**Event:** Kiroween 2026 · **Category:** Costume Contest
**Submission deadline:** Fri 4 Dec 2026, 2:00 pm PST (22:00 UTC) = Sat 5 Dec, 06:00 WITA

> v1 was a 5-patient diagnosis quiz. v2 turns it into a short story-driven mystery: every patient is a clue, and the player solves both each patient's illness and the town's outbreak. Core rules, case data, hooks and the Phaser scaffold from v1 are kept; see `MIGRATION.md`.

---

## 1. One-line pitch

A fog has covered the monster town of Hollowmere for forty nights. As the new night doctor, you question patients, examine them with real medical tools, pin the evidence on a board to make each diagnosis, and finally map every case to find what is making the town sick.

## 2. Why this design

| v1 problem | v2 answer |
| --- | --- |
| Felt like a quiz: pick 1 of 3 | Diagnosis needs proof: tie at least two supporting clues on an evidence board |
| No reason to care about the next patient | One mystery across 3 nights; each patient adds a piece |
| Patients were interchangeable | Each patient lives somewhere on the town map and has a story reason to be sick |
| Science stayed at the individual level | Night 3 adds epidemiology: find an outbreak source from a map, like Dr John Snow in London, 1854 |
| Looked "for kids" | Moodier art (Lamplight Gloom), mystery tone, grown-up humour; still friendly and non-gory |

## 3. Audience

- **Primary:** curious players 12+ and adults (including the judges) who like cosy mysteries and short narrative games.
- **Secondary:** science teachers looking for a 15-minute classroom activity about evidence-based reasoning.
- No accounts, no personal data, free in any modern browser.

## 4. Story

**Setting:** Hollowmere, a small town of monsters in a valley. Forty nights ago a thick fog rolled in and never left. The night market closed, sunlight stopped reaching the streets, and the clinic is busier than ever.

**Player:** the new night doctor, hired by the Mayor (a tired old bat, Mayor Ashgrove).

**Two hidden threads:**
1. **The Old Well.** Monsters on Well Lane keep getting fevers. The well's water is contaminated. (Outbreak source.)
2. **The fog itself.** It blocks the sun and chills the air. Bones weaken because skin makes vitamin D in sunlight; cold patients come from the swamp fog. The closed market also changed what monsters eat.

**Beats:**

| When | Beat |
| --- | --- |
| Prologue (3 short panels) | Arrival in the fog. The Mayor's letter: "Keep the clinic open. Something is wrong with this town." |
| Night 1 | Count Pallor (anemia), Ramses (fracture). End: the Mayor's second letter mentions "more fevers on Well Lane". |
| Night 2 | Lupe (fever), Grandma Bonnie (osteoporosis). End: an unsigned note slipped under the door: "Ask them where they drink." |
| Night 3 | Franky (arrhythmia, a red herring), Boo (hypothermia). Then the **Town Report**. |
| Ending | Correct report: the well is sealed, lamps are lit in the square, the fog thins at dawn. Partial: the fevers continue; the player is invited to look at the map again. |

## 5. Core loop (per patient)

```
Arrive → TALK (choose 2 of 3 questions) → EXAMINE (4 tools on the desk)
→ EVIDENCE BOARD (tie clues to a diagnosis, need ≥2 supporting) → DIAGNOSE
→ outcome + FACT CARD → next patient
```

- **Talk:** the patient's complaint, then 3 questions; only 2 can be asked. Each answer may add a clue card.
- **Examine:** desk view. Click a tool to pick it up; its finding is written on the patient chart and added as a clue card. Tools: X-ray film (on a lightbox), stethoscope (heartbeat + ECG), thermometer, microscope (blood smear).
- **Evidence board:** all clue cards for this patient. Pick a clue, then a diagnosis card, to tie a red string. Each diagnosis shows how many strings it has.
- **Diagnose:** press Diagnose on one card.
  - Correct with ≥2 supporting strings → **CURED** stamp, points, fact card.
  - Correct with <2 supporting strings → no penalty; the patient asks for more proof.
  - Wrong → the patient "gets worse" (funny animation), lose 1 reputation heart, the correct answer and fact card are shown.

## 6. Town Report (end of Night 3)

- The town map shows a pin for every case in the clinic logbook: the player's 6 patients plus 10 background cases from other nights.
- Layers can be toggled: fever, bone, cold, fog.
- Two questions:
  1. "Where are the fevers coming from?" → **The Old Well** (vs Night Market, Graveyard).
  2. "Why are more monsters getting weak bones?" → **The fog blocks sunlight, so skin makes less vitamin D** (vs Old Well water, lightning storms).
- Real-history card: Dr John Snow mapped cholera cases in London in 1854 and traced them to one water pump on Broad Street.

## 7. Patients (6 cases)

| Night | Patient | Lives at | Diagnosis | Key evidence |
| --- | --- | --- | --- | --- |
| 1 | Count Pallor (vampire) | Castle Hill | Iron-deficiency anemia | Fast heart, small pale red cells, no market food |
| 1 | Ramses (mummy) | Old Tombs | Bone fracture | Gap in the upper-arm bone on X-ray, heard a crack |
| 2 | Lupe (werewolf) | Well Lane | Fever from an infection | 39.4 °C, many white blood cells, drinks from the Old Well |
| 2 | Grandma Bonnie (skeleton) | Graveyard | Osteoporosis | Porous bones on X-ray, no sunlight for 40 nights |
| 3 | Franky (Frankenstein's monster) | Lightning Tower | Arrhythmia | Irregular heartbeat on ECG |
| 3 | Boo (ghost) | Swamp | Hypothermia | 34.2 °C, slow heart, lost in the cold fog all night |

Full dialogue, findings and fact drafts: `.kiro/specs/monster-clinic/design.md` → Case content.

## 8. Progress, score and failure

- **Reputation:** 3 hearts. Lose 1 per wrong diagnosis. At 0: "Clinic Closed" screen, retry from the start of that night.
- **Score:** 100 per cured patient, +50 **Sharp Eye** when solved with 2 tools or fewer, +200 per correct Town Report answer.
- **Badges (end screen):** Perfect Night (both patients cured in one night, first try), Outbreak Solver (both report answers right).
- **Length:** about 15–20 minutes for a full run.

## 9. Design direction

- **Art style:** Lamplight Gloom pixel art (muted palette, coloured outlines, warm lamp rim light). Base resolution **640×360**, drawn at final size. The game fills the window at 16:9; the canvas is rendered at a whole multiple of the base size.
- **Patients:** 128×128 sprite sheets with a 6-frame "feeling unwell" idle (sweat, wincing, droopy eyelids, panting) that matches each illness.
- **Spooky as function:** the fog drifts over the town map and hides pins until layers are toggled; the lamp flickers when a patient gets worse; strings snap tight when tied; stamps thump.
- **Micro-interactions:** buttons nudge on hover and press down on click (stepped, never smooth), cards lift and tilt, strings draw in, clue chips pop in, typewriter dialogue, chart lines "handwrite" in.
- **Never gory.** No blood splatter or death. Fear is cosy, not shocking.

## 10. Audio direction

Original chiptune only. Night music loop (minor, ~110 BPM), a calmer map theme, jingles for cure and ending. Diegetic tool sounds, string pin "tick", stamp "thump", paper rustle, letter slide. Everything audible has a visual equivalent, so the game is fully playable muted.

## 11. Accessibility

Mouse, touch and keyboard only. Heart rhythm shown as ECG + BPM text. Findings never by colour alone. Reduce-motion option. Text size option. Contrast at least 4.5:1. Touch targets at least 24×24 px at 320-equivalent scale (48 device px).

## 12. Platforms and constraints

Static site (Vite + Phaser 3 + TypeScript), desktop and mobile landscape, under 8 MB of assets, first load under 3 s. Must stay online and free until judging ends (29 Jan 2027).

## 13. Kiroween fit

| Criterion (20% each) | How we score |
| --- | --- |
| Potential Impact | Teaches evidence-based reasoning and basic epidemiology with real, sourced facts |
| Technological Implementation | Spec-driven build; steering incl. medical-accuracy and asset contract; hooks; property tests; generator-based asset pipeline run by Kiro |
| Design | Cohesive pixel style where spooky elements are mechanics; micro-interactions |
| Innovation / Idea | Doctor for monsters + outbreak mystery solved on a map |
| Presentation | 2:30 video: one full patient, the evidence board, the map reveal, then the Kiro workflow |

Bonus targets: Best Demo, Bonus Blog Prize, Social Blitz (Best Student Project if all members are students).

## 14. Scope

**Must ship:** prologue, 3 nights × 2 patients, Talk/Examine/Evidence loop, fact cards, night-end letters, Town Report with map, two endings, reputation and score, music + SFX, settings, keyboard/touch, deploy.
**Stretch:** share card, extra language (Indonesian), teacher mode, more background cases.
**Cut:** Inner Voyage (organ levels), multiplayer, accounts.

## 15. Timeline

| Date (WITA) | Milestone |
| --- | --- |
| Sun 29 Nov | Load v2 docs into Kiro, migrate base resolution, update types/data |
| Mon 30 Nov | StoryManager, Talk view, Examine desk |
| Tue 1 Dec | Evidence board, fact card, night end; remaining patient sprites |
| Wed 2 Dec | Town map + report + endings; audio |
| Thu 3 Dec | Settings, accessibility, deploy, fact-source check, playtest, blog + social post |
| Fri 4 Dec | Video, Devpost write-up, **submit before 20:00 WITA** |
| Sat 5 Dec 06:00 | Deadline (buffer only) |

## 16. Risks

| Risk | Mitigation |
| --- | --- |
| Scope too large for 5 days | Reuse v1 core and data; map is one static scene; cut stretch first |
| Wrong medical fact | medical-accuracy steering + validation hook + human source check (task 9.1) |
| Kiro credits run out | Small sessions, one task each; generator script does the art |
| Assets look inconsistent | One style, one generator, one palette; asset contract in steering |

## 17. Disclaimer (title and end screens)

"Monster Clinic is a game for learning. It is not medical advice. If you feel unwell, talk to a real doctor."
