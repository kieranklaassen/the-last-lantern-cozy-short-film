import * as THREE from 'three';
import {
  SCENES,
  SCENE_FADE,
  LOOP_FADE,
  sceneAt,
  dayNightAt,
  activeNarration,
  type SceneId,
  type SceneDef,
} from '../config/timeline';
import type { Shot } from './CameraRig';

// --- Injected collaborators (structural interfaces; real classes fit them) ---

export interface SceneController {
  readonly id: SceneId;
  readonly shots: Shot[];
  readonly group: THREE.Object3D;
  build(): void;
  setActive(active: boolean): void;
  update(localTime: number, dayNight: number): void;
}

export interface CameraLike {
  applyTo(camera: THREE.PerspectiveCamera, shots: readonly Shot[], localTime: number): void;
}
export interface DayNightLike {
  apply(dayNight: number, fog: THREE.Fog | THREE.FogExp2 | null): void;
  follow(cameraPos: THREE.Vector3): void;
}
export interface TransitionsLike {
  dip(duration: number, onMidpoint?: () => void): void;
  update(dt: number): void;
  clear(): void;
  readonly isActive: boolean;
}
export interface SubtitlesLike {
  setActiveByTime(t: number): void;
  clear(): void;
}
export interface NarratorLike {
  maybeFire(t: number): void;
  reset(): void;
}
export interface MusicLike {
  setMood(id: SceneId, dayNight: number): void;
  duck(): void;
  unduck(): void;
}

export interface DirectorDeps {
  camera: THREE.PerspectiveCamera;
  scenes: SceneController[];
  rig: CameraLike;
  dayNight: DayNightLike;
  transitions: TransitionsLike;
  subtitles: SubtitlesLike;
  narrator: NarratorLike;
  music: MusicLike;
  fog?: THREE.Fog | THREE.FogExp2 | null;
}

/**
 * The conductor. The single reader of the clock: every frame it derives the
 * active scene, drives the camera with that scene's shots, moves the world
 * through the day, fires narration, updates subtitles, and steers the music —
 * all as functions of loop-time. Scene changes (and the loop boundary) are
 * hidden under a dip-to-black; on loop it clears the narration latches and
 * subtitles but never restarts the music.
 */
export class Director {
  private readonly d: DirectorDeps;
  private renderedId: SceneId | null = null;
  /** While true, hold the last pre-wrap frame so the loop reset happens under black. */
  private loopFreeze = false;
  private readonly defs: Map<SceneId, SceneDef>;
  private narrationDucked = false;

  constructor(deps: DirectorDeps) {
    this.d = deps;
    this.defs = new Map(SCENES.map((s) => [s.id, s]));
  }

  /** The scene currently on screen (after any in-flight dip has swapped). */
  get currentSceneId(): SceneId | null {
    return this.renderedId;
  }

  /** True while the loop-boundary dip holds the last pre-wrap frame under black. */
  get isLoopFrozen(): boolean {
    return this.loopFreeze;
  }

  /** Build every scene, add it to the world, and show the opening scene. */
  init(world: THREE.Scene): void {
    for (const s of this.d.scenes) {
      s.build();
      world.add(s.group);
    }
    // Show scene one immediately (the title-screen fade covers the very start).
    this.swapTo(sceneAt(0).id);
  }

  update(t: number, dt: number, justLooped: boolean): void {
    this.d.transitions.update(dt);

    if (justLooped) {
      // Reset under a longer dip. Freeze the world on its last pre-wrap frame
      // and do the night->morning reset + scene swap under full black at the dip
      // midpoint, so the loop seam never shows a lighting or pose pop. Clearing
      // any stale dip first guarantees the loop fade always runs (even if a cut
      // were somehow still animating at the boundary).
      this.d.narrator.reset();
      this.d.subtitles.clear();
      this.syncNarrationDuck(t);
      this.loopFreeze = true;
      this.d.transitions.clear();
      this.d.transitions.dip(LOOP_FADE, () => {
        // Restore morning lighting + harbor under full black so the seam never
        // flashes night→day or the previous scene's last pose.
        this.swapTo(sceneAt(0).id);
        this.d.dayNight.apply(0, this.d.fog ?? null);
        this.d.music.setMood(sceneAt(0).id, 0);
        this.loopFreeze = false;
      });
      return;
    }

    if (this.loopFreeze) return; // hold the last frame while the loop dip fades

    const target = sceneAt(t);
    const dn = dayNightAt(t);

    if (target.id !== this.renderedId) {
      this.requestSwap(target, SCENE_FADE);
    }

    const rendered = this.renderedScene();
    const def = this.defOf(this.renderedId);
    const localTime = def ? Math.max(0, t - def.start) : 0;

    if (rendered) {
      this.d.rig.applyTo(this.d.camera, rendered.shots, localTime);
      rendered.update(localTime, dn);
      this.d.music.setMood(rendered.id, dn);
    }

    this.d.dayNight.apply(dn, this.d.fog ?? null);
    this.d.dayNight.follow(this.d.camera.position);

    this.d.subtitles.setActiveByTime(t);
    this.syncNarrationDuck(t);
    this.d.narrator.maybeFire(t);
  }

  /** Duck the music bus during authored narration cue windows (timeline-driven). */
  private syncNarrationDuck(t: number): void {
    const ducked = activeNarration(t) !== null;
    if (ducked === this.narrationDucked) return;
    this.narrationDucked = ducked;
    if (ducked) this.d.music.duck();
    else this.d.music.unduck();
  }

  // --- scene swap machinery (the cut happens under full black) --------------

  private requestSwap(target: SceneDef, fade: number): void {
    if (this.renderedId === null) {
      this.swapTo(target.id);
      return;
    }
    if (target.id === this.renderedId) return;
    if (this.d.transitions.isActive) return; // one dip per boundary
    this.d.transitions.dip(fade, () => this.swapTo(target.id));
  }

  private swapTo(id: SceneId): void {
    if (this.renderedId === id) return;
    const current = this.sceneById(this.renderedId);
    current?.setActive(false);
    const next = this.sceneById(id);
    next?.setActive(true);
    this.renderedId = id;
  }

  private renderedScene(): SceneController | undefined {
    return this.sceneById(this.renderedId);
  }

  private sceneById(id: SceneId | null): SceneController | undefined {
    if (!id) return undefined;
    return this.d.scenes.find((s) => s.id === id);
  }

  private defOf(id: SceneId | null): SceneDef | undefined {
    if (!id) return undefined;
    return this.defs.get(id);
  }
}
