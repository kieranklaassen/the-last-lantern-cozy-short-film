import * as Tone from 'tone';
import {
  MOTIF,
  MOTIF_NIGHT,
  CHORDS,
  BASS,
  voicesForScene,
  cutoffForDayNight,
  reverbWetForDayNight,
  tempoForDayNight,
  type Voices,
} from './score';
import type { SceneId } from '../config/timeline';

/**
 * The generative score. One continuous Tone.Transport, scheduled **once** at
 * start and **never restarted** — the film loop only changes which voices play
 * and ramps the filter/reverb from the day-night value. That is what keeps the
 * music seamless across loops (no stacking, no clicks). The daytime marimba
 * motif returns transformed as a music box at night.
 */
export class Music {
  private started = false;
  private starting = false;
  private voices: Voices = voicesForScene('harbor');
  private step = 0;
  private lastSceneId: SceneId | null = null;
  private lastDayNight = -1;

  private bus!: Tone.Gain;
  private filter!: Tone.Filter;
  private reverb!: Tone.Reverb;
  private limiter!: Tone.Limiter;

  private pad!: Tone.PolySynth;
  private strings!: Tone.PolySynth;
  private bass!: Tone.Synth;
  private marimba!: Tone.Synth;
  private musicBox!: Tone.FMSynth;
  private pluck!: Tone.PluckSynth;
  private pulse!: Tone.MembraneSynth;
  private wave!: Tone.Noise;
  private waveFilter!: Tone.AutoFilter;

  private seq!: Tone.Sequence;
  private chordLoop!: Tone.Loop;
  private pulseLoop!: Tone.Loop;

  /** Build the graph and start the Transport. Call after `Tone.start()`. */
  async start(): Promise<void> {
    if (this.started || this.starting) return;
    this.starting = true;

    try {
      this.limiter = new Tone.Limiter(-2).toDestination();
      this.reverb = new Tone.Reverb({ decay: 4.5, wet: reverbWetForDayNight(0) }).connect(this.limiter);
      this.filter = new Tone.Filter(cutoffForDayNight(0), 'lowpass').connect(this.reverb);
      this.bus = new Tone.Gain(0.9).connect(this.filter);

      this.pad = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 1.4, decay: 0.6, sustain: 0.7, release: 3.2 },
        volume: -17,
      }).connect(this.bus);

      this.strings = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 2.2, decay: 1, sustain: 0.85, release: 4.5 },
        volume: -26,
      }).connect(this.bus);

      this.bass = new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.35, decay: 0.4, sustain: 0.6, release: 2.2 },
        volume: -15,
      }).connect(this.bus);

      this.marimba = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.005, decay: 0.32, sustain: 0, release: 0.4 },
        volume: -11,
      }).connect(this.bus);

      this.musicBox = new Tone.FMSynth({
        harmonicity: 3.5,
        modulationIndex: 9,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.005, decay: 1.6, sustain: 0, release: 1.8 },
        modulation: { type: 'sine' },
        modulationEnvelope: { attack: 0.005, decay: 0.25, sustain: 0, release: 0.2 },
        volume: -15,
      }).connect(this.bus);

      this.pluck = new Tone.PluckSynth({ attackNoise: 1, dampening: 2800, resonance: 0.92, volume: -19 }).connect(this.bus);

      this.pulse = new Tone.MembraneSynth({
        pitchDecay: 0.02,
        octaves: 2,
        envelope: { attack: 0.001, decay: 0.22, sustain: 0 },
        volume: -28,
      }).connect(this.bus);

      // Ambient "wave wash" — synthesized, no audio file.
      this.waveFilter = new Tone.AutoFilter({ frequency: 0.07, depth: 0.7, baseFrequency: 180, octaves: 2 }).connect(this.bus);
      this.waveFilter.start();
      this.wave = new Tone.Noise('pink');
      this.wave.volume.value = -40;
      this.wave.connect(this.waveFilter);
      this.wave.start();

      const transport = Tone.getTransport();
      transport.bpm.value = tempoForDayNight(0);

      // The motif, every half note, on whichever lead voice is active.
      this.seq = new Tone.Sequence(
        (time, note) => this.playLead(note, time),
        [...MOTIF],
        '2n',
      );
      this.seq.start(0);

      // Pad chords + bass, once per measure.
      this.chordLoop = new Tone.Loop((time) => {
        const chord = CHORDS[this.step % CHORDS.length];
        if (this.voices.pad) this.pad.triggerAttackRelease(chord, '1m', time, 0.5);
        if (this.voices.strings) this.strings.triggerAttackRelease(chord, '1m', time, 0.4);
        this.bass.triggerAttackRelease(BASS[this.step % BASS.length], '1m', time, 0.6);
        this.step++;
      }, '1m');
      this.chordLoop.start(0);

      // The village bustle pulse.
      this.pulseLoop = new Tone.Loop((time) => {
        if (this.voices.pulse) this.pulse.triggerAttackRelease('D2', '8n', time);
      }, '4n');
      this.pulseLoop.start('2n');

      // Wait for the reverb impulse response so the first notes aren't dry.
      await this.reverb.ready;

      transport.start();
      // Mark started only after the whole graph exists and the Transport is
      // running, so a mid-construction throw can't leave setMood/duck touching
      // half-built nodes.
      this.started = true;
    } finally {
      this.starting = false;
    }
  }

  /** Pause the Transport while the tab is hidden so it stays aligned with the film clock. */
  pause(): void {
    if (!this.started) return;
    Tone.getTransport().pause();
  }

  /** Resume the audio context and Transport after a backgrounded tab. */
  async resume(): Promise<void> {
    if (!this.started) return;
    const ctx = Tone.getContext();
    if (ctx.state !== 'running') await ctx.resume();
    const transport = Tone.getTransport();
    if (transport.state === 'paused') transport.start();
  }

  private playLead(note: string, time: number): void {
    if (this.voices.lead === 'musicBox') {
      const idx = (MOTIF as readonly string[]).indexOf(note);
      const n = idx >= 0 ? MOTIF_NIGHT[idx] : note;
      this.musicBox.triggerAttackRelease(n, '4n', time, 0.85);
    } else {
      this.marimba.triggerAttackRelease(note, '8n', time, 0.7);
      if (this.voices.pluck) this.pluck.triggerAttack(note, time + 0.02);
    }
  }

  /**
   * Track the film's scene + time of day. Called every frame but self-throttled:
   * voices switch on scene change, filter/reverb/tempo ramp only when the
   * darkness has moved enough. Never restarts the Transport.
   */
  setMood(id: SceneId, dayNight: number): void {
    if (!this.started) return;

    if (id !== this.lastSceneId) {
      this.voices = voicesForScene(id);
      this.lastSceneId = id;
    }

    if (Math.abs(dayNight - this.lastDayNight) > 0.015) {
      this.lastDayNight = dayNight;
      this.filter.frequency.rampTo(cutoffForDayNight(dayNight), 1.5);
      this.reverb.wet.rampTo(reverbWetForDayNight(dayNight), 2);
      Tone.getTransport().bpm.rampTo(tempoForDayNight(dayNight), 3);
    }
  }

  /** Lower the music so the narrator sits above it. */
  duck(): void {
    if (this.started) this.bus.gain.rampTo(0.42, 0.3);
  }

  unduck(): void {
    if (this.started) this.bus.gain.rampTo(0.9, 0.7);
  }

  get isStarted(): boolean {
    return this.started;
  }
}
