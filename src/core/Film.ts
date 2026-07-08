import * as THREE from 'three';
import { Clock } from './Clock';

export type FilmUpdate = (t: number, dt: number, justLooped: boolean) => void;

/**
 * Owns the renderer, the root scene graph, the single camera, and the RAF loop.
 * Each frame it advances the master clock and hands the loop-time to whatever
 * updater is wired in (the Director), then renders. It deliberately knows
 * nothing about scenes, audio, or story — that wiring lives in main.ts.
 */
export class Film {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly clock = new Clock();

  /** Called every frame with the current loop-time. Set by the composition root. */
  onUpdate: FilmUpdate | null = null;
  /** When false, loop-time holds while dt still drives transitions. Set by the composition root. */
  shouldAdvanceClock: (() => boolean) | null = null;

  private lastTime = 0;
  private running = false;
  private wasRunningBeforeLoss = false;
  /** Cap per-frame delta so a backgrounded tab can't fast-forward the film. */
  private readonly maxDelta = 0.1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.scene = new THREE.Scene();
    // Stylized fog gives depth and softly hides the edges of each diorama.
    this.scene.fog = new THREE.Fog(0xcfe2ef, 22, 95);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    this.camera.position.set(0, 4, 12);

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibility);
    canvas.addEventListener('webglcontextlost', this.handleContextLost as EventListener);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.renderer.setAnimationLoop(this.tick);
  }

  stop(): void {
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  /** Reset playback to the very start of the loop (used when (re)starting). */
  rewind(): void {
    this.clock.reset();
    this.lastTime = performance.now();
  }

  private tick = (): void => {
    const now = performance.now();
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (dt > this.maxDelta) dt = this.maxDelta;

    let justLooped = false;
    if (this.shouldAdvanceClock?.() ?? true) {
      this.clock.advance(dt);
      justLooped = this.clock.justLooped;
    } else {
      this.clock.justLooped = false;
    }
    const t = this.clock.t;
    this.onUpdate?.(t, dt, justLooped);
    this.renderer.render(this.scene, this.camera);
  };

  private handleVisibility = (): void => {
    // Avoid a giant delta on the first frame back from a hidden tab.
    if (!document.hidden) this.lastTime = performance.now();
  };

  private handleContextLost = (e: Event): void => {
    // Let the browser try to restore the context (e.g. GPU reset, mobile memory
    // pressure) instead of giving up on it.
    e.preventDefault();
    this.wasRunningBeforeLoss = this.running;
    this.stop();
  };

  private handleContextRestored = (): void => {
    this.lastTime = performance.now();
    if (this.wasRunningBeforeLoss) this.start();
  };

  private handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
  };

  dispose(): void {
    this.stop();
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost as EventListener);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.dispose();
  }
}
