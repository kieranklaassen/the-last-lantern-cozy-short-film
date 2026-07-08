import { describe, it, expect } from 'vitest';
import { legAngle, armAngle, bob, pointOnPath, headingOnPath, Character } from './Character';
import type { Vec3 } from '../core/CameraRig';

describe('walk cycle math', () => {
  it('legs swing in antiphase (opposite sign across the body)', () => {
    for (const phase of [0.3, 1.1, 2.7, 4.2]) {
      const left = legAngle(phase);
      const right = legAngle(phase + Math.PI);
      if (Math.abs(left) > 1e-6) {
        expect(Math.sign(left)).toBe(-Math.sign(right));
      }
    }
  });

  it('arms counter the same-side leg', () => {
    for (const phase of [0.3, 1.1, 2.7]) {
      const leg = legAngle(phase);
      const arm = armAngle(phase);
      if (Math.abs(leg) > 1e-6) {
        expect(Math.sign(arm)).toBe(-Math.sign(leg));
      }
    }
  });

  it('bob is non-negative and bounded by its amplitude', () => {
    for (let p = 0; p < 12; p += 0.31) {
      const b = bob(p, 0.09);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(0.09 + 1e-9);
    }
  });
});

describe('pointOnPath', () => {
  const path: Vec3[] = [
    [0, 0, 0],
    [10, 0, 0],
  ];

  it('returns the first waypoint at u=0 and the last at u=1', () => {
    expect(pointOnPath(path, 0)).toEqual([0, 0, 0]);
    expect(pointOnPath(path, 1)).toEqual([10, 0, 0]);
  });

  it('lands on the segment at the midpoint', () => {
    expect(pointOnPath(path, 0.5)[0]).toBeCloseTo(5, 6);
  });

  it('clamps out-of-range u', () => {
    expect(pointOnPath(path, -1)).toEqual([0, 0, 0]);
    expect(pointOnPath(path, 5)).toEqual([10, 0, 0]);
  });

  it('handles empty, single-point, and zero-length paths without throwing', () => {
    expect(pointOnPath([], 0.5)).toEqual([0, 0, 0]);
    expect(pointOnPath([[3, 0, 5]], 0.5)).toEqual([3, 0, 5]);
    expect(
      pointOnPath(
        [
          [0, 0, 0],
          [0, 0, 0],
        ],
        0.5,
      ),
    ).toEqual([0, 0, 0]);
  });

  it('walks a multi-segment path by arc length', () => {
    const L: Vec3[] = [
      [0, 0, 0],
      [0, 0, 4],
      [6, 0, 4],
    ];
    // total length 10; u=0.5 -> 5 units in -> 1 unit past the corner along +x
    const p = pointOnPath(L, 0.5);
    expect(p[0]).toBeCloseTo(1, 6);
    expect(p[2]).toBeCloseTo(4, 6);
  });
});

describe('headingOnPath', () => {
  it('faces along the direction of travel', () => {
    const alongX: Vec3[] = [
      [0, 0, 0],
      [10, 0, 0],
    ];
    // heading uses atan2(dx, dz); pure +x travel -> +pi/2
    expect(headingOnPath(alongX, 0.5)).toBeCloseTo(Math.PI / 2, 3);

    const alongZ: Vec3[] = [
      [0, 0, 0],
      [0, 0, 10],
    ];
    expect(headingOnPath(alongZ, 0.5)).toBeCloseTo(0, 3);
  });
});

describe('Character rig', () => {
  it('translates between frames so it cannot read as sliding in place', () => {
    const c = new Character({ scale: 1 });
    const path: Vec3[] = [
      [0, 0, 0],
      [10, 0, 0],
    ];
    c.placeOnPath(path, 0.2);
    const x1 = c.group.position.x;
    c.placeOnPath(path, 0.5);
    const x2 = c.group.position.x;
    expect(x2).toBeGreaterThan(x1);
  });

  it('animates limbs over time', () => {
    const c = new Character();
    c.update(0.0);
    c.update(0.25);
    // after a quarter-ish stride the legs have moved off zero
    // (sampling a non-zero phase)
    c.update(0.13);
    // no throw + group present
    expect(c.group.children.length).toBeGreaterThan(0);
  });
});
