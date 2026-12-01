# History — relief

One region close up on its real land, in 3D: the mountains, valleys and coast where the story happens, with the lesson's data
glowing over them. For `diorama` scenes on a relief model (`"<name>-relief"`). Read history's shared rules first:
[`README.md`](README.md). Fields and how to make a relief: [`../../maps.md`](../../maps.md), section 6. Lessons to look at:
[`references.md`](references.md).

## The feel in one line

Falling from high over the real land into the place it happened, as a line of light draws where the story is.

## Rules

1. **Real ground only.** Real elevation and imagery; nothing drawn on the land but the lesson's data. What is schematic (a zone
   cut by hand) is the data, not the ground.
2. **Only the data glows**, in its side's colour (rule 1 of the README): a zone's edge, a route. Events at a place are fire
   orange (`#ffa53a`) pulses.
3. **A line is drawn on, never just there:** from its start, over 2 s or more, on the word that names it.
4. **The camera always arrives somewhere:** each move ends on what the caption names, at most two moves before the place itself.
5. **The credit line stays** (the imagery's licence asks for it).

## 1. Scenes

One relief scene for a region where the land matters (8–12 s), between map scenes (the wider story) and, when there is one, the
3D model of the place itself. A typical flight: high over the land round the region (its coast or desert in view), the fall to
the region as its edge is drawn (3–4 s), a push in on one place with its name plate and a pulse (3 s), then into the clouds
(`"outro": { "kind": "clouds" }`, `"hold": 0`) and the model, or a dive into the dark.

## 2. Picture

- The low sun the relief was baked with gives the mountains their long shadows; the map has no other light.
- Thin clouds, open over the place the camera comes down to (the model's `clouds`): they show the height in the fall, and never
  hide the place.
- No region fills on a relief: the land is the picture. Fill a region on the map scenes before or after.

## 3. Motion

- **Fall:** from `dist` 14000–16000 (the land and sea round the region, `tilt` 5–10, `fov` 50) to the whole region (`dist`
  6000–8000, `tilt` 30–35, `fov` 40), `"ease": "arrive"`. Distances are the model's metres: ×50 for the land's.
- **Push in:** to `dist` 1500–2000 on the place, `tilt` 45–50, `fov` 34, turning 10–20° on the way.
- Below `dist` ~1500 the imagery softens: go into the model (a village, a city) for anything closer.

## 4. Text

One name plate, on the place the scene pushes in on (kicker: the zone or region; text: the place). A card for the person or the
event, on the side away from the place. Towns not named by the caption get no plate.

## 5. Writing tips

- Place the line's start (`at`) on the word that names the zone, and the pulse on the word for what happened at the place.
- The zone's edge: the same outline as the lesson's map spec, copied into the relief's `paths`, so map and relief agree.
- Sounds: a soft whoosh for the fall, a drum only if it is one of the lesson's biggest dates, the deep whoosh into the clouds.

## Not built yet

- Labels lying on the land (seas, mountain ranges) that fade with height.
- Rivers and roads as data lines.
- A relief at night (the land dimmed, the data in fire colours), for night scenes.
