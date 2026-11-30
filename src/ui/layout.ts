/**
 * Layout constants in base units (640x360).
 *
 * Source: docs/concept/page1-3.png. Storyboard pixels / 4 = base pixels
 * (page1 was measured on a 2000 px wide export: x 0.32).
 * Props that code must line up with generated art (tools/gen_items.py) are
 * mirrored here; keep both in sync.
 */

export const BASE = { width: 640, height: 360 } as const;

/** Top status bar. */
export const TOP_BAR = { height: 24, centreY: 12 } as const;

/** Clinic, Talk and Examine views (page1). */
export const CLINIC = {
  patient: { x: 192, y: 154 }, // centre of the 128x128 frame
  nameplate: { x: 127, y: 234, w: 131, h: 28 },
  panel: { x: 310, y: 43, w: 305, h: 256 },
  tabs: { y: 340, h: 20 },
} as const;

/** Talk view inside the right panel (absolute coordinates). */
export const TALK = {
  left: 326, // text left edge inside the panel
  right: 600, // right edge of the inner boxes
  headerY: 62,
  squares: { x: 577, y: 58, size: 9, gap: 5 },
  dialog: { x: 326, y: 78, w: 274, h: 72, pad: 12 },
  askY: 165,
  buttons: { x: 326, y: 178, w: 274, h: 27, gap: 5 },
  footerY: 283,
} as const;

/**
 * Examine view inside the right panel (absolute coordinates).
 * Tray state: four tool cards, a findings list and a footer.
 * Tool state: a stage, up to two message lines and a row with BACK and the action.
 */
export const EXAMINE = {
  left: 326,
  right: 600,
  centreX: 463,
  headerY: 62,
  card: { y: 78, w: 64, h: 88, gap: 6 },
  findings: { headerY: 182, firstY: 198, lineH: 14, max: 4 },
  footerY: 283,
  /** Tool state. The stage runs from the panel's top edge down to the message lines. */
  stage: { top: 50, bottom: 243 },
  line1Y: 250,
  line2Y: 264,
  actionY: 283,
  /** Where the stethoscope listens: the patient's chest, in scene coordinates. */
  chest: { x: 192, y: 207, snap: 28 },
} as const;

/**
 * Evidence board (page2). Measured from the storyboard (export 2000 px wide, x 0.32).
 * Clue cards on the left, diagnosis cards on the right, a hint box at the bottom.
 */
export const BOARD = {
  frame: { x: 10, y: 34, w: 620, h: 316 },
  cork: { x: 18, y: 42, w: 604, h: 300 },
  headerY: 13,
  /** Clue cards: up to six (two answers and four tools), 48 px apart. */
  clue: { x: 28, y: 50, w: 160, h: 44, pitch: 48 },
  /** Diagnosis cards: three, 80 px apart. */
  dx: { x: 436, y: 58, w: 176, h: 64, pitch: 80 },
  hint: { x: 211, y: 306, w: 208, h: 52 },
  /** Where the CURED / WORSE stamp lands. */
  stamp: { x: 320, y: 190 },
} as const;

/**
 * Town map (page3). Map interior is 422x314 at (15, 31); the report panel
 * sits to its right (x 454..626).
 */
export const TOWN = {
  map: { x: 15, y: 31, w: 422, h: 314 },
  panel: { x: 454, y: 30, w: 172, h: 318 },
  headerY: 13,
  /** Panel content column. */
  col: { x: 463, w: 154 },
  titleY: 42,
  rows: { y: 51, h: 24, pitch: 27 },
  questionY: 165,
  options: { y: 210, h: 25, pitch: 31 },
  hint: { y: 306, h: 44 },
} as const;
/** In-use props from gen_items.py. */
export const PROPS = {
  thermometer: { w: 56, h: 144, channelX: 24, channelW: 4, zeroY: 112, pxPerDegree: 13, minC: 35, maxC: 42, bulb: { x: 26, y: 128 } },
  microscope: { ring: 160, hole: 128 },
  xray: { box: { w: 288, h: 192 }, window: { x: 16, y: 16, w: 256, h: 160 } },
  ecg: { box: { w: 224, h: 112 }, screen: { x: 16, y: 28, w: 192, h: 48 } },
  stethoscope: { w: 96, h: 96, hotspot: { x: 48, y: 56 }, discRadius: 30 },
  /** ui-xray-lens 64x64: the glass is centred at (26, 26) and 17 px in radius. */
  lens: { size: 64, centre: { x: 26, y: 26 }, glassRadius: 17 },
} as const;

/** Colours as numbers for Graphics calls (palette in art-and-audio.md). */
export const PAL = {
  ink: 0x1a1423,
  night0: 0x16213e,
  night1: 0x2b2140,
  night2: 0x3d2f5c,
  night3: 0x574a7d,
  lilac: 0x8f7fc0,
  mist: 0xb9b0cf,
  cream: 0xfff7e8,
  yellow: 0xffd23f,
  red: 0xe0435b,
  green: 0xb8dc6e,
} as const;

/** Colours as CSS strings for Text styles. */
export const CSS = {
  ink: '#1a1423',
  night3: '#574a7d',
  lilac: '#8f7fc0',
  mist: '#b9b0cf',
  paper: '#e8e0d0',
  cream: '#fff7e8',
  yellow: '#ffd23f',
  red: '#e0435b',
  green: '#b8dc6e',
} as const;
