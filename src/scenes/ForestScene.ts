import * as THREE from 'three';
import { Scene } from './Scene';
import type { Shot, Vec3 } from '../core/CameraRig';
import { Eases } from '../core/CameraRig';
import { makeGround, makePineTree, makeBush, makeRock, flatStandard, boxGeo } from '../world/primitives';
import { Butterflies, FallingLeaves } from '../world/effects';
import { lampIntensity, lerp, clamp01, COLORS } from '../config/palette';
import { Character } from '../world/Character';

/** Scene 2 — the forest path. They walk the trail carrying the lantern; leaves fall. */
export class ForestScene extends Scene {
  readonly id = 'forest' as const;
  readonly shots: Shot[] = [
    {
      from: [0.6, 1.2, -7],
      to: [0.7, 1.7, -1.2],
      lookFrom: [0.2, 1.5, 2],
      lookTo: [0.4, 1.2, 6],
      duration: 6.5,
      ease: Eases.inOutSine,
    },
    {
      // push in + tilt down toward the feather beat
      from: [0.7, 1.7, -1.2],
      to: [1.4, 1.1, 1.6],
      lookFrom: [0.4, 1.2, 6],
      lookTo: [0.9, 0.8, 3.8],
      duration: 5.5,
      ease: Eases.inOutCubic,
    },
  ];

  private butterflies!: Butterflies;
  private leaves!: FallingLeaves;
  private feather!: THREE.Group;
  private mira!: Character;
  private otto!: Character;
  private readonly miraPath: Vec3[] = [
    [0.5, 0, -2],
    [0.6, 0, 8],
  ];
  private readonly ottoPath: Vec3[] = [
    [-0.6, 0, -2.6],
    [-0.5, 0, 7],
  ];

  protected onBuild(): void {
    this.group.add(makeGround(40, 0x4f7a3f));

    // The trail.
    const trail = new THREE.Mesh(boxGeo(2.2, 0.04, 18), flatStandard(0x8a6b45, { roughness: 1 }));
    trail.position.set(0, 0.02, 3);
    trail.receiveShadow = true;
    this.group.add(trail);

    // Pines lining both sides, a clear corridor down the middle.
    for (let i = 0; i < 26; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (2.0 + Math.random() * 6.5);
      const z = -9 + Math.random() * 20;
      const pine = makePineTree({ height: 0.8 + Math.random() * 1.2, tint: i % 3 === 0 ? 0x35603e : COLORS.pine });
      pine.position.set(x, 0, z);
      pine.rotation.y = Math.random() * Math.PI;
      this.group.add(pine);
    }
    for (let i = 0; i < 10; i++) {
      const bush = makeBush(0x4d7a3a);
      bush.position.set((Math.random() - 0.5) * 14, 0.3, -8 + Math.random() * 18);
      this.group.add(bush);
    }
    for (let i = 0; i < 4; i++) {
      const rock = makeRock(0.5);
      rock.position.set((Math.random() - 0.5) * 10, 0, -6 + Math.random() * 14);
      this.group.add(rock);
    }

    this.butterflies = new Butterflies(6, 12, 0xf2a65a);
    this.butterflies.group.position.z = 3;
    this.group.add(this.butterflies.group);

    this.leaves = new FallingLeaves(20, 18, 8);
    this.leaves.group.position.z = 3;
    this.group.add(this.leaves.group);

    // The feather: a small pale blade that drifts down to the trail.
    this.feather = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5, 5), flatStandard(0xf3efe6, { side: THREE.DoubleSide }));
    blade.rotation.z = Math.PI * 0.9;
    this.feather.add(blade);
    this.feather.position.set(0.95, 2.4, 3.8);
    this.group.add(this.feather);

    const pair = this.makePair();
    this.mira = pair.mira;
    this.otto = pair.otto;
  }

  update(localTime: number, dayNight: number): void {
    const t = Math.min(localTime / 12, 1);
    this.mira.placeOnPath(this.miraPath, t);
    this.otto.placeOnPath(this.ottoPath, Math.max(0, (localTime - 0.4) / 12));
    this.mira.update(localTime, 1);
    this.otto.update(localTime, 0.9);

    this.applySway(localTime, 0.05);
    this.butterflies.update(localTime);
    this.leaves.update(localTime);

    // Feather drifts down between t≈3.5 and t≈7.5, swaying, then rests.
    const fall = clamp01((localTime - 3.5) / 4);
    this.feather.position.y = lerp(2.4, 0.85, fall);
    this.feather.position.x = 0.95 + Math.sin(localTime * 1.6) * 0.25 * (1 - fall);
    this.feather.rotation.z = Math.sin(localTime * 2) * 0.6;

    this.applyGlow(lampIntensity(dayNight));
  }
}
