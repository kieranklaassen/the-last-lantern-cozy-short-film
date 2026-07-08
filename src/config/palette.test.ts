import { describe, it, expect } from 'vitest';
import {
  sampleGradient,
  lampIntensity,
  starOpacity,
  nightCreatureIntensity,
  smoothstep,
  clamp01,
  lerpRGB,
  DAY_NIGHT_STOPS,
} from './palette';

describe('clamp01 / smoothstep', () => {
  it('clamps out-of-range input', () => {
    expect(clamp01(-2)).toBe(0);
    expect(clamp01(2)).toBe(1);
    expect(clamp01(0.5)).toBe(0.5);
  });

  it('smoothstep is 0 below, 1 above, and monotonic between', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 2)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5, 6);
    let prev = -1;
    for (let x = 0; x <= 1.0001; x += 0.05) {
      const v = smoothstep(0, 1, x);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it('handles a degenerate edge0 === edge1 as a hard step', () => {
    expect(smoothstep(0.5, 0.5, 0.3)).toBe(0);
    expect(smoothstep(0.5, 0.5, 0.7)).toBe(1);
  });
});

describe('lerpRGB', () => {
  it('interpolates each channel', () => {
    expect(lerpRGB([0, 0, 0], [1, 1, 1], 0.5)).toEqual([0.5, 0.5, 0.5]);
  });
});

describe('sampleGradient', () => {
  it('returns the morning look at 0 and the night look at 1', () => {
    const morning = sampleGradient(0);
    const night = sampleGradient(1);
    expect(morning.skyTop).toEqual(DAY_NIGHT_STOPS[0].skyTop);
    expect(night.skyTop).toEqual(DAY_NIGHT_STOPS[DAY_NIGHT_STOPS.length - 1].skyTop);
  });

  it('clamps beyond the endpoints', () => {
    expect(sampleGradient(-1).skyTop).toEqual(DAY_NIGHT_STOPS[0].skyTop);
    expect(sampleGradient(5).skyTop).toEqual(DAY_NIGHT_STOPS[DAY_NIGHT_STOPS.length - 1].skyTop);
  });

  it('the sky darkens overall from day to night', () => {
    const dayLum = luminance(sampleGradient(0.28).skyTop);
    const nightLum = luminance(sampleGradient(1).skyTop);
    expect(nightLum).toBeLessThan(dayLum);
  });

  it('the key light dims toward night', () => {
    expect(sampleGradient(1).keyIntensity).toBeLessThan(sampleGradient(0.28).keyIntensity);
  });
});

describe('artificial + night lights', () => {
  it('lamps are off in daylight and on at night', () => {
    expect(lampIntensity(0.2)).toBeCloseTo(0, 6);
    expect(lampIntensity(0.4)).toBeCloseTo(0, 6);
    expect(lampIntensity(0.95)).toBeGreaterThan(0.9);
  });

  it('lamp intensity is monotonic non-decreasing with darkness', () => {
    let prev = -1;
    for (let d = 0; d <= 1.0001; d += 0.05) {
      const v = lampIntensity(d);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it('fireflies and stars only show at night, later than lamps', () => {
    expect(nightCreatureIntensity(0.5)).toBeCloseTo(0, 6);
    expect(starOpacity(0.5)).toBeCloseTo(0, 6);
    expect(starOpacity(0.96)).toBeGreaterThan(0.9);
    // stars come in later than lamps
    expect(starOpacity(0.7)).toBeLessThanOrEqual(lampIntensity(0.7) + 1e-9);
  });
});

function luminance(c: readonly [number, number, number]): number {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
