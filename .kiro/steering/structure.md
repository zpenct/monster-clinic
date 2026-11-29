---
inclusion: always
---

# Project structure

```
/
├─ .kiro/
│  ├─ specs/monster-clinic/    requirements.md, design.md, tasks.md
│  ├─ steering/                this folder (never add .kiro to .gitignore)
│  └─ hooks/                   agent hooks
├─ docs/PRD.md                 product requirements
├─ public/assets/
│  ├─ sprites/patients/        <id>.png and <id>_xray.png, 48×48, same silhouette
│  ├─ sprites/tools/           16×16 icons
│  ├─ sprites/blood/           64×64 microscope views
│  ├─ sprites/ecg/             96×24 ECG strips
│  ├─ sprites/ui/              panel, buttons, stamp, lens, hearts
│  ├─ backgrounds/             320×180
│  ├─ audio/sfx/               .ogg + .mp3
│  └─ audio/music/             .ogg + .mp3
├─ scripts/                    asset generators and validate-cases script
├─ src/
│  ├─ main.ts                  Phaser game config
│  ├─ core/                    pure TS: rules, scoring, rng, case selection (no Phaser)
│  ├─ data/cases.json          case content (validated)
│  ├─ data/schema.ts           zod schema for cases
│  ├─ scenes/                  Boot, Preload, Title, Clinic, FactCard, Results
│  ├─ ui/                      reusable widgets: Panel, Button, Dialog, ToolTray
│  ├─ tools/                   XRayTool, StethoscopeTool, ThermometerTool, MicroscopeTool
│  └─ audio/AudioManager.ts
├─ tests/
│  ├─ unit/
│  ├─ property/                fast-check properties
│  └─ e2e/                     Playwright smoke test
└─ LICENSE                     MIT (must stay visible in the repo About section)
```

## Naming

- Files: `PascalCase.ts` for classes and scenes, `camelCase.ts` for modules.
- Case ids: lowercase kebab, e.g. `vampire-anemia`.
- Asset keys equal the file name without extension, prefixed by folder: `patient-vampire`, `patient-vampire-xray`, `tool-xray`, `sfx-correct`, `music-night-shift`.
