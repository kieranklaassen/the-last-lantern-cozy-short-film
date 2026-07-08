import { describe, it, expect } from 'vitest';
import { Clock } from './Clock';

describe('Clock', () => {
  it('accumulates time across advances', () => {
    const c = new Clock(60);
    c.advance(1);
    c.advance(2.5);
    expect(c.t).toBeCloseTo(3.5, 6);
    expect(c.justLooped).toBe(false);
  });

  it('wraps past the loop boundary (61 -> 1)', () => {
    const c = new Clock(60);
    c.advance(61);
    expect(c.t).toBeCloseTo(1, 6);
    expect(c.justLooped).toBe(true);
  });

  it('sets justLooped only on the wrapping frame', () => {
    const c = new Clock(60);
    c.advance(59.9);
    expect(c.justLooped).toBe(false);
    c.advance(0.2); // crosses 60
    expect(c.justLooped).toBe(true);
    expect(c.t).toBeCloseTo(0.1, 6);
    c.advance(0.2); // normal frame after the loop
    expect(c.justLooped).toBe(false);
  });

  it('handles a huge delta (backgrounded tab) without NaN or negative time', () => {
    const c = new Clock(60);
    c.advance(70); // more than a full loop
    expect(c.t).toBeCloseTo(10, 6);
    expect(c.justLooped).toBe(true);
    expect(Number.isNaN(c.t)).toBe(false);
    expect(c.t).toBeGreaterThanOrEqual(0);

    // even multiple loops at once stay valid
    c.reset();
    c.advance(130); // ~2 loops + 10
    expect(c.t).toBeCloseTo(10, 6);
    expect(c.t).toBeGreaterThanOrEqual(0);
  });

  it('ignores non-positive and non-finite deltas', () => {
    const c = new Clock(60);
    c.advance(5);
    c.advance(0);
    c.advance(-3);
    c.advance(NaN);
    c.advance(Infinity);
    expect(c.t).toBeCloseTo(5, 6);
  });

  it('reset returns to the start of the loop', () => {
    const c = new Clock(60);
    c.advance(42);
    c.reset();
    expect(c.t).toBe(0);
    expect(c.justLooped).toBe(false);
  });
});
