import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/gameData';
import {
  DEFAULT_LAYERS,
  countByType,
  hiddenByFog,
  layerShows,
  mapPins,
  nearestPlace,
  visiblePins,
  type Layers,
} from '../../src/core/townmap';

const data = loadGameData();
const { cases, townMap, story } = data;
const allIds = cases.map((c) => c.id);

describe('town map data', () => {
  it('has 6 patients and 10 background cases, 16 pins in all', () => {
    expect(townMap.background).toHaveLength(10);
    expect(mapPins({ cases, background: townMap.background, treated: allIds, night: 3, all: true })).toHaveLength(16);
  });

  it('every pin sits inside the 422x314 map and has a unique id', () => {
    const pins = mapPins({ cases, background: townMap.background, treated: allIds, night: 3, all: true });
    for (const p of pins) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(422);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(314);
    }
    expect(new Set(pins.map((p) => p.id)).size).toBe(pins.length);
  });

  it('no two pins sit on top of each other', () => {
    const pins = mapPins({ cases, background: townMap.background, treated: allIds, night: 3, all: true });
    for (let i = 0; i < pins.length; i++) {
      for (let j = i + 1; j < pins.length; j++) {
        const a = pins[i];
        const b = pins[j];
        if (!a || !b) continue;
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id} / ${b.id}`).toBeGreaterThanOrEqual(14);
      }
    }
  });

  it('each patient pin is near the place named in the case', () => {
    for (const c of cases) {
      const place = townMap.places.find((p) => p.id === c.patient.place);
      expect(place, `place "${c.patient.place}"`).toBeDefined();
      if (place) expect(Math.hypot(place.x - c.pin.x, place.y - c.pin.y), c.id).toBeLessThanOrEqual(70);
    }
  });

  it('the six fevers cluster around the Old Well', () => {
    const pins = mapPins({ cases, background: townMap.background, treated: allIds, night: 3, all: true });
    const fevers = pins.filter((p) => p.type === 'fever');
    expect(fevers).toHaveLength(6);
    const well = townMap.places.find((p) => p.id === 'old-well');
    expect(well).toBeDefined();
    for (const f of fevers) {
      expect(['old-well', 'well-lane']).toContain(nearestPlace(townMap.places, f).id);
      if (well) expect(Math.hypot(well.x - f.x, well.y - f.y)).toBeLessThanOrEqual(75);
    }
  });

  it('bone pins gather at the graveyard and tombs', () => {
    const pins = mapPins({ cases, background: townMap.background, treated: allIds, night: 3, all: true });
    for (const b of pins.filter((p) => p.type === 'bone')) {
      expect(['graveyard', 'old-tombs']).toContain(nearestPlace(townMap.places, b).id);
    }
  });

  it('report answers that name a place exist on the map', () => {
    const placeIds = townMap.places.map((p) => p.id);
    for (const o of story.report.q1.options) expect(placeIds).toContain(o.id);
  });
});

describe('mapPins', () => {
  it('shows only treated patients and the background cases logged so far', () => {
    const n1 = mapPins({ cases, background: townMap.background, treated: [], night: 1 });
    expect(n1.every((p) => p.kind === 'background')).toBe(true);
    expect(n1).toHaveLength(townMap.background.filter((b) => b.night <= 1).length);

    const later = mapPins({ cases, background: townMap.background, treated: ['vampire-anemia'], night: 2 });
    expect(later.filter((p) => p.kind === 'patient').map((p) => p.id)).toEqual(['vampire-anemia']);
    expect(later.filter((p) => p.kind === 'background')).toHaveLength(townMap.background.filter((b) => b.night <= 2).length);
  });

  it('counts pins by type', () => {
    const pins = mapPins({ cases, background: townMap.background, treated: allIds, night: 3, all: true });
    expect(countByType(pins, 'fever')).toBe(6);
    expect(countByType(pins, 'bone')).toBe(5);
    expect(countByType(pins, 'cold')).toBe(2);
    expect(countByType(pins, 'other')).toBe(3);
  });
});

describe('layers and fog', () => {
  const fogOn: Layers = { ...DEFAULT_LAYERS };
  const fogOff: Layers = { ...DEFAULT_LAYERS, fog: false };

  it('defaults follow the storyboard: fever, bone and fog on, cold off', () => {
    expect(DEFAULT_LAYERS).toEqual({ fever: true, bone: true, cold: false, fog: true });
  });

  it('"other" pins ignore the layer switches', () => {
    expect(layerShows('other', { fever: false, bone: false, cold: false, fog: false })).toBe(true);
    expect(layerShows('cold', DEFAULT_LAYERS)).toBe(false);
    expect(layerShows('fever', DEFAULT_LAYERS)).toBe(true);
  });

  it('fog hides pins under it, and only while the fog layer is on', () => {
    const patch = { x: 100, y: 100, w: 50, h: 40 };
    expect(hiddenByFog({ x: 120, y: 120 }, [patch], fogOn)).toBe(true);
    expect(hiddenByFog({ x: 120, y: 120 }, [patch], fogOff)).toBe(false);
    expect(hiddenByFog({ x: 200, y: 120 }, [patch], fogOn)).toBe(false);
  });

  it('visiblePins applies layers and fog together', () => {
    const pins = mapPins({ cases, background: townMap.background, treated: allIds, night: 3, all: true });
    const everywhere = [{ x: -1000, y: -1000, w: 5000, h: 5000 }];
    const covered = visiblePins(pins, fogOn, everywhere);
    // Fog over the whole map leaves nothing visible.
    expect(covered).toHaveLength(0);
    const clear = visiblePins(pins, fogOff, everywhere);
    // Default layers without fog: fever 6 + bone 5 + other 3.
    expect(clear).toHaveLength(14);
  });
});
