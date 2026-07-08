import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  makeRoundTree,
  makePineTree,
  makeHouse,
  makeWindmill,
  setGlow,
  collectGlow,
  swayVegetation,
} from './primitives';

describe('builders', () => {
  it('return non-empty groups', () => {
    expect(makeRoundTree().children.length).toBeGreaterThan(0);
    expect(makePineTree().children.length).toBeGreaterThan(0);
    expect(makeHouse().children.length).toBeGreaterThan(0);
  });

  it('a tree has a trunk plus a foliage crown', () => {
    const t = makeRoundTree();
    expect(t.children[0]).toBeInstanceOf(THREE.Mesh); // trunk
    // crown group holds the foliage blobs
    const crown = t.children.find((c) => c instanceof THREE.Group) as THREE.Group;
    expect(crown.children.length).toBeGreaterThanOrEqual(1);
  });

  it('reuses cached geometry across instances (low poly budget)', () => {
    const a = makeRoundTree();
    const b = makeRoundTree();
    expect((a.children[0] as THREE.Mesh).geometry).toBe((b.children[0] as THREE.Mesh).geometry);
  });

  it('the windmill exposes a spinnable blade group', () => {
    const w = makeWindmill();
    expect(w.group).toBeInstanceOf(THREE.Group);
    expect(w.blades).toBeInstanceOf(THREE.Group);
  });
});

describe('glow (night lights)', () => {
  it('a house has glowing windows that start dark', () => {
    const house = makeHouse({ windows: 2 });
    const glows = collectGlow(house);
    expect(glows.length).toBe(2);
    for (const m of glows) expect(m.emissiveIntensity).toBe(0);
  });

  it('setGlow lights every tagged material', () => {
    const house = makeHouse({ windows: 2 });
    setGlow(house, 0.9);
    for (const m of collectGlow(house)) expect(m.emissiveIntensity).toBeCloseTo(0.9, 6);
  });
});

describe('swayVegetation', () => {
  it('keeps rotation bounded within ±amount for all times', () => {
    const tree = makeRoundTree();
    const crown = tree.children.find((c) => c.userData.sway !== undefined)!;
    const amount = 0.06;
    for (let time = 0; time < 20; time += 0.37) {
      swayVegetation(tree, time, amount);
      expect(Math.abs(crown.rotation.z)).toBeLessThanOrEqual(amount + 1e-9);
    }
  });

  it('does nothing to untagged objects', () => {
    const lone = new THREE.Mesh();
    swayVegetation(lone, 5, 0.1);
    expect(lone.rotation.z).toBe(0);
  });
});
