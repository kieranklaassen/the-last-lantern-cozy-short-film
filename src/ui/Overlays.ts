import { TITLE_CARD, CREDITS, titleVisible, creditsVisible } from '../config/timeline';

/**
 * Cinematic chrome that lives above the canvas: letterbox bars, a faint film
 * grain, and the title-card / credit-line that fade in and out at the head and
 * tail of every loop. The title card and credits are timeline-gated, so — like
 * the subtitles — they recur cleanly on each loop with no drift.
 */
export class Overlays {
  private readonly titleCard: HTMLElement;
  private readonly credits: HTMLElement;
  private titleShown = false;
  private creditsShown = false;

  constructor(parent: HTMLElement) {
    const barTop = div('letterbox letterbox-top');
    const barBottom = div('letterbox letterbox-bottom');
    const grain = div('grain');

    this.titleCard = div('film-card title-overlay');
    this.titleCard.innerHTML = `<span class="film-card-text">${TITLE_CARD.text}</span>`;

    this.credits = div('film-card credits-overlay');
    this.credits.innerHTML = `<span class="film-card-text">${CREDITS.text}</span>`;

    parent.append(barTop, barBottom, grain, this.titleCard, this.credits);
  }

  /** Drive the title-card and credit windows from loop-time. */
  update(t: number): void {
    const showTitle = titleVisible(t);
    if (showTitle !== this.titleShown) {
      this.titleShown = showTitle;
      this.titleCard.classList.toggle('visible', showTitle);
    }
    const showCredits = creditsVisible(t);
    if (showCredits !== this.creditsShown) {
      this.creditsShown = showCredits;
      this.credits.classList.toggle('visible', showCredits);
    }
  }
}

function div(className: string): HTMLElement {
  const el = document.createElement('div');
  el.className = className;
  return el;
}
