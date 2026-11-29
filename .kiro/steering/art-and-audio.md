---
inclusion: fileMatch
fileMatchPattern: "{public/assets/**,scripts/gen-*}"
---

# Art and audio style

## Pixel art

- Base resolution 320×180; every sprite is drawn at native size and scaled by whole numbers.
- 1 px dark outline (`#1a1423`) around characters and icons.
- Use only the project palette below. Add a colour only by updating this file first.
- Lighting comes from the hanging lamp above the patient: shade the right side of shapes one step darker.
- Cute-spooky: big readable faces, simple shapes, no gore.
- Each patient's X-ray sprite uses the **exact same silhouette** as the normal sprite so the lens reveal lines up pixel-perfectly.
- Abnormal findings must be readable without colour (a visible gap for a fracture, a dotted/porous texture for weak bones).

### Palette

| Name | Hex | Use |
| --- | --- | --- |
| ink | #1a1423 | outlines, darkest |
| night0 | #16213e | sky |
| night1 | #2b2140 | wall |
| night2 | #3d2f5c | wall trim, panels |
| night3 | #574a7d | frames, UI border |
| lilac | #8f7fc0 | UI accent |
| white | #fff7e8 | highlights |
| paper / paper2 / paper3 | #e8e0d0 / #c2b6a3 / #8f8270 | paper, bandages |
| pale / pale2 / pale3 | #e6e1ef / #b9b0cf / #8d80b0 | vampire, ghost |
| red / red2 / red3 | #e0435b / #a8324f / #6e1f3a | hearts, errors, cape |
| green / green2 / green3 | #b8dc6e / #79b04a / #4b7a3c | Frankenstein, success |
| fur / fur2 / fur3 | #c99560 / #9c6b3f / #6b4a2e | werewolf, wood |
| bone / bone2 / bone3 | #f2efe4 / #cfc8b4 / #9e967f | skeleton |
| yellow | #ffd23f | eyes, stars, titles |
| orange | #f29e4c | accents |
| blue / blue2 | #4cc9f0 / #2a7fb0 | cold, tools |
| purple / purple2 | #9b5de5 / #6a3fb0 | white blood cells, clothing |
| xbg / xbody / xedge / xbone / xbone2 | #0d1b2a / #13304d / #1f4a70 / #bfe3ff / #7fb2d9 | X-ray |
| xhot | #ff5577 | X-ray finding marker |
| ecgbg / ecggrid / ecg | #0b2219 / #123b2a / #5cff9d | ECG monitor |

## Audio

- Chiptune voices only: pulse (12.5%, 25%, 50%), triangle, noise.
- All sounds are original. No samples from other games or songs.
- SFX are short (under 1 s) except loops; normalise peaks to about -3 dBFS; no clicks at start/end (5 ms fades).
- Loops must be seamless: length is a whole number of beats/cycles.
- Export `.ogg` (preferred, gapless loops) and `.mp3` fallback; keep the `.wav` masters out of `public/`.
- Music volume default 0.5, SFX 0.8; both adjustable and mutable.
