/**
 * Fit the 640x360 game to the window.
 *
 * The page shows the game at the largest 16:9 box that fits the window, so it
 * always fills the screen. The canvas itself is rendered at a whole multiple
 * of the base size that is at least the on-screen scale, so pixel art and text
 * stay crisp. When the on-screen scale is not a whole number the browser
 * scales the canvas down smoothly (a whole-number upscale then a small
 * downscale keeps pixels evenly sized); when it is whole, smoothing is off.
 */
export interface Size {
  width: number;
  height: number;
}

/** Highest canvas multiple (4 = 2560x1440). Bigger windows are scaled up by the browser. */
export const MAX_RENDER_FACTOR = 4;

/** Largest box with the base aspect ratio inside `available` CSS pixels. */
export function fitSize(base: Size, available: Size): Size {
  const scale = Math.min(available.width / base.width, available.height / base.height);
  return { width: base.width * scale, height: base.height * scale };
}

/** Device pixels per base pixel when the game fills `available`. */
export function deviceScale(base: Size, available: Size, pixelRatio = 1): number {
  return Math.min(
    (available.width * pixelRatio) / base.width,
    (available.height * pixelRatio) / base.height,
  );
}

/** Canvas pixels per base unit: a whole number, at least the on-screen scale. */
export function renderFactor(base: Size, available: Size, pixelRatio = 1): number {
  const needed = Math.ceil(deviceScale(base, available, pixelRatio) - 1e-6);
  return Math.min(MAX_RENDER_FACTOR, Math.max(1, needed));
}

/** True when the canvas is shown at exactly 1 canvas pixel per device pixel. */
export function isExactScale(base: Size, available: Size, pixelRatio = 1): boolean {
  const scale = deviceScale(base, available, pixelRatio);
  return Math.abs(scale - Math.round(scale)) < 0.01 && Math.round(scale) === renderFactor(base, available, pixelRatio);
}
