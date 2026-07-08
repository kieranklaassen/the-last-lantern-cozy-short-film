import * as THREE from 'three';
import { flatStandard } from './primitives';
import { nightCreatureIntensity } from '../config/palette';

// ---------------------------------------------------------------------------
// Pure helpers (unit-tested)
// ---------------------------------------------------------------------------

/** Drifting cloud x-position that wraps across [min,max]. Pure. */
export function cloudX(time: number, baseX: number, speed: number, min: number, max: number): number {
  const span = max - min;
  const raw = baseX + time * speed - min;
  return min + ((raw % span) + span) % span;
}

export interface PuffState {
  y: number;
  scale: number;
  opacity: number;
}

/** A chimney-smoke puff's state at a given age within its lifetime. Pure. */
export function smokePuff(age: number, lifetime: number, riseHeight = 3.2): PuffState {
  const p = lifetime <= 0 ? 0 : Math.min(Math.max(age / lifetime, 0), 1);
  return {
    y: p * riseHeight,
    scale: 0.3 + p * 1.3,
    opacity: Math.sin(Math.PI * p) * 0.5,
  };
}

// ---------------------------------------------------------------------------
// Clouds
// ---------------------------------------------------------------------------

export interface CloudsOpts {
  count?: number;
  area?: number;
  height?: number;
  speed?: number;
}

export class Clouds {
  readonly group = new THREE.Group();
  private readonly clouds: { mesh: THREE.Group; baseX: number; speed: number; z: number; y: number }[] = [];
  private readonly min: number;
  private readonly max: number;

  constructor(opts: CloudsOpts = {}) {
    const count = opts.count ?? 7;
    const area = opts.area ?? 80;
    const height = opts.height ?? 26;
    this.min = -area / 2;
    this.max = area / 2;
    const mat = flatStandard(0xfdfdff, { roughness: 1, transparent: true, opacity: 0.92 });

    for (let i = 0; i < count; i++) {
      const cloud = new THREE.Group();
      const lobes = 2 + Math.floor(Math.random() * 3);
      for (let j = 0; j < lobes; j++) {
        const r = 1.6 + Math.random() * 1.6;
        const lobe = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat);
        lobe.position.set((j - lobes / 2) * 1.7, Math.random() * 0.6, Math.random() * 1.2);
        lobe.scale.y = 0.6;
        cloud.add(lobe);
      }
      const z = -10 - Math.random() * 50;
      const y = height + (Math.random() - 0.5) * 8;
      cloud.position.set(0, y, z);
      this.clouds.push({ mesh: cloud, baseX: Math.random() * (this.max - this.min), speed: (opts.speed ?? 0.4) * (0.6 + Math.random() * 0.8), z, y });
      this.group.add(cloud);
    }
  }

  update(time: number): void {
    for (const c of this.clouds) {
      c.mesh.position.x = cloudX(time, c.baseX, c.speed, this.min, this.max);
    }
  }
}

// ---------------------------------------------------------------------------
// Chimney smoke
// ---------------------------------------------------------------------------

export class Smoke {
  readonly group = new THREE.Group();
  private readonly puffs: THREE.Mesh[] = [];
  private readonly offsets: number[] = [];
  private readonly lifetime: number;
  private readonly rate: number;

  constructor(position: THREE.Vector3, count = 6, lifetime = 4, rate = 1) {
    this.lifetime = lifetime;
    this.rate = rate;
    this.group.position.copy(position);
    const geo = new THREE.IcosahedronGeometry(0.35, 0);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xd8d8d8,
        transparent: true,
        opacity: 0,
        flatShading: true,
        roughness: 1,
      });
      const puff = new THREE.Mesh(geo, mat);
      this.puffs.push(puff);
      this.offsets.push((i / count) * lifetime);
      this.group.add(puff);
    }
  }

  update(time: number): void {
    for (let i = 0; i < this.puffs.length; i++) {
      const age = (time * this.rate + this.offsets[i]) % this.lifetime;
      const s = smokePuff(age, this.lifetime);
      const puff = this.puffs[i];
      puff.position.set(Math.sin(age * 1.5 + i) * 0.3, s.y, Math.cos(age + i) * 0.2);
      puff.scale.setScalar(s.scale);
      (puff.material as THREE.MeshStandardMaterial).opacity = s.opacity;
    }
  }
}

// ---------------------------------------------------------------------------
// Fireflies (night only)
// ---------------------------------------------------------------------------

export class Fireflies {
  readonly group = new THREE.Group();
  private readonly flies: { mesh: THREE.Mesh; bx: number; by: number; bz: number; phase: number }[] = [];
  private readonly mat: THREE.MeshBasicMaterial;

  constructor(count = 18, area = 16, baseHeight = 1.2) {
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xfff3a0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const geo = new THREE.SphereGeometry(0.07, 6, 6);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, this.mat);
      const bx = (Math.random() - 0.5) * area;
      const by = baseHeight + Math.random() * 2.2;
      const bz = (Math.random() - 0.5) * area;
      mesh.position.set(bx, by, bz);
      this.flies.push({ mesh, bx, by, bz, phase: Math.random() * Math.PI * 2 });
      this.group.add(mesh);
    }
  }

  update(time: number, dayNight: number): void {
    const presence = nightCreatureIntensity(dayNight);
    this.group.visible = presence > 0.01;
    for (const f of this.flies) {
      f.mesh.position.set(
        f.bx + Math.sin(time * 0.6 + f.phase) * 0.7,
        f.by + Math.sin(time * 0.9 + f.phase * 1.7) * 0.5,
        f.bz + Math.cos(time * 0.5 + f.phase) * 0.7,
      );
    }
    // twinkle on top of the night presence
    this.mat.opacity = presence * (0.55 + 0.45 * Math.sin(time * 3));
  }
}

// ---------------------------------------------------------------------------
// Butterflies (day)
// ---------------------------------------------------------------------------

export class Butterflies {
  readonly group = new THREE.Group();
  private readonly flutters: { pivot: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; phase: number; cx: number; cz: number; rx: number; rz: number; speed: number; y: number }[] = [];

  constructor(count = 6, area = 14, color: THREE.ColorRepresentation = 0xf2a65a) {
    const wingGeo = new THREE.CircleGeometry(0.16, 5);
    const mat = flatStandard(color, { side: THREE.DoubleSide, roughness: 0.6 });
    for (let i = 0; i < count; i++) {
      const pivot = new THREE.Group();
      const wingL = new THREE.Mesh(wingGeo, mat);
      const wingR = new THREE.Mesh(wingGeo, mat);
      wingL.position.x = -0.08;
      wingR.position.x = 0.08;
      pivot.add(wingL, wingR);
      this.flutters.push({
        pivot,
        wingL,
        wingR,
        phase: Math.random() * Math.PI * 2,
        cx: (Math.random() - 0.5) * area,
        cz: (Math.random() - 0.5) * area,
        rx: 2 + Math.random() * 3,
        rz: 2 + Math.random() * 3,
        speed: 0.5 + Math.random() * 0.5,
        y: 0.8 + Math.random() * 1.4,
      });
      this.group.add(pivot);
    }
  }

  update(time: number): void {
    for (const b of this.flutters) {
      const a = time * b.speed + b.phase;
      b.pivot.position.set(
        b.cx + Math.cos(a) * b.rx,
        b.y + Math.sin(a * 2.3) * 0.4,
        b.cz + Math.sin(a * 0.8) * b.rz,
      );
      b.pivot.rotation.y = -a;
      const flap = Math.sin(time * 12 + b.phase) * 1.1;
      b.wingL.rotation.y = flap;
      b.wingR.rotation.y = -flap;
    }
  }
}

// ---------------------------------------------------------------------------
// Falling leaves (optional weather-ish accent)
// ---------------------------------------------------------------------------

export class FallingLeaves {
  readonly group = new THREE.Group();
  private readonly leaves: { mesh: THREE.Mesh; x: number; z: number; speed: number; phase: number; top: number }[] = [];

  constructor(count = 22, area = 22, top = 9, colors: THREE.ColorRepresentation[] = [0xc97b3a, 0xd9a441, 0x9bbf5a]) {
    const geo = new THREE.CircleGeometry(0.12, 4);
    // Share one material per colour (not one per leaf) to keep draw calls low.
    const mats = colors.map((c) => flatStandard(c, { side: THREE.DoubleSide }));
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mats[i % mats.length]);
      const x = (Math.random() - 0.5) * area;
      const z = (Math.random() - 0.5) * area;
      this.leaves.push({ mesh, x, z, speed: 0.6 + Math.random() * 0.8, phase: Math.random() * Math.PI * 2, top });
      this.group.add(mesh);
    }
  }

  update(time: number): void {
    for (const l of this.leaves) {
      const fall = (time * l.speed + l.phase) % l.top;
      const y = l.top - fall;
      l.mesh.position.set(l.x + Math.sin(time + l.phase) * 0.8, y, l.z + Math.cos(time * 0.7 + l.phase) * 0.8);
      l.mesh.rotation.set(time * 2 + l.phase, time * 1.5 + l.phase, 0);
    }
  }
}
