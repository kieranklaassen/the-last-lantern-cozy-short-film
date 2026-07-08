import * as THREE from 'three';
import { Scene } from './Scene';
import type { Shot } from '../core/CameraRig';
import { Eases } from '../core/CameraRig';
import type { Vec3 } from '../core/CameraRig';
import { makeGround, makeHouse, makeBoat, makeRock, flatStandard, boxGeo } from '../world/primitives';
import { Water } from '../world/Water';
import { Birds } from '../world/Birds';
import { Smoke } from '../world/effects';
import { lampIntensity, COLORS } from '../config/palette';
import { Character } from '../world/Character';

/** Scene 1 — the fishing harbor at morning. Mira & Otto set out along the quay. */
export class HarborScene extends Scene {
  readonly id = 'harbor' as const;
  readonly shots: Shot[] = [
    {
      from: [-3, 5.5, 15],
      to: [0.5, 4, 11],
      lookFrom: [0, 2.5, -8],
      lookTo: [-1.5, 1.4, 0.5],
      duration: 5,
      ease: Eases.inOutSine,
    },
    {
      from: [1, 3.2, 10.5],
      to: [5.5, 2.8, 9],
      lookFrom: [-1, 1.3, 0.6],
      lookTo: [6.5, 1.1, 0.8],
      duration: 7,
      ease: Eases.inOutSine,
    },
  ];

  private water!: Water;
  private birds!: Birds;
  private smoke!: Smoke;
  private mira!: Character;
  private otto!: Character;
  private readonly miraPath: Vec3[] = [
    [-7, 0, 0.6],
    [7, 0, 0.6],
  ];
  private readonly ottoPath: Vec3[] = [
    [-7.8, 0, 1.2],
    [6.2, 0, 1.2],
  ];

  protected onBuild(): void {
    this.group.add(makeGround(40, COLORS.sand));

    // The sea behind the quay.
    this.water = new Water({ size: 130, segments: 28, color: COLORS.water });
    this.water.mesh.position.set(0, -0.08, -30);
    this.group.add(this.water.mesh);

    // A low stone quay edge.
    const quay = new THREE.Mesh(boxGeo(34, 0.5, 1.2), flatStandard(0x9a8f7a));
    quay.position.set(0, 0.0, -0.6);
    quay.receiveShadow = true;
    this.group.add(quay);

    // Mooring posts.
    for (let x = -12; x <= 12; x += 4) {
      const post = new THREE.Mesh(boxGeo(0.18, 0.7, 0.18), flatStandard(0x6b4a2f));
      post.position.set(x, 0.35, -1.1);
      this.group.add(post);
    }

    // Boats bobbing on the water.
    const b1 = makeBoat(COLORS.boatHull);
    b1.position.set(-4, -0.05, -4);
    b1.rotation.y = 0.5;
    const b2 = makeBoat(COLORS.boatHull2);
    b2.position.set(3.5, -0.05, -6);
    b2.rotation.y = -0.4;
    const b3 = makeBoat(0xcf9b4a);
    b3.position.set(-8, -0.05, -7.5);
    b3.rotation.y = 0.9;
    this.group.add(b1, b2, b3);

    // Harbor huts on the land side; one smokes.
    const hut = makeHouse({ width: 2.6, depth: 2.2, height: 1.8, wall: 0xe2c79b, roof: COLORS.boatHull });
    hut.position.set(-7, 0, 5.5);
    hut.rotation.y = 0.3;
    const hut2 = makeHouse({ width: 2.2, depth: 2.0, height: 1.6, wall: 0xd9d2c0, roof: COLORS.roofCool, windows: 1 });
    hut2.position.set(6.5, 0, 6);
    hut2.rotation.y = -0.4;
    this.group.add(hut, hut2);

    this.smoke = new Smoke(new THREE.Vector3(-7, 3.0, 5.0), 6, 4.5, 1);
    this.group.add(this.smoke.group);

    for (let i = 0; i < 6; i++) {
      const rock = makeRock(0.5 + Math.random() * 0.6);
      rock.position.set(-16 + Math.random() * 32, 0, -1.5 - Math.random() * 2);
      this.group.add(rock);
    }

    // Gulls over the harbor mouth.
    this.birds = new Birds({ count: 7, center: new THREE.Vector3(-2, 13, -12), radius: 13, height: 13, color: 0x3a4048 });
    this.group.add(this.birds.group);

    const pair = this.makePair();
    this.mira = pair.mira;
    this.otto = pair.otto;
  }

  update(localTime: number, dayNight: number): void {
    const t = Math.min(localTime / 12, 1);
    this.mira.placeOnPath(this.miraPath, t);
    this.otto.placeOnPath(this.ottoPath, Math.max(0, (localTime - 0.5) / 12));
    this.mira.update(localTime, 1);
    this.otto.update(localTime, 0.9);

    this.water.update(localTime);
    this.birds.update(localTime);
    this.smoke.update(localTime);
    this.applyGlow(lampIntensity(dayNight));
  }
}
