import './style.css';
import * as Tone from 'tone';
import { Film } from './core/Film';
import { Director } from './core/Director';
import { CameraRig } from './core/CameraRig';
import { DayNight } from './core/DayNight';
import { Transitions } from './core/Transitions';
import { createScenes } from './scenes';
import { Music } from './audio/Music';
import { Narrator, BrowserNarrationEngine } from './audio/Narrator';
import { Subtitles } from './ui/Subtitles';
import { Overlays } from './ui/Overlays';
import { TitleScreen } from './ui/TitleScreen';

/**
 * Composition root. Builds every subsystem, wires the Director to the film's
 * render loop, and hands the Play click the job of unlocking audio + speech and
 * starting the timeline from zero.
 */
function boot(): void {
  const filmEl = document.getElementById('film');
  const canvas = document.getElementById('stage') as HTMLCanvasElement | null;
  if (!filmEl || !canvas) {
    console.error('The Last Lantern: missing #film / #stage mount points.');
    return;
  }

  const film = new Film(canvas);

  const dayNight = new DayNight();
  dayNight.addTo(film.scene);

  const rig = new CameraRig();
  const transitions = new Transitions(filmEl);

  // A DOM layer above the canvas for subtitles + cinematic chrome.
  const uiLayer = document.createElement('div');
  uiLayer.className = 'ui-layer';
  filmEl.appendChild(uiLayer);
  const overlays = new Overlays(uiLayer);
  const subtitles = new Subtitles(uiLayer);

  const music = new Music();
  const narrator = new Narrator(new BrowserNarrationEngine());

  const director = new Director({
    camera: film.camera,
    scenes: createScenes(),
    rig,
    dayNight,
    transitions,
    subtitles,
    narrator,
    music,
    fog: film.scene.fog,
  });
  director.init(film.scene);

  film.onUpdate = (t, dt, justLooped) => {
    director.update(t, dt, justLooped);
    overlays.update(t);
  };
  film.shouldAdvanceClock = () => !director.isLoopFrozen;

  let playing = false;
  const start = async (): Promise<void> => {
    if (playing) return;
    playing = true;
    try {
      // Unlock speech AND audio synchronously inside the click, before any await
      // yields and the browser's gesture-activation window closes.
      narrator.prime();
      await Tone.start();
      await music.start();
    } catch (err) {
      // The film should still play silently if audio is blocked.
      console.warn('Audio could not start; continuing without sound.', err);
    }
    film.rewind();
    film.start();
  };

  // Keep music, narration, and the film clock aligned when the tab is backgrounded.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      music.pause();
      narrator.suspend();
      if (playing) film.stop();
    } else {
      void music.resume();
      if (playing) film.start();
    }
  });

  new TitleScreen(filmEl, () => void start());
}

boot();
