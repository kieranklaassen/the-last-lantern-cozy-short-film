import * as THREE from 'three';
import { sampleGradient, starOpacity, clamp01 } from '../config/palette';
import { Sky } from '../world/Sky';

const DEG = Math.PI / 180;

/**
 * Sun elevation angle (radians) for a given darkness value. Monotonically
 * decreasing — high in the morning, dipping below the horizon at night — so the
 * day visibly "breathes out". Pure + testable.
 */
export function sunElevation(dayNight: number): number {
  return (58 - 76 * clamp01(dayNight)) * DEG; // 58° → -18°
}

/** Sun azimuth (radians): drifts east→west across the day. Pure. */
export function sunAzimuth(dayNight: number): number {
  return (-55 + 110 * clamp01(dayNight)) * DEG;
}

/** Sun position on a sphere of the given radius. Pure. */
export function sunPosition(dayNight: number, radius = 200): THREE.Vector3 {
  return setSunInto(new THREE.Vector3(), dayNight, radius);
}

/** Write the sun position into an existing vector (no allocation). Returns it. */
export function setSunInto(out: THREE.Vector3, dayNight: number, radius = 200): THREE.Vector3 {
  const el = sunElevation(dayNight);
  const az = sunAzimuth(dayNight);
  return out.set(
    radius * Math.cos(el) * Math.sin(az),
    radius * Math.sin(el),
    radius * Math.cos(el) * Math.cos(az),
  );
}

/**
 * Owns the world lighting (hemisphere fill, soft ambient, a warm directional key
 * that casts the shadows) and the Sky. `apply(dayNight)` lerps every value from
 * the palette gradient and swings the sun — a single call moves the whole world
 * through time. Because it is a pure function of `dayNight`, the loop resets it
 * for free.
 */
export class DayNight {
  readonly hemi: THREE.HemisphereLight;
  readonly ambient: THREE.AmbientLight;
  readonly key: THREE.DirectionalLight;
  readonly sky = new Sky();

  private readonly tmpColor = new THREE.Color();
  private readonly tmpSunDome = new THREE.Vector3();
  private readonly tmpSunLight = new THREE.Vector3();

  constructor() {
    this.hemi = new THREE.HemisphereLight(0xbfd4ff, 0x70583c, 0.6);

    this.ambient = new THREE.AmbientLight(0xffffff, 0.4);

    this.key = new THREE.DirectionalLight(0xffffff, 1.1);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    const cam = this.key.shadow.camera;
    cam.near = 10;
    cam.far = 420;
    cam.left = -46;
    cam.right = 46;
    cam.top = 46;
    cam.bottom = -46;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.6;
    this.key.shadow.radius = 3;
  }

  addTo(scene: THREE.Scene): void {
    scene.add(this.hemi, this.ambient, this.key, this.key.target, this.sky.group);
  }

  /** Move the whole world to a moment of the day. */
  apply(dayNight: number, fog: THREE.Fog | THREE.FogExp2 | null = null): void {
    const look = sampleGradient(dayNight);

    this.sky.setColors(look.skyTop, look.skyHorizon);

    setSunInto(this.tmpSunDome, dayNight, 250);
    this.sky.setSun(this.tmpSunDome, look.sun);

    // Directional key light follows the sun's direction.
    setSunInto(this.tmpSunLight, dayNight, 130);
    this.key.position.copy(this.tmpSunLight);
    this.key.target.position.set(0, 0, 0);
    this.tmpColor.setRGB(look.key[0], look.key[1], look.key[2]);
    this.key.color.copy(this.tmpColor);
    this.key.intensity = look.keyIntensity;

    this.ambient.intensity = look.ambientIntensity;

    this.tmpColor.setRGB(look.skyTop[0], look.skyTop[1], look.skyTop[2]);
    this.hemi.color.copy(this.tmpColor);
    this.hemi.intensity = look.hemiIntensity;

    if (fog) {
      fog.color.setRGB(look.fog[0], look.fog[1], look.fog[2]);
    }

    this.sky.setStarOpacity(starOpacity(dayNight));
  }

  /** Keep the sky centered on the camera. */
  follow(cameraPos: THREE.Vector3): void {
    this.sky.follow(cameraPos);
  }
}
