/**
 * The timeline — the single source of truth for *when* everything happens.
 *
 * Pure data + pure helpers (no three.js / Tone import) so the whole timing model
 * is unit-testable and shared by the Director, Subtitles, Narrator and Music.
 * `STORYBOARD.md` mirrors these numbers; if they ever diverge, this file wins.
 */

import { clamp01 } from './palette';

/** Total length of one loop, in seconds. */
export const LOOP_DURATION = 60;

/** A shorter, longer dip-to-black at the loop boundary masks night → morning. */
export const SCENE_FADE = 0.4;
export const LOOP_FADE = 0.75;

/** How long a subtitle lingers after its cue, before the next cue / a gap. */
export const MAX_SUBTITLE_SECONDS = 5.6;

export type SceneId = 'harbor' | 'forest' | 'village' | 'hilltop' | 'lake';

export interface SceneDef {
  id: SceneId;
  name: string;
  start: number; // inclusive, seconds
  end: number; // exclusive, seconds
  timeOfDay: string;
}

/** The five locations, contiguous across [0, LOOP_DURATION] — 12s each. */
export const SCENES: readonly SceneDef[] = [
  { id: 'harbor', name: 'Harbor Dock', start: 0, end: 12, timeOfDay: 'late afternoon' },
  { id: 'forest', name: 'Forest Path', start: 12, end: 24, timeOfDay: 'golden hour' },
  { id: 'village', name: 'Village Square', start: 24, end: 36, timeOfDay: 'dusk' },
  { id: 'hilltop', name: 'Hilltop Meadow', start: 36, end: 48, timeOfDay: 'early night' },
  { id: 'lake', name: 'Lakeside Beacon', start: 48, end: LOOP_DURATION, timeOfDay: 'night' },
];

export interface NarrationCue {
  index: number;
  t: number; // when the line begins, seconds
  end: number; // when the subtitle clears, seconds (from STORYBOARD.md)
  sceneId: SceneId;
  text: string;
}

/** Narration cues from STORYBOARD.md — last line ends ≥2s before wrap. */
export const NARRATION: readonly NarrationCue[] = [
  { index: 0, t: 0.5, end: 5.5, sceneId: 'harbor', text: 'On the quiet harbor, Mira held the last unlit lantern of the day.' },
  { index: 1, t: 6.0, end: 11.5, sceneId: 'harbor', text: 'Grandfather said the light must reach the lake before the stars woke.' },
  { index: 2, t: 12.5, end: 18.0, sceneId: 'forest', text: 'Through the forest path they walked, soft as falling leaves.' },
  { index: 3, t: 19.5, end: 23.5, sceneId: 'forest', text: 'Soft as falling leaves, they carried the light between the pines.' },
  { index: 4, t: 25.0, end: 30.5, sceneId: 'village', text: 'In the village square, windows began to glow like friendly eyes.' },
  { index: 5, t: 31.5, end: 35.5, sceneId: 'village', text: 'Neighbors lit their lanterns as dusk settled on the cobbles.' },
  { index: 6, t: 37.0, end: 42.5, sceneId: 'hilltop', text: 'Up the hilltop meadow, the wind carried the scent of evening grass.' },
  { index: 7, t: 43.5, end: 47.5, sceneId: 'hilltop', text: 'Fireflies rose to meet them, and the moon found its place.' },
  { index: 8, t: 49.0, end: 54.0, sceneId: 'lake', text: 'At the lakeside beacon, Mira struck the match her grandfather kept.' },
  { index: 9, t: 54.5, end: 57.5, sceneId: 'lake', text: 'The lantern bloomed — a warm star for anyone still on the water.' },
];

/** Title card and credit windows (timeline-gated overlays that recur each loop). */
export const TITLE_CARD = { text: 'The Last Lantern', start: 0.0, end: 3.2 };
export const CREDITS = { text: 'The Last Lantern — a tiny film', start: 57.5, end: LOOP_DURATION };

/** Wrap any elapsed time into the loop's [0, LOOP_DURATION) range. */
export function wrapTime(t: number): number {
  const m = t % LOOP_DURATION;
  return m < 0 ? m + LOOP_DURATION : m;
}

/** Which scene is playing at loop-time t. */
export function sceneAt(t: number): SceneDef {
  const w = wrapTime(t);
  for (const s of SCENES) {
    if (w >= s.start && w < s.end) return s;
  }
  return SCENES[SCENES.length - 1];
}

/** Seconds elapsed within the current scene. */
export function localTimeAt(t: number): number {
  const w = wrapTime(t);
  const s = sceneAt(w);
  return w - s.start;
}

/**
 * Darkness parameter in [0,1], afternoon(0) → night(1). Linear in loop-time, so it
 * is strictly monotonic across a loop and resets cleanly at the wrap.
 */
export function dayNightAt(t: number): number {
  return clamp01(wrapTime(t) / LOOP_DURATION);
}

/**
 * The subtitle line that should be on screen at loop-time t, or null for a gap.
 * Timeline-driven (never speech-event-driven) so it stays in sync across loops.
 * Windows use authored `end` from STORYBOARD.md (capped by the next cue / linger).
 */
export function activeNarration(t: number): NarrationCue | null {
  const w = wrapTime(t);
  for (let i = 0; i < NARRATION.length; i++) {
    const cue = NARRATION[i];
    const nextT = i + 1 < NARRATION.length ? NARRATION[i + 1].t : LOOP_DURATION;
    const windowEnd = Math.min(cue.end, nextT, cue.t + MAX_SUBTITLE_SECONDS);
    if (w >= cue.t && w < windowEnd) return cue;
  }
  return null;
}

/** True while the title card should be visible. */
export function titleVisible(t: number): boolean {
  const w = wrapTime(t);
  return w >= TITLE_CARD.start && w < TITLE_CARD.end;
}

/** True while the closing credit line should be visible. */
export function creditsVisible(t: number): boolean {
  const w = wrapTime(t);
  return w >= CREDITS.start && w < CREDITS.end;
}
