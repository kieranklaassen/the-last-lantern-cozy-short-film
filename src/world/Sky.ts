import * as THREE from 'three';
import type { RGB } from '../config/palette';

const SKY_RADIUS = 300;

/**
 * The sky dome (a procedural vertical gradient — no texture), plus the sun, the
 * moon, and a field of stars. `DayNight` drives the colours and the sun/moon
 * positions; the stars fade in at night. All geometry, no assets.
 */
export class Sky {
  readonly group = new THREE.Group();
  private readonly domeMat: THREE.ShaderMaterial;
  readonly sun: THREE.Mesh;
  readonly moon: THREE.Mesh;
  private readonly stars: THREE.Points;
  private readonly starMat: THREE.PointsMaterial;

  private readonly topColor = new THREE.Color();
  private readonly horizonColor = new THREE.Color();
  private readonly sunColor = new THREE.Color();

  constructor() {
    this.domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x4a86c0) },
        horizonColor: { value: new THREE.Color(0xfde0b0) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vDir;
        void main() {
          float h = clamp(pow(max(vDir.y, 0.0), 0.45), 0.0, 1.0);
          gl_FragColor = vec4(mix(horizonColor, topColor, h), 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 32, 16), this.domeMat);
    dome.renderOrder = -10;
    this.group.add(dome);

    // Sun: a bright disc with a soft halo.
    this.sun = new THREE.Mesh(
      new THREE.SphereGeometry(9, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff2cc, fog: false }),
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(16, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.22, fog: false, side: THREE.BackSide }),
    );
    this.sun.add(halo);
    this.group.add(this.sun);

    // Moon: a pale disc, faded in at night.
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(7, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xeaf0ff, transparent: true, opacity: 0, fog: false }),
    );
    this.moon.position.set(-60, 120, -140);
    this.group.add(this.moon);

    // Stars: random points high on the dome, invisible by day.
    const count = 380;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = SKY_RADIUS * 0.92;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.8); // upper part of the dome
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)); // keep above horizon
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xfff6e0,
      size: 1.6,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.group.add(this.stars);
  }

  setColors(top: RGB, horizon: RGB): void {
    this.topColor.setRGB(top[0], top[1], top[2]);
    this.horizonColor.setRGB(horizon[0], horizon[1], horizon[2]);
    (this.domeMat.uniforms.topColor.value as THREE.Color).copy(this.topColor);
    (this.domeMat.uniforms.horizonColor.value as THREE.Color).copy(this.horizonColor);
  }

  setSun(position: THREE.Vector3, color: RGB): void {
    this.sun.position.copy(position);
    this.sunColor.setRGB(color[0], color[1], color[2]);
    (this.sun.material as THREE.MeshBasicMaterial).color.copy(this.sunColor);
  }

  setStarOpacity(o: number): void {
    this.starMat.opacity = o;
    (this.moon.material as THREE.MeshBasicMaterial).opacity = o;
  }

  /** Keep the dome centered on the camera so it never clips. */
  follow(position: THREE.Vector3): void {
    this.group.position.set(position.x, 0, position.z);
  }
}
