# Video lessons (/lessons)

The Videos section of the Labs. A lesson is a **JSON file**, not a video and not code. The player plays its scenes one after the
other, like a video, and stops on each checkpoint to ask a question. Everything on screen is drawn live from the file, so a lesson is
small, sharp at any size, and easy to change.

This page is the same for **every subject**: what a lesson file can contain, and the steps to make one. How a lesson should **look**
depends on its subject and lives in that subject's styles: see [`styles/`](styles/README.md). Map scenes have their own reference:
[`maps.md`](maps.md).

| You want to… | Read |
|---|---|
| make a new lesson | section 1 (the steps), then the subject's styles, then sections 3–4 as you write |
| write map scenes, make a map | [`maps.md`](maps.md) |
| know what a field does | sections 3–6 |
| change the player's code | section 5 |
| start a subject that has no styles yet | [`styles/README.md`](styles/README.md) |

---

## 1. Making a lesson: the steps

Follow them in order, every time. They keep every lesson at the same level instead of depending on the day.

1. **Read the subject's styles** (`styles/<subject>/`: its `README.md`, the style each scene will use, and the key frames its
   `references.md` points at). None yet: write them first ([`styles/README.md`](styles/README.md)). **Then load the lemo-opuscar
   skill** and read its styles that fit the scene (look, light, motion); the outline names which ones were read. Never skip this,
   for any scene type, 2D or 3D.
2. **Write the outline** as plain text: the scenes in order, one line each (type, the style it uses, what it shows, the caption),
   and where the checkpoints go. Check it against the subject's rules for pacing and scene choice.
3. **Build one scene fully**, the hardest or most typical one, in the full style: its caption, timings, sounds.
4. **Check it** (section 2), then **compare it with the style's reference** (a reference frame, or the rules). If it looks
   flatter, emptier or stiller than the reference, it isn't done. A 3D (`diorama`) scene must also be **within its speed budget**:
   `npm run check:diorama <id>` passes ([`player/diorama/PERFORMANCE.md`](player/diorama/PERFORMANCE.md)); its table goes in the
   report.
5. **Show that one scene** to the user and get it approved before building the rest.
6. **Build the other scenes**, the same way, checking each.
7. **Watch the whole lesson** from start to end, at normal speed, on a modest laptop: pacing, transitions, captions in time with
   what happens, no scene waiting with nothing moving.
8. **Run the checks** (section 2) once more and add the file to `public/lesson-files/index.json`.
9. **After the user approves it,** add it to the subject's `references.md`, and turn what the review taught into rules in the
   styles (editing them, not adding to them: [`styles/README.md`](styles/README.md), "Keeping styles steady").

**Sounds** (every subject; how many and where: the subject's styles): real recordings only, CC0 or public domain, never generated
(they were rejected as wrong-sounding). The user picks them by ear; when the user hands the choice over, choose by listening with
earshot (`rank` against what the moment needs, `find` for the trim, `realness`: "real or pro-produced"; `describe` an ambience, so a
wind that reads as rain is caught), and read the licence on each sound's own page. Sources: Freesound's search page filtered to
CC0 (its previews are public; the Openverse API refuses scripts), Wikimedia Commons. A lesson's sounds go in
`public/lesson-files/sounds/<lesson>/` with a `SOURCES.md` (file, recording, author, page).

## 2. Checking a lesson

- `npx vitest run app/_lessons` opens every lesson in `public/lesson-files/` the way the player does. A file with a mistake is
  refused with a list of what is wrong and where (`scene 4 camera from: "span" must be a number above 0`). It must pass.
- A lesson with a `diorama` scene: `npm run check:diorama <id>` times every camera pose on the graphics card (a frame within
  16.7 ms; as the model opens, the page never frozen over 1 s and the model ready within 4 s; the first frame within 150 ms). It
  must pass on the reference laptop. Over budget: `npm run check:diorama -- --parts --pose <the pose>` says what costs there, and
  the rules are in [`player/diorama/PERFORMANCE.md`](player/diorama/PERFORMANCE.md). When the check says the laptop is hot or busy
  (its "gauge"), let it cool and run it again before changing anything.
- Open the lesson in the app (`/lessons`, the subject's course) and watch it. Screenshots of the important moments are the way to
  compare with a reference frame.
- An imported file shows the same errors when it is added ("Add a lesson file").

---

## 3. The lesson file

### Where lesson files go

| Kind | Where | How it gets in |
|---|---|---|
| The app's own | `public/lesson-files/<id>.json`, listed in `public/lesson-files/index.json` | ships with the next build |
| Imported | the user picks a file ("Add a lesson file" on the lessons page) | kept in the section's storage (desktop: `%APPDATA%\com.examor.app\lessons\`); importing the same `id` again replaces it |

An imported lesson can't reuse the `id` of one of the app's own. Paths inside an app lesson (narration, sounds, map pictures) are
relative to `public/lesson-files/`; an imported lesson needs full links (`https://…`).

### The smallest lesson

```json
{
  "id": "fractions-1",
  "subject": "math",
  "title": "What is a fraction?",
  "lang": "en",
  "color": "#5b4ff0",
  "scenes": [
    { "id": "intro", "type": "title", "kicker": "Lesson 1", "title": "What is a fraction?", "caption": "A fraction is a part of a whole." },
    { "id": "q1", "type": "checkpoint", "question": "Half of 8 is…", "options": ["2", "4", "6"], "answer": 1 }
  ]
}
```

### Its fields

| Field | Required | What it is |
|---|---|---|
| `id` | yes | letters, digits, `-` and `_` (up to 64); unique |
| `title` | yes | shown on the lessons page |
| `subtitle` | | a second line on the lessons page (a period, a chapter) |
| `subject` | | its course: `"math"`, `"history"` or `"geography"`; none: listed under "Other". It also says which style guide applies. |
| `lang` | yes | `"en"`, `"fr"` or `"ar"`. `"ar"` lays the lesson out right to left. (The player's buttons follow the app's language.) |
| `color` | yes | the lesson card's colour, `"#rgb"` or `"#rrggbb"` |
| `settings` | | how free the student is (below); leave it out for a free lesson, like a video |
| `map` | for map scenes | the lesson's one map, shared by all its map scenes ([`maps.md`](maps.md)) |
| `scenes` | yes | the scenes, in order (sections 4–5) |

**Settings** (all optional):

| Field | Default | Effect |
|---|---|---|
| `skipAhead` | `true` | `false`: only what has been watched can be opened or scrubbed to |
| `requireAnswers` | `false` | `true`: a checkpoint must be answered right to go on; no Skip; nothing after an unanswered question opens |
| `sounds` | `true` | `false`: the scenes' sound effects are not played |

---

## 4. Scenes

Every scene has an `id` (unique in the lesson) and a `type`. **Times are seconds from the start of the scene** (`at`, `duration`,
`until`).

| `type` | Shows | Good for |
|---|---|---|
| `title` | a kicker and a big title, word by word | opening a lesson or a chapter |
| `timeline` | dates on a line, drawn from start to end | a sequence of events or steps |
| `compare` | two columns side by side | two systems, two people, two methods, said and meant |
| `map` | a camera moving over the lesson's map | anything that happens in places ([`maps.md`](maps.md)) |
| `diorama` | a camera flying over a 3D model: a city, or a relief (a region's real land) | showing a place as it was: its walls, buildings, river; one region close up where its land matters |
| `checkpoint` | a question | checking what was just seen |

All scenes but checkpoints can also have:

| Field | What it does |
|---|---|
| `caption` | the line under the picture (what the narrator says). It lights up word by word while the scene plays; a scene too short for its caption waits for the reader. One or two short lines. |
| `audio` | a narration file. The scene does not end before it does. |
| `sounds` | sound effects at moments: `[{ "src": "sounds/click.mp3", "at": 2.5, "volume": 0.6 }]`. None by default. |
| `hold` | seconds to stay on the last picture before the next scene (default 1.5) |

A scene lasts as long as its animation (its latest `at + duration`), its caption and its narration, whichever is longest, plus its
`hold`.

### `title`

```json
{ "id": "t1", "type": "title", "kicker": "Chapter 2", "title": "Adding fractions" }
```

### `timeline`

```json
{ "id": "tl", "type": "timeline", "title": "The steps", "highlight": 2,
  "events": [ { "year": "1", "label": "Same denominator" }, { "year": "2", "label": "Add the tops" }, { "year": "3", "label": "Simplify" } ] }
```

`year` is the short text on the line (a date, a step number); `highlight` is the index of the event lit up at the end (0 = the first).

### `compare`

```json
{ "id": "c1", "type": "compare", "title": "Two methods", "order": "pairs", "step": 1.4,
  "sides": [
    { "title": "Drawing", "kicker": "Method 1", "color": "#3f7fe0", "items": ["Cut the shape", "Count the parts"] },
    { "title": "Computing", "kicker": "Method 2", "color": "#d8392f", "count": { "from": 0, "to": 4, "label": "parts" },
      "items": ["Divide", "Multiply"] }
  ] }
```

| Field | What it is |
|---|---|
| `sides` | exactly two columns: `title` (required), `kicker`, `color`, `person` (`name`, `role`, `image`: a full link or a path from the site root like `/lesson-files/people/…`; no image: a silhouette), `count` (a number counting `from` → `to`, with a `label`), `items` (points), `at` (when the column comes in) |
| `order` | `"pairs"` (default): the points in turn, one per column; `"sides"`: all of a column's points before the next's |
| `step` | seconds between two points (default 1.4) |

### `checkpoint`

A question. Wrong: try again, watch the `replay` scene again, or Skip (unless `requireAnswers`).

```json
{ "id": "q2", "type": "checkpoint", "question": "1/2 + 1/4 = ?", "options": ["2/6", "3/4", "1/8"],
  "answer": 1, "explain": "1/2 is 2/4, and 2/4 + 1/4 = 3/4.", "replay": "c1" }
```

`answer` is the index of the right option (0 = the first); at least two options. `replay` must be a scene **before** the
checkpoint (default: the scene just before). `explain` is shown once it is answered right. A checkpoint has no caption, audio or hold.

### `map`

The camera moving over the lesson's map. Everything about map scenes and the map is in [`maps.md`](maps.md).

### `diorama`

A camera flying over a 3D model (`player/diorama/`; what each model is: its `README.md`): a city or village built in code
(`"baghdad-762"`, `"aures-1954"`; their named points in `core/types.ts`, `CITIES`), or a relief, a region on its real land made from
data (`"<name>-relief"` for each spec in `core/reliefs/`, whose `places` are its named points and `paths` its lines;
[`maps.md`](maps.md), section 6).

```json
{ "id": "city", "type": "diorama", "model": "baghdad-762", "intro": "clouds",
  "camera": { "from": { "look": [0, 0], "dist": 5200, "tilt": 4, "fov": 54 },
              "to": { "look": [0, 0], "dist": 2350, "tilt": 14, "fov": 42 }, "at": 0, "duration": 3.6, "ease": "arrive",
              "then": [ { "to": { "look": [0, 0], "dist": 900, "tilt": 38, "turn": 30 }, "at": 4, "duration": 3.2 } ] },
  "labels": [ { "anchor": "dome", "kicker": "Palace of the Golden Gate", "text": "The Green Dome", "at": 6, "until": 10 } ] }
```

| Field | What it is |
|---|---|
| `model` | which model |
| `camera` | like a map scene's, but each pose is `look` (`[east, south]`, metres from the model's centre), `dist` (metres from that point), `tilt` (0 = straight down, up to 80), `turn` (the way it faces, degrees clockwise from north), `fov` (the lens, default 40; wider feels faster) |
| `intro` | `"rise"` (default, out of the dark) or `"clouds"` (out of the white a map scene's `"clouds"` outro ended in) |
| `outro` | `{ "kind": "dive" }` or `{ "kind": "clouds" }` (into the clouds, into a diorama scene with `"intro": "clouds"`; give this one `"hold": 0`), as on the map |
| `labels` | a name plate on a stem over a named point: `anchor`, `text`, `kicker`, `at`, `until`. Near the top of the picture it hangs below its point. |
| `lines` | a glowing line drawn along a named line of the model (a zone's edge, a route): `path`, `at`, `duration` (default 2), `color` (default fire orange) |
| `pulses` | rings spreading on the ground from a named point, the same size on the screen at any height: `anchor`, `at`, `count` (1–3, default 2), `color`; at most three in a scene |
| `cards` | as on the map |
| `stats` | `true` shows the frame rate and the quality chosen (for testing; leave it out of finished lessons) |

The model is built as the lesson opens (about half a second), then made ready on the graphics card in the background, in short
steps (about 3 s): **a diorama scene never comes in the first 5 s of a lesson** (open with a title or a map scene). The picture gets
a finish that makes the city read as a model on a table: a sharp band across the middle with blur above and below (tilt-shift),
soft occlusion, cloud shadows, glow, a grade (`player/diorama/post.ts`). The drawing watches its own speed and, on a computer slower
than the reference, steps down (no occlusion, fewer pixels, no glow, simpler far palms nearer, no shadows, the blur last), so the
motion stays smooth. Examples: the subject's `references.md`.
That step-down is only a safety net: every diorama scene must meet its speed budget at full quality
([`player/diorama/PERFORMANCE.md`](player/diorama/PERFORMANCE.md), checked by `npm run check:diorama`).

---

## 5. How the player works (for code changes)

- `core/` — the lesson format (`types.ts`), its checks (`parse.ts`), progress and the rules of skipping and answering
  (`progress.ts`), loading (`library.ts`), map geometry (`geo.ts`).
- `player/Player.tsx` — plays the scenes, the scrubber, captions, narration, full screen.
- `player/scenes.tsx` — the title, timeline and compare scenes; `player/MapView.tsx` — the map scene; `player/DioramaView.tsx` —
  the diorama scene, drawn by `player/diorama/` (`engine.ts`: one three.js renderer kept for the lesson, sky, sun, clouds, the speed
  watch; `core/` and `parts/`: the building pieces, one folder per kind and one file per style; `cities/`: the models; its
  `README.md` lists every part). Before changing anything there, read its `PERFORMANCE.md`; save the code as it is
  (`npm run check:diorama -- --snapshot`), and after the change compare (`-- --compare --quick`, and `--shots` when it may show),
  then run the full check (PERFORMANCE.md, "Working on speed").
- `player/mapgl.ts` — the map's drawing, on the graphics card (WebGL 2): one canvas kept for the whole lesson, redrawn only on
  frames where something on the map changed. The camera's tilt, turn and drift move the canvas as a whole (CSS), which costs nothing.
  Text is drawn once by the browser into small pictures (`player/maplabels.ts`), so Arabic is shaped right. The world's coarse
  picture is loaded as the lesson opens and never dropped; a map scene stays dark until it is ready, so a map never shows holes.
- Each scene builds one paused GSAP timeline; the player plays, pauses and seeks it. A scene never decides when to go on.
- A new scene type: add it to `core/types.ts`, check it in `core/parse.ts` (and `progress.ts` if it names regions or places), draw
  it in `player/`, and document it here (section 4, or `maps.md` for map features) with an example.

**Kept apart:** like the other labs, nothing here imports exam making or another lab, only the labs' kit (`app/_labkit`) and the
app's language (`app/_lang`). A test enforces it.
