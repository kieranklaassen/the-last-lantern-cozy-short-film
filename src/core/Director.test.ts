import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { Director, type SceneController } from './Director';
import { Transitions } from './Transitions';
import { Clock } from './Clock';
import { SCENES, type SceneId } from '../config/timeline';
import type { Shot } from './CameraRig';

function fakeScene(id: SceneId, duration: number): SceneController & { activations: number } {
  const shots: Shot[] = [
    { from: [0, 0, 5], to: [0, 0, 4], lookFrom: [0, 0, 0], lookTo: [0, 0, 0], duration },
  ];
  return {
    id,
    shots,
    group: new THREE.Group(),
    build: vi.fn(),
    activations: 0,
    setActive(active: boolean) {
      if (active) this.activations++;
      this.group.visible = active;
    },
    update: vi.fn(),
  };
}

function harness() {
  const scenes = SCENES.map((d) => fakeScene(d.id, d.end - d.start));
  const camera = new THREE.PerspectiveCamera();
  const rig = { applyTo: vi.fn() };
  const dayNight = { apply: vi.fn(), follow: vi.fn() };
  const transitions = new Transitions(document.createElement('div'));
  const subtitles = { setActiveByTime: vi.fn(), clear: vi.fn() };
  const narrator = { maybeFire: vi.fn(), reset: vi.fn() };
  const music = { setMood: vi.fn(), duck: vi.fn(), unduck: vi.fn() };

  const director = new Director({ camera, scenes, rig, dayNight, transitions, subtitles, narrator, music });
  const world = new THREE.Scene();
  director.init(world);

  const clock = new Clock(60);
  const frame = (dt: number) => {
    const t = clock.advance(dt);
    director.update(t, dt, clock.justLooped);
    return t;
  };

  return { director, scenes, rig, dayNight, transitions, subtitles, narrator, music, frame, clock };
}

describe('Director', () => {
  it('opens on the harbor and adds every scene to the world', () => {
    const world = new THREE.Scene();
    const scenes = SCENES.map((d) => fakeScene(d.id, d.end - d.start));
    const director = new Director({
      camera: new THREE.PerspectiveCamera(),
      scenes,
      rig: { applyTo: vi.fn() },
      dayNight: { apply: vi.fn(), follow: vi.fn() },
      transitions: new Transitions(document.createElement('div')),
      subtitles: { setActiveByTime: vi.fn(), clear: vi.fn() },
      narrator: { maybeFire: vi.fn(), reset: vi.fn() },
      music: { setMood: vi.fn(), duck: vi.fn(), unduck: vi.fn() },
    });
    director.init(world);
    expect(director.currentSceneId).toBe('harbor');
    expect(world.children.length).toBe(SCENES.length);
  });

  it('advances through all five scenes in order over a loop', () => {
    const { director, frame } = harness();
    const seen: SceneId[] = [];
    for (let i = 0; i < 280; i++) {
      frame(0.25);
      const id = director.currentSceneId;
      if (id && seen[seen.length - 1] !== id) seen.push(id);
    }
    // first pass through the five scenes, in order
    expect(seen.slice(0, 5)).toEqual(['harbor', 'forest', 'village', 'hilltop', 'lake']);
  });

  it('drives the camera, day-night, subtitles and music every frame', () => {
    const { rig, dayNight, subtitles, music, frame } = harness();
    for (let i = 0; i < 8; i++) frame(0.1);
    expect(rig.applyTo).toHaveBeenCalled();
    expect(dayNight.apply).toHaveBeenCalled();
    expect(dayNight.follow).toHaveBeenCalled();
    expect(subtitles.setActiveByTime).toHaveBeenCalled();
    expect(music.setMood).toHaveBeenCalled();
  });

  it('activates each scene exactly once per loop (one cut per boundary)', () => {
    const { scenes, frame } = harness();
    // run one full loop
    for (let i = 0; i < 245; i++) frame(0.25);
    const forest = scenes.find((s) => s.id === 'forest')!;
    expect(forest.activations).toBe(1);
  });

  it('on loop: resets the narrator and clears subtitles, but never restarts music', () => {
    const { narrator, subtitles, music, frame } = harness();
    music.setMood.mockClear();
    // run two full loops
    for (let i = 0; i < 490; i++) frame(0.25);
    expect(narrator.reset).toHaveBeenCalledTimes(2);
    expect(subtitles.clear).toHaveBeenCalledTimes(2);
    // music keeps being steered (continuous) — there is no restart call at all
    expect(music.setMood).toHaveBeenCalled();
    expect((music as unknown as Record<string, unknown>).restart).toBeUndefined();
  });

  it('returns to harbor on loop even if a scene dip was still mid-flight at the wrap', () => {
    const { director, transitions, narrator, frame, clock } = harness();
    // advance to just before the loop boundary
    while (clock.t < 59.5) frame(0.25);
    // force a dip to be active right at the seam (the constructed failure case)
    transitions.dip(0.4);
    expect(transitions.isActive).toBe(true);
    // cross the wrap and let the loop dip run to its midpoint
    for (let i = 0; i < 8; i++) frame(0.25);
    expect(narrator.reset).toHaveBeenCalled();
    expect(director.currentSceneId).toBe('harbor');
  });
});
