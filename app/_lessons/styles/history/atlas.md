# History — atlas

The map style of history lessons: the real Earth as the stage, a camera directed like a film, regions spreading in ink. For
every map scene of a history lesson. Read history's shared rules first: [`README.md`](README.md). Fields: [`../../maps.md`](../../maps.md).

Lessons to look at: [`references.md`](references.md).

## The feel in one line

Flying over the real Earth as over an atlas that comes alive: the camera never stops, and colour floods across the land as the
story is told.

## Rules

1. **The map is the Earth** (`"world": "earth"`) in the `atlas` look, with `haze` and ocean and continent `labels`. Never flat
   colour shapes on a plain sea, never one small picture stretched until it blurs.
2. **Never still.** Something new every 1–2 s (a move, a region, a place, a card); a bigger camera move every 3–5 s.
3. **One journey.** Map scenes join without a cut: the camera carries us from one to the next.
4. **Reveals are animated:** regions spread in from a point (`regions`); `shown` is only for what was already there.
5. **A new period opens with its year** (`year`), big, over the darkened map.
6. **One card at a time**, on the side away from the action.

## 1. Scenes

Map scenes, 8–16 s each, joined into one camera journey across a chapter. A chapter's last map scene leaves with a dive into the
next scene (a compare, a timeline, a title).

## 2. Picture

**The Earth** (`public/lesson-files/maps/earth/`, [`../../maps.md`](../../maps.md) section 3): real land with its relief, the sea
shaded by its depth, today's borders faint for orientation. The land's own colours are quiet (desert, forest, rock); the lesson's
strong colours (the sides, see the shared rules) carry the history.

- Regions **tint** the land; it always shows through.
- **Occupied or controlled** land: the side's colour with `"hatch": true`, never a new colour.
- **Highlight one place or bloc:** `focus` with `keep`, so the rest fades back.
- **Labels:** region labels short (the country or bloc); place names only for places the narration names. Two pointers or labels
  closer than their own width: one goes `below`.
- **Close up (one country, `span` under ~8):** the map gets soft there; where the land itself matters, use a relief scene
  ([`relief.md`](relief.md)). No solid region filling the frame (the picture becomes one flat colour and pulses on it
  vanish): show a country's inner divisions as light lines (`lines`, `#a99f8c`), and fill them only on the pull-out.
- **Night:** `focus` with `keep` naming regions not shown dims the whole world (moonlit relief); events in a fire colour
  (`#ffa53a`) over it. Land whose own colour is close to a side's (red desert next to a red side): dim it, or the two are confused.

## 3. Motion

**Camera** — directed like a film; a slow drift alone is dead.
- **Push in** on what matters (a city, a border), **pull out** to show the consequence (the whole continent changes).
- **Sweep** from one place to the next instead of jumping; lean back (`tilt` 10–40) and turn (`rotate` ±10) a little on the way.
- **Whip** (`"ease": "whip"`, 1.2–1.8 s) for energy at key moments, then a held beat.
- **Zoom with a purpose:** continent (`span` 60–120) → country (20–40) → city (4–10); each zoom answers "where are we now?".
- The player adds a breathing drift under every scene, so even a hold is alive.

**Transitions**
- **Map → map:** the next scene has `"intro": "none"` and its `camera.from` is the last scene's final camera: one continuous move.
- **Map → another scene:** end with `"outro": { "kind": "dive" }`; the next scene rises out of the dark.

**Reveals** — a region's colour spreads like ink from its `from` point (put it where the story starts: a capital, a front), its
border runs ahead and flares, then settles. A reveal takes 2–3 s (`duration`).

## 4. Text on the map

- **Year:** for every new period, `year` at the start of the scene (`at` 0.3, `until` about 2.4), while the camera moves in.
- **Cards:** kicker = date and place, a title of a few words, one line of text or a short quote.
- **Numbered points** (`points`): a yellow number and a short bold title, for 2–4 places to compare.
- **Lines:** fronts, borders and routes in a light colour (`#f2ead8`) or a side's colour, with an `arrow` for movement, a `bend` for
  long routes, a short `label`.

## 5. Writing tips

- **The map:** a spec in `scripts/lesson-maps/<lesson>.mjs` (copy `cold-war.mjs`: `look: "atlas"`, `world: "earth"`,
  `haze: "maps/haze.webp"`, ocean and continent `labels`, regions as groups of countries, places), then the map script
  ([`../../maps.md`](../../maps.md), section 4). A region at a past date that is not made of today's countries (an empire in 650)
  needs its own outline.
- **Plan the journey first:** where each scene's camera starts and ends, so the `intro: "none"` scenes join up.
- **Timing:** place each region, place and card on the word of the caption that names it.
- **Smoothness:** keep fast, close, tilted sweeps short (new tiles stream in as the camera goes).

## Not built yet

- **Wipes** along a direction (an advance from west to east), as another way for a region to come in.
