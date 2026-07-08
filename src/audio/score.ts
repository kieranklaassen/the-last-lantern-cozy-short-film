import type { SceneId } from '../config/timeline';
import { clamp01, lerp } from '../config/palette';

/**
 * Pure musical model — no Tone.js import, so the score's "theory" is unit
 * testable on its own. `Music` reads these to drive the synths.
 */

/** The four-note motif: scale degrees 1–3–5–2 in D major. */
export const MOTIF = ['D4', 'F#4', 'A4', 'E4'] as const;

/** The night transform of the motif — up an octave for the music box. */
export const MOTIF_NIGHT = ['D5', 'F#5', 'A5', 'E5'] as const;

/** A gentle four-chord pad progression: D — G — Bm — A. */
export const CHORDS: readonly string[][] = [
  ['D3', 'F#3', 'A3'],
  ['G3', 'B3', 'D4'],
  ['B2', 'D3', 'F#3'],
  ['A2', 'C#3', 'E3'],
];

export const BASS = ['D2', 'G2', 'B1', 'A1'] as const;

export type LeadVoice = 'marimba' | 'musicBox';

export interface Voices {
  lead: LeadVoice;
  pad: boolean;
  pluck: boolean; // woody celesta counter-line (forest/village)
  pulse: boolean; // light rhythmic bustle (village)
  strings: boolean; // broad swells (hilltop)
}

/** Which voices are active for a scene; the lead switches to the music box at night. */
export function voicesForScene(id: SceneId): Voices {
  switch (id) {
    case 'harbor':
      return { lead: 'marimba', pad: true, pluck: false, pulse: false, strings: false };
    case 'forest':
      return { lead: 'marimba', pad: true, pluck: true, pulse: false, strings: false };
    case 'village':
      return { lead: 'marimba', pad: true, pluck: true, pulse: true, strings: false };
    case 'hilltop':
      return { lead: 'marimba', pad: true, pluck: false, pulse: false, strings: true };
    case 'lake':
      return { lead: 'musicBox', pad: true, pluck: false, pulse: false, strings: false };
  }
}

/**
 * Master low-pass cutoff (Hz) for a darkness value — bright by day, dark and
 * muffled at night. Monotonically decreasing. Pure.
 */
export function cutoffForDayNight(dayNight: number): number {
  return 6500 * Math.pow(0.1, clamp01(dayNight)); // 6500 Hz → 650 Hz
}

/** Reverb wetness for a darkness value — drier by day, washed-out at night. Pure. */
export function reverbWetForDayNight(dayNight: number): number {
  return clamp01(lerp(0.16, 0.6, clamp01(dayNight)));
}

/** A gentle tempo ease — the day breathes out a little slower toward night. Pure. */
export function tempoForDayNight(dayNight: number): number {
  return lerp(68, 60, clamp01(dayNight));
}
