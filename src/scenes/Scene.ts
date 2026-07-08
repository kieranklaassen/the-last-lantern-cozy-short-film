import * as THREE from 'three';
import type { Shot } from '../core/CameraRig';
import type { SceneId } from '../config/timeline';
import { Character } from '../world/Character';
import { COLORS } from '../config/palette';
import { collectGlow, collectSway, swayNodes } from '../world/primitives';

/**
 * Base class for the five locations. Each scene builds its diorama centered on
 * the world origin (only one is ever visible at a time, so they can share the
 * single sky, lighting rig, and shadow camera). `update` is a pure-ish function
 * of (localTime, dayNight): it animates walk cycles, wind, water, and lights so
 * the scene resets for free when the loop wraps.
 */
export abstract class Scene {
  readonly group = new THREE.Group();
  abstract readonly id: SceneId;
  /** Camera direction for this scene, authored as data. */
  abstract readonly shots: Shot[];

  private built = false;
  private glowMats: THREE.MeshStandardMaterial[] | null = null;
  private swayNodeList: THREE.Object3D[] | null = null;

  build(): void {
    if (this.built) return;
    this.built = true;
    this.group.visible = false;
    this.onBuild();
  }

  protected abstract onBuild(): void;

  abstract update(localTime: number, dayNight: number): void;

  setActive(active: boolean): void {
    this.group.visible = active;
  }

  /**
   * Ramp every window/lantern glow in this scene. Materials are collected once
   * (after build) and cached, so this is a flat array write rather than a full
   * scene-graph traversal each frame.
   */
  protected applyGlow(intensity: number): void {
    if (!this.glowMats) this.glowMats = collectGlow(this.group);
    for (const m of this.glowMats) m.emissiveIntensity = intensity;
  }

  /** Wind-sway this scene's vegetation from a pre-collected node list. */
  protected applySway(time: number, amount = 0.06): void {
    if (!this.swayNodeList) this.swayNodeList = collectSway(this.group);
    swayNodes(this.swayNodeList, time, amount);
  }

  /** Build Mira (small, coral) and Otto (taller, slate, hat + stick). */
  protected makePair(): { mira: Character; otto: Character } {
    const mira = new Character({ scale: 0.86, tunic: COLORS.miraTunic, skin: COLORS.miraSkin });
    const otto = new Character({
      scale: 1.14,
      tunic: COLORS.ottoCoat,
      skin: COLORS.ottoSkin,
      hat: 0x47392c,
      stick: true,
    });
    this.group.add(mira.group, otto.group);
    return { mira, otto };
  }
}
