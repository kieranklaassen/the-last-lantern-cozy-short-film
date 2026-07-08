import * as THREE from 'three';
import { clamp01, lerp } from '../config/palette';

export type Vec3 = readonly [number, number, number];

/** Easing curves — all start and end softly so camera moves never snap. */
export const Eases = {
  linear: (t: number) => t,
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
} as const;

export type EaseFn = (t: number) => number;

/**
 * A single camera move: glide the eye from `from`→`to` while the look-at target
 * glides `lookFrom`→`lookTo`, over `duration` seconds, eased. Optionally pull
 * focus by animating the field of view.
 */
export interface Shot {
  from: Vec3;
  to: Vec3;
  lookFrom: Vec3;
  lookTo: Vec3;
  duration: number;
  ease?: EaseFn;
  fovFrom?: number;
  fovTo?: number;
}

export interface CameraPose {
  pos: Vec3;
  look: Vec3;
  fov?: number;
}

function lerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * Drives the camera along a scene's list of shots. The camera is the
 * storyteller — there are no user controls. `pose()` is pure (returns plain
 * arrays) so the cinematography math is unit-testable; `applyTo()` writes the
 * result onto a real three.js camera.
 */
export class CameraRig {
  private readonly lookTarget = new THREE.Vector3();

  /** The eye/target pose at a given time within the shot sequence. Pure. */
  pose(shots: readonly Shot[], localTime: number): CameraPose {
    if (shots.length === 0) {
      return { pos: [0, 0, 0], look: [0, 0, 0] };
    }

    // Clamp before the first shot.
    if (localTime <= 0) {
      const s = shots[0];
      return { pos: s.from, look: s.lookFrom, fov: s.fovFrom };
    }

    let acc = 0;
    for (const s of shots) {
      if (localTime < acc + s.duration) {
        const u = clamp01((localTime - acc) / s.duration);
        const e = (s.ease ?? Eases.inOutSine)(u);
        return {
          pos: lerpVec(s.from, s.to, e),
          look: lerpVec(s.lookFrom, s.lookTo, e),
          fov: s.fovFrom != null && s.fovTo != null ? lerp(s.fovFrom, s.fovTo, e) : undefined,
        };
      }
      acc += s.duration;
    }

    // Clamp after the last shot.
    const last = shots[shots.length - 1];
    return { pos: last.to, look: last.lookTo, fov: last.fovTo };
  }

  /** Apply the computed pose to a real camera. */
  applyTo(camera: THREE.PerspectiveCamera, shots: readonly Shot[], localTime: number): void {
    const p = this.pose(shots, localTime);
    camera.position.set(p.pos[0], p.pos[1], p.pos[2]);
    this.lookTarget.set(p.look[0], p.look[1], p.look[2]);
    camera.lookAt(this.lookTarget);
    if (p.fov != null && camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
  }

  /** Total runtime of a shot sequence. */
  static totalDuration(shots: readonly Shot[]): number {
    return shots.reduce((sum, s) => sum + s.duration, 0);
  }
}
