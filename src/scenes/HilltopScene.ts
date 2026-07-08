import * as THREE from 'three';
import { Scene } from './Scene';
import type { Shot } from '../core/CameraRig';
import { Eases } from '../core/CameraRig';
import { makeGround, makeRoundTree, makeHouse, makeWindmill, flatStandard } from '../world/primitives';
import { Clouds, Fireflies } from '../world/effects';
import { Birds } from '../world/Birds';
import { lampIntensity, COLORS } from '../config/palette';
import { Character } from '../world/Character';

/** Scene 4 — the hilltop at golden hour. They rest; the island is revealed below. */
export class HilltopScene extends Scene {
  readonly id = 'hilltop' as const;
  readonly shots: Shot[] = [
    {
      from: [0, 1.8, 9],
      to: [0.5, 2.6, 12],
      lookFrom: [0, 1.7, -1],
      lookTo: [0, 1.6, -4],
      duration: 6,
      ease: Eases.inOutSine,
    },
    {
      // pull back and rise to reveal the whole island
      from: [0.5, 2.6, 12],
      to: [2.5, 7.5, 19],
      lookFrom: [0, 1.6, -4],
      lookTo: [0, 0.2, -7],
      duration: 6,
      ease: Eases.inOutCubic,
    },
  ];

  private windmillBlades!: THREE.Object3D;
  private clouds!: Clouds;
  private birds!: Birds;
  private fireflies!: Fireflies;
  private mira!: Character;
  private otto!: Character;

  protected onBuild(): void {
    // The crest: a broad low mound at the origin.
    const crest = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 12), flatStandard(COLORS.grass));
    crest.scale.set(1, 0.28, 1);
    crest.position.y = -0.6;
    crest.receiveShadow = true;
    this.group.add(crest);

    // The island spreading out below and behind.
    const island = makeGround(46, 0x6f9a52);
    island.position.y = -1.4;
    this.group.add(island);

    // A turning windmill beside the crest.
    const windmill = makeWindmill();
    windmill.group.position.set(3.6, 0.3, -1.5);
    this.windmillBlades = windmill.blades;
    this.group.add(windmill.group);

    // Tufts of grass / small trees on the crest.
    for (let i = 0; i < 7; i++) {
      const tree = makeRoundTree({ height: 1.0 + Math.random() * 0.6, foliage: 0x5f9a4a });
      const a = Math.random() * Math.PI * 2;
      const r = 2 + Math.random() * 3.5;
      tree.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r - 1);
      tree.scale.setScalar(0.7);
      this.group.add(tree);
    }

    // The distant island: tiny trees, a few far cottages, a glimpse of water.
    for (let i = 0; i < 16; i++) {
      const tree = makeRoundTree({ foliage: 0x4f8442 });
      tree.position.set((Math.random() - 0.5) * 40, -1.3, -10 - Math.random() * 22);
      tree.scale.setScalar(0.4 + Math.random() * 0.2);
      this.group.add(tree);
    }
    for (let i = 0; i < 4; i++) {
      const h = makeHouse({ width: 1.6, depth: 1.4, height: 1.2, windows: 1 });
      h.position.set(-14 + i * 9 + Math.random() * 3, -1.35, -14 - Math.random() * 8);
      h.scale.setScalar(0.55);
      this.group.add(h);
    }
    const farWater = new THREE.Mesh(new THREE.CircleGeometry(7, 24), flatStandard(0x5a93a8, { roughness: 0.4 }));
    farWater.rotation.x = -Math.PI / 2;
    farWater.position.set(11, -1.38, -20);
    this.group.add(farWater);

    this.clouds = new Clouds({ count: 8, area: 90, height: 20, speed: 0.5 });
    this.group.add(this.clouds.group);

    this.birds = new Birds({ count: 5, center: new THREE.Vector3(-6, 12, -16), radius: 10, height: 11, color: 0x4a4036 });
    this.group.add(this.birds.group);

    this.fireflies = new Fireflies(18, 12, 1.2);
    this.fireflies.group.position.set(0, 0.8, 0);
    this.group.add(this.fireflies.group);

    // The pair, resting at the crest, looking out over the island.
    const pair = this.makePair();
    this.mira = pair.mira;
    this.otto = pair.otto;
    this.mira.placeAt([0.6, 1.15, 0.2], Math.PI);
    this.otto.placeAt([-0.9, 1.1, 0.5], Math.PI * 0.92);
  }

  update(localTime: number, dayNight: number): void {
    // Gentle idle — they are resting, shifting weight, not walking.
    this.mira.update(localTime, 0.18);
    this.otto.update(localTime, 0.14);

    // Drive blade rotation from scene time, not per-frame increment, so the
    // windmill turns at a constant speed regardless of frame rate.
    this.windmillBlades.rotation.z = localTime * 0.5;
    this.clouds.update(localTime);
    this.birds.update(localTime);
    this.fireflies.update(localTime, dayNight);
    this.applySway(localTime, 0.05);
    this.applyGlow(lampIntensity(dayNight));
  }
}
