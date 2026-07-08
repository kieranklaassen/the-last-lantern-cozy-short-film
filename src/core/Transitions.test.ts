import { describe, it, expect } from 'vitest';
import { dipOpacity, Transitions } from './Transitions';

describe('dipOpacity', () => {
  it('is 0 at the start and end, ~1 at the midpoint', () => {
    expect(dipOpacity(0, 1)).toBe(0);
    expect(dipOpacity(1, 1)).toBe(0);
    expect(dipOpacity(0.5, 1)).toBeCloseTo(1, 6);
  });

  it('rises then falls (covers the cut)', () => {
    expect(dipOpacity(0.25, 1)).toBeGreaterThan(0);
    expect(dipOpacity(0.25, 1)).toBeLessThan(1);
    expect(dipOpacity(0.75, 1)).toBeGreaterThan(0);
    expect(dipOpacity(0.75, 1)).toBeLessThan(1);
  });

  it('is 0 outside the dip window', () => {
    expect(dipOpacity(-1, 1)).toBe(0);
    expect(dipOpacity(2, 1)).toBe(0);
    expect(dipOpacity(0.5, 0)).toBe(0);
  });
});

describe('Transitions', () => {
  it('fires the midpoint callback exactly once', () => {
    const parent = document.createElement('div');
    const tr = new Transitions(parent);
    let fired = 0;
    tr.dip(0.4, () => fired++);

    // step through the dip in small increments
    for (let i = 0; i < 10; i++) tr.update(0.05);
    expect(fired).toBe(1);
  });

  it('completes and clears itself, leaving the overlay transparent', () => {
    const parent = document.createElement('div');
    const tr = new Transitions(parent);
    tr.dip(0.4);
    expect(tr.isActive).toBe(true);
    for (let i = 0; i < 10; i++) tr.update(0.05);
    expect(tr.isActive).toBe(false);
    expect(tr.el.style.opacity).toBe('0');
  });

  it('does not stack a second dip over an active one', () => {
    const parent = document.createElement('div');
    const tr = new Transitions(parent);
    let firstFired = 0;
    let secondFired = 0;
    tr.dip(0.4, () => firstFired++);
    tr.dip(0.4, () => secondFired++); // ignored while first is active
    for (let i = 0; i < 10; i++) tr.update(0.05);
    expect(firstFired).toBe(1);
    expect(secondFired).toBe(0);
  });

  it('mounts the overlay element into the parent', () => {
    const parent = document.createElement('div');
    const tr = new Transitions(parent);
    expect(parent.contains(tr.el)).toBe(true);
    expect(tr.el.className).toBe('fade-overlay');
  });

  it('clear() cancels an in-flight dip without firing its midpoint', () => {
    const parent = document.createElement('div');
    const tr = new Transitions(parent);
    let fired = 0;
    tr.dip(0.4, () => fired++);
    tr.update(0.05); // partway in, before the midpoint
    tr.clear();
    expect(tr.isActive).toBe(false);
    expect(tr.el.style.opacity).toBe('0');
    // further updates are inert and never fire the cancelled midpoint
    for (let i = 0; i < 10; i++) tr.update(0.05);
    expect(fired).toBe(0);
  });
});
