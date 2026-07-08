import { describe, it, expect } from 'vitest';
import { createScenes } from './index';
import { LakeScene } from './LakeScene';
import { SCENES } from '../config/timeline';
import { CameraRig } from '../core/CameraRig';
import { collectGlow } from '../world/primitives';

describe('all five scenes', () => {
  const scenes = createScenes();
  scenes.forEach((s) => s.build());

  it('there are five, matching the timeline order', () => {
    expect(scenes.map((s) => s.id)).toEqual(SCENES.map((d) => d.id));
  });

  it('each builds a non-empty diorama and starts hidden', () => {
    for (const s of scenes) {
      expect(s.group.children.length).toBeGreaterThan(3);
      expect(s.group.visible).toBe(false);
    }
  });

  it('setActive toggles visibility', () => {
    const s = scenes[0];
    s.setActive(true);
    expect(s.group.visible).toBe(true);
    s.setActive(false);
    expect(s.group.visible).toBe(false);
  });

  it('every scene authors camera shots that cover its full duration', () => {
    for (const s of scenes) {
      const def = SCENES.find((d) => d.id === s.id)!;
      const duration = def.end - def.start;
      expect(s.shots.length).toBeGreaterThanOrEqual(1);
      expect(CameraRig.totalDuration(s.shots)).toBeGreaterThanOrEqual(duration - 1e-6);
    }
  });

  it('updating a scene does not throw across its timeline', () => {
    for (const s of scenes) {
      const def = SCENES.find((d) => d.id === s.id)!;
      const dur = def.end - def.start;
      for (let lt = 0; lt <= dur; lt += 1) {
        expect(() => s.update(lt, lt / dur)).not.toThrow();
      }
    }
  });
});

describe('Lake cottage windows', () => {
  it('light up over the course of the scene (one by one)', () => {
    const lake = new LakeScene();
    lake.build();
    const windows = collectGlow(lake.group).filter((m) => m.emissiveIntensity !== undefined);

    lake.update(0.2, 0.9);
    const early = windows.reduce((sum, m) => sum + m.emissiveIntensity, 0);

    lake.update(10.5, 0.97);
    const late = windows.reduce((sum, m) => sum + m.emissiveIntensity, 0);

    expect(early).toBeLessThan(late);
    expect(late).toBeGreaterThan(0);
  });
});
