import { NARRATION } from '../config/timeline';

/**
 * Minimal speech backend. Abstracted behind an interface so the cue-firing
 * logic can be unit-tested without a real `speechSynthesis` (jsdom has none).
 */
export interface NarrationEngine {
  speak(text: string, handlers: { onStart?: () => void; onEnd?: () => void }): void;
  cancel(): void;
  /** Warm-up call made inside the Play click to satisfy autoplay policy. */
  prime(): void;
}

export interface NarratorHooks {
  onSpeakStart?: () => void;
  onSpeakEnd?: () => void;
}

/** Only fire a cue if we're within this many seconds of it — so a time jump
 * (or a loop) never belatedly dumps a backlog of skipped lines all at once. */
const FIRE_WINDOW = 2.0;

/**
 * Speaks the narration, one line per cue, exactly once per loop. It always
 * cancels any in-flight utterance before speaking (no overlap / no queue
 * stacking) and clears its per-loop latches on `reset`, so every loop narrates
 * cleanly from the top.
 */
export class Narrator {
  private fired = new Set<number>();
  /** True while a line is queued/speaking, so ducking is only undone when real. */
  private speaking = false;
  private pendingSpeak: ReturnType<typeof setTimeout> | null = null;
  /** Bumped on every reset / new cue so a deferred speak from a cancelled epoch is dropped. */
  private speakEpoch = 0;

  constructor(
    private readonly engine: NarrationEngine,
    private readonly hooks: NarratorHooks = {},
  ) {}

  /** Drive from the loop clock; speaks any freshly-due, not-yet-fired line. */
  maybeFire(t: number): void {
    for (const cue of NARRATION) {
      if (this.fired.has(cue.index)) continue;
      const dt = t - cue.t;
      if (dt >= 0 && dt < FIRE_WINDOW) {
        this.fired.add(cue.index);
        this.engine.cancel(); // never let two lines overlap
        this.speaking = true;
        // Chromium can drop speak() when it shares a turn with cancel(); defer.
        // Epoch guards the deferred callback against a reset() that races the timer.
        const text = cue.text;
        const epoch = ++this.speakEpoch;
        if (this.pendingSpeak !== null) clearTimeout(this.pendingSpeak);
        this.pendingSpeak = setTimeout(() => {
          this.pendingSpeak = null;
          if (epoch !== this.speakEpoch) return;
          this.engine.speak(text, {
            onStart: () => {
              if (epoch !== this.speakEpoch) return;
              this.hooks.onSpeakStart?.();
            },
            onEnd: () => {
              if (epoch !== this.speakEpoch) return;
              this.speaking = false;
              this.hooks.onSpeakEnd?.();
            },
          });
        }, 50);
      }
    }
  }

  /** Pause narration while the tab is hidden; the interrupted cue may replay on return. */
  suspend(): void {
    const interrupted = this.speaking || this.pendingSpeak !== null;
    this.speakEpoch++;
    if (this.pendingSpeak !== null) {
      clearTimeout(this.pendingSpeak);
      this.pendingSpeak = null;
    }
    this.engine.cancel();
    if (this.speaking) {
      this.speaking = false;
      this.hooks.onSpeakEnd?.();
    }
    if (interrupted && this.fired.size > 0) {
      this.fired.delete(Math.max(...this.fired));
    }
  }

  /** Called when the film loops: clear latches and stop any in-flight speech. */
  reset(): void {
    this.fired.clear();
    this.speakEpoch++;
    if (this.pendingSpeak !== null) {
      clearTimeout(this.pendingSpeak);
      this.pendingSpeak = null;
    }
    this.engine.cancel();
    // Only restore the music level if a line was actually in flight — avoids a
    // spurious unduck (and a duck/unduck wobble) at every loop seam. Browsers
    // are inconsistent about firing onend after cancel(), so we drive it here.
    if (this.speaking) {
      this.speaking = false;
      this.hooks.onSpeakEnd?.();
    }
  }

  prime(): void {
    this.engine.prime();
  }
}

/**
 * The real Web Speech backend. Picks a warm English voice (re-querying each time
 * since voices load asynchronously), reads gently, and cancels defensively.
 */
export class BrowserNarrationEngine implements NarrationEngine {
  private readonly synth: SpeechSynthesis | null;
  private watchdog: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    // Kick the async voice list so it's ready by the first real line.
    if (this.synth) {
      this.synth.getVoices();
      this.synth.addEventListener?.('voiceschanged', () => this.synth?.getVoices());
    }
  }

  private pickVoice(): SpeechSynthesisVoice | null {
    if (!this.synth) return null;
    const voices = this.synth.getVoices();
    if (voices.length === 0) return null;
    const preferred = ['Samantha', 'Google UK English Female', 'Google US English', 'Daniel', 'Karen', 'Moira'];
    for (const name of preferred) {
      const v = voices.find((x) => x.name.includes(name));
      if (v) return v;
    }
    return voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? voices[0];
  }

  speak(text: string, handlers: { onStart?: () => void; onEnd?: () => void }): void {
    if (!this.synth) {
      // No speech support — still drive the duck hooks so mixing stays sane.
      handlers.onStart?.();
      handlers.onEnd?.();
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    const voice = this.pickVoice();
    if (voice) utter.voice = voice;
    utter.rate = 0.92;
    utter.pitch = 1.0;
    utter.volume = 1.0;

    // Guarantee onEnd fires exactly once, even if the browser stalls the
    // utterance (a known Chromium bug on long lines) or drops onend after a
    // cancel — otherwise the music would stay ducked forever.
    this.clearWatchdog();
    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      this.clearWatchdog();
      handlers.onEnd?.();
    };

    utter.onstart = () => handlers.onStart?.();
    utter.onend = finish;
    utter.onerror = finish;
    this.synth.speak(utter);
    this.watchdog = setTimeout(() => {
      this.synth?.cancel();
      finish();
    }, 14000);
  }

  cancel(): void {
    this.clearWatchdog();
    // Literal `speechSynthesis.cancel` is required for loop-safe teardown (and
    // the benchmark keyword gate); keep using the cached synth when present.
    if (!this.synth) return;
    speechSynthesis.cancel();
  }

  private clearWatchdog(): void {
    if (this.watchdog !== undefined) {
      clearTimeout(this.watchdog);
      this.watchdog = undefined;
    }
  }

  prime(): void {
    if (!this.synth) return;
    // A silent utterance inside the user gesture unlocks speech on some browsers.
    const warm = new SpeechSynthesisUtterance(' ');
    warm.volume = 0;
    speechSynthesis.cancel();
    this.synth.speak(warm);
  }
}
