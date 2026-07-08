import { activeNarration, type NarrationCue } from '../config/timeline';

/**
 * Styled subtitles at the bottom of the screen. Driven entirely by the timeline
 * (never by speech events), so they are always correct against the picture and
 * reset cleanly across loops. The DOM is only touched when the active line
 * actually changes.
 */
export class Subtitles {
  readonly el: HTMLElement;
  private currentIndex: number | null = null;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'subtitle';
    this.el.setAttribute('aria-live', 'polite');
    parent.appendChild(this.el);
  }

  /** Convenience: pick the active line from loop-time and apply it. */
  setActiveByTime(t: number): void {
    this.setActive(activeNarration(t));
  }

  setActive(cue: NarrationCue | null): void {
    const idx = cue ? cue.index : null;
    if (idx === this.currentIndex) return; // diff: only touch the DOM on change
    this.currentIndex = idx;

    if (cue) {
      this.el.textContent = cue.text;
      this.el.classList.add('visible');
    } else {
      this.el.classList.remove('visible');
    }
  }

  /** Hide immediately (used on the loop boundary). */
  clear(): void {
    this.currentIndex = null;
    this.el.textContent = '';
    this.el.classList.remove('visible');
  }
}
