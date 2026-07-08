import { describe, it, expect } from 'vitest';
import {
  LOOP_DURATION,
  SCENES,
  NARRATION,
  sceneAt,
  localTimeAt,
  dayNightAt,
  activeNarration,
  wrapTime,
  titleVisible,
  creditsVisible,
} from './timeline';

describe('scene table', () => {
  it('is contiguous and covers the whole loop with no gaps or overlaps', () => {
    expect(SCENES[0].start).toBe(0);
    expect(SCENES[SCENES.length - 1].end).toBe(LOOP_DURATION);
    for (let i = 1; i < SCENES.length; i++) {
      expect(SCENES[i].start).toBe(SCENES[i - 1].end);
    }
    const total = SCENES.reduce((sum, s) => sum + (s.end - s.start), 0);
    expect(total).toBe(LOOP_DURATION);
  });

  it('each scene lasts roughly 10-15 seconds', () => {
    for (const s of SCENES) {
      const dur = s.end - s.start;
      expect(dur).toBeGreaterThanOrEqual(10);
      expect(dur).toBeLessThanOrEqual(15);
    }
  });

  it('sceneAt selects the right location across the loop', () => {
    expect(sceneAt(0).id).toBe('harbor');
    expect(sceneAt(12).id).toBe('forest');
    expect(sceneAt(24).id).toBe('village');
    expect(sceneAt(36).id).toBe('hilltop');
    expect(sceneAt(48).id).toBe('lake');
    expect(sceneAt(59.9).id).toBe('lake');
  });

  it('wraps back to scene one at the loop boundary', () => {
    expect(sceneAt(LOOP_DURATION).id).toBe('harbor');
    expect(sceneAt(60.1).id).toBe('harbor');
    expect(sceneAt(72).id).toBe('forest');
  });

  it('localTimeAt is 0 at each scene start and grows within the scene', () => {
    for (const s of SCENES) {
      expect(localTimeAt(s.start)).toBeCloseTo(0, 6);
      const mid = (s.start + s.end) / 2;
      expect(localTimeAt(mid)).toBeCloseTo(mid - s.start, 6);
    }
  });
});

describe('wrapTime', () => {
  it('keeps times inside [0, LOOP_DURATION)', () => {
    expect(wrapTime(0)).toBe(0);
    expect(wrapTime(59.9)).toBeCloseTo(59.9, 6);
    expect(wrapTime(60)).toBe(0);
    expect(wrapTime(61)).toBe(1);
    expect(wrapTime(-1)).toBe(59);
  });
});

describe('narration cues', () => {
  it('every cue falls inside its declared scene', () => {
    for (const cue of NARRATION) {
      const scene = sceneAt(cue.t);
      expect(scene.id).toBe(cue.sceneId);
    }
  });

  it('cue times are strictly increasing', () => {
    for (let i = 1; i < NARRATION.length; i++) {
      expect(NARRATION[i].t).toBeGreaterThan(NARRATION[i - 1].t);
    }
  });

  it('lines are short enough to be spoken in their window (<= 14 words)', () => {
    for (const cue of NARRATION) {
      const words = cue.text.trim().split(/\s+/).length;
      expect(words).toBeLessThanOrEqual(14);
    }
  });

  it('final cue ends at least 2s before wrap', () => {
    const last = NARRATION[NARRATION.length - 1];
    expect(last.end).toBeLessThanOrEqual(LOOP_DURATION - 2);
    expect(last.t).toBeLessThan(last.end);
  });
});

describe('activeNarration', () => {
  it('returns nothing before the first cue', () => {
    expect(activeNarration(0)).toBeNull();
    expect(activeNarration(0.4)).toBeNull();
  });

  it('shows line 1 at its cue and line 2 at the next cue', () => {
    expect(activeNarration(0.5)?.index).toBe(0);
    expect(activeNarration(5.4)?.index).toBe(0);
    expect(activeNarration(6.0)?.index).toBe(1);
    expect(activeNarration(11.4)?.index).toBe(1);
  });

  it('clears the subtitle once a line has lingered past its cap before the next cue', () => {
    // line 1 (index 1) at 6.0 ends at 11.5 per storyboard — gap until 12.5
    expect(activeNarration(12.0)).toBeNull();
  });

  it('shows the final line near the end of the loop', () => {
    expect(activeNarration(54.5)?.index).toBe(9);
  });

  it('clears the final line at its authored end (before credits / wrap)', () => {
    // last cue 54.5 → 57.5 per STORYBOARD.md; credits begin at 57.5
    expect(activeNarration(57.4)?.index).toBe(9);
    expect(activeNarration(57.5)).toBeNull();
    expect(activeNarration(59.9)).toBeNull();
    expect(activeNarration(60)).toBeNull();
  });

  it('respects authored end times from the storyboard', () => {
    expect(activeNarration(5.4)?.index).toBe(0);
    expect(activeNarration(5.5)).toBeNull();
    expect(activeNarration(5.9)).toBeNull();
  });
});

describe('dayNightAt', () => {
  it('runs afternoon(0) to night(~1) monotonically', () => {
    expect(dayNightAt(0)).toBeCloseTo(0, 6);
    expect(dayNightAt(59.9)).toBeGreaterThan(0.95);
    let prev = -1;
    for (let t = 0; t < LOOP_DURATION; t += 1) {
      const d = dayNightAt(t);
      expect(d).toBeGreaterThanOrEqual(prev);
      prev = d;
    }
  });

  it('resets cleanly at the loop point', () => {
    expect(dayNightAt(LOOP_DURATION)).toBeCloseTo(0, 6);
  });
});

describe('title + credits windows', () => {
  it('shows the title card at the start and the credits at the end', () => {
    expect(titleVisible(0)).toBe(true);
    expect(titleVisible(1.5)).toBe(true);
    expect(titleVisible(4)).toBe(false);
    expect(creditsVisible(58)).toBe(true);
    expect(creditsVisible(50)).toBe(false);
  });

  it('both recur after the loop wraps', () => {
    expect(titleVisible(LOOP_DURATION + 1)).toBe(true);
    expect(creditsVisible(LOOP_DURATION + 58)).toBe(true);
  });
});
