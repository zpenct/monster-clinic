import { describe, expect, it } from 'vitest';
import { integerScaleSize } from '../../src/ui/integerScale';

const BASE = { width: 320, height: 180 };

describe('integerScaleSize', () => {
  it('rounds down to a whole factor', () => {
    expect(integerScaleSize(BASE, { width: 1366, height: 768 })).toEqual({
      width: 1280,
      height: 720,
    });
  });

  it('rounds down when the window is exactly 16:9', () => {
    expect(integerScaleSize(BASE, { width: 1024, height: 576 })).toEqual({
      width: 960,
      height: 540,
    });
  });

  it('is limited by the tighter axis', () => {
    expect(integerScaleSize(BASE, { width: 2000, height: 400 })).toEqual({
      width: 640,
      height: 360,
    });
  });

  it('counts the factor in device pixels', () => {
    // 340 CSS px high at 3× = 1020 device px → factor 5.
    expect(integerScaleSize(BASE, { width: 740, height: 340 }, 3)).toEqual({
      width: 1600 / 3,
      height: 300,
    });
  });

  it('fits fractionally when the window is smaller than the base size', () => {
    expect(integerScaleSize(BASE, { width: 160, height: 400 })).toEqual({
      width: 160,
      height: 90,
    });
  });
});
