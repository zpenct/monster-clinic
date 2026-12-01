---
inclusion: always
---

# Project structure

```
/
├─ .kiro/
│  ├─ specs/monster-clinic/      requirements.md, design.md, tasks.md (v2)
│  ├─ steering/                  this folder (never add .kiro to .gitignore)
│  └─ hooks/                     agent hooks
├─ docs/
│  ├─ PRD.md                     product requirements (v2)
│  └─ art-options/               unused style options, for reference only
├─ tools/gen_patients.py         patient sprite-sheet generator
├─ public/assets/
│  ├─ sprites/patients/          <patient>_128.png (6-frame strips, chosen style only)
│  ├─ sprites/xray/              <caseId>.png X-ray films
│  ├─ sprites/tools/             32×32 tool icons
│  ├─ sprites/blood/             96×96 microscope views
│  ├─ sprites/ecg/               ECG strips (192×48; irregular 384×48)
│  ├─ sprites/ui/                panels, buttons, cards, stamps, pins, hearts
│  ├─ backgrounds/               640×360: clinic, desk, board, town map, ending
│  ├─ audio/sfx/  audio/music/   .ogg + .mp3
│  └─ fonts/                     OFL pixel fonts + licence files
├─ scripts/validate-cases.ts
├─ src/
│  ├─ main.ts
│  ├─ core/                      pure TS: types, rng, StoryManager, evidence, scoring, report
│  ├─ data/                      diagnoses.json, cases.json, story.json, townmap.json, schema.ts
│  ├─ scenes/                    Boot, Preload, Title, Prologue, Clinic, FactCard, NightEnd, TownMap, Ending
│  ├─ views/                     TalkView, ExamineView, EvidenceView (inside Clinic)
│  ├─ ui/                        Panel, Button, Dialog, ClueCard, TabBar, Tooltip
│  ├─ tools/                     XRayTool, StethoscopeTool, ThermometerTool, MicroscopeTool
│  └─ audio/AudioManager.ts
├─ tests/  unit/  property/  e2e/
└─ LICENSE                       MIT
```

## Naming

- Classes and scenes `PascalCase.ts`; modules `camelCase.ts`.
- Case ids kebab: `vampire-anemia`. Clue ids `<caseId>:<short>` e.g. `vampire-anemia:diet`.
- Asset keys: `patient-<name>`, `xray-<caseId>`, `tool-<id>`, `blood-<view>`, `ecg-<rhythm>`, `bg-<name>`, `sfx-<name>`, `music-<name>`.
