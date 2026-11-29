# Monster Clinic: Night Shift — Product Requirements Document

**Status:** Draft v1 · **Date:** 25 Nov 2026 · **Target:** Kiroween 2026, Costume Contest category
**Submission deadline:** Fri 4 Dec 2026, 2:00 pm PST (22:00 UTC)

---

## 1. One-line pitch

You are the night-shift doctor at a clinic for monsters. Examine each patient with real medical tools — X-ray, stethoscope, thermometer, microscope — make the right diagnosis, and learn a real fact about the human body with every cure.

## 2. Problem

- Human-body science (blood, bones, heart, immunity) is taught as diagrams and vocabulary lists. Students memorise terms but rarely practise *reasoning from evidence*, which is what doctors and scientists actually do.
- Educational games about the body tend to be quizzes with a medical skin: they test recall, not observation.
- Real medical cases are not suitable for a kids' game: they can be frightening, and getting them slightly wrong is risky.

## 3. Solution and twist

A short, replayable **diagnosis game** where the player gathers evidence before deciding:

1. A monster patient arrives with a complaint ("I feel so tired and cold…").
2. The player chooses which tools to use. Each tool reveals a finding: an X-ray seen through a moving lens, a heartbeat heard and drawn as an ECG, a temperature reading, a blood smear under a microscope.
3. The player picks a diagnosis from a chart of three options.
4. The patient is cured (or gets worse), and a **fact card** explains the real science behind the case.

**Twist:** the patients are fictional monsters (a pale vampire with anemia, a mummy with a broken arm), so the tone stays playful and safe, while every finding and fact is real human physiology.

## 4. Target users

| User | Need |
| --- | --- |
| Students aged 10–14 (primary) | A fun way to understand how the body works and to practise evidence-based reasoning |
| Science teachers | A 10-minute classroom activity that runs in any browser, no install, no account |
| Curious adults and families | A short, charming game to play together |

## 5. Goals and non-goals

**Goals**
- A complete night shift (5 patients) is playable in about 8–10 minutes, on desktop and phone.
- Every case can be solved only by reading the evidence, not by guessing from the monster's appearance alone.
- Every fact shown is accurate and traceable to a reputable source.
- The 8-bit Halloween look is polished and the spooky elements *are* the mechanics (the X-ray lens, the patient getting worse).

**Non-goals**
- Not a medical tool and not medical advice. No real symptom checking.
- No accounts, no backend, no personal data collection.
- No multiplayer in this version.

## 6. Core gameplay loop

```
Patient arrives → reads complaint → chooses tools (any order, any number)
→ opens diagnosis chart → picks 1 of 3 → outcome + fact card → next patient
```

- **Night shift:** 5 patients drawn from the case pool. The player starts with 3 hearts (clinic reputation).
- **Wrong diagnosis:** the patient "gets worse" (short animation), the player loses 1 heart, sees the correct answer and the fact card. Losing all hearts ends the shift early.
- **Scoring:** 100 points per correct diagnosis. **Sharp Eye bonus** (+50) when solved with 2 tools or fewer. **Perfect Shift** badge when all 5 are correct.
- **Results screen:** score, badges, the conditions learned, a "Play again" button, and a shareable result card.

## 7. Tools

| Tool | Interaction | What it shows |
| --- | --- | --- |
| X-ray | Drag a circular lens over the patient; the skeleton shows inside the lens | Bones: normal, broken, or porous |
| Stethoscope | Place on chest; heartbeat plays | Heart rhythm as sound + animated ECG strip + BPM text |
| Thermometer | Tap; short beeps; reading appears | Body temperature in °C (°F toggle) |
| Microscope | Tap; a blood smear focuses in | Red blood cells and white blood cells |
| Diagnosis chart | Opens a clipboard with 3 options | The decision |

## 8. Patients (MVP case pool)

All findings follow normal adult human physiology. Normal resting heart rate is about 60–100 BPM; normal body temperature is about 37 °C.

| # | Patient | Complaint | X-ray | Heart | Temp | Blood | Diagnosis |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Count Pallor (vampire) | "So tired, so pale, out of breath on the stairs" | Normal | Fast, ~110 BPM | 36.8 °C | Fewer, smaller, paler red cells | Iron-deficiency anemia |
| 2 | Ramses (mummy) | "Fell out of my sarcophagus, arm hurts" | Broken upper-arm bone | Normal, ~72 | 36.9 °C | Normal | Bone fracture |
| 3 | Lupe (werewolf) | "Hot, achy, sore throat after the full moon" | Normal | Fast, ~115 | 39.4 °C | Many white cells | Fever from an infection |
| 4 | Franky (Frankenstein's monster) | "My heart skips since the last lightning storm" | Normal | Irregular | 36.7 °C | Normal | Irregular heartbeat (arrhythmia) |
| 5 | Grandma Bonnie (skeleton) | "My bones feel fragile lately" | Bones look porous, less dense | Normal, ~68 | 36.6 °C | Normal | Osteoporosis |
| 6 | Boo (ghost) — stretch | "I can't stop shivering" | Nothing to see (it's a ghost) | Slow, ~48 | 34.2 °C | Normal | Hypothermia |

Each case lists 2 distractor diagnoses taken from the other cases.

## 9. Fact cards (content to verify before shipping)

| Case | Real fact (draft) |
| --- | --- |
| Anemia | Red blood cells use hemoglobin, which needs iron, to carry oxygen. Without enough iron, red cells become smaller and paler, so the body gets less oxygen and the heart beats faster to compensate. |
| Fracture | An X-ray shows bones because they absorb more X-rays than soft tissue. A broken bone heals by forming a "callus" of new bone; a cast or sling keeps the ends still while it heals. |
| Fever | A fever (about 38 °C or higher) is one way the immune system fights infection. White blood cells multiply to attack germs. |
| Arrhythmia | The heart has its own natural pacemaker, the sinoatrial (SA) node, which sends electrical signals that set the beat. An ECG records those signals; an irregular pattern can mean the signals are not firing evenly. |
| Osteoporosis | Bones are living tissue that is constantly rebuilt. In osteoporosis, bone loses density and becomes more porous and fragile. Calcium, vitamin D and weight-bearing exercise help keep bones strong. |
| Hypothermia | Hypothermia means body temperature below 35 °C. The body shivers to make heat, and the heart rate slows as it gets colder. It is treated by warming the body gradually. |

Every fact must be checked against a reputable source (e.g. NHS, MedlinePlus/NIH, Mayo Clinic) and the source URL stored with the case. See `.kiro/steering/medical-accuracy.md`.

## 10. Design direction

- **Look:** 8-bit pixel art, 320×180 base resolution scaled by whole numbers. Limited palette (see `design.md`). Halloween "cute-spooky", never gory.
- **Mood:** a cosy clinic at midnight — moonlit window, hanging lamp, jars on shelves. Patients are funny, not frightening.
- **Spooky as function:** the X-ray lens is a flashlight in the dark; a wrong diagnosis makes the lamp flicker and the patient turn greener; a cure stamps "CURED" with a jingle.
- **Type:** a plain, non-pixel sans-serif (Nunito, OFL) for in-game text; Orbitron (OFL) for the game name; minimum 8 px at base resolution.

## 11. Audio direction

- Chiptune only (square, triangle, noise channels), all original.
- One looping background track (spooky-cute, minor key, ~110 BPM) plus short jingles for cure and end of shift.
- Diegetic tool sounds: X-ray hum, heartbeat loops at four rhythms, thermometer beeps, microscope focus.
- Every sound that carries information has a visual equivalent (captions/ECG), so the game is fully playable muted.

## 12. Accessibility

- Fully playable with mouse, touch, or keyboard only.
- Heart rhythm is shown as ECG + BPM text, not only sound.
- Abnormal X-ray findings are marked by shape (gap, ring), not colour alone.
- Reduce-motion option disables flicker and screen shake.
- Text size option; high-contrast text on all panels.

## 13. Platforms and constraints

- Runs in modern desktop and mobile browsers; landscape layout, works at 360 px wide in landscape.
- Static site (no backend), deployable to Vercel or GitHub Pages.
- First load under 3 seconds on a normal connection; total assets under 5 MB.
- Must stay online and free to test until judging ends (29 Jan 2027).

## 14. Kiroween 2026 fit

**Category:** Costume Contest (any app with a haunting, polished UI where spooky elements enhance function).

| 2026 criterion (20% each) | How Monster Clinic scores |
| --- | --- |
| Potential Impact | Teaches evidence-based reasoning about the human body; free, no install, classroom-ready |
| Technological Implementation | Specs, steering, hooks, MCP and property-based tests used deliberately (see §15) |
| Design | Cohesive 8-bit look; spooky elements are game mechanics; accessible |
| Innovation / Idea | "Doctor for monsters": fictional patients, real physiology, diagnosis by evidence |
| Presentation | 2:30 demo video showing one full case end to end, then the Kiro workflow |

Bonus targets: Best Demo, Bonus Blog Prize, Social Blitz (and Best Student Project if every team member is a student).

## 15. Kiro usage plan

- **Specs:** this feature spec (`.kiro/specs/monster-clinic/`) drives implementation task by task.
- **Steering:** product, tech, structure, medical-accuracy (applies only to case data), art-and-audio style.
- **Hooks:** (1) on save of case data → validate schema, distractors and sources; (2) on save of a scene → run related tests; (3) manual hook → regenerate README "Conditions covered" table from case data.
- **MCP:** Context7 for accurate Phaser docs; a browser MCP (Playwright or Chrome DevTools) for screenshot QA of each scene.
- **Property-based tests (fast-check):** every case is solvable from its findings, distractors are unique and never equal the answer, every case has a source.

## 16. Scope

**MVP (must ship):** title screen, 5 cases (1–5), 4 tools, diagnosis, fact cards, hearts, scoring, results, music + SFX, mute, keyboard/touch, deploy.
**Stretch:** ghost case, °F toggle, share card image, teacher mode (choose cases), extra languages.

## 17. Timeline (9 days)

| Date | Milestone |
| --- | --- |
| Wed 25 Nov | Request 4,000 Kiro credits (deadline 1 Dec, 12:00 PT). Repo, steering, spec in Kiro. Project scaffold. |
| Thu 26 Nov | Asset pipeline: palette, patients + X-ray versions, background, tool icons |
| Fri 27 Nov | Clinic scene: patient arrival, dialog, X-ray lens |
| Sat 28 Nov | Stethoscope/ECG, thermometer, microscope |
| Sun 29 Nov | Diagnosis chart, outcomes, fact cards, hearts, scoring, results |
| Mon 30 Nov | Audio (SFX + music), settings, accessibility |
| Tue 1 Dec | Property tests, hooks, deploy; publish blog post + social post |
| Wed 2 Dec | Playtest with 3 people outside the team; fix; verify fact sources |
| Thu 3 Dec | Record video, write Devpost write-up, **submit** |
| Fri 4 Dec | Buffer only (deadline 22:00 UTC) |

## 18. Risks

| Risk | Mitigation |
| --- | --- |
| A medical fact is wrong | Steering rule + validation hook + source URL required per case; final manual check on 2 Dec |
| Scope creep | Ghost case and share card are stretch only |
| Audio autoplay blocked | Audio unlocks on the first click on the title screen |
| Looks like "just another quiz" | Lead the demo with the X-ray lens and the evidence-gathering, not the multiple choice |

## 19. Disclaimer (shown in game)

"Monster Clinic is a game for learning. It is not medical advice. If you feel unwell, talk to a real doctor."
