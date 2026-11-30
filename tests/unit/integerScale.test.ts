import { describe, expect, it } from 'vitest';
import {
  MAX_RENDER_FACTOR,
  deviceScale,
  fitSize,
  isExactScale,
  renderFactor,
} from '../../src/ui/integerScale';

const BASE = { width: 640, height: 360 };

describe('fitSize', () => {
  it('fills the window width when the window is wider than 16:9 allows height', () => {
    expect(fitSize(BASE, { width: 1024, height: 540 })).toEqual({ width: 960, height: 540 });
  });

  it('is limited by the tighter axis', () => {
    expect(fitSize(BASE, { width: 2000, height: 400 })).toEqual({ width: 711.1111111111111, height: 400 });
  });

  it('keeps the 16:9 ratio', () => {
    const { width, height } = fitSize(BASE, { width: 1366, height: 768 });
    expect(width / height).toBeCloseTo(16 / 9, 6);
  });

  it('shrinks below the base size on small windows', () => {
    expect(fitSize(BASE, { width: 160, height: 400 })).toEqual({ width: 160, height: 90 });
  });
});

describe('renderFactor', () => {
  it('rounds the on-screen scale up to a whole canvas multiple', () => {
    // 1024x540 shows at 1.5x, so the canvas is rendered at 2x.
    expect(renderFactor(BASE, { width: 1024, height: 540 })).toBe(2);
  });

  it('is exact when the window is a whole multiple', () => {
    expect(renderFactor(BASE, { width: 1280, height: 720 })).toBe(2);
    expect(renderFactor(BASE, { width: 1920, height: 1080 })).toBe(3);
  });

  it('counts in device pixels', () => {
    // 1280x720 CSS px at 2x pixel ratio is 4x the base size.
    expect(renderFactor(BASE, { width: 1280, height: 720 }, 2)).toBe(4);
  });

  it('never goes below 1 or above the maximum', () => {
    expect(renderFactor(BASE, { width: 200, height: 100 })).toBe(1);
    expect(renderFactor(BASE, { width: 6000, height: 3375 })).toBe(MAX_RENDER_FACTOR);
  });
});

describe('isExactScale', () => {
  it('is true only when the on-screen scale equals the canvas factor', () => {
    expect(isExactScale(BASE, { width: 1280, height: 720 })).toBe(true);
    expect(isExactScale(BASE, { width: 1024, height: 540 })).toBe(false);
  });

  it('is false when the page is bigger than the largest canvas', () => {
    expect(isExactScale(BASE, { width: 3200, height: 1800 })).toBe(false);
  });
});

describe('deviceScale', () => {
  it('uses the tighter axis', () => {
    expect(deviceScale(BASE, { width: 1280, height: 540 })).toBe(1.5);
  });
});
