# History — diorama

A city as it was, in 3D: warm, slightly stylised, like a museum model seen from a helicopter. For `diorama` scenes. Read history's
shared rules first: [`README.md`](README.md). Fields: [`../../README.md`](../../README.md) (section 4, `diorama`).

Before designing: load the lemo-opuscar skill and read its styles that fit (see step 1 of [`../../README.md`](../../README.md)).

Lessons to look at: [`references.md`](references.md).

## The feel in one line

Falling out of the clouds onto a living city, then flying through it like a drone: the walls, the domes, the river, all moving.

## Rules

1. **It opens from the map.** The map scene before dives into clouds (`outro` `"clouds"`), the diorama opens in them (`intro`
   `"clouds"`) and falls (`"ease": "arrive"`) until the whole city shows: one flight, no cut.
2. **Never still.** A camera move every 3–4 s; the water, boats, birds and smoke move all the time.
3. **One plate at a time**, two at most, each on the thing the caption names, gone before the next.
4. **Warm and real:** the place's own materials and plants for its period (from sources, not guessed); a hard sun with long
   shadows; haze in the distance.
5. **No flat ground:** fields, groves, roads and banks painted round the city; the frame never shows plain empty colour.
6. **A model on a table** (lemo-opuscar's tilt-shift style): the player adds a sharp band across the middle with blur above and
   below, soft occlusion, cloud shadows sweeping over the land, a little glow and a vignette, and a freshly painted grade. Frame
   so the subject sits in the middle band.

## 1. Scenes

One diorama scene of 15–22 s after a map scene. A typical flight: the fall to the whole city (3–4 s), a push in on its heart
(3 s), a sweep round the main building (3 s), a whip to a second place (1.5–2 s), and a rise to show the city in its land (4 s).

## 2. Picture

The model's own colours (no lesson colours on the buildings); the sides' colours belong to the map. Glazed domes shine.

- **Evening, dawn:** the model brings its own light (`light` in its city file). Cheat the sun round so both faces the camera sees are
  lit: a low sun from one side left the far bank of a valley dark blue, read as a lake. Warm, but not orange: an orange haze over
  ochre ground made the whole picture one flat colour.
- **Mountains:** the ground is a height grid, lit by its slopes; it does not cast shadows on itself (at a low sun it was acne and a
  black valley). Steep relief (cliffs over 150 m, ridges of 400 m and more) or it reads as flat from the helicopter's height.
- **Small villages:** smoke from 2–3 hearths at most (more, at village scale, were white pillars).
- **From a relief** (the region's real land) the scene can fall on into the model: the relief leaves into the clouds (`outro`
  `"clouds"`), the model opens in them. The two look different (real land, a painted model): the white between them is the bridge.

## 3. Motion

- **Fall:** from `dist` about 5000 (above the clouds) to the whole city (about 2300), `fov` from 54 down to 42.
- **Lens:** below the clouds, a long lens: `fov` 30–36 (a wide lens kills the miniature look). Pitch `tilt` 45–55.
- **Push in / sweep:** `dist` 700–1200, `tilt` 45–55, `turn` changing 50–90° over a move.
- **Whip** (1.5–1.8 s, `fov` 36) to a second place, then a slow move there.
- **Rise:** back to `dist` 3000–3600, `tilt` 45–50, to place the city in its land and river.

## 4. Text

Plates: a short name (a building, a gate, a river), and a kicker for what it belongs to. A card for the city itself.

## 5. Writing tips

- Turn the camera to face what the plate names, so the plate's stem stands in the middle of the picture.
- Keep `stats: true` while testing on a modest laptop; remove it once the lesson is done.
- A flight is only done when `npm run check:diorama <id>` passes (the rules: `player/diorama/PERFORMANCE.md`). A pose over
  budget is fixed in the model or the engine, not by flying somewhere easier: `--parts --pose <the pose>` says what costs there.

## Not built yet

- More models (each is code in `player/diorama/`): other cities, battlefields.
- A city icon on the map rising into its model; people in the streets.
