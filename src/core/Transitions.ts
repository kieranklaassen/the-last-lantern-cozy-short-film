import { clamp01, smoothstep } from '../config/palette';

/**
 * Opacity of the black overlay during a dip of total length `duration`, at
 * `elapsed` seconds in. Rises 0→1 over the first half, falls 1→0 over the
 * second — eased so the cut breathes. Zero outside the dip. Pure + testable.
 */
export function dipOpacity(elapsed: number, duration: number): number {
  if (duration <= 0) return 0;
  if (elapsed <= 0 || elapsed >= duration) return 0;
  const u = elapsed / duration;
  const triangle = 1 - Math.abs(u - 0.5) * 2; // 0 → 1 → 0
  return clamp01(smoothstep(0, 1, triangle));
}

/**
 * A fullscreen black overlay used for scene cuts and the longer loop-boundary
 * dip. The swap of the visible scene happens in the midpoint callback, under
 * full black, so it is never seen. A new dip while one is already running is
 * ignored — dips never stack.
 */
export class Transitions {
  readonly el: HTMLElement;
  private active: {
    elapsed: number;
    duration: number;
    onMidpoint?: () => void;
    midFired: boolean;
  } | null = null;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'fade-overlay';
    this.el.style.opacity = '0';
    parent.appendChild(this.el);
  }

  /** Begin a dip. Ignored if one is already in flight (no stacking). */
  dip(duration: number, onMidpoint?: () => void): void {
    if (this.active) return;
    this.active = { elapsed: 0, duration, onMidpoint, midFired: false };
  }

  get isActive(): boolean {
    return this.active !== null;
  }

  /** Advance the dip by real-frame `dt`, updating the overlay opacity. */
  update(dt: number): void {
    const a = this.active;
    if (!a) return;

    a.elapsed += dt;

    if (!a.midFired && a.elapsed >= a.duration / 2) {
      a.midFired = true;
      a.onMidpoint?.();
    }

    this.el.style.opacity = String(dipOpacity(a.elapsed, a.duration));

    if (a.elapsed >= a.duration) {
      this.el.style.opacity = '0';
      this.active = null;
    }
  }

  /** Force-clear any active dip (used on a hard restart). */
  clear(): void {
    this.active = null;
    this.el.style.opacity = '0';
  }
}
