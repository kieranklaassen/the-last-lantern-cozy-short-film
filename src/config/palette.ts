/**
 * Palette + day-night gradient — the single source of colour truth.
 *
 * Everything here is pure data and pure math (no three.js import) so it can be
 * unit-tested in isolation and reused by both the renderer and the DOM UI.
 * Colours are linear-ish RGB tuples in the 0..1 range; `DayNight` wraps them in
 * THREE.Color when applying to the scene.
 */

export type RGB = readonly [number, number, number];

/** Clamp a value to the inclusive [0,1] range. */
export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/** Smooth Hermite interpolation between edge0 and edge1 (GLSL smoothstep). */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpRGB(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Pack an RGB tuple into a 0xRRGGBB integer (handy for some three.js APIs). */
export function rgbToHex(c: RGB): number {
  const r = Math.round(clamp01(c[0]) * 255);
  const g = Math.round(clamp01(c[1]) * 255);
  const b = Math.round(clamp01(c[2]) * 255);
  return (r << 16) | (g << 8) | b;
}

/** A complete description of the world's light at one moment of the day. */
export interface DayNightLook {
  skyTop: RGB;
  skyHorizon: RGB;
  fog: RGB;
  sun: RGB; // sun colour by day, moon colour at night
  ambient: RGB;
  key: RGB; // directional key-light colour
  keyIntensity: number;
  ambientIntensity: number;
  hemiIntensity: number;
}

interface Stop extends DayNightLook {
  at: number; // dayNight value in [0,1]
}

/**
 * Keyframed day-night gradient. `at` runs morning(0) → night(1). The cozy arc:
 * morning gold → bright day → warm afternoon → golden hour → dusk → night.
 */
export const DAY_NIGHT_STOPS: readonly Stop[] = [
  {
    at: 0.0, // morning gold
    skyTop: [0.55, 0.72, 0.88],
    skyHorizon: [0.99, 0.84, 0.66],
    fog: [0.92, 0.85, 0.78],
    sun: [1.0, 0.93, 0.78],
    ambient: [0.6, 0.62, 0.68],
    key: [1.0, 0.9, 0.74],
    keyIntensity: 1.1,
    ambientIntensity: 0.55,
    hemiIntensity: 0.6,
  },
  {
    at: 0.28, // bright day
    skyTop: [0.4, 0.62, 0.92],
    skyHorizon: [0.78, 0.88, 0.96],
    fog: [0.82, 0.89, 0.95],
    sun: [1.0, 0.98, 0.9],
    ambient: [0.62, 0.68, 0.74],
    key: [1.0, 0.97, 0.88],
    keyIntensity: 1.25,
    ambientIntensity: 0.6,
    hemiIntensity: 0.7,
  },
  {
    at: 0.5, // warm afternoon
    skyTop: [0.45, 0.6, 0.86],
    skyHorizon: [0.95, 0.85, 0.72],
    fog: [0.88, 0.84, 0.78],
    sun: [1.0, 0.9, 0.72],
    ambient: [0.6, 0.6, 0.62],
    key: [1.0, 0.88, 0.7],
    keyIntensity: 1.15,
    ambientIntensity: 0.55,
    hemiIntensity: 0.6,
  },
  {
    at: 0.72, // golden hour
    skyTop: [0.43, 0.45, 0.72],
    skyHorizon: [1.0, 0.66, 0.39],
    fog: [0.92, 0.66, 0.5],
    sun: [1.0, 0.62, 0.36],
    ambient: [0.5, 0.45, 0.5],
    key: [1.0, 0.66, 0.42],
    keyIntensity: 1.0,
    ambientIntensity: 0.5,
    hemiIntensity: 0.5,
  },
  {
    at: 0.86, // dusk
    skyTop: [0.22, 0.22, 0.42],
    skyHorizon: [0.6, 0.4, 0.55],
    fog: [0.4, 0.35, 0.5],
    sun: [0.7, 0.42, 0.5],
    ambient: [0.35, 0.36, 0.5],
    key: [0.7, 0.5, 0.55],
    keyIntensity: 0.6,
    ambientIntensity: 0.42,
    hemiIntensity: 0.4,
  },
  {
    at: 1.0, // night
    skyTop: [0.04, 0.06, 0.16],
    skyHorizon: [0.12, 0.16, 0.32],
    fog: [0.08, 0.12, 0.24],
    sun: [0.7, 0.76, 0.9], // moonlight
    ambient: [0.22, 0.26, 0.4],
    key: [0.45, 0.55, 0.8],
    keyIntensity: 0.5,
    ambientIntensity: 0.4,
    hemiIntensity: 0.35,
  },
];

/** Sample the day-night gradient at a given darkness value in [0,1]. Pure. */
export function sampleGradient(dayNight: number): DayNightLook {
  const d = clamp01(dayNight);
  const stops = DAY_NIGHT_STOPS;

  // Below first / above last stop: clamp to the endpoints.
  if (d <= stops[0].at) return stripAt(stops[0]);
  if (d >= stops[stops.length - 1].at) return stripAt(stops[stops.length - 1]);

  let lo = stops[0];
  let hi = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (d >= stops[i].at && d <= stops[i + 1].at) {
      lo = stops[i];
      hi = stops[i + 1];
      break;
    }
  }
  const span = hi.at - lo.at;
  const t = span <= 0 ? 0 : (d - lo.at) / span;

  return {
    skyTop: lerpRGB(lo.skyTop, hi.skyTop, t),
    skyHorizon: lerpRGB(lo.skyHorizon, hi.skyHorizon, t),
    fog: lerpRGB(lo.fog, hi.fog, t),
    sun: lerpRGB(lo.sun, hi.sun, t),
    ambient: lerpRGB(lo.ambient, hi.ambient, t),
    key: lerpRGB(lo.key, hi.key, t),
    keyIntensity: lerp(lo.keyIntensity, hi.keyIntensity, t),
    ambientIntensity: lerp(lo.ambientIntensity, hi.ambientIntensity, t),
    hemiIntensity: lerp(lo.hemiIntensity, hi.hemiIntensity, t),
  };
}

function stripAt(s: Stop): DayNightLook {
  return {
    skyTop: s.skyTop,
    skyHorizon: s.skyHorizon,
    fog: s.fog,
    sun: s.sun,
    ambient: s.ambient,
    key: s.key,
    keyIntensity: s.keyIntensity,
    ambientIntensity: s.ambientIntensity,
    hemiIntensity: s.hemiIntensity,
  };
}

/**
 * How "on" the artificial lights are (windows, lanterns) for a given darkness.
 * Off through the afternoon, ramping on through dusk — lights turn on as
 * darkness falls.
 */
export function lampIntensity(dayNight: number): number {
  return smoothstep(0.55, 0.9, dayNight);
}

/** Firefly / star presence — appears later than lamps, only truly at night. */
export function nightCreatureIntensity(dayNight: number): number {
  return smoothstep(0.66, 0.95, dayNight);
}

/** Star field opacity — daytime stars are invisible. */
export function starOpacity(dayNight: number): number {
  return smoothstep(0.7, 0.95, dayNight);
}

/** Warm accent colours used across the world. */
export const COLORS = {
  windowGlow: 0xffd27a,
  lanternGlow: 0xffb24d,
  firefly: 0xfff3a0,
  miraTunic: 0xe8746c, // warm coral
  miraSkin: 0xf2c89a,
  ottoCoat: 0x6d7f8c, // muted slate blue
  ottoSkin: 0xe6bd92,
  villagerA: 0x7fa86b,
  villagerB: 0xc98b5a,
  trunk: 0x6b4a2f,
  pine: 0x3f6b46,
  foliage: 0x5a8f4a,
  grass: 0x6fa45a,
  sand: 0xd9c08a,
  rock: 0x8a8d92,
  boatHull: 0xb5543f,
  boatHull2: 0x4f7a8a,
  roofWarm: 0xb5553f,
  roofCool: 0x5a6b7a,
  wallWarm: 0xe6d2a8,
  wallCool: 0xcdd2cf,
  water: 0x4a86a8,
  waterNight: 0x16314a,
  windmill: 0xe3d6b0,
} as const;
