import * as THREE from 'three';
import { Scene } from './Scene';
import type { Shot, Vec3 } from '../core/CameraRig';
import { Eases } from '../core/CameraRig';
import { makeGround, makeHouse, makeLantern, makeRoundTree, makeRock, collectGlow, glowMaterial } from '../world/primitives';
import { Water } from '../world/Water';
import { Fireflies } from '../world/effects';
import { smoothstep, COLORS } from '../config/palette';
import { Character } from '../world/Character';

/** Scene 5 — the lakeside beacon at night. Mira lights the lantern; windows glow. */
export class LakeScene extends Scene {
  readonly id = 'lake' as const;
  readonly shots: Shot[] = [
    {
      // dolly in across the lake toward the cottage
      from: [3.5, 2.6, 10],
      to: [1.4, 1.9, 5.5],
      lookFrom: [0, 1.5, -2],
      lookTo: [0, 1.2, -3.2],
      duration: 6.5,
      ease: Eases.inOutSine,
    },
    {
      // brief tilt up to the fireflies and the first stars
      from: [1.4, 1.9, 5.5],
      to: [1.0, 2.1, 4.6],
      lookFrom: [0, 1.2, -3.2],
      lookTo: [0.2, 3.4, -7],
      duration: 2.75,
      ease: Eases.inOutSine,
    },
    {
      // settle on the warm beacon glow as the lantern lights
      from: [1.0, 2.1, 4.6],
      to: [0.4, 1.35, 2.8],
      lookFrom: [0.2, 3.4, -7],
      lookTo: [0, 0.95, -3.2],
      duration: 2.75,
      ease: Eases.inOutCubic,
    },
  ];

  private water!: Water;
  private fireflies!: Fireflies;
  private mira!: Character;
  private otto!: Character;
  private windowMats: THREE.MeshStandardMaterial[] = [];
  private lanternMats: THREE.MeshStandardMaterial[] = [];
  private reflections: { mat: THREE.MeshStandardMaterial; sourceIndex: number }[] = [];

  private readonly miraPath: Vec3[] = [
    [3, 0, 7],
    [2.4, 0, 2.5],
    [0.7, 0, -1.4],
  ];
  private readonly ottoPath: Vec3[] = [
    [3.8, 0, 7.6],
    [3.0, 0, 3],
    [1.5, 0, -0.7],
  ];

  protected onBuild(): void {
    this.group.add(makeGround(40, 0x2c3a3a));

    // The lake in the foreground.
    this.water = new Water({ size: 26, segments: 24, color: COLORS.waterNight });
    this.water.mesh.position.set(-1, -0.05, 4);
    this.water.mat.opacity = 0.96;
    this.group.add(this.water.mesh);

    // Stone beacon pillar with a glowing crown (the lantern's destination).
    const beaconBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.7, 0.4, 6),
      new THREE.MeshStandardMaterial({ color: 0x6a6e72, flatShading: true }),
    );
    beaconBase.position.set(2.2, 0.2, -2.2);
    beaconBase.castShadow = true;
    this.group.add(beaconBase);
    const beaconShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.35, 2.4, 6),
      new THREE.MeshStandardMaterial({ color: 0x7a7e84, flatShading: true }),
    );
    beaconShaft.position.set(2.2, 1.4, -2.2);
    beaconShaft.castShadow = true;
    this.group.add(beaconShaft);
    const beaconGlow = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), glowMaterial(COLORS.lanternGlow));
    beaconGlow.position.set(2.2, 2.75, -2.2);
    this.group.add(beaconGlow);
    this.lanternMats.push(beaconGlow.material as THREE.MeshStandardMaterial);

    // The home cottage (3 windows) + a smaller neighbour (so windows light "one, then another").
    const cottage = makeHouse({ width: 3.0, depth: 2.6, height: 2.1, wall: 0xe6d2a8, roof: COLORS.roofWarm, windows: 3 });
    cottage.position.set(0, 0, -3.6);
    this.group.add(cottage);
    const neighbour = makeHouse({ width: 2.2, depth: 2.0, height: 1.7, wall: 0xd9cdb4, roof: COLORS.roofCool, windows: 2 });
    neighbour.position.set(-4.5, 0, -5);
    neighbour.rotation.y = 0.5;
    this.group.add(neighbour);

    // Gather window glows in lighting order (cottage first, then neighbour).
    this.windowMats = [...collectGlow(cottage), ...collectGlow(neighbour)];

    // Lantern-lit path to the door.
    for (const [x, z] of [
      [1.8, 1.5],
      [-1.6, 0.5],
      [1.2, -1.2],
    ] as const) {
      const lantern = makeLantern();
      lantern.position.set(x, 0, z);
      this.group.add(lantern);
      this.lanternMats.push(...collectGlow(lantern));
    }

    // Faint reflections of the windows on the lake.
    for (let i = 0; i < this.windowMats.length; i++) {
      const mat = glowMaterial(COLORS.windowGlow);
      mat.transparent = true;
      mat.opacity = 0.5;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 2.2), mat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(-0.8 + i * 0.7, 0.02, 1.5 + i * 0.3);
      this.group.add(strip);
      this.reflections.push({ mat, sourceIndex: i });
    }

    // A couple of trees and rocks framing the cottage.
    for (let i = 0; i < 5; i++) {
      const tree = makeRoundTree({ foliage: 0x335840, height: 1.6 + Math.random() });
      tree.position.set(-8 + Math.random() * 16, 0, -7 - Math.random() * 3);
      this.group.add(tree);
    }
    for (let i = 0; i < 4; i++) {
      const rock = makeRock(0.5);
      rock.position.set(-3 + Math.random() * 6, 0, 0.5 + Math.random() * 2);
      this.group.add(rock);
    }

    this.fireflies = new Fireflies(20, 14, 0.8);
    this.fireflies.group.position.set(0, 0, 1);
    this.group.add(this.fireflies.group);

    const pair = this.makePair();
    this.mira = pair.mira;
    this.otto = pair.otto;
  }

  update(localTime: number, dayNight: number): void {
    // Walk the curving shore to the door.
    const t = Math.min(localTime / 11, 1);
    this.mira.placeOnPath(this.miraPath, t);
    this.otto.placeOnPath(this.ottoPath, Math.max(0, (localTime - 0.4) / 11));
    this.mira.update(localTime, 1);
    this.otto.update(localTime, 0.9);

    // Windows light one by one as they arrive.
    for (let i = 0; i < this.windowMats.length; i++) {
      const at = 1.2 + i * 1.6;
      const lit = smoothstep(at, at + 1.0, localTime);
      this.windowMats[i].emissiveIntensity = lit * 1.25;
    }
    // Lanterns warm up together a touch earlier.
    const lant = smoothstep(2.0, 4.5, localTime);
    for (const m of this.lanternMats) m.emissiveIntensity = lant * 1.1;

    // Reflections track their source window, gently rippling.
    for (const r of this.reflections) {
      const src = this.windowMats[r.sourceIndex].emissiveIntensity;
      r.mat.emissiveIntensity = src * 0.6;
      r.mat.opacity = 0.25 + 0.2 * Math.abs(Math.sin(localTime * 1.5 + r.sourceIndex));
    }

    this.water.update(localTime);
    this.fireflies.update(localTime, Math.max(dayNight, 0.9));
    this.applySway(localTime, 0.04);
  }
}
