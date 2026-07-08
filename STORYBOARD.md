# STORYBOARD — The Last Lantern

## Logline

As afternoon softens into night, young Mira and her grandfather carry a paper lantern across their island — from harbor to forest, village, hilltop, and lakeside — so the beacon can welcome home whoever still sails in the dark.

---

## Narration Script

Timed lines for a ~60s loop. Cue end times leave ≥2s of silence before wrap. Timings match `src/config/timeline.ts`.

| Cue | Start | End | Scene | Line |
|-----|-------|-----|-------|------|
| N1 | 0.5s | 5.5s | Harbor | On the quiet harbor, Mira held the last unlit lantern of the day. |
| N2 | 6.0s | 11.5s | Harbor | Grandfather said the light must reach the lake before the stars woke. |
| N3 | 12.5s | 18.0s | Forest | Through the forest path they walked, soft as falling leaves. |
| N4 | 19.5s | 23.5s | Forest | Soft as falling leaves, they carried the light between the pines. |
| N5 | 25.0s | 30.5s | Village | In the village square, windows began to glow like friendly eyes. |
| N6 | 31.5s | 35.5s | Village | Neighbors lit their lanterns as dusk settled on the cobbles. |
| N7 | 37.0s | 42.5s | Hilltop | Up the hilltop meadow, the wind carried the scent of evening grass. |
| N8 | 43.5s | 47.5s | Hilltop | Fireflies rose to meet them, and the moon found its place. |
| N9 | 49.0s | 54.0s | Lakeside | At the lakeside beacon, Mira struck the match her grandfather kept. |
| N10 | 54.5s | 57.5s | Lakeside | The lantern bloomed — a warm star for anyone still on the water. |

*(Closing beat under credits, unspoken: Night settled gently; tomorrow they would walk again.)*

---

## Scene Table

| # | Location | Duration | Time of day | What happens | Narration |
|---|----------|----------|-------------|--------------|-----------|
| 1 | Harbor dock | 12s (0–12) | Late afternoon | Mira waits on the pier with an unlit paper lantern; Grandfather joins and they set off along the boardwalk. Gulls circle; water laps. | N1, N2 |
| 2 | Forest path | 12s (12–24) | Golden hour | The pair walk a winding trail under swaying pines; butterflies drift; leaves fall. Camera follows their progress. | N3, N4 |
| 3 | Village square | 12s (24–36) | Dusk | They cross the square past cottages; chimney smoke rises; windows begin to glow; a few lanterns light. | N5, N6 |
| 4 | Hilltop meadow | 12s (36–48) | Early night | They crest the hill under a darkening sky; fireflies appear; birds settle; moon rises. | N7, N8 |
| 5 | Lakeside beacon | 12s (48–60) | Night | At the stone beacon by the lake, Mira lights the lantern; the beacon and windows glow; fish ripple the water; film fades toward morning for the loop. | N9, N10 |

**Total:** 60s. Each scene 12s (within 10–15s).

---

## Shot List

### Scene 1 — Harbor dock (0–12s)
- **Start:** Wide from offshore, framing the pier, boats, and warm afternoon sky.
- **Move:** Slow dolly-in toward Mira on the dock; gentle pan right as Grandfather approaches.
- **Frame:** Medium two-shot of Mira + Grandfather with the lantern between them.
- **Why:** Establish place and characters; lantern as story object.

### Scene 2 — Forest path (12–24s)
- **Start:** Low along the path, looking up the trail through tree trunks.
- **Move:** Tracking dolly behind the walkers; slight rise as they pass a bend.
- **Frame:** Follow shot of both characters walking; butterflies in midground.
- **Why:** Journey beat — motion and intimacy of the path.

### Scene 3 — Village square (24–36s)
- **Start:** High-ish establish of the square and cottages.
- **Move:** Ease down and push toward the glowing windows as dusk deepens.
- **Frame:** End on warm window glow with walkers crossing midground.
- **Why:** Show community waking into night; lights-on motif begins.

### Scene 4 — Hilltop meadow (36–48s)
- **Start:** Wide from below the crest, sky dominant.
- **Move:** Crane-like rise and pan with the walkers to the summit; hold on moon/fireflies.
- **Frame:** Silhouette of Mira and Grandfather against twilight, lantern still dark.
- **Why:** Quiet before the payoff; scale of the island.

### Scene 5 — Lakeside beacon (48–60s)
- **Start:** Across the lake toward the beacon stone.
- **Move:** Slow push-in as the lantern ignites; slight pan to catch water reflections and fireflies.
- **Frame:** Close on lit lantern + beacon glow; pull back slightly for the night island tableau before dip-to-black.
- **Why:** Emotional payoff; visual motif of light answered by the island.

**Transitions:** Soft dip-to-black (~0.4s) between scenes; longer dip (~0.6–0.75s) at 60→0 for the loop seam.

---

## Audio Plan

Continuous Tone.js score — gentle, melodic, cozy. One persistent synth graph; mood evolves by filter, tempo, and voicing (no new Parts each loop).

| Scene | Mood | Musical treatment |
|-------|------|-------------------|
| 1 Harbor | Open, hopeful | Soft pad in warm major; sparse plucked motif; light high filter |
| 2 Forest | Intimate, walking | Motif denser; soft woodwind-like sine; mid filter; slight tempo ease |
| 3 Village | Gathering warmth | Add gentle fifths; lower filter opens; soft pulse under pad |
| 4 Hilltop | Hushed, expectant | Thin the texture; minor-tinged color; slower; high airy shimmer |
| 5 Lakeside | Resolved, glowing | Motif returns transformed (brighter, fuller); night pad; soft low drone |

**Evolution:** Day→night maps to darker timbre then a warm resolution when the lantern lights (~48–54s).

**Mix:** Music bus ducks ~8–10 dB during narration cue windows; restores between lines. Narration sits above music.

**Loop:** Transport/music graph stays alive; mood resets to Harbor on wrap. No restacking of Parts. Speech cancelled at seam.
