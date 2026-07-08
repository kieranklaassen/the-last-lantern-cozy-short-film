import * as THREE from 'three';
import { flatStandard } from './primitives';

/** Wing flap angle — bounded, periodic. Pure. */
export function flapAngle(time: number, phase: number, rate = 6): number {
  return Math.sin(time * rate + phase) * 0.6;
}

interface Bird {
  pivot: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  phase: number;
  speed: number;
  radius: number;
  height: number;
  center: THREE.Vector3;
}

export interface BirdsOpts {
  count?: number;
  center?: THREE.Vector3;
  radius?: number;
  height?: number;
  color?: THREE.ColorRepresentation;
}

/**
 * A small flock of low-poly birds that wheel on lazy circles and flap as they
 * go. Each bird is two triangular wings on a tiny body — enough to read as a
 * gull against the sky.
 */
export class Birds {
  readonly group = new THREE.Group();
  private readonly birds: Bird[] = [];

  constructor(opts: BirdsOpts = {}) {
    const count = opts.count ?? 6;
    const center = opts.center ?? new THREE.Vector3(0, 14, -10);
    const radius = opts.radius ?? 12;
    const height = opts.height ?? 14;
    const color = opts.color ?? 0x2e3640;
    const wingGeo = wingGeometry();
    const bodyGeo = new THREE.ConeGeometry(0.12, 0.7, 4);
    const mat = flatStandard(color, { roughness: 0.7 });

    for (let i = 0; i < count; i++) {
      const pivot = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, mat);
      body.rotation.x = Math.PI / 2;
      pivot.add(body);

      const wingL = new THREE.Mesh(wingGeo, mat);
      const wingR = new THREE.Mesh(wingGeo, mat);
      wingR.scale.x = -1;
      pivot.add(wingL, wingR);

      this.birds.push({
        pivot,
        wingL,
        wingR,
        phase: (i / count) * Math.PI * 2,
        speed: 0.18 + Math.random() * 0.06,
        radius: radius + (Math.random() - 0.5) * 4,
        height: height + (Math.random() - 0.5) * 3,
        center: center.clone(),
      });
      this.group.add(pivot);
    }
  }

  update(time: number): void {
    for (const b of this.birds) {
      const a = time * b.speed + b.phase;
      const x = b.center.x + Math.cos(a) * b.radius;
      const z = b.center.z + Math.sin(a) * b.radius;
      const y = b.height + Math.sin(time * 0.8 + b.phase) * 0.6;
      b.pivot.position.set(x, y, z);
      // face along the tangent of the circle
      b.pivot.rotation.y = -a + Math.PI / 2;
      const flap = flapAngle(time, b.phase);
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }
  }
}

function wingGeometry(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  // a thin triangle from the body out to the wingtip
  const verts = new Float32Array([0, 0, 0, 0.9, 0, -0.25, 0.9, 0, 0.25]);
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}
