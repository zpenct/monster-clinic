/**
 * Town map rules: which pins exist, which layers show them, and which are
 * hidden by fog. Pure TypeScript, no Phaser.
 *
 * Pin positions are map-local pixels (the map interior is 422x314, drawn at
 * (15, 31) on screen).
 */
import type { BackgroundCase, Case, PinType, TownPlace } from './types';

export interface MapPin {
  id: string;
  type: PinType;
  x: number;
  y: number;
  kind: 'patient' | 'background';
  /** Patient pins: the case id. */
  caseId?: string;
}

export interface PinSources {
  cases: readonly Case[];
  background: readonly BackgroundCase[];
  /** Case ids the player has finished so far. */
  treated: readonly string[];
  /** Night shown, 1..3. Background cases appear from the night they were logged. */
  night: number;
  /** Show everything (the Town Report). */
  all?: boolean;
}

/**
 * Pins in the clinic logbook: every patient the player has treated, plus the
 * background cases logged on or before this night.
 */
export function mapPins(src: PinSources): MapPin[] {
  const pins: MapPin[] = [];
  for (const c of src.cases) {
    if (!src.all && !src.treated.includes(c.id)) continue;
    pins.push({ id: c.id, type: c.pin.type, x: c.pin.x, y: c.pin.y, kind: 'patient', caseId: c.id });
  }
  for (const b of src.background) {
    if (!src.all && b.night > src.night) continue;
    pins.push({ id: b.id, type: b.type, x: b.x, y: b.y, kind: 'background' });
  }
  return pins;
}

/** Layers the player can switch on the map. */
export interface Layers {
  fever: boolean;
  bone: boolean;
  cold: boolean;
  fog: boolean;
}

/** Storyboard page3: fever, bone and fog on, cold off. */
export const DEFAULT_LAYERS: Readonly<Layers> = { fever: true, bone: true, cold: false, fog: true };

/** Fever, bone and cold pins follow their layer. "Other" pins are always shown. */
export function layerShows(type: PinType, layers: Layers): boolean {
  if (type === 'fever') return layers.fever;
  if (type === 'bone') return layers.bone;
  if (type === 'cold') return layers.cold;
  return true;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** True when the pin's centre lies inside any fog patch (and the fog layer is on). */
export function hiddenByFog(pin: { x: number; y: number }, patches: readonly Rect[], layers: Layers): boolean {
  if (!layers.fog) return false;
  return patches.some((r) => pin.x >= r.x && pin.x <= r.x + r.w && pin.y >= r.y && pin.y <= r.y + r.h);
}

/** Pins the player can see right now. */
export function visiblePins(pins: readonly MapPin[], layers: Layers, patches: readonly Rect[]): MapPin[] {
  return pins.filter((p) => layerShows(p.type, layers) && !hiddenByFog(p, patches, layers));
}

/** The named place closest to a point. */
export function nearestPlace(places: readonly TownPlace[], p: { x: number; y: number }): TownPlace {
  let best = places[0];
  if (!best) throw new Error('nearestPlace: no places');
  let bestD = Math.hypot(best.x - p.x, best.y - p.y);
  for (const place of places) {
    const d = Math.hypot(place.x - p.x, place.y - p.y);
    if (d < bestD) {
      best = place;
      bestD = d;
    }
  }
  return best;
}

/** Number of pins of a type. */
export function countByType(pins: readonly MapPin[], type: PinType): number {
  return pins.filter((p) => p.type === type).length;
}
