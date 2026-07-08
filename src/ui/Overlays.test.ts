import { describe, it, expect } from 'vitest';
import { Overlays } from './Overlays';
import { TITLE_CARD, CREDITS } from '../config/timeline';

function mount(): { overlays: Overlays; parent: HTMLElement } {
  const parent = document.createElement('div');
  return { overlays: new Overlays(parent), parent };
}

describe('Overlays', () => {
  it('mounts letterbox bars, grain, title card and credits', () => {
    const { parent } = mount();
    expect(parent.querySelector('.letterbox-top')).not.toBeNull();
    expect(parent.querySelector('.letterbox-bottom')).not.toBeNull();
    expect(parent.querySelector('.grain')).not.toBeNull();
    expect(parent.querySelector('.title-overlay')?.textContent).toContain(TITLE_CARD.text);
    expect(parent.querySelector('.credits-overlay')?.textContent).toContain(CREDITS.text);
  });

  it('shows the title card only at the head of the loop', () => {
    const { overlays, parent } = mount();
    const card = parent.querySelector('.title-overlay')!;
    overlays.update(1.0);
    expect(card.classList.contains('visible')).toBe(true);
    overlays.update(10);
    expect(card.classList.contains('visible')).toBe(false);
  });

  it('shows the credits only at the tail of the loop, and both recur after looping', () => {
    const { overlays, parent } = mount();
    const credits = parent.querySelector('.credits-overlay')!;
    const title = parent.querySelector('.title-overlay')!;

    overlays.update(58);
    expect(credits.classList.contains('visible')).toBe(true);

    // after the loop wraps, the title returns and the credits are gone
    overlays.update(61);
    expect(title.classList.contains('visible')).toBe(true);
    expect(credits.classList.contains('visible')).toBe(false);
  });
});
