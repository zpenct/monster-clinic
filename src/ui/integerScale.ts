/**
 * Whole-number scaling (Requirement 14.4).
 *
 * Scale.FIT alone scales by fractional factors, so the #game parent is sized to
 * the largest whole multiple of the base resolution and FIT then fills it.
 * The factor is counted in device pixels, so pixels stay sharp on high-DPI
 * screens and small phones are not stuck at 1×.
 */

export interface Size {
  width: number;
  height: number;
}

/**
 * Device pixels per base pixel inside `available` CSS pixels.
 * If not even 1 fits, falls back to a fractional fit so the whole game stays
 * visible.
 */
export function integerScaleFactor(base: Size, available: Size, pixelRatio = 1): number {
  const fit = Math.min(
    (available.width * pixelRatio) / base.width,
    (available.height * pixelRatio) / base.height,
  );
  return fit >= 1 ? Math.floor(fit) : fit;
}

/** CSS size for the game container inside `available` CSS pixels. */
export function integerScaleSize(base: Size, available: Size, pixelRatio = 1): Size {
  const factor = integerScaleFactor(base, available, pixelRatio);

  return {
    width: (base.width * factor) / pixelRatio,
    height: (base.height * factor) / pixelRatio,
  };
}
