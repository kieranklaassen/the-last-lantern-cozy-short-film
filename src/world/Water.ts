import * as THREE from 'three';
import { flatStandard } from './primitives';

/**
 * Surface height of the water at (x, z) and time t. A sum of two travelling
 * sine waves sharing one angular frequency, so it is periodic in time with
 * period 2π — bounded, continuous, and loop-safe. Pure.
 */
export function waterHeight(x: number, z: number, time: number, amp = 0.12): number {
  return (
    Math.sin(x * 0.6 + time) * amp +
    Math.sin(z * 0.5 + time) * amp * 0.7
  );
}

export interface WaterOpts {
  size?: number;
  segments?: number;
  color?: THREE.ColorRepresentation;
}

/**
 * A gently lapping low-poly water plane. Vertices ride `waterHeight`, giving the
 * surface a soft, living wobble. The material is lit by the scene, so it
 * naturally darkens from day to night without special handling.
 */
export class Water {
  readonly mesh: THREE.Mesh;
  /** The (flat-shaded) surface material, exposed so callers can tint/fade it. */
  readonly mat: THREE.MeshStandardMaterial;
  private readonly geo: THREE.PlaneGeometry;
  private readonly base: Float32Array;
  private readonly amp: number;

  constructor(opts: WaterOpts = {}) {
    const size = opts.size ?? 60;
    const seg = opts.segments ?? 24;
    this.amp = 0.12;
    this.geo = new THREE.PlaneGeometry(size, size, seg, seg);
    this.geo.rotateX(-Math.PI / 2);
    this.base = Float32Array.from(this.geo.attributes.position.array);

    this.mat = flatStandard(opts.color ?? 0x4a86a8, {
      roughness: 0.35,
      metalness: 0.15,
      transparent: true,
      opacity: 0.92,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.receiveShadow = true;
  }

  update(time: number): void {
    const pos = this.geo.attributes.position;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const x = this.base[i];
      const z = this.base[i + 2];
      arr[i + 1] = waterHeight(x, z, time, this.amp);
    }
    pos.needsUpdate = true;
    // No computeVertexNormals: the material is flat-shaded, so the GPU derives
    // face normals from position derivatives and per-vertex normals are unused.
  }
}
