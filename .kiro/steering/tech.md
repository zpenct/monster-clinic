---
inclusion: always
---

# Tech stack and conventions

## Stack

- **Game engine:** Phaser 3 (latest 3.x), with `pixelArt: true` and `Scale.FIT` + `autoCenter`.
- **Language:** TypeScript in strict mode. No `any`.
- **Build:** Vite. Output is a static site.
- **Tests:** Vitest for unit tests, fast-check for property-based tests, Playwright for one end-to-end smoke test.
- **Lint/format:** ESLint + Prettier.
- **Hosting:** Vercel (or GitHub Pages). No backend.

## Commands

- `npm run dev` — local dev server
- `npm run build` — production build to `dist/`
- `npm run test` — Vitest (unit + property tests)
- `npm run test:e2e` — Playwright smoke test
- `npm run validate:cases` — validate case data (used by a hook)

## Rendering rules

- Base resolution 320×180. Scale only by whole numbers. Never smooth sprites.
- The canvas renders at a whole multiple of 320×180 with the camera zoomed to match, so text stays sharp. Every scene calls `useBaseCamera(this)`, lays out with `BASE_SIZE` (not `this.scale`), creates text with `addText`, and reads pointer positions from `pointer.worldX` / `worldY`.
- Patients are 48×48 sprites drawn at 2× inside the scene.
- Use texture atlases or individual PNGs; no runtime image filtering.

## Code rules

- Game rules (scoring, case selection, diagnosis checking) live in plain TypeScript modules under `src/core/` with **no Phaser imports**, so they can be unit- and property-tested in Node.
- Scenes only render and forward input to core modules.
- Case content lives in `src/data/cases.json` and is validated at build time with a schema (zod).
- Randomness goes through an injectable seeded RNG so tests are deterministic.
- Audio goes through a single `AudioManager`; scenes never call `this.sound` directly.
- Every interactive element must be reachable by keyboard (Tab/Arrow + Enter/Space) and by touch.

## When unsure about a Phaser API

Use the Context7 MCP to look up the current Phaser 3 docs instead of guessing.
