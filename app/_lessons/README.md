# Video lessons (/lessons)

The Videos section of the Labs. A lesson is a **JSON file**, not a video and not code: the player (`player/Player.tsx`) animates its
scenes with GSAP and pauses on each checkpoint's question. Every file is checked (`core/parse.ts`) before it is played; a file that is
not a lesson says what is wrong and where.

## Where lessons come from (`core/library.ts`)

- **The app's own:** `public/lesson-files/`, each listed in `public/lesson-files/index.json`. They ship with the next build.
- **Imported:** "Add a lesson file" on the lessons page. They're kept in the section's own storage (desktop:
  `%APPDATA%\com.examor.app\lessons\`), so lessons can be added with no new version of the app. Importing a file with the same `id`
  again replaces it, so you can edit a lesson and see it again. An imported lesson can't use the `id` of one of the app's own.

## Writing a lesson

Start from `public/lesson-files/rashidun.json`. Check the app's own lessons with `npx vitest run app/_lessons`.

```jsonc
{
  "id": "my-lesson",          // letters, digits, - and _
  "subject": "history",       // its course on the lessons page: math | history | geography (none: "Other")
  "title": "…", "subtitle": "…",
  "lang": "ar",               // en | fr | ar (ar lays the lesson out right to left)
  "color": "#d9a441",
  "settings": {               // optional; leave out for a free lesson, like a video
    "skipAhead": false,       // only what has been watched can be opened (default true)
    "requireAnswers": true    // a checkpoint must be answered right to go on: no Skip (default false)
  },
  "map": { … },               // only for lessons with map scenes
  "scenes": [ … ]
}
```

| scene type   | what it shows                                                                                         |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| `title`      | a kicker and a big title, word by word                                                                |
| `map`        | the camera moving over the lesson's map; regions growing from a point; places; cards beside the map   |
| `timeline`   | dates on a line drawn from start to end; one can be lit up                                            |
| `compare`    | two columns (two systems, two leaders, said and meant): a heading, a person, a number counting, points |
| `checkpoint` | a question; wrong → try again, watch the `replay` scene again, or Skip (unless answers are required)  |

A map scene can also have: `year` (a big year over the darkened map, then it shrinks away), `focus` (everything but some regions
fades back), `lines` (drawn from start to end; `arrow`, `bend` for an arc, a `label`), `pulses` (rings spreading from a place; `big`:
a flash) and `points` (a number and a title on a pointer above or `below` a place). A region can be `hatch`ed (held, not owned).

The caption is lit word by word as the scene plays; a scene too short for its caption waits for it. A scene's `sounds` (a file and
a moment each, relative to the lesson's folder) play at those moments; there are none by default, and `"settings": { "sounds": false }`
turns them off. Use only CC0 recordings someone has listened to.

The painted world (`map.tiles`) is made **once** by `scripts/gen-lesson-tiles.py` (Natural Earth 1:10m relief and countries, public
domain: every country painted with its relief, a glowing mid-blue sea) into `public/lesson-files/maps/painted/`, and shared by every
lesson: a coarse picture of the world plus two levels of tiles, of which the player loads only those in view, as sharp as the zoom
needs. A lesson's map script only points at it. `map.labels` are names printed on the map itself, which grow and shrink with it.
(`plates`, single pictures over a box made by `scripts/gen-lesson-texture.py`, are the simpler alternative.) `haze` drifts over the
map, and the regions tint the painting instead of covering it. Regions spread like ink, their
border running ahead. The camera can lean back (`tilt`), turn (`rotate`) and make several moves (`camera.then`), each `smooth`,
`gentle` or a `whip` (with motion blur), over a breathing drift, so a map is never still. A map scene rises out of the dark
(`intro`, or `"none"` to carry on from the map before) and can leave by diving into the next scene (`outro`); the other scenes rise in.

A lesson with no checkpoints is simply a video. Every scene but a checkpoint can have a `caption` (the line under the picture), an
`audio` narration (the scene lasts until it ends) and a `hold` (seconds on the last picture, default 1.5). Times in a scene (`at`,
`duration`, `until`) are seconds from its start. An `audio` path in one of the app's own lessons is relative to `lesson-files/`; an
imported lesson needs a full link.

## Watching

The strip under the picture is the progress and the scrubber: click or drag anywhere on it, inside a scene too. ←/→ move 5 s.
`skipAhead: false` keeps scrubbing to what has already played.

## The map

`map.water` is the seas (land is everything else), drawn over the regions so their coasts come out right without drawing them twice.
Points are `[longitude, latitude]`. The sample's coastlines are drawn by hand and rough; for real lessons, take outlines from an open
dataset (Natural Earth for coasts, historical-basemaps for empires at a date) and simplify them to a few hundred points.

A world map with real countries is written by `scripts/gen-lesson-map.mjs` from a spec (`scripts/lesson-maps/<lesson>.mjs`: regions as
groups of countries, places): it fills the lesson file's `map` with `land`, `borders` and the regions, each group merged into one
outline (see `cold-war.mjs`). `"look": "atlas"` draws it as a dark sea with muted land.

## Kept apart

Like the other labs, nothing here imports exam making or another lab, only the labs' kit (`app/_labkit`, for imported files) and the
app's language (`app/_lang`). A test enforces it.
