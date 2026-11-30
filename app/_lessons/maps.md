# Map scenes and the map

The reference for lessons with **map scenes**: what a map scene and a lesson's map can contain, and how to make a map. A lesson
without map scenes needs none of this. The rest of the lesson format is in [`README.md`](README.md); which map look and camera
habits a subject uses is in its style (`styles/<subject>/`).

| You want to… | Read |
|---|---|
| write a map scene | section 1 |
| set up the lesson's map | sections 2 and 4 |
| know what the world under the map is | section 3 |
| show one region close up in 3D, on its real land | section 6 |
| (re)make the shared pictures | section 5 |

---

## 1. The map scene

The camera moving over the lesson's map (section 2): regions spreading like ink, places, lines, pulses, numbered points, cards beside
the map, a big year or label. A full example, then every field:

```json
{
  "id": "m-nile", "type": "map",
  "camera": {
    "from": { "center": [31, 20], "span": 60, "tilt": 30 },
    "to":   { "center": [31, 26], "span": 18, "tilt": 10 }, "at": 0.3, "duration": 3, "ease": "smooth",
    "then": [ { "to": { "center": [31.2, 30], "span": 6 }, "at": 4, "duration": 2, "ease": "whip" } ]
  },
  "year": { "text": "3000 BC", "at": 0.3, "until": 2.4 },
  "shown": ["egypt"],
  "regions": [ { "region": "delta", "at": 4.5, "duration": 2 } ],
  "places": [ { "place": "cairo", "at": 5 } ],
  "lines": [ { "points": [[32.9, 24.1], [31.2, 30]], "arrow": true, "at": 1, "duration": 3, "color": "#7fd3ff",
               "label": { "text": "the Nile flows north", "at": [33.5, 27] } } ],
  "pulses": [ { "place": "aswan", "at": 2, "count": 2 } ],
  "points": [ { "place": "giza", "n": "1", "title": "Giza", "at": 6, "below": true } ],
  "focus": { "keep": ["delta"], "at": 7 },
  "cards": [ { "at": 6.5, "kicker": "Lower Egypt", "title": "The Delta", "text": "The river splits into branches.", "side": "start", "until": 10 } ],
  "outro": { "kind": "dive" },
  "caption": "The Nile flows north, from Aswan to the sea."
}
```

**The camera.** A camera is `{ "center": [longitude, latitude], "span": degrees of longitude across the screen, "tilt": 0–60, "rotate": degrees }`.
Smaller `span` = closer (300 ≈ the whole world, 30 ≈ a country, 5 ≈ a city). `tilt` leans the camera back for an oblique view
(0 = straight down); `rotate` turns it (clockwise). The camera starts at `from`; `to` is the first move (`at`, `duration`, default
4 s, `ease`); `then` lists the moves after it, each with its own `at`. Eases: `"smooth"` (default), `"whip"` (fast in the middle),
`"gentle"`, `"arrive"` (fast at once, then a soft stop: for a move that carries on from the scene before). Zooms feel even from world to city. On top of the moves the camera always drifts a little, so the map is never still.

| Field | What it does |
|---|---|
| `shown` | regions already there when the scene opens |
| `regions` | regions that spread like ink from their `from` point during the scene: `region`, `at`, `duration` (default 3). The border runs ahead of the colour and flares as it fills. |
| `known` | places already there when the scene opens |
| `places` | places that appear (a dot, a ring, the name above): `place`, `at` |
| `lines` | drawn from the first point to the last: `points` (at least two), `at`, `duration` (default 2), `color`, `arrow` (an arrowhead leads it), `bend` (a two-point line becomes an arc: + left, − right, as a share of its length), `label` (`text`, `at`, shown once drawn) |
| `pulses` | rings spreading from a place (something happens there): `place`, `at`, `count` (rings, default 2), `color`, `big` (with a flash) |
| `points` | a numbered pointer above (or `below`) a place: `place`, `title`, `n` (its number, in yellow), `at` |
| `focus` | everything but the regions in `keep` fades back, from `at` |
| `cards` | a card beside the map: `at` (required), `kicker` (small, gold), `title` (required), `text`, `side` (`"start"` or `"end"`, default end), `until` (when it leaves; else it stays) |
| `year` | a big text over the darkened map (`text`, `at`, `until`): it settles in, grows slowly, then the camera goes through it (a date, a period, a big label) |
| `intro` | `"rise"` (default): the scene rises out of the dark; `"none"`: it carries on from the map scene before (start this scene's camera where the last one ended) |
| `outro` | `{ "kind": "dive", "at": … }`: the camera plunges into the map as it goes dark, into the next (non-map) scene. `"kind": "clouds"`: it plunges into clouds rushing past and ends in white, into a `diorama` scene with `"intro": "clouds"` (give this map scene `"hold": 0`). Default `at`: the end. |

Regions and places are named in the lesson's `map`; a scene only refers to them by name.

**Joining scenes.** Map → map with no cut: give the next scene `"intro": "none"` and make its `camera.from` the last scene's final
camera. Map → another type: end the map scene with `"outro": { "kind": "dive" }`. Map → a 3D model: `"outro": { "kind": "clouds" }`
and `"hold": 0`, then the diorama scene with `"intro": "clouds"`, its camera starting high and falling (`"ease": "arrive"`).

**Smoothness.** The map is drawn on the graphics card and stays smooth with many regions, lines and moves. What costs most is the
camera sweeping fast, close up and tilted, over the world's tiles (new tiles stream in): keep such sweeps short.

---

## 2. The map

A lesson has one `map`; its map scenes show parts of it. Points are always `[longitude, latitude]` in degrees.

```json
"map": {
  "look": "atlas",
  "world": "earth",
  "haze": "maps/haze.webp",
  "labels": [ { "text": "Red Sea", "at": [38, 20], "size": 1.2, "rotate": -55, "kind": "sea" } ],
  "water": [],
  "regions": {
    "egypt": { "shape": [[25, 31.5], [34, 31.3], [35, 22], [25, 22]], "from": [31, 26], "color": "#d9a441",
               "label": { "text": "Egypt", "at": [29, 26] } },
    "delta": { "shape": [ [[29.5, 31.5], [32.3, 31.3], [31.1, 30]], [[33, 31], [33.5, 31], [33.2, 30.6]] ], "from": [31.1, 30.2],
               "color": "#3fae6a", "hatch": true }
  },
  "places": {
    "cairo": { "name": "Cairo", "at": [31.24, 30.04] },
    "giza":  { "name": "Giza", "at": [31.13, 29.98] },
    "aswan": { "name": "Aswan", "at": [32.9, 24.1] }
  }
}
```

| Field | What it is |
|---|---|
| `regions` | areas that can be shown or revealed. `shape`: one outline (a list of points) or several (a list of outlines: a country and its islands, a group of countries). `from`: where it spreads from. `color`. `label` (`text`, `at`). `hatch`: drawn in stripes. |
| `places` | named points: `name`, `at` |
| `look` | `"atlas"` (dark blue sea, light labels) or `"parchment"` (default: pale land on a dark sea, dark labels) |
| `world` | the shared world map under everything, by name: `"earth"` (section 3). With it, regions tint the land instead of covering it. The player reads that map's own index when the lesson loads, so a new picture of the world reaches every lesson at once. (Older lessons copied the index into a `tiles` field; it still works.) |
| `haze` | a picture of haze drifting over the map (`maps/haze.webp`, made by `scripts/gen-lesson-haze.py`) |
| `labels` | names printed on the map itself (oceans, continents), which grow and shrink with it: `text`, `at`, `size` (degrees of latitude, default 3), `rotate` (degrees), `kind` (`"sea"`: italic blue-white; `"land"`, default) |
| `water` | seas, lakes and gulfs as outlines, drawn over the regions so their coasts come out right (required; `[]` with `world`) |
| `land` | the land as outlines, when there is no `world` (else a pale block stands for the land) |
| `borders` | lines between countries (not drawn over a `world`: they are in its picture) |
| `islands` | outlines drawn over the water |
| `rivers` | lines |

Which look and which extras to use is decided by the subject's style (`styles/<subject>/`).

## 3. The Earth

`public/lesson-files/maps/earth/` is the real world, made **once** and shared by every lesson: Sentinel-2 cloudless imagery for the
land, its relief shaded from real elevation (lit from the north-west, as map makers do), the sea shaded by its real depth (navy far
out, teal over the shelves), today's borders as faint light lines for orientation. The same sources and colours as the 3D reliefs
(section 6), so a map scene and a relief look like one place. A coarse picture of the world plus two levels of sharper tiles (20 and
48 pixels a degree), of which the player fetches only those the camera needs. A lesson names it (`"world": "earth"`);
remaking it (the script below) changes every lesson's map at once. Its credit line (the imagery's licence asks for it) is shown in a corner of every map
scene that uses it.

## 4. Making a map with real countries

Don't draw coastlines by hand. Write a short **spec** and let the script build the map from Natural Earth (public domain):

```
node scripts/gen-lesson-map.mjs scripts/lesson-maps/<lesson>.mjs public/lesson-files/<lesson>.json
```

The spec (copy `scripts/lesson-maps/cold-war.mjs`) names each region as a **group of countries** (ISO 3166 numeric codes, e.g.
`"818"` Egypt, `"840"` the USA; `"276W"` / `"276E"` West and East Germany), with its colour, start point and label, plus the places,
the map labels, `world` and `haze`. A region smaller than a country (a province, a military zone) is cut out of it by `clip`, a
convex outline drawn by hand (`[lon, lat]` points; regions that share corner points meet without a gap). A lesson that comes close to
one country (`span` under ~8) gives that country's outline as `rings` instead of `countries`, from Natural Earth 1:10m (the
1:110m coast is visibly off up close). The script merges each group into one outline, simplifies it, and writes the lesson's whole
`map`
(it replaces the old one; the scenes are kept). Run it again after changing the spec. Without `world` in the spec it also writes
`land` and `borders`, for a flat map.

---

## 5. Scripts

| Script | Does | When |
|---|---|---|
| `scripts/gen-lesson-map.mjs` | writes a lesson's `map` from a spec (section 4) | each new map lesson, each change to its regions |
| `scripts/gen-lesson-earth.py` | makes the Earth's tiles in `maps/earth/` (section 3; needs Python with numpy, scipy, Pillow, and the borders from `node scripts/gen-lesson-map.mjs --countries <file>`) | once; only to change the world itself |
| `scripts/gen-lesson-haze.py` | makes `maps/haze.webp` | once |
| `scripts/gen-lesson-relief.py` | makes a relief's data (section 6) | each new relief |

---

## 6. Relief: one region in 3D, on its real land

The Earth's tiles stop at 48 pixels a degree: up close (`span` under ~8) they get soft, and the land is flat. Where a lesson
comes close to one region and its land matters (mountains, valleys, a coast), the scene can be a `diorama` on a **relief** instead:
the region's real elevation and real satellite imagery, the heights exaggerated (×3) and lit by a low sun whose shadows are baked
into the picture (so nothing shimmers in flight), the sea shaded by its real depth. Over it, only the lesson's data glows: a zone's
edge drawn on (`lines`), rings on a place (`pulses`), name plates (`labels`), cards. It is a map, not a model on a table: its
tilt-shift is gentle, the cloud layer thin and open over the place the camera comes down to. A relief scene usually opens high up
(the land and the sea round the region), falls to the region as its edge is drawn, then pushes in on one place; it can leave into
the clouds, into a 3D model of a village or city there (`"outro": { "kind": "clouds" }`).

**Making one: data only.** A spec, `app/_lessons/core/reliefs/<name>.json` (copy `aures.json`): the centre (`origin`), the scale
(`unit`: metres of land for one metre of the model, 50), the exaggeration, the sun, two levels (a **wide** one, the land around,
~800 km, imagery zoom 9; a **fine** one where the camera comes close, ~160 km, imagery zoom 11), its `places` (`[lon, lat]`: what
labels and pulses name) and its `paths` (lines: a zone's edge, copied from the lesson's map spec so the two agree). Add it to
`core/reliefs.ts` (one import), then

```
python -I scripts/gen-lesson-relief.py <name>
```

downloads the tiles once (cached; each URL logged) and writes `public/lesson-files/maps/relief/<name>/`: each level's picture
(`.webp`) and heights (`.bin`), and `meta.json`; about 2.5 MB. A lesson shows it as the model `"<name>-relief"`. Cameras are in the
model's metres (×50 for the land: `dist` 7000 is 350 km away). It must pass `npm run check:diorama` like any model.

**Sources and credit.** Elevation and sea depth: AWS Terrain Tiles (free, with credit). Imagery: Sentinel-2 cloudless **2016** by EOX
(CC BY 4.0; later years are non-commercial: never use them). The credit line is shown in a corner of the scene (the model's
`credit`). Not usable: Google, Bing, Esri, Mapbox or Maxar imagery, or any picture made by an image generator.
