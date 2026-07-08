import { LOOP_DURATION } from '../config/timeline';

/**
 * The master loop clock. Accumulates elapsed seconds and wraps at the loop
 * duration. Pure and deterministic — it is the one thing the Director reads, so
 * keeping it free of side effects is what makes the whole film loop-safe and
 * unit-testable.
 *
 * Per-frame delta capping (to survive a backgrounded tab) is intentionally NOT
 * done here — that is the renderer's concern (see Film). The clock faithfully
 * accumulates whatever time it is handed and wraps with a single modulo, so any
 * magnitude of delta produces a valid, non-negative time.
 */
export class Clock {
  private elapsed = 0;
  /** True only on the frame where the time wrapped past the loop boundary. */
  justLooped = false;
  readonly duration: number;

  constructor(duration: number = LOOP_DURATION) {
    this.duration = duration;
  }

  /** Current loop-time in [0, duration). */
  get t(): number {
    return this.elapsed;
  }

  /** Advance by `dt` seconds; returns the new loop-time. Sets `justLooped`. */
  advance(dt: number): number {
    this.justLooped = false;
    if (!Number.isFinite(dt) || dt <= 0) return this.elapsed;

    let next = this.elapsed + dt;
    if (next >= this.duration) {
      next %= this.duration;
      this.justLooped = true;
    }
    this.elapsed = next;
    return this.elapsed;
  }

  /** Jump straight back to the start of the loop. */
  reset(): void {
    this.elapsed = 0;
    this.justLooped = false;
  }
}
