# History lessons: style

The look of every history lesson. Written from the reference videos in `lesson-refs/topics/history/` (local only, not in git).
These are **inspiration, not templates**: take the mood, colours, motion and pacing; never copy their logos, channel branding,
layouts frame for frame, or their artwork. Every visual we ship is drawn in code by us, or is public-domain art we have checked.

## How we work (learned the hard way: the first Cold War lesson was rejected)

1. **One scene first.** Build one scene in the full style, show it, get it approved; only then the rest of the lesson.
2. **Match a reference frame.** For each scene pick the reference frame it should feel like, and check a screenshot of ours next to
   it before showing anything. If ours looks flatter, emptier or stiller, it is not done.
3. **No flat maps.** A real terrain picture under the shapes (see Maps). Flat colour polygons on a plain sea are not this style.
4. **Never still.** Something moves in every frame: the camera, haze, particles, glows, a line being drawn.
5. **Sounds are approved by ear.** Few, real CC0 recordings, a few variations each; the user picks them. No default sound on every event.
6. **Real people.** Public-domain portraits, cut out and graded to the look (or images in the 3D reference style). Never a silhouette.
7. **Quiet captions.** Small text, no heavy box (see Text).
8. **Direct the camera.** Push in, pull out, sweep, whip: moves with intent and energy, not slow drifts (see Camera).
9. **No hard cuts between map scenes.** The camera carries us from one scene to the next (see Transitions).
10. **Reveals are animated.** Colour bleeds, wipes and glows into a region; never a plain circle growing (see Reveals).
11. **Sharp maps at every zoom.** One high-resolution map set, made once and reused, cut into tiles; never one small picture
    stretched (see Maps).
12. **lemo-opuscar is our guide for motion and style.** Read its relevant styles before designing a scene, follow them, and keep within
    its licence: what we make is ours, but its style texts (`STYLE.md` and other docs) are never copied into this project.

Review history: round 1 (whole lesson) rejected; round 2 (1945 scene) "much better" but the camera was dead, the map blurry when
zoomed, scenes joined by cuts, and colour reveals flat.

## The feel in one line

A living atlas: the camera never stops moving, the map is always the stage, and something new appears every second or so.

## 1. Maps (the main stage)

Three map moods, one per kind of moment. A lesson may use all three.

| Mood | When | Look |
|---|---|---|
| **Atlas** | overview, "Europe in 1618", who rules what | painted terrain (dark blue sea with a soft glow at the coasts, muted green/ochre land), old-atlas serif place names spaced wide (`S W E D E N`), dark vignette at the edges |
| **War** | a battle, troop movements | warm parchment or dark-green relief seen close up, roads and woods, units as small coloured blocks in rows, flag markers on poles, a small clock or date badge in a corner for the time of day |
| **Relief** | geography matters (mountains, passes, rivers) | pale grey shaded relief, almost white; the one country in focus in strong colour with a thin white or yellow outline, everything else faded |

The texture is a real picture of the Earth placed under the vector shapes and colour-graded per mood (darker, less saturated for
the atlas; warm for war). The vector shapes only add colour, borders and glow on top; the terrain must show through them.

**Quality and look (round 4):** the map is the **painted world**, made once by `scripts/gen-lesson-tiles.py` and shared by every
lesson: every country painted in its own muted colour (no two neighbours alike) with the relief showing through, mottled painterly
blotches and grain, a mid-blue sea with mottled depth and a wide soft glow along the coasts, a light rim on the coastlines, fine
painted borders (Natural Earth 1:10m, so they are precise up close). It is cut into tiles at three levels (8, 20 and 48 pixels a
degree), loaded only where the camera looks. The patchwork follows today's borders as decoration; each lesson's strong colours carry
the history. Names of seas and continents are printed on the map (`map.labels`). Tried and rejected: one small world picture
(blurry when zoomed), flat colour polygons, a dark graded relief with only a few countries coloured (dull next to the reference).

Rules that hold in all three:
- **Colour = side.** Each faction gets one flat, saturated colour (red, blue, yellow, green, purple). The same faction keeps its colour for the whole lesson.
- **Conquest and occupation:** a region floods with its colour (see Reveals). For "occupied" or "under control of" use **diagonal hatching** over the colour, not a new colour.
- **Highlight one place:** brighten it, give it a white outline, and dim the rest of the map.
- **Danger / war spreading:** deep red fill plus small animated flames or smoke puffs on the cities (drawn in code, kept small).
- **Place names:** serif, letter-spaced, slightly transparent, like they are printed on the map; they stay the same size on screen at any zoom (the player already does this).

## 2. Camera

A slow drift alone is "dead" (tried). The camera is directed like a film:
- **Push in** on what matters (a city, a border) and **pull out** to show the consequence (the whole continent changes).
- **Sweep** across the map from one place to the next instead of jumping; slight curve and tilt in the path, not a straight line.
- **Whip / fast moves** with strong easing (fast in the middle, soft at both ends) for energy at key moments, then a held beat.
- **Rhythm:** alternate fast moves and calm holds; something moves every 0.5–1.5 s, a bigger move every 3–5 s.
- **Under everything** a gentle breathing drift so even a hold is alive.
- **Zoom with a purpose:** continent → country → city; each zoom answers "where are we now?".

## Transitions between scenes

Hard cuts between map scenes are not allowed (tried: felt cheap). The camera carries us:
- **Map → map:** the last scene's camera flies straight into the next scene's first view (one continuous move), or zooms through a
  place into the next map.
- **Map → title / comparison:** zoom into the map until it fills with light or darkness, then the next scene rises out of it; or the map
  blurs and recedes behind the new scene.
- **Into documents / paintings:** paper-burn, ink-wipe or smoke wipe (see Effects).
- Every transition has motion and lasts about 0.6–1.2 s; a plain fade is the last resort.

## Reveals (colour on the map)

A plain circle of colour growing is flat (tried). A region comes alive:
- **Ink bleed:** the colour spreads from its start with a soft, uneven, irregular front (like ink on paper), not a hard circle.
- **Border first:** a bright line runs around the border, then the colour fills inside it.
- **Glow:** a flare of light along the border as it completes, then it settles; the region can pulse softly while it is the subject.
- **Wipes** along a direction (an advance from west to east) for conquests and invasions.
- The colour tints the terrain (never a flat sheet over it).

## 3. Text on screen

- **Big year title:** a huge, thin, elegant serif number (`1618`) over a dimmed, vignetted map, then it shrinks away as the camera moves in. Use for every new period.
- **Captions:** small, one or two short lines low on the screen, light text with a soft shadow, no heavy box. The word being read can
  brighten a little, never a big filled karaoke box (tried: too big and loud for this theme).
- **Chapter / numbered points:** a bright yellow number next to a bold white title (`1. Geography`) with a thin pointer line to the place on the map.
- **Labels on the map:** short, attached to the thing (a city, an army), with a pointer line if the place is small.

## 4. People

- A **portrait cut out** (no background) slides in from the side over the map, with a small ornate nameplate under it (name + role or side).
- The nameplate's colour matches the person's side on the map.
- Use only portraits that are public domain (old paintings and engravings), and note the source.

## 5. 3D and buildings

Warm, clean, slightly stylised 3D, like a museum model, not photoreal:
- **Diorama view:** a whole city seen from above at an angle (for example a round walled city), sandstone and terracotta walls, green and turquoise domes, palm trees, soft golden light, light haze in the distance.
- **Label plaques:** names on ornate framed plaques that float above the place or sit in the corners pointing to the regions around.
- **Map → model:** a city starts as a small building icon on the flat map, then the camera dives in and it rises into the 3D model. This "map to model" move is the signature shot.
- **Ground level** moments: an arch or a mosque at sunset, a few small figures for scale.

## 6. Effects

- **Old document / engraving:** sepia paper texture, a dark burnt vignette, period engravings. Characters or ideas appear in **oval medallion frames** with a thin ink-coloured arrow pointing to who they belong to. Smoke or dust puffs wipe one picture into the next.
- **Battle art:** a period painting with a slow push in and drifting smoke, for one or two seconds of drama between map moments.
- **Fire / smoke** on map cities for war (small, looping).
- **Pop-in** for labels and numbers (a quick scale up with a slight overshoot).

## 7. Sound

- Few sounds, only on key moments (a year appearing, a big camera move, an explosion), never on every label.
- Real recordings, CC0 only (Openverse filtered to CC0), with 2–3 variations so nothing repeats; the user listens and approves.
  Earshot's generated sounds were rejected as wrong-sounding.
- Calm, steady background music (around 110–120 BPM), kept low under the voice.

## 8. What the player can do today, and what is missing

Built (`app/_lessons/core/types.ts`, first used by the Cold War lesson): the atlas map with real countries
(`scripts/gen-lesson-map.mjs`) on a painted terrain picture with drifting haze (`scripts/gen-lesson-texture.py`), several camera
moves per scene with a breathing drift, regions that grow from a point and tint the terrain (hatched for occupied land), focus (the
rest dims), the big year title, lines drawn on the map with arrows, pulses and flashes, numbered points, cards, quiet captions, the
compare scene, per-scene sounds (none by default).

Round 3 (built, waiting for review): plates (a 7920 px world and a 50 px-per-degree Europe and Middle East from Natural Earth 1:10m,
made once and reused), a directed camera following the Satellite Briefing grammar from lemo-opuscar (oblique opening, dive, whip
pans with motion blur, push-ins, climb back, a breathing drift, a horizon when leaning back), ink-bleed reveals with the border
running ahead, scenes rising out of the dark and a dive outro into the next scene.

Not built yet (new work before a lesson can use it):
- the war and relief map moods, fire and smoke
- units and flags that move along paths (battles)
- portrait cut-outs sliding over the map (the compare scene has medallions only)
- document / engraving scenes with medallions and arrows
- 3D city dioramas and the map → model move
