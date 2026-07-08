import { describe, it, expect } from 'vitest';
import { Subtitles } from './Subtitles';
import { NARRATION } from '../config/timeline';

function mount(): { sub: Subtitles; parent: HTMLElement } {
  const parent = document.createElement('div');
  return { sub: new Subtitles(parent), parent };
}

describe('Subtitles', () => {
  it('mounts into the parent', () => {
    const { sub, parent } = mount();
    expect(parent.contains(sub.el)).toBe(true);
    expect(sub.el.className).toBe('subtitle');
  });

  it('shows a line and hides on null', () => {
    const { sub } = mount();
    sub.setActive(NARRATION[0]);
    expect(sub.el.textContent).toBe(NARRATION[0].text);
    expect(sub.el.classList.contains('visible')).toBe(true);
    sub.setActive(null);
    expect(sub.el.classList.contains('visible')).toBe(false);
  });

  it('only writes the DOM when the active line changes', () => {
    const { sub } = mount();
    let writes = 0;
    Object.defineProperty(sub.el, 'textContent', {
      set(v: string) {
        writes++;
        (this as unknown as { _t: string })._t = v;
      },
      get() {
        return (this as unknown as { _t: string })._t ?? '';
      },
      configurable: true,
    });
    sub.setActive(NARRATION[0]);
    sub.setActive(NARRATION[0]); // same line — no write
    sub.setActive(NARRATION[0]);
    expect(writes).toBe(1);
    sub.setActive(NARRATION[1]); // new line — one more write
    expect(writes).toBe(2);
  });

  it('tracks the timeline line for a given loop-time', () => {
    const { sub } = mount();
    sub.setActiveByTime(0.4);
    expect(sub.el.classList.contains('visible')).toBe(false); // before first cue
    sub.setActiveByTime(0.5);
    expect(sub.el.textContent).toBe(NARRATION[0].text);
    sub.setActiveByTime(6.0);
    expect(sub.el.textContent).toBe(NARRATION[1].text);
  });

  it('clears and recovers across a loop', () => {
    const { sub } = mount();
    sub.setActiveByTime(1.0);
    expect(sub.el.classList.contains('visible')).toBe(true);
    sub.clear();
    expect(sub.el.classList.contains('visible')).toBe(false);
    // after clear the next line still shows (loop-safe)
    sub.setActiveByTime(1.0);
    expect(sub.el.textContent).toBe(NARRATION[0].text);
    expect(sub.el.classList.contains('visible')).toBe(true);
  });
});
