import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Narrator, type NarrationEngine } from './Narrator';
import { NARRATION } from '../config/timeline';

/** A mock engine that records the order of operations. */
function makeMockEngine() {
  const ops: string[] = [];
  const spoken: string[] = [];
  const engine: NarrationEngine = {
    speak(text, handlers) {
      ops.push('speak');
      spoken.push(text);
      handlers.onStart?.();
      handlers.onEnd?.();
    },
    cancel() {
      ops.push('cancel');
    },
    prime() {
      ops.push('prime');
    },
  };
  return { engine, ops, spoken };
}

/** Sweep loop-time from 0..60; advance fake timers so deferred speaks flush. */
function playOnce(n: Narrator, step = 0.1): void {
  for (let t = 0; t <= 60; t += step) {
    n.maybeFire(t);
    vi.advanceTimersByTime(50);
  }
}

describe('Narrator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('speaks line one exactly when its cue passes, not before', () => {
    const { engine, spoken } = makeMockEngine();
    const n = new Narrator(engine);
    n.maybeFire(0.4);
    vi.advanceTimersByTime(50);
    expect(spoken.length).toBe(0);
    n.maybeFire(0.5); // cue 0 is at 0.5
    vi.advanceTimersByTime(50);
    expect(spoken).toEqual([NARRATION[0].text]);
  });

  it('speaks every line exactly once, in order, over a loop', () => {
    const { engine, spoken } = makeMockEngine();
    const n = new Narrator(engine);
    playOnce(n);
    expect(spoken).toEqual(NARRATION.map((c) => c.text));
  });

  it('cancels before every speak (no overlap / queue stacking)', () => {
    const { engine, ops } = makeMockEngine();
    const n = new Narrator(engine);
    playOnce(n);
    const speakIdxs = ops.map((o, i) => (o === 'speak' ? i : -1)).filter((i) => i >= 0);
    for (const i of speakIdxs) {
      expect(ops[i - 1]).toBe('cancel');
    }
  });

  it('re-narrates cleanly on the next loop after reset (no accumulation)', () => {
    const { engine, spoken } = makeMockEngine();
    const n = new Narrator(engine);
    playOnce(n);
    expect(spoken.length).toBe(NARRATION.length);
    n.reset();
    playOnce(n);
    expect(spoken.length).toBe(NARRATION.length * 2);
  });

  it('does not belatedly fire a line skipped by a time jump', () => {
    const { engine, spoken } = makeMockEngine();
    const n = new Narrator(engine);
    n.maybeFire(40);
    vi.advanceTimersByTime(50);
    expect(spoken).not.toContain(NARRATION[0].text);
  });

  it('ducks the music while speaking via hooks', () => {
    const onSpeakStart = vi.fn();
    const onSpeakEnd = vi.fn();
    const { engine } = makeMockEngine();
    const n = new Narrator(engine, { onSpeakStart, onSpeakEnd });
    n.maybeFire(0.5);
    vi.advanceTimersByTime(50);
    expect(onSpeakStart).toHaveBeenCalledTimes(1);
    expect(onSpeakEnd).toHaveBeenCalledTimes(1);
  });

  it('un-ducks on reset only when a line was actually in flight', () => {
    let endHandler: (() => void) | null = null;
    const engine: NarrationEngine = {
      speak(_text, handlers) {
        handlers.onStart?.();
        endHandler = () => handlers.onEnd?.();
      },
      cancel() {},
      prime() {},
    };
    const onSpeakEnd = vi.fn();
    const n = new Narrator(engine, { onSpeakEnd });

    n.reset();
    expect(onSpeakEnd).not.toHaveBeenCalled();

    n.maybeFire(0.5);
    // speaking flag is set before the deferred speak; reset unducks
    n.reset();
    expect(onSpeakEnd).toHaveBeenCalledTimes(1);
    void endHandler;
  });

  it('drops a deferred speak that races a reset (no post-loop utterance)', () => {
    const { engine, spoken, ops } = makeMockEngine();
    const n = new Narrator(engine);
    n.maybeFire(0.5);
    // Reset before the 50ms deferred speak fires — the pending callback must die.
    n.reset();
    vi.advanceTimersByTime(50);
    expect(spoken).toEqual([]);
    expect(ops.filter((o) => o === 'speak')).toHaveLength(0);

    // Next loop still narrates cleanly from the top.
    n.maybeFire(0.5);
    vi.advanceTimersByTime(50);
    expect(spoken).toEqual([NARRATION[0].text]);
  });
});
