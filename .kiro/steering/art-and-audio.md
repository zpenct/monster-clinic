---
inclusion: fileMatch
fileMatchPattern: "{public/assets/**,tools/**,src/scenes/**,src/views/**,src/ui/**}"
---

# Art and audio style

## Chosen style: Lamplight Gloom

- Pixel art, base resolution 640×360. Draw at final size (no upscaled small art). Detail target is about 2× the pixel density of the storyboard in `docs/concept/`.
- Muted, hue-shifted palette: shadows lean violet, highlights lean warm lamp yellow.
- **Coloured "sel-out" outlines** (a darker shade of the neighbouring colour), not pure black, on characters.
- Warm rim light on the left edge of characters (the clinic lamp is upper left).
- UI panels may use the ink outline `#1a1423` for crisp readability.
- Cosy-spooky. Big readable faces. No gore.
- Findings must read without colour: a fracture is a visible gap plus a ring, porous bone is a dotted texture, a fever shows sweat and heat waves.
- The other two explored styles (Storybook, Arcade) live in `docs/art-options/` for reference only. Do not ship them.

## Palette (UI and backgrounds)

| Name | Hex | Use |
| --- | --- | --- |
| ink | #1a1423 | darkest, UI outlines |
| night0 / night1 / night2 / night3 | #16213e / #2b2140 / #3d2f5c / #574a7d | sky, walls, panels, frames |
| lilac | #8f7fc0 | UI accent |
| mist | #b9b0cf | fog, secondary text |
| paper / paper2 / paper3 | #e8e0d0 / #c2b6a3 / #8f8270 | cards, charts, bandages |
| cream | #fff7e8 | main text, highlights |
| red / red2 / red3 | #e0435b / #a8324f / #6e1f3a | strings, hearts, errors |
| green / green2 | #b8dc6e / #79b04a | success, CURED stamp |
| yellow | #ffd23f | focus ring, titles, eyes |
| orange | #f29e4c | warnings, heat |
| blue / blue2 | #4cc9f0 / #2a7fb0 | cold, water, tools |
| purple | #9b5de5 | white blood cells |
| wood / wood2 / wood3 | #6b4a2e / #9c6b3f / #4a321f | desk, corkboard frame |
| cork | #b07a45 | evidence board |
| xray bg / bone | #0d1b2a / #bfe3ff | X-ray films |
| ecg bg / trace | #0b2219 / #5cff9d | ECG monitor |

Patient colours live in `BASE` inside `tools/gen_patients.py`.

## Micro-interactions (all stepped, `steps()` easing, never smooth tweens)

- Buttons: hover nudge 2–4 px, press down 3 px, yellow focus ring.
- Cards: lift + tilt 1° on hover; selected card pulses.
- Strings: draw in over ~400 ms in 8 steps; pins pop.
- Clue chips: pop in (scale 0.5 → 1.1 → 1).
- Dialogue: typewriter text with a blinking ▼; click skips.
- Stamps: drop from 2.4× scale with a thump.
- Lamp flicker on a wrong diagnosis; fog drifts slowly on the map.
- All of the above respect reduce-motion.

## Audio

- Chiptune voices only (pulse 12.5/25/50 %, triangle, noise). All original.
- SFX under 1 s except loops; peaks about -3 dBFS; 5 ms fades.
- Seamless loops (whole beats). Export `.ogg` + `.mp3`; keep `.wav` masters out of `public/`.
- Default volumes: music 0.5, SFX 0.8.
