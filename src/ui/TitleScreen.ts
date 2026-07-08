/**
 * The "Play" title screen. Its click is what starts the film — and, just as
 * importantly, the user gesture that unlocks Web Audio and speech under the
 * browser autoplay policy. Starting is idempotent: extra clicks do nothing.
 */
export class TitleScreen {
  readonly el: HTMLElement;
  private started = false;

  constructor(parent: HTMLElement, onPlay: () => void) {
    this.el = document.createElement('div');
    this.el.className = 'title-screen';
    this.el.innerHTML = `
      <div class="title-card-inner">
        <p class="title-kicker">a tiny film</p>
        <h1 class="title-name">The Last Lantern</h1>
        <p class="title-sub">Mira and her grandfather carry the last lantern to the lakeside beacon as day becomes night.</p>
        <button class="play-button" type="button" aria-label="Play the film">
          <span class="play-triangle"></span> Play
        </button>
        <p class="title-hint">60 seconds · loops forever · sound on</p>
      </div>
    `;
    parent.appendChild(this.el);

    const button = this.el.querySelector<HTMLButtonElement>('.play-button')!;
    button.addEventListener('click', () => {
      if (this.started) return;
      this.started = true;
      onPlay();
      this.hide();
    });
  }

  private hide(): void {
    this.el.classList.add('hidden');
    window.setTimeout(() => {
      this.el.style.display = 'none';
    }, 900);
  }
}
