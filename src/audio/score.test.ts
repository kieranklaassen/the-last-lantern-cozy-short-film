import { describe, it, expect } from 'vitest';
import {
  MOTIF,
  MOTIF_NIGHT,
  voicesForScene,
  cutoffForDayNight,
  reverbWetForDayNight,
  tempoForDayNight,
} from './score';

describe('motif', () => {
  it('is the 1-3-5-2 phrase in D major', () => {
    expect(MOTIF).toEqual(['D4', 'F#4', 'A4', 'E4']);
  });

  it('the night transform is the same phrase an octave up', () => {
    expect(MOTIF_NIGHT).toEqual(['D5', 'F#5', 'A5', 'E5']);
  });
});

describe('voicesForScene', () => {
  it('uses the marimba in daylight scenes', () => {
    for (const id of ['harbor', 'forest', 'village', 'hilltop'] as const) {
      expect(voicesForScene(id).lead).toBe('marimba');
    }
  });

  it('switches to the music box at night (lake)', () => {
    expect(voicesForScene('lake').lead).toBe('musicBox');
  });

  it('layers the bustle pulse only in the village', () => {
    expect(voicesForScene('village').pulse).toBe(true);
    expect(voicesForScene('harbor').pulse).toBe(false);
  });

  it('opens the strings only on the hilltop', () => {
    expect(voicesForScene('hilltop').strings).toBe(true);
    expect(voicesForScene('lake').strings).toBe(false);
  });
});

describe('day-night audio mappers', () => {
  it('cutoff is bright by day and dark at night, monotonically', () => {
    expect(cutoffForDayNight(0)).toBeGreaterThan(cutoffForDayNight(1));
    let prev = Infinity;
    for (let d = 0; d <= 1.0001; d += 0.1) {
      const c = cutoffForDayNight(d);
      expect(c).toBeLessThanOrEqual(prev);
      prev = c;
    }
  });

  it('reverb grows wetter toward night, clamped to [0,1]', () => {
    expect(reverbWetForDayNight(0)).toBeLessThan(reverbWetForDayNight(1));
    expect(reverbWetForDayNight(1)).toBeLessThanOrEqual(1);
    expect(reverbWetForDayNight(0)).toBeGreaterThanOrEqual(0);
  });

  it('tempo eases slower toward night', () => {
    expect(tempoForDayNight(0)).toBeGreaterThan(tempoForDayNight(1));
  });
});
