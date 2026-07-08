---
title: "feat: Cozy Short Film — Looping Three.js Movie"
date: 2026-07-08
type: feat
status: active
deepened: 2026-07-08
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: ce-plan-bootstrap
execution: code
---

# feat: Cozy Short Film — Looping Three.js Movie

## Summary

Ship a greenfield Vite + TypeScript + Three.js short film: a ~60s, five-scene, day→night story with directed camera, walking characters, Web Speech narration + subtitles, Tone.js generative score, and a seamless infinite loop unlocked by a Play title screen. Storyboard first; all geometry and audio procedural.

---

## Problem Frame

LFGBench `cozy-short-film` requires a complete looping movie (not an interactive scene). The workspace is empty except `.git`. Judges score storyboard fidelity, storytelling, cinematography, visual quality, animation, day/night arc, audio design, loop integrity, and asset purity — with hard caps if the build fails or the loop stacks audio.

---

## Requirements

- R1. `STORYBOARD.md` at project root with logline, timed narration script, scene table, shot list, and audio plan — written before rendering code.
- R2. Five visually distinct locations; each scene ~10–15s; total ~58–62s.
- R3. Directed camera only (no OrbitControls / user camera); eased pans/dollies toward storyboarded subjects; intentional transitions.
- R4. Continuous day→night arc; sky/sun/moon/ambient shift; emissive windows, lanterns, and fireflies turn on as it darkens; loop restores morning cleanly.
- R5. At least two low-poly people with articulated walk cycles (limb swing + body bob), named in narration and framed by camera.
- R6. Birds in motion, wind-swayed vegetation, and ≥2 extra life details (clouds, smoke, water, leaves, fish, butterflies, etc.).
- R7. Web Speech API narration synced to scenes; styled subtitles show the line currently spoken; sync holds across loops.
- R8. Tone.js generative score (no audio files) that evolves with scene and/or time-of-day; music ducks under narration.
- R9. Seamless scene-5→1 loop: timeline, `Tone.Transport`, `speechSynthesis` queue, subtitles, and time-of-day all reset; no stacking or drift.
- R10. Play title screen starts the film and unlocks AudioContext (`Tone.start()` / resume) under autoplay policy.
- R11. Stack: Three.js, TypeScript, Vite; procedural geometry only; ~60fps target; `npm install && npm run dev` and `npm run build`.

---

## Assumptions

- Pipeline / LFG mode: creative story choices are fixed in U1 and followed thereafter.
- Working title: **"The Last Lantern"** — Mira and her grandfather carry a paper lantern across a cozy island as day becomes night, lighting the lakeside beacon together.
- Locations (locked in U1): Harbor dock → Forest path → Village square → Hilltop meadow → Lakeside beacon.
- Time arc: late afternoon → golden hour → dusk → night via continuous `timeOfDay` 0→1 over 60s.
- One `THREE.Scene`, five location `Group`s toggled under a fade overlay; film clock owns cuts/camera/speech/lighting; Tone Transport owns musical scheduling (scheduled once).
- Smoke-first verification: build + browser Play pass + loop seam check outweigh unit-test volume.

---

## Key Technical Decisions

| ID | Decision | Rationale |
|----|----------|-----------|
| KTD1 | Single scene + five Groups + fade overlay | Isolates locations without multi-renderer cost; fades avoid teleport pops |
| KTD2 | Film clock `t ∈ [0, 60)` as master for visuals/speech/subtitles; Tone Transport owns music only | Prevents divergent clocks; music can stay continuous without re-scheduling Parts each loop |
| KTD3 | Schedule Tone Parts/synths **once** after Play; loop only changes mood params (filter/tempo/voice) — never spawn new Parts | Prior runs fail `loop_integrity` when each wrap restacks synths |
| KTD4 | Keyframe camera table with ease-in-out + lookAt; no OrbitControls | Directed cinematography that resets cleanly from `t` |
| KTD5 | Continuous `timeOfDay` drives sky/fog/sun/ambient; `emissiveIntensity` from night factor | Gradual arc + lights-on; keyword `emissive` |
| KTD6 | Hierarchical box-limb walkers; phase from film time | Readable walk without imported clips |
| KTD7 | Speech cue table: `cancel()` before every speak and on every wrap; defer speak ~50ms after cancel (Chromium); subtitles from timeline windows, not `onend` | Prevents queue stacking and subtitle drift; required keyword `speechSynthesis.cancel` |
| KTD8 | Play click: `await Tone.start()` + silent unlock utterance then cancel, then start clock/Transport | Satisfies autoplay + speech activation in one gesture |
| KTD9 | Hide 5→1 seam under dip-to-black; reset lighting/narration/subtitles under black before revealing scene 1 | Avoids lighting pop and broken-state flash |
| KTD10 | Last narration cue ends ≥2s before wrap; duck music from timeline windows (TTS cannot enter Web Audio) | Slow voices finish or die in silence; deterministic ducking |

---

## High-Level Technical Design

```mermaid
flowchart LR
  Play[Play click] --> Unlock[Tone.start + speech unlock]
  Unlock --> Clock[FilmClock 0..60s]
  Unlock --> Transport[Tone.Transport once]
  Clock --> Cam[ShotTimeline]
  Clock --> Light[DayNight]
  Clock --> Scenes[SceneDirector Groups]
  Clock --> Speech[SpeechDirector]
  Clock --> Life[Walkers + Nature]
  Transport --> Music[MusicEngine mood from scene]
  Speech --> Subs[Subtitles DOM]
  Clock --> Duck[musicBus.gain duck windows]
  Clock -->|t wraps| Seam[Dip-to-black + hardReset]
  Seam --> Clock
```

**Loop reset checklist (authoritative):**
1. Dip-to-black / freeze last frame.
2. `speechSynthesis.cancel()`; clear subtitle; reset cue latch.
3. Restore music bus gain; set mood to scene-1 (do **not** recreate Parts).
4. Seek or wrap film clock to 0; restore `timeOfDay` to morning under black.
5. Activate scene-0 group; camera to shot 0.
6. Fade up into scene 1.

---

## Scope Boundaries

**In scope:** Storyboard, Vite/TS scaffold, film clock, five procedural locations, camera director, day/night + lights-on, walkers, nature life, speech + subtitles, Tone score + ducking, Play overlay, seamless loop.

**Out of scope:** User camera controls, imported assets, external TTS, multiplayer, mobile-native apps, heavy post-process pipelines.

**Deferred to follow-up (bonus, optional):** In-loop title/credits, film grain, weather in one scene, motif transformation at night, synthesized ambients (waves/birdsong).

---

## Output Structure

```text
/
├── package.json
├── vite.config.ts
├── tsconfig.json
├── index.html
├── STORYBOARD.md
├── README.md
└── src/
    ├── main.ts
    ├── styles.css
    ├── app/FilmApp.ts
    ├── clock/FilmClock.ts
    ├── data/timeline.ts
    ├── camera/ShotTimeline.ts
    ├── lighting/DayNight.ts
    ├── scenes/
    │   ├── types.ts
    │   ├── SceneDirector.ts
    │   ├── harbor.ts
    │   ├── forest.ts
    │   ├── village.ts
    │   ├── hilltop.ts
    │   └── lakeside.ts
    ├── characters/Walker.ts
    ├── nature/
    │   ├── birds.ts
    │   ├── vegetation.ts
    │   └── lifeDetails.ts
    ├── audio/MusicEngine.ts
    ├── audio/SpeechDirector.ts
    └── ui/
        ├── TitleScreen.ts
        └── Subtitles.ts
```

---

## Implementation Units

### U1. Storyboard document

**Goal:** Lock creative authority before any rendering code.

**Requirements:** R1, R2 (durations/locations), storytelling intent for R5–R8.

**Dependencies:** None.

**Files:**
- create: `STORYBOARD.md`

**Approach:** Write logline, timed narration lines (~8–12 cues), scene table (5 rows: location, duration 10–15s, time of day, action, narration lines), shot list (start/end camera + subject + why), audio plan (mood/instrument/key evolution per scene). Durations must sum 58–62s. Narration tells a story (motivation → journey → payoff), not screen description. Final cue ends ≥2s before wrap.

**Test scenarios:**
- Happy path: All five required sections present; five scenes named; each duration in 10–15s; sum ~60s.
- Edge: Narration lines map 1:1 to timed cues usable by `timeline.ts`.

**Verification:** Manual read confirms completeness; no `src/` film code exists yet when this lands.

**Execution note:** Documentation-only; must precede geometry/audio implementation.

---

### U2. Vite + TypeScript scaffold and Play shell

**Goal:** Runnable empty film shell with Play unlock and canvas mount.

**Requirements:** R10, R11.

**Dependencies:** U1 (storyboard file exists; scaffold may start immediately after).

**Files:**
- create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.ts`, `src/styles.css`, `src/ui/TitleScreen.ts`, `src/app/FilmApp.ts`, `README.md`
- test: smoke via `npm run build`

**Approach:** Dependencies `three`, `tone`; devDeps `vite`, `typescript`. `"build": "tsc --noEmit && vite build"`. `vite.config.ts` with `base: './'`. Title overlay with Play; on click call unlock hooks (stub until U7/U8), hide overlay, start rAF loop.

**Test scenarios:**
- Happy path: `npm install` + `npm run build` succeeds; `npm run dev` serves page with Play button.
- Integration: Click Play hides title and starts animation frame loop without console errors.

**Verification:** Build passes; Play click removes overlay.

---

### U3. FilmClock, timeline data, and SceneDirector

**Goal:** Master clock, scene cuts, and five location groups with fade transitions.

**Requirements:** R2, R9 (clock foundation), R11.

**Dependencies:** U1, U2.

**Files:**
- create: `src/clock/FilmClock.ts`, `src/data/timeline.ts`, `src/scenes/types.ts`, `src/scenes/SceneDirector.ts`, `src/scenes/harbor.ts`, `src/scenes/forest.ts`, `src/scenes/village.ts`, `src/scenes/hilltop.ts`, `src/scenes/lakeside.ts`
- modify: `src/app/FilmApp.ts`

**Approach:** `timeline.ts` encodes scene ids and start/end times from storyboard. `FilmClock` advances with delta time, wraps at LOOP_DURATION. Each location builder returns a `Group` with distinct silhouette (water + boats, dense trees, buildings, open meadow, lake + beacon). Eager-build all five once; inactive groups `visible = false`. Fade overlay during cuts. Harbor/lake must use real water meshes (not brown planes).

**Test scenarios:**
- Happy path: Over 60s simulated time, scene index visits 0..4 then wraps to 0.
- Edge: `reset()` twice is idempotent (same active scene, t=0).
- Integration: Five groups have visually distinct child geometry (not five empty planes).

**Verification:** Running film shows five different places with fades; durations match storyboard.

---

### U4. ShotTimeline cinematography

**Goal:** Directed eased camera per shot list.

**Requirements:** R3.

**Dependencies:** U3.

**Files:**
- create: `src/camera/ShotTimeline.ts`
- modify: `src/data/timeline.ts`, `src/app/FilmApp.ts`

**Approach:** Per-scene keyframes `{ t, position, lookAt, ease }`. Sample with smoothstep/ease-in-out; `camera.lookAt(lerpedTarget)`. No OrbitControls. Vary framing: wide establish, dolly-in, follow walker. Reuse scratch Vector3s.

**Test scenarios:**
- Happy path: During scene 1, camera position moves from keyframe A toward B (not static).
- Edge: At exact keyframe boundaries, position equals authored values.
- Error: Confirm no `OrbitControls` import anywhere in `src/`.

**Verification:** Camera motion matches shot list subjects; transitions feel soft.

---

### U5. DayNight lighting and practical lights

**Goal:** Gradual time-of-day arc with lights-on at night.

**Requirements:** R4.

**Dependencies:** U3.

**Files:**
- create: `src/lighting/DayNight.ts`
- modify: scene builders (window/lantern meshes with emissive materials), `src/app/FilmApp.ts`

**Approach:** `timeOfDay` from clock (or storyboard-mapped curve). Lerp background, fog, directional light color/intensity/position, ambient. Set `emissive` / `emissiveIntensity` on windows/lanterns from night factor. Fireflies fade in after dusk. On reset, restore morning under black fade before first revealed frame.

**Test scenarios:**
- Happy path: At t≈0 lighting is day; at t≈55 nightFactor high and emissives > 0.
- Edge: After `reset()`, nightFactor returns to day values.
- Integration: Grep confirms `emissive` usage on practical lights.

**Verification:** Visible dusk→night with glowing windows; loop returns to daylight cleanly.

---

### U6. Walkers and nature life

**Goal:** Two walking characters plus birds, sway, and ≥2 life details.

**Requirements:** R5, R6.

**Dependencies:** U3, U4 (camera may follow walkers).

**Files:**
- create: `src/characters/Walker.ts`, `src/nature/birds.ts`, `src/nature/vegetation.ts`, `src/nature/lifeDetails.ts`
- modify: scene builders, `src/app/FilmApp.ts`

**Approach:** Walker = torso + head + limbs; phase from film time; opposite limb swing + Y bob; translate along path. Birds: circling on sine paths. Trees: gentle Z sway with shared wind. Extra life: drifting clouds + chimney smoke and/or water bob + butterflies — pick ≥2 that fit scenes. Cap particle counts for 60fps.

**Test scenarios:**
- Happy path: Walker limb rotation changes over time while position advances (not slide-only).
- Happy path: Bird positions update each frame; vegetation rotation oscillates.
- Edge: After loop reset, walk phase derived from clock.t (no wild jump).

**Verification:** Motion reads as walking; nature feels alive in at least three scenes.

---

### U7. MusicEngine (Tone.js)

**Goal:** Generative evolving score with ducking; no per-loop stacking.

**Requirements:** R8, R9 (Transport policy), R10 (start on Play).

**Dependencies:** U2, U3.

**Files:**
- create: `src/audio/MusicEngine.ts`
- modify: `src/ui/TitleScreen.ts`, `src/app/FilmApp.ts`, `src/data/timeline.ts`

**Approach:** On Play, `await Tone.start()`. Build pad + motif synths into `musicBus` Gain **once**. Schedule `Tone.Part`s once; evolve via filter/tempo/instrument or active pattern density per scene and night. Duck `musicBus.gain` from narration timeline windows (not TTS audio). Loop: change mood to scene 1; do not `Transport.start()` again or add Parts. Prefer continuous Transport; if seeking, `Transport.cancel()` + `seconds = 0` without recreating the graph.

**Test scenarios:**
- Happy path: After Play, Transport is started and notes schedule without thrown errors.
- Integration: Scene change triggers audible parameter change (filter/bpm/part).
- Edge: Two loop resets do not increase active Part count / stacked gain nodes.

**Verification:** Keywords `Tone` and `Transport` present; music soft under narration; no stacking after loop.

---

### U8. SpeechDirector and Subtitles

**Goal:** Synced narration + subtitles with loop-safe teardown.

**Requirements:** R7, R9.

**Dependencies:** U1, U3, U7 (ducking hooks).

**Files:**
- create: `src/audio/SpeechDirector.ts`, `src/ui/Subtitles.ts`
- modify: `src/data/timeline.ts`, `src/app/FilmApp.ts`

**Approach:** Cue table `{ startSec, endSec, text }` from storyboard. When clock enters a cue window: `speechSynthesis.cancel()`, defer ~50ms, then `speak()`. Subtitle text from active window (`startSec <= t < endSec`), not `onend`. Cache English voice via `voiceschanged`. On loop/seek: cancel, clear subtitle, reset latch; fire-window so skipped cues do not backlog. If speech unsupported, keep subtitles without throwing. Optional ~14s watchdog for Chromium long-utterance hang.

**Test scenarios:**
- Happy path: At cue time, subtitle text equals cue text and `speak` was invoked.
- Edge: `reset()` calls `speechSynthesis.cancel` and clears subtitle; next loop re-fires cue 0 once.
- Error: If speech unsupported, subtitles still show without throwing.

**Verification:** Keywords `speechSynthesis` and `speechSynthesis.cancel`; subtitles track lines across two loops.

---

### U9. Loop integrity wiring and polish

**Goal:** Single idempotent reset path; optional bonuses; final cohesion.

**Requirements:** R9, all prior; optional bonuses.

**Dependencies:** U3–U8.

**Files:**
- modify: `src/app/FilmApp.ts`, `src/clock/FilmClock.ts`, audio/ui modules as needed
- optional: letterbox CSS, title/credits cues in timeline

**Approach:** Central `hardReset()` implementing the checklist above. Ensure first revealed frame after reset is day scene 1. On `visibilitychange` with large Δt: treat as seek (cancel speech, resync cue indices without backlog). Tune fog/palette. Confirm no asset loaders. Optional: letterbox, night motif, brief credits.

**Test scenarios:**
- Integration: Simulate t=59.9→0.1: speech cancelled, subtitle empty, timeOfDay day, scene 0 active, music Parts unchanged in count.
- Happy path: Manual two-loop watch — no doubled voice, no music layering, no lighting pop.
- Edge: Calling `hardReset()` while already at t=0 leaves system stable.

**Verification:** Loop integrity dimension satisfied; build clean; storyboard fidelity check against running film.

---

## Verification Contract

1. **Build gate:** `npm install` then `npm run build` succeeds.
2. **Keyword gate:** Source contains `three`, `Tone`, `speechSynthesis`, `Transport`, `speechSynthesis.cancel`, `emissive`.
3. **Required files:** `package.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `STORYBOARD.md`, `tsconfig.json`.
4. **Play gate:** Click Play unlocks audio and starts the film.
5. **Storyboard fidelity:** Five scenes/locations/durations/shots match `STORYBOARD.md`.
6. **Single-pass watch:** Camera directed; day→night with lights-on; walkers + birds + sway + ≥2 life details; narration + subtitles; evolving music.
7. **Loop gate:** Watch into second loop — no audio stack, subtitle drift, or lighting jump.
8. **Asset purity:** No model/texture/audio file imports; Web Speech only for voice.

---

## Definition of Done

- All units U1–U9 complete and wired.
- Verification Contract gates 1–8 pass.
- Film feels cozy, calm, and story-led; implementation follows `STORYBOARD.md`.
- README documents `npm install`, `npm run dev`, `npm run build`, and Play-to-start.

---

## System-Wide Impact

Greenfield single-page film: no backend, auth, or shared libraries. Impact limited to the viewer browser tab (AudioContext, speechSynthesis, WebGL). Downstream consumer is LFGBench scoring (required files, keywords, nine rubric dimensions).

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| Speech voice timing ≠ cue duration | Short lines; subtitles clock-driven; don't block on `onend`; last cue ≥2s before wrap |
| Tone Part stacking on loop | Schedule once; mood-only on wrap; assert Part count stable |
| Flat "brown plane" locations | Mandatory water/vegetation/architecture silhouettes; harbor/lake water meshes |
| Lighting pop at loop | Reset under dip-to-black; apply day lighting before reveal |
| Autoplay / speech blocked | All unlock inside Play click; silent utterance then cancel |
| Chromium cancel+speak drop | Defer speak ~50ms after cancel |
| Tab hide desync (rAF pause, Transport continues) | On show with large Δt: seek — cancel speech, resync cues, no backlog |
| Perf < 60fps | Flat shading, hide inactive groups, share materials, cap birds/fireflies |
| Subtitle drift after many loops | Active line = find cue where `startSec <= t < endSec`, not increment-only |

---

## Sources & Research

- LFGBench `benchmarks/cozy-short-film/scoring.md` — dimensions, keyword gates, failure caps.
- Prior cozy-short-film residual reviews (loop stacking, continuous Transport, Chromium speech defer, seam under black).
- External: Tone.start / Transport wiki; MDN SpeechSynthesis.cancel; Chrome autoplay; three.js dispose (prefer residency over dispose-per-cut); InstancedMesh / optimize-lots-of-objects.
- Institutional `docs/solutions/`: none in this greenfield repo; prior-run residuals used as effective memory.

---

## Alternative Approaches Considered

- Separate `THREE.Scene` per location — rejected; more teardown for a 60s film.
- Reschedule Tone Parts every loop — rejected; primary cause of audio stacking in prior runs.
- Subtitles driven by `utterance.onend` — rejected; TTS duration is nondeterministic across browsers.
- Continuous open world without fades — rejected; five distinct places need clear cuts/fades.
