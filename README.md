# The Last Lantern

A looping, one-minute, real-time **animated short film** in the browser — not an interactive scene. Young Mira and her grandfather carry a paper lantern across a cozy island as afternoon becomes night: harbor dock, forest path, village square, hilltop meadow, and lakeside beacon. When it ends, it fades cleanly back to afternoon and begins again — forever.

Built with **Three.js** (procedural low-poly geometry, no models or textures), **Tone.js** (a fully synthesized, evolving score — no audio files), and the **Web Speech API** (the narrator). Everything — five scenes, directed camera, day→night lighting, walking characters, narration, subtitles, and music — is driven by a single deterministic 60-second clock, which is what makes the loop seamless.

## Run it

```bash
npm install
npm run dev
```

Open the printed local URL and click **Play** (the click is required to unlock audio under browser autoplay policy). The film starts and loops on its own — there are no controls.

## Build

```bash
npm run build      # type-check (tsc --noEmit) + production bundle into dist/
npm run preview    # serve the built bundle
```

## Test

```bash
npm test           # vitest — unit tests for the deterministic core
```

The tests cover the pure, deterministic logic (clock wrapping, scene/narration timeline, camera easing, day-night mapping, walk-cycle math, score mappers, narration cue firing, subtitle sync, director sequencing). Visual and audio fidelity is verified by running the film.

## How it works

```
TitleScreen (Play) ──▶ Tone.start() + speech unlock ──▶ Film (renderer + RAF loop)
                                                            │
                                                          Clock  t = elapsed % 60s
                                                            │
                                                        Director  (the only reader of the clock)
              ┌───────────────┬───────────────┬───────────┴───────┬───────────────┬──────────────┐
           Scenes         CameraRig         DayNight           Narrator        Subtitles        Music
        (1 of 5 active)  (eased shots)   (sky/sun/light)   (Web Speech)    (timeline-driven)  (Tone.js, continuous)
```

Key design choices:

- **One clock, everything derived.** Scene selection, camera, lighting, and subtitles are pure functions of time; narration cues are fired once per loop. On loop the clock wraps and every time-derived system resets for free.
- **Subtitles are timeline-driven, narration is fired at cues.** Web Speech timing isn't deterministic, so subtitles follow the timeline (always correct against the picture and the loop) while the narrator reads along.
- **The Tone.js Transport runs continuously and is never restarted.** The score evolves by ramping filter/reverb from the day→night value and swapping melodic voices per scene — so there's no audio stacking or clicking across loops. The daytime marimba motif returns transformed as a music-box at night.

See `STORYBOARD.md` for the full storyboard: logline, narration script, scene table, shot list, and audio plan.
