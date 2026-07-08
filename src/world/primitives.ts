import * as THREE from 'three';
import { COLORS } from '../config/palette';

/**
 * Reusable low-poly, flat-shaded builders. Charm from simple shapes, not detail.
 * Geometry is cached and shared across instances to keep the poly/draw budget
 * low; "glow" materials (windows, lanterns) are tagged so the day-night system
 * can switch them on as darkness falls.
 */

// ---------------------------------------------------------------------------
// Materials + geometry cache
// ---------------------------------------------------------------------------

export function flatStandard(
  color: THREE.ColorRepresentation,
  opts: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: 0.95,
    metalness: 0,
    ...opts,
  });
}

/** An emissive material that starts dark and is lit by `setGlow`. */
export function glowMaterial(color: THREE.ColorRepresentation): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: 0,
    roughness: 0.5,
    flatShading: true,
  });
  m.userData.isGlow = true;
  return m;
}

/** Ramp every tagged glow material under `root` to a given intensity. */
export function setGlow(root: THREE.Object3D, intensity: number): void {
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (m.userData?.isGlow) (m as THREE.MeshStandardMaterial).emissiveIntensity = intensity;
    }
  });
}

/** Collect all tagged glow materials under `root` (for staggered control). */
export function collectGlow(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const out: THREE.MeshStandardMaterial[] = [];
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (mat && !Array.isArray(mat) && mat.userData?.isGlow) {
      out.push(mat as THREE.MeshStandardMaterial);
    }
  });
  return out;
}

/** Collect all wind-sway-tagged objects under `root` (collect once, drive each frame). */
export function collectSway(root: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.userData.sway !== undefined) out.push(o);
  });
  return out;
}

/** Apply wind sway to a pre-collected list of nodes (no per-frame traversal). */
export function swayNodes(nodes: readonly THREE.Object3D[], time: number, amount = 0.06): void {
  for (const o of nodes) {
    const phase = o.userData.sway as number;
    const base = (o.userData.swayBase as number) ?? 0;
    o.rotation.z = base + Math.sin(time * 1.3 + phase) * amount;
  }
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

export function boxGeo(w: number, h: number, d: number): THREE.BufferGeometry {
  return cached(`box:${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
}
function cylGeo(rt: number, rb: number, h: number, seg = 7): THREE.BufferGeometry {
  return cached(`cyl:${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
}
function coneGeo(r: number, h: number, seg = 6): THREE.BufferGeometry {
  return cached(`cone:${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg));
}
function icoGeo(r: number, detail = 0): THREE.BufferGeometry {
  return cached(`ico:${r},${detail}`, () => new THREE.IcosahedronGeometry(r, detail));
}

// ---------------------------------------------------------------------------
// Shared materials (cached so draw state stays low)
// ---------------------------------------------------------------------------
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(key: string, color: THREE.ColorRepresentation, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  let m = matCache.get(key);
  if (!m) {
    m = flatStandard(color, opts);
    matCache.set(key, m);
  }
  return m;
}

// ---------------------------------------------------------------------------
// Vegetation
// ---------------------------------------------------------------------------

function markSway(obj: THREE.Object3D, phase: number): void {
  obj.userData.sway = phase;
  obj.userData.swayBase = obj.rotation.z;
}

/** A rounded broadleaf tree: trunk + 1-3 blobs of foliage. Child[0] is trunk. */
export function makeRoundTree(opts: { foliage?: THREE.ColorRepresentation; height?: number } = {}): THREE.Group {
  const g = new THREE.Group();
  const h = opts.height ?? 2.2;
  const trunk = new THREE.Mesh(cylGeo(0.16, 0.22, h), mat('trunk', COLORS.trunk));
  trunk.position.y = h / 2;
  trunk.castShadow = true;
  g.add(trunk);

  const crown = new THREE.Group();
  crown.position.y = h;
  const foliageColor = opts.foliage ?? COLORS.foliage;
  const blobs = [
    { r: 1.0, x: 0, y: 0.5, z: 0 },
    { r: 0.7, x: 0.6, y: 0.2, z: 0.2 },
    { r: 0.7, x: -0.5, y: 0.3, z: -0.3 },
  ];
  for (const b of blobs) {
    const leaf = new THREE.Mesh(icoGeo(b.r, 0), flatStandard(foliageColor));
    leaf.position.set(b.x, b.y, b.z);
    leaf.castShadow = true;
    crown.add(leaf);
  }
  markSway(crown, Math.random() * Math.PI * 2);
  g.add(crown);
  return g;
}

/** A conifer: trunk + stacked cones. Child[0] is trunk. */
export function makePineTree(opts: { height?: number; tint?: THREE.ColorRepresentation } = {}): THREE.Group {
  const g = new THREE.Group();
  const h = opts.height ?? 1.0;
  const trunk = new THREE.Mesh(cylGeo(0.12, 0.16, h), mat('trunk', COLORS.trunk));
  trunk.position.y = h / 2;
  trunk.castShadow = true;
  g.add(trunk);

  const crown = new THREE.Group();
  crown.position.y = h;
  const tint = opts.tint ?? COLORS.pine;
  const tiers = [
    { r: 1.05, hh: 1.5, y: 0.0 },
    { r: 0.85, hh: 1.4, y: 1.0 },
    { r: 0.6, hh: 1.3, y: 1.9 },
  ];
  for (const t of tiers) {
    const cone = new THREE.Mesh(coneGeo(t.r, t.hh), flatStandard(tint));
    cone.position.y = t.y + t.hh / 2;
    cone.castShadow = true;
    crown.add(cone);
  }
  markSway(crown, Math.random() * Math.PI * 2);
  g.add(crown);
  return g;
}

export function makeBush(color: THREE.ColorRepresentation = COLORS.grass): THREE.Mesh {
  const bush = new THREE.Mesh(icoGeo(0.5, 0), flatStandard(color));
  bush.scale.y = 0.7;
  bush.castShadow = true;
  return bush;
}

/**
 * Gently rock everything tagged with `markSway` under `root`, like wind. Bounded
 * to ±amount; no per-frame allocation.
 */
export function swayVegetation(root: THREE.Object3D, time: number, amount = 0.06): void {
  root.traverse((o) => {
    if (o.userData.sway === undefined) return;
    const phase = o.userData.sway as number;
    const base = (o.userData.swayBase as number) ?? 0;
    o.rotation.z = base + Math.sin(time * 1.3 + phase) * amount;
  });
}

// ---------------------------------------------------------------------------
// Buildings
// ---------------------------------------------------------------------------

export interface HouseOpts {
  width?: number;
  depth?: number;
  height?: number;
  wall?: THREE.ColorRepresentation;
  roof?: THREE.ColorRepresentation;
  windows?: number;
}

/** A cottage: walls + pyramid roof + door + glowing windows. */
export function makeHouse(opts: HouseOpts = {}): THREE.Group {
  const g = new THREE.Group();
  const w = opts.width ?? 2.4;
  const d = opts.depth ?? 2.0;
  const h = opts.height ?? 1.8;
  const wall = opts.wall ?? COLORS.wallWarm;
  const roof = opts.roof ?? COLORS.roofWarm;

  const body = new THREE.Mesh(boxGeo(w, h, d), flatStandard(wall));
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roofMesh = new THREE.Mesh(coneGeo(w * 0.82, h * 0.8, 4), flatStandard(roof));
  roofMesh.position.y = h + h * 0.4;
  roofMesh.rotation.y = Math.PI / 4;
  roofMesh.castShadow = true;
  g.add(roofMesh);

  const door = new THREE.Mesh(boxGeo(0.45, 0.8, 0.08), mat('door', 0x5a3b25));
  door.position.set(0, 0.4, d / 2 + 0.01);
  g.add(door);

  const count = opts.windows ?? 2;
  for (let i = 0; i < count; i++) {
    const win = new THREE.Mesh(boxGeo(0.4, 0.4, 0.06), glowMaterial(COLORS.windowGlow));
    const offset = count === 1 ? 0 : (i - (count - 1) / 2) * 0.8;
    win.position.set(offset, h * 0.55, d / 2 + 0.02);
    g.add(win);
  }
  return g;
}

/** A little market stall: four posts + a striped canopy. */
export function makeStall(canopy: THREE.ColorRepresentation = 0xd9694f): THREE.Group {
  const g = new THREE.Group();
  const postMat = mat('stallpost', 0x6b4a2f);
  for (const [x, z] of [
    [-0.7, -0.5],
    [0.7, -0.5],
    [-0.7, 0.5],
    [0.7, 0.5],
  ]) {
    const post = new THREE.Mesh(cylGeo(0.05, 0.05, 1.1), postMat);
    post.position.set(x, 0.55, z);
    g.add(post);
  }
  const top = new THREE.Mesh(boxGeo(1.7, 0.12, 1.3), flatStandard(canopy));
  top.position.y = 1.15;
  top.castShadow = true;
  g.add(top);
  const table = new THREE.Mesh(boxGeo(1.6, 0.1, 1.1), mat('stalltable', 0x8a5a3a));
  table.position.y = 0.7;
  g.add(table);
  return g;
}

/** A rowboat: hull + thwart + a little mast. */
export function makeBoat(hull: THREE.ColorRepresentation = COLORS.boatHull): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(cylGeo(0.55, 0.32, 1.9, 6), flatStandard(hull));
  body.rotation.z = Math.PI / 2;
  body.scale.set(1, 1.7, 1);
  body.position.y = 0.2;
  body.castShadow = true;
  g.add(body);
  const inner = new THREE.Mesh(cylGeo(0.42, 0.22, 1.7, 6), mat('boatinner', 0xead9b0));
  inner.rotation.z = Math.PI / 2;
  inner.scale.set(1, 1.7, 1);
  inner.position.y = 0.32;
  g.add(inner);
  const mast = new THREE.Mesh(cylGeo(0.04, 0.04, 1.4), mat('mast', 0x6b4a2f));
  mast.position.y = 0.9;
  g.add(mast);
  return g;
}

export function makeRock(scale = 1): THREE.Mesh {
  const rock = new THREE.Mesh(icoGeo(0.6, 0), flatStandard(COLORS.rock, { roughness: 1 }));
  rock.scale.set(scale, scale * 0.7, scale);
  rock.rotation.set(Math.random(), Math.random(), Math.random());
  rock.castShadow = true;
  rock.receiveShadow = true;
  return rock;
}

/** A lantern on a post; the flame is a glow material. */
export function makeLantern(): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(cylGeo(0.05, 0.06, 1.6), mat('lanternpost', 0x3a3a3a));
  post.position.y = 0.8;
  g.add(post);
  const cage = new THREE.Mesh(boxGeo(0.28, 0.34, 0.28), glowMaterial(COLORS.lanternGlow));
  cage.position.y = 1.7;
  g.add(cage);
  const cap = new THREE.Mesh(coneGeo(0.22, 0.18, 4), mat('lanterncap', 0x2a2a2a));
  cap.position.y = 1.95;
  cap.rotation.y = Math.PI / 4;
  g.add(cap);
  return g;
}

/** A windmill: tapered tower + a hub with four blades (returned for spinning). */
export function makeWindmill(): { group: THREE.Group; blades: THREE.Group } {
  const g = new THREE.Group();
  const tower = new THREE.Mesh(cylGeo(0.7, 1.1, 3.4, 8), flatStandard(COLORS.windmill));
  tower.position.y = 1.7;
  tower.castShadow = true;
  g.add(tower);
  const roof = new THREE.Mesh(coneGeo(0.95, 0.9, 8), flatStandard(COLORS.roofCool));
  roof.position.y = 3.7;
  g.add(roof);

  const blades = new THREE.Group();
  blades.position.set(0, 3.0, 1.1);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(boxGeo(0.22, 1.7, 0.06), mat('blade', 0xf2ead0));
    blade.position.y = 0.9;
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    arm.add(blade);
    blades.add(arm);
  }
  const hub = new THREE.Mesh(icoGeo(0.18, 0), mat('hub', 0x6b4a2f));
  blades.add(hub);
  g.add(blades);
  return { group: g, blades };
}

/** A simple ground disc/plane in a flat colour. */
export function makeGround(size: number, color: THREE.ColorRepresentation): THREE.Mesh {
  const ground = new THREE.Mesh(
    cached(`ground:${size}`, () => new THREE.CircleGeometry(size, 48)),
    flatStandard(color, { roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}
