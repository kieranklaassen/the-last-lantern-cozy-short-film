import { describe, it, expect } from 'vitest';
import { cloudX, smokePuff, Fireflies, Smoke } from './effects';
import { Birds, flapAngle } from './Birds';
import { Water, waterHeight } from './Water';
import * as THREE from 'three';

describe('cloudX (drift + wrap)', () => {
  it('stays within [min,max] over time and wraps', () => {
    for (let t = 0; t < 500; t += 7) {
      const x = cloudX(t, 3, 0.5, -40, 40);
      expect(x).toBeGreaterThanOrEqual(-40);
      expect(x).toBeLessThanOrEqual(40);
    }
  });
});

describe('smokePuff lifecycle', () => {
  it('starts low and faint, peaks in the middle, fades at the top', () => {
    const L = 4;
    const start = smokePuff(0, L);
    const mid = smokePuff(L / 2, L);
    const end = smokePuff(L * 0.999, L);
    expect(start.y).toBeCloseTo(0, 6);
    expect(start.opacity).toBeCloseTo(0, 2);
    expect(mid.opacity).toBeGreaterThan(start.opacity);
    expect(end.opacity).toBeLessThan(mid.opacity);
    expect(end.y).toBeGreaterThan(start.y);
  });

  it('y rises monotonically with age and scale grows', () => {
    const L = 4;
    let prevY = -1;
    let prevS = -1;
    for (let age = 0; age <= L; age += 0.4) {
      const s = smokePuff(age, L);
      expect(s.y).toBeGreaterThanOrEqual(prevY);
      expect(s.scale).toBeGreaterThanOrEqual(prevS);
      prevY = s.y;
      prevS = s.scale;
    }
  });

  it('a Smoke emitter keeps a constant number of puffs (recycles)', () => {
    const smoke = new Smoke(new THREE.Vector3(0, 2, 0), 6, 4, 1);
    const before = smoke.group.children.length;
    for (let t = 0; t < 30; t += 0.5) smoke.update(t);
    expect(smoke.group.children.length).toBe(before);
  });
});

describe('flapAngle', () => {
  it('is bounded and periodic', () => {
    for (let t = 0; t < 20; t += 0.3) {
      expect(Math.abs(flapAngle(t, 0))).toBeLessThanOrEqual(0.6 + 1e-9);
    }
  });
});

describe('Birds', () => {
  it('keeps birds near their circle (no escape to infinity)', () => {
    const birds = new Birds({ count: 4, center: new THREE.Vector3(0, 14, -10), radius: 12 });
    for (let t = 0; t < 200; t += 5) birds.update(t);
    for (const child of birds.group.children) {
      expect(Math.abs(child.position.x)).toBeLessThan(40);
      expect(Math.abs(child.position.z)).toBeLessThan(40);
    }
  });
});

describe('waterHeight', () => {
  it('is bounded by amplitude', () => {
    for (let t = 0; t < 12; t += 0.5) {
      for (let x = -10; x <= 10; x += 5) {
        expect(Math.abs(waterHeight(x, 0, t, 0.12))).toBeLessThanOrEqual(0.12 * 1.7 + 1e-9);
      }
    }
  });

  it('is loop-safe: identical one period (2π) later', () => {
    const TWO_PI = Math.PI * 2;
    for (const [x, z, t] of [
      [1, 2, 0.3],
      [3, -4, 1.1],
      [-5, 5, 2.7],
    ]) {
      expect(waterHeight(x, z, t)).toBeCloseTo(waterHeight(x, z, t + TWO_PI), 6);
    }
  });

  it('a Water plane updates without changing vertex count', () => {
    const w = new Water({ size: 20, segments: 8 });
    const count = w.mesh.geometry.attributes.position.count;
    w.update(1.5);
    expect(w.mesh.geometry.attributes.position.count).toBe(count);
  });
});

describe('Fireflies (night gating)', () => {
  it('are hidden by day and visible at night', () => {
    const f = new Fireflies(8);
    f.update(1, 0.3);
    expect(f.group.visible).toBe(false);
    f.update(1, 0.95);
    expect(f.group.visible).toBe(true);
  });
});
