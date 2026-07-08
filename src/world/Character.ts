import * as THREE from 'three';
import { flatStandard, boxGeo } from './primitives';
import { COLORS } from '../config/palette';
import type { Vec3 } from '../core/CameraRig';

const MAX_LEG = 0.6; // radians
const MAX_ARM = 0.5;

// --- Pure walk-cycle + path math (unit-tested) ----------------------------

/** Leg swing angle for a given gait phase. */
export function legAngle(phase: number): number {
  return Math.sin(phase) * MAX_LEG;
}

/** Arm swing — counter to the same-side leg (natural gait). */
export function armAngle(phase: number): number {
  return -Math.sin(phase) * MAX_ARM;
}

/** Vertical bob; rises twice per stride (once per footfall). Always ≥ 0. */
export function bob(phase: number, amp = 0.09): number {
  return Math.abs(Math.sin(phase)) * amp;
}

function pathLength(points: readonly Vec3[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += dist(points[i - 1], points[i]);
  }
  return len;
}

function dist(a: Vec3, b: Vec3): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** Point at normalized arc-length `u` (0..1) along a polyline. Pure. */
export function pointOnPath(points: readonly Vec3[], u: number): Vec3 {
  if (points.length === 0) return [0, 0, 0];
  if (points.length === 1) return points[0];
  const clamped = u <= 0 ? 0 : u >= 1 ? 1 : u;
  const total = pathLength(points);
  if (total === 0) return points[0];

  let target = clamped * total;
  for (let i = 1; i < points.length; i++) {
    const seg = dist(points[i - 1], points[i]);
    if (target <= seg || i === points.length - 1) {
      const f = seg === 0 ? 0 : target / seg;
      return [
        points[i - 1][0] + (points[i][0] - points[i - 1][0]) * f,
        points[i - 1][1] + (points[i][1] - points[i - 1][1]) * f,
        points[i - 1][2] + (points[i][2] - points[i - 1][2]) * f,
      ];
    }
    target -= seg;
  }
  return points[points.length - 1];
}

/** Y-rotation (radians) so a +Z-facing model looks along its direction of travel. */
export function headingOnPath(points: readonly Vec3[], u: number): number {
  if (points.length < 2) return 0;
  const a = pointOnPath(points, Math.max(0, u - 0.02));
  const b = pointOnPath(points, Math.min(1, u + 0.02));
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  if (dx === 0 && dz === 0) return 0;
  return Math.atan2(dx, dz);
}

// --- The articulated character --------------------------------------------

export interface CharacterOpts {
  scale?: number;
  tunic?: THREE.ColorRepresentation;
  skin?: THREE.ColorRepresentation;
  hat?: THREE.ColorRepresentation | null;
  stick?: boolean;
}

/**
 * A low-poly person assembled from boxes, with a believable walk cycle: legs
 * swing in antiphase, arms counter the legs, the body bobs, and the torso leans
 * slightly into the walk. Driven along a path with `placeOnPath`, the
 * combination of an in-place cycle and real translation reads as walking — not
 * sliding.
 */
export class Character {
  readonly group = new THREE.Group();
  private readonly bobGroup = new THREE.Group();
  private readonly torso: THREE.Group;
  private readonly legL: THREE.Group;
  private readonly legR: THREE.Group;
  private readonly armL: THREE.Group;
  private readonly armR: THREE.Group;
  private readonly baseY: number;

  constructor(opts: CharacterOpts = {}) {
    const s = opts.scale ?? 1;
    const tunic = opts.tunic ?? COLORS.miraTunic;
    const skin = opts.skin ?? COLORS.miraSkin;
    const limbMat = flatStandard(0x49566b); // trousers / sleeves
    const tunicMat = flatStandard(tunic);
    const skinMat = flatStandard(skin);

    this.baseY = 0.55 * s;
    const hipY = 0.55 * s;

    // Torso + head
    this.torso = new THREE.Group();
    const chest = new THREE.Mesh(boxGeo(0.5 * s, 0.6 * s, 0.3 * s), tunicMat);
    chest.position.y = 0.3 * s;
    chest.castShadow = true;
    this.torso.add(chest);
    const head = new THREE.Mesh(boxGeo(0.32 * s, 0.32 * s, 0.32 * s), skinMat);
    head.position.y = 0.78 * s;
    head.castShadow = true;
    this.torso.add(head);
    if (opts.hat) {
      const hat = new THREE.Mesh(boxGeo(0.4 * s, 0.14 * s, 0.4 * s), flatStandard(opts.hat));
      hat.position.y = 0.96 * s;
      this.torso.add(hat);
    }

    // Arms (pivot at shoulder)
    this.armL = this.makeLimb(0.13 * s, 0.55 * s, limbMat);
    this.armL.position.set(-0.32 * s, 0.56 * s, 0);
    this.armR = this.makeLimb(0.13 * s, 0.55 * s, limbMat);
    this.armR.position.set(0.32 * s, 0.56 * s, 0);
    if (opts.stick) {
      const stick = new THREE.Mesh(boxGeo(0.04 * s, 0.9 * s, 0.04 * s), flatStandard(0x6b4a2f));
      stick.position.y = -0.35 * s;
      this.armR.add(stick);
    }
    this.torso.add(this.armL, this.armR);

    // Legs (pivot at hip)
    this.legL = this.makeLimb(0.17 * s, 0.55 * s, limbMat);
    this.legL.position.set(-0.14 * s, 0, 0);
    this.legR = this.makeLimb(0.17 * s, 0.55 * s, limbMat);
    this.legR.position.set(0.14 * s, 0, 0);

    this.bobGroup.add(this.torso, this.legL, this.legR);
    this.bobGroup.position.y = hipY;
    this.group.add(this.bobGroup);
  }

  private makeLimb(w: number, len: number, material: THREE.Material): THREE.Group {
    const pivot = new THREE.Group();
    const limb = new THREE.Mesh(boxGeo(w, len, w * 1.1), material);
    limb.position.y = -len / 2;
    limb.castShadow = true;
    pivot.add(limb);
    return pivot;
  }

  /** Animate the walk cycle. `elapsed` seconds, `speed` scales cadence. */
  update(elapsed: number, speed = 1): void {
    const phase = elapsed * 5.0 * speed; // ~0.8 strides/sec
    this.legL.rotation.x = legAngle(phase);
    this.legR.rotation.x = legAngle(phase + Math.PI);
    this.armL.rotation.x = armAngle(phase);
    this.armR.rotation.x = armAngle(phase + Math.PI);
    this.bobGroup.position.y = this.baseY + bob(phase);
    this.torso.rotation.x = 0.06 + Math.sin(phase * 2) * 0.015; // gentle lean
  }

  /** Position + face the character along a path at arc-length `u`. */
  placeOnPath(points: readonly Vec3[], u: number): void {
    const p = pointOnPath(points, u);
    this.group.position.set(p[0], p[1], p[2]);
    this.group.rotation.y = headingOnPath(points, u);
  }

  /** Place the character at a fixed spot, facing `heading` radians. */
  placeAt(position: Vec3, heading = 0): void {
    this.group.position.set(position[0], position[1], position[2]);
    this.group.rotation.y = heading;
  }
}
