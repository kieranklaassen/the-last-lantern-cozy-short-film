import { describe, it, expect } from 'vitest';
import { CameraRig, Eases, type Shot } from './CameraRig';

describe('easing curves', () => {
  it('all pass through 0->0, 1->1 and the inOut curves cross 0.5 at the midpoint', () => {
    for (const ease of [Eases.linear, Eases.inOutSine, Eases.inOutCubic, Eases.outCubic, Eases.inOutQuad]) {
      expect(ease(0)).toBeCloseTo(0, 6);
      expect(ease(1)).toBeCloseTo(1, 6);
    }
    expect(Eases.inOutSine(0.5)).toBeCloseTo(0.5, 6);
    expect(Eases.inOutCubic(0.5)).toBeCloseTo(0.5, 6);
    expect(Eases.inOutQuad(0.5)).toBeCloseTo(0.5, 6);
  });

  it('inOutCubic is monotonic across [0,1]', () => {
    let prev = -1;
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const v = Eases.inOutCubic(t);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
});

const single: Shot[] = [
  {
    from: [0, 0, 10],
    to: [0, 0, 4],
    lookFrom: [0, 0, 0],
    lookTo: [0, 1, 0],
    duration: 4,
    ease: Eases.linear,
  },
];

describe('CameraRig.pose — single shot', () => {
  const rig = new CameraRig();

  it('yields the start pose at localTime 0', () => {
    expect(rig.pose(single, 0).pos).toEqual([0, 0, 10]);
    expect(rig.pose(single, 0).look).toEqual([0, 0, 0]);
  });

  it('yields the end pose at localTime == duration', () => {
    expect(rig.pose(single, 4).pos).toEqual([0, 0, 4]);
    expect(rig.pose(single, 4).look).toEqual([0, 1, 0]);
  });

  it('interpolates linearly at the midpoint', () => {
    const p = rig.pose(single, 2);
    expect(p.pos[2]).toBeCloseTo(7, 6);
    expect(p.look[1]).toBeCloseTo(0.5, 6);
  });

  it('clamps before the first frame and after the last', () => {
    expect(rig.pose(single, -5).pos).toEqual([0, 0, 10]);
    expect(rig.pose(single, 99).pos).toEqual([0, 0, 4]);
  });

  it('returns the origin pose for an empty shot list (no throw)', () => {
    expect(rig.pose([], 0)).toEqual({ pos: [0, 0, 0], look: [0, 0, 0] });
  });
});

describe('CameraRig.pose — multi-segment', () => {
  const rig = new CameraRig();
  const multi: Shot[] = [
    { from: [0, 0, 0], to: [10, 0, 0], lookFrom: [0, 0, 0], lookTo: [0, 0, 0], duration: 2, ease: Eases.linear },
    { from: [10, 0, 0], to: [10, 5, 0], lookFrom: [0, 0, 0], lookTo: [0, 0, 0], duration: 2, ease: Eases.linear },
  ];

  it('selects the right segment on each side of the seam', () => {
    expect(rig.pose(multi, 1).pos[0]).toBeCloseTo(5, 6); // segment 0
    expect(rig.pose(multi, 3).pos[1]).toBeCloseTo(2.5, 6); // segment 1
  });

  it('is continuous at the seam (no jump between segments)', () => {
    const justBefore = rig.pose(multi, 1.999).pos;
    const justAfter = rig.pose(multi, 2.001).pos;
    expect(justAfter[0]).toBeCloseTo(justBefore[0], 2);
    expect(justAfter[1]).toBeCloseTo(justBefore[1], 2);
    // and exactly at the seam it sits at the shared point
    expect(rig.pose(multi, 2).pos).toEqual([10, 0, 0]);
  });
});

describe('CameraRig — focus pull (fov)', () => {
  const rig = new CameraRig();
  const fovShot: Shot[] = [
    { from: [0, 0, 5], to: [0, 0, 5], lookFrom: [0, 0, 0], lookTo: [0, 0, 0], duration: 2, ease: Eases.linear, fovFrom: 50, fovTo: 35 },
  ];

  it('interpolates the field of view across the shot', () => {
    expect(rig.pose(fovShot, 0).fov).toBeCloseTo(50, 6);
    expect(rig.pose(fovShot, 1).fov).toBeCloseTo(42.5, 6);
    expect(rig.pose(fovShot, 2).fov).toBeCloseTo(35, 6);
  });

  it('reports total duration', () => {
    expect(CameraRig.totalDuration(fovShot)).toBe(2);
  });
});
