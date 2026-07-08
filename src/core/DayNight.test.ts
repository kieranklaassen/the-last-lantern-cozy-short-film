import { describe, it, expect } from 'vitest';
import { sunElevation, sunAzimuth, sunPosition, DayNight } from './DayNight';
import { sampleGradient } from '../config/palette';

describe('sun arc', () => {
  it('is high in the morning and below the horizon at night', () => {
    expect(sunElevation(0)).toBeGreaterThan(0);
    expect(sunElevation(1)).toBeLessThan(0);
  });

  it('elevation decreases monotonically through the day', () => {
    let prev = Infinity;
    for (let d = 0; d <= 1.0001; d += 0.05) {
      const e = sunElevation(d);
      expect(e).toBeLessThanOrEqual(prev);
      prev = e;
    }
  });

  it('drifts east to west', () => {
    expect(sunAzimuth(0)).toBeLessThan(sunAzimuth(1));
  });

  it('sun y-position is positive by day and negative at night', () => {
    expect(sunPosition(0).y).toBeGreaterThan(0);
    expect(sunPosition(1).y).toBeLessThan(0);
  });
});

describe('DayNight.apply', () => {
  it('drives the key light colour and intensity from the gradient', () => {
    const dn = new DayNight();

    dn.apply(0, null);
    const morning = sampleGradient(0);
    expect(dn.key.color.r).toBeCloseTo(morning.key[0], 2);
    expect(dn.key.intensity).toBeCloseTo(morning.keyIntensity, 5);

    dn.apply(1, null);
    const night = sampleGradient(1);
    expect(dn.key.color.r).toBeCloseTo(night.key[0], 2);
    expect(dn.key.intensity).toBeCloseTo(night.keyIntensity, 5);
  });

  it('dims the key light from day to night', () => {
    const dn = new DayNight();
    dn.apply(0.28, null);
    const dayIntensity = dn.key.intensity;
    dn.apply(1, null);
    expect(dn.key.intensity).toBeLessThan(dayIntensity);
  });

  it('brings the stars in at night only', () => {
    const dn = new DayNight();
    dn.apply(0.2, null);
    const dayOpacity = (dn.sky.moon.material as { opacity: number }).opacity;
    dn.apply(1, null);
    const nightOpacity = (dn.sky.moon.material as { opacity: number }).opacity;
    expect(dayOpacity).toBeCloseTo(0, 5);
    expect(nightOpacity).toBeGreaterThan(0.8);
  });
});
