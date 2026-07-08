import * as THREE from 'three';
import { Scene } from './Scene';
import type { Shot, Vec3 } from '../core/CameraRig';
import { Eases } from '../core/CameraRig';
import { makeGround, makeHouse, makeStall, makeLantern, flatStandard, boxGeo } from '../world/primitives';
import { Smoke } from '../world/effects';
import { lampIntensity, COLORS } from '../config/palette';
import { Character } from '../world/Character';

/** Scene 3 — the village square in the afternoon. They cross through the bustle. */
export class VillageScene extends Scene {
  readonly id = 'village' as const;
  readonly shots: Shot[] = [
    {
      from: [-6, 6, 11],
      to: [-2, 3.6, 9],
      lookFrom: [0, 1.6, -2],
      lookTo: [-1, 1.2, 0],
      duration: 6,
      ease: Eases.inOutSine,
    },
    {
      from: [-2, 3.3, 9],
      to: [4.5, 2.8, 8.5],
      lookFrom: [-1.5, 1.2, 0],
      lookTo: [5.5, 1.1, 0.2],
      duration: 6,
      ease: Eases.inOutSine,
    },
  ];

  private smoke!: Smoke;
  private mira!: Character;
  private otto!: Character;
  private villagers: { ch: Character; path: Vec3[]; speed: number; offset: number }[] = [];

  private readonly miraPath: Vec3[] = [
    [-7, 0, 0],
    [7, 0, 0],
  ];
  private readonly ottoPath: Vec3[] = [
    [-7.8, 0, 0.5],
    [6.2, 0, 0.5],
  ];

  protected onBuild(): void {
    this.group.add(makeGround(40, 0xb9b0a0));

    // A ring of cottages around the back and sides of the square.
    const houses: Array<[number, number, number, number, number]> = [
      // x, z, rotY, wall, roof
      [-8, -7, 0.3, COLORS.wallWarm, COLORS.roofWarm],
      [-3, -8.5, 0.1, 0xe0c9a0, COLORS.roofCool],
      [3, -8.5, -0.1, 0xd8d0bf, COLORS.roofWarm],
      [8, -7, -0.3, COLORS.wallWarm, 0x8a5a3f],
      [-10, 0, 0.7, 0xe6d2a8, COLORS.roofCool],
      [10, 0.5, -0.7, 0xddd3bf, COLORS.roofWarm],
    ];
    for (const [x, z, rotY, wall, roof] of houses) {
      const h = makeHouse({ width: 2.6, depth: 2.4, height: 2.0, wall, roof, windows: 2 });
      h.position.set(x, 0, z);
      h.rotation.y = rotY;
      this.group.add(h);
    }

    // The bell tower at the back of the square.
    this.group.add(this.makeBellTower(0, -10));

    // Market stalls.
    const stallColors = [0xd9694f, 0x4f7a8a, 0xd9a441];
    for (let i = 0; i < 3; i++) {
      const stall = makeStall(stallColors[i]);
      stall.position.set(-4 + i * 4, 0, -3.5);
      stall.rotation.y = (Math.random() - 0.5) * 0.4;
      this.group.add(stall);
    }

    // Lanterns frame the square (they will glow as it darkens).
    for (const x of [-6, 6]) {
      const lantern = makeLantern();
      lantern.position.set(x, 0, 2.5);
      this.group.add(lantern);
    }

    this.smoke = new Smoke(new THREE.Vector3(-8, 3.4, -7), 6, 4.5, 1);
    this.group.add(this.smoke.group);

    // The pair crossing the square.
    const pair = this.makePair();
    this.mira = pair.mira;
    this.otto = pair.otto;

    // A few villagers crossing nearer the camera for parallax and life.
    const villagerDefs: Array<{ tunic: number; path: Vec3[]; speed: number; offset: number }> = [
      { tunic: COLORS.villagerA, path: [[8, 0, 3], [-8, 0, 3]], speed: 1, offset: 0 },
      { tunic: COLORS.villagerB, path: [[-9, 0, 4.2], [9, 0, 4.2]], speed: 0.85, offset: 0.3 },
      { tunic: 0x8a6fb0, path: [[7, 0, 5.4], [-9, 0, 5.4]], speed: 0.95, offset: 0.6 },
    ];
    for (const def of villagerDefs) {
      const ch = new Character({ scale: 0.95 + Math.random() * 0.2, tunic: def.tunic, skin: 0xe6bd92 });
      this.group.add(ch.group);
      this.villagers.push({ ch, path: def.path, speed: def.speed, offset: def.offset });
    }
  }

  private makeBellTower(x: number, z: number): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(boxGeo(1.8, 4.6, 1.8), flatStandard(0xe6d8bc));
    body.position.y = 2.3;
    body.castShadow = true;
    g.add(body);
    const belfry = new THREE.Mesh(boxGeo(1.5, 1.0, 1.5), flatStandard(0xcdbfa0));
    belfry.position.y = 5.0;
    g.add(belfry);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.4, 4), flatStandard(COLORS.roofCool));
    roof.position.y = 6.1;
    roof.rotation.y = Math.PI / 4;
    g.add(roof);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.4, 6), flatStandard(0x8a6a3a));
    bell.position.y = 4.9;
    g.add(bell);
    g.position.set(x, 0, z);
    return g;
  }

  update(localTime: number, dayNight: number): void {
    const t = Math.min(localTime / 12, 1);
    this.mira.placeOnPath(this.miraPath, t);
    this.otto.placeOnPath(this.ottoPath, Math.max(0, (localTime - 0.5) / 12));
    this.mira.update(localTime, 1);
    this.otto.update(localTime, 0.9);

    for (const v of this.villagers) {
      const u = Math.min((localTime * v.speed) / 12 + v.offset, 1);
      v.ch.placeOnPath(v.path, u);
      v.ch.update(localTime, v.speed);
    }

    this.smoke.update(localTime);
    this.applyGlow(lampIntensity(dayNight));
  }
}
