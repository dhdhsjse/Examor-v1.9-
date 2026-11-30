# Diorama performance: the rules

Every 3D scene must play smoothly on a **modest laptop** (the reference: Intel HD 620 graphics, a 1920 × 1080 screen at 150%), not
only on a fast computer. These rules come from making the first diorama (Baghdad, `3d-test`) fit: it ran at 20–30 frames a second
and froze the page for 6 s as it opened; it now draws a frame in 12–17 ms and never freezes the page for more than 1 s. Every
number below was measured on that laptop.

**Read this before** adding a city or a part, changing `engine.ts` or `post.ts`, or making a lesson with a diorama scene.

## The budget, and the check

| What | Budget | Why |
|---|---|---|
| a frame, at full quality, at every camera pose | **16.7 ms** | 60 frames a second |
| a frame hidden under the white of the clouds a scene opens in (`intro: "clouds"`, its first pose) | **33 ms** | not seen; 30 a second keeps the white's fade smooth |
| the page's longest freeze while a model opens (the build, then each step of the background work) | **1 s** | the page has one thread: the scenes before freeze while it works |
| until the model is ready on the graphics card | **4 s** | its background work must end before its scene begins (never in a lesson's first 5 s) |
| the scene's first frame | **150 ms** | a longer one is a visible jump as the camera dives in |

```
npm run check:diorama            every lesson with a diorama scene (~2 min)
npm run check:diorama 3d-test    one lesson
npm run check:diorama -- --help  the options (below: "Working on speed")
```

It builds each model as the player does (`prepare`, then its background work), then draws each camera pose of each scene and the
points halfway between them on this computer's graphics card, in a headless Edge at the reference screen (1280 × 720 page pixels at
150%). For each pose it gives the frame's time (frames drawn one after the other, as the page does: the best of 5 runs), the page's
own time (JavaScript, three.js sending the drawing calls), and the graphics card's time for each step, from the card's own timers:
**scene**, **shadows** (counted in every frame: the worst case), **clouds**, **ao**, **blur** (tilt-shift), **bloom**, **final**. The
biggest column says which rule to look at. For the opening, it lists the longest steps. Over budget: exit code 1.

- **When:** before and after any change in `player/diorama/`; for a lesson, at step 4 and step 8 of `../../README.md`. Put its
  table in the report to the user. While working on a change, the faster loop is under "Working on speed" (`--snapshot`, then
  `--compare --quick`); never a script of your own to time the engine: what it would measure, an option measures already.
- **Over budget:** `--parts --pose <the pose>` says what costs there, then the rules below say how to cut it.
- **It must pass**, like the lesson tests. A lesson whose 3D scene does not pass is not done, however good it looks.
- Run it on the reference laptop, plugged in, other apps closed. A laptop slows down by up to a third when hot, and a browser
  playing video shares its graphics. The check times a fixed piece of work at its start and end (the **gauge**) and warns when the
  card is slower than its best seen on this computer, or slowed during the run: then the numbers are worse than the code. On a fast
  graphics card, passing means little (it says so).
- The speed watch (`LEVELS`) is a safety net for computers slower than the reference, never a way to meet the budget.

## The rules

1. **No multisampling (MSAA) on the scene's picture.** No `samples:` on render targets. A 2× MSAA half-float target cost **~20 ms a
   frame**. The edges are smoothed in the final pass (FXAA), and not where the tilt-shift blurs them anyway.
2. **Never shade a pixel twice for nothing.** Every layer that covers the screen costs, even hidden: the far ground under the near
   one cost **~5 ms** (it has a hole now). Draw what covers first (the ground has `renderOrder` 0.5, after the buildings and trees;
   the sky dome 2, last, only where nothing is), and give instanced meshes a real position (`core/place.ts`: each square's mesh at
   the middle of its copies), or three cannot sort them nearest first. No background colour to clear: the sky covers the rest.
   A hole is cut in the mesh, never made with `discard` in its shader: a shader that can discard is shaded before the card can
   skip what is hidden (a relief's wide ground, discarded under its fine one, cost ~2 ms looking low over it).
3. **Textures: painted in steps, sent as finished pixels.** A ground painted into a canvas (100,000+ shapes) is drawn by the
   graphics card only when it is sent: the page froze **0.8–3 s** at that moment. Paint on a canvas kept in memory
   (`getContext("2d", { willReadFrequently: true })`), in steps of a few thousand shapes (a generator, one step per task: the city's
   `later`), then send it: **0.3 s** for 4096 × 4096 (64 MB of graphics memory; 2048 when that is enough). Texture sharpening
   (`anisotropy`) 2 at most on near ground (4 cost ~0.8 ms, 8 ~3 ms), 1 on ground under the haze.
4. **Nothing slow while the lesson opens.** The build (`prepare`'s part that blocks) under 1 s: Baghdad's is 0.6 s. Everything else is
   background work in short steps (`later`, then `warm` in `engine.ts`), each timed with `step()` so the check can name it. Never a
   loop of *every grid point × every point of a line*: Baghdad's distance-to-river grids took **4.8 s** that way; `core/distance.ts`
   (a distance transform) gives the same values to under half a metre in 65 ms.
5. **Shaders ready before the scene starts, for the picture they draw into.** three makes a different shader for the screen and
   for a picture (render target): compiled for the wrong one, it is compiled again, blocking, on first use (**1 s**). `warm`
   compiles each for its own (`post.compileAsync`), including the shadow pass's (`casters`), then draws one hidden frame.
6. **Shadows only where they show, and redrawn only when needed.** Faded out high up (a house's shadow is under a pixel there).
   Small things (battlements, birds) and far versions cast none; thousands of small copies cast only near the camera
   (`shadowsWithin`). Nothing that moves casts a shadow (boats, birds): then the shadow map is redrawn only when its frame moves a
   step (`aim`: steps of 12% in size, an eighth in place), not every frame, and its edges do not crawl.
7. **Far away is simpler, by how big it looks.** A far version is chosen by the distance *including the camera's height* and the
   lens (`lod`): from 5 km up the whole city in full was half a million triangles. Only what is drawn by the thousand and dear needs
   one (the palms: 10,000 × 44 triangles); tiny parts vanish (`"none"`); what is painted on the ground (the far groves) is not
   modelled.
8. **The speed watch gives up the dearest thing first.** Its steps (`LEVELS`) follow the measured cost: occlusion, resolution, bloom,
   the palms' reach, shadows, the blur last. Only a change of resolution re-creates the pictures (a jolt); the others are switches,
   and shadows are turned down (`shadow.intensity`), never off (that would compile the shaders again).
9. **On a modest laptop the memory is the limit, not the sums.** Reading a full-size picture once costs **~1 ms** at 1080p, whatever
   the shader does with it. So: the effects work on smaller pictures (occlusion, the blur's points and bloom at half size, the blur
   gathered at quarter size, the clouds drawn at half size), each reads the smallest picture it can, and the 3D is drawn at most at
   1.25 screen pixels per page pixel (1600 × 900 on the reference screen, stretched to 1920 × 1080: under the blur it does not show).

**Not worth time** (measured small): draw calls (up to ~300), triangles (up to ~500k), fog, the shadow filter's radius, the sky.

## Working on speed: the options

Every option is a flag of the same check (after `--`). The loop for a change:

```
npm run check:diorama -- --snapshot                      save the code as it is now ("before")
  … change the code …
npm run check:diorama -- --compare --quick               now and before, in turns in the same page (~35 s)
npm run check:diorama -- --compare --quick --pose to     only the poses named "to…" (~12 s)
npm run check:diorama                                    the full check, before it is done
```

| Option | What it gives | When |
|---|---|---|
| `--compare [base]` | each pose's frame now and before, and the change: `▼ 2.1 faster`, `▲ 1.0 slower` or `≈ same (±0.4)`, the ± being the noise measured in that run; each step's change on the card. `base`: a snapshot (default `before`) or any git commit (`HEAD`, `main`, a hash) | is a change worth it? Both are drawn in turns in one page, so heat and other apps weigh on both alike: a 0.5 ms gain shows, where two separate runs differ by 2–3 ms |
| `--snapshot [name]` | the diorama code (`app/_lessons`) copied aside, to compare with; also takes what is not committed yet | before a change |
| `--quick` | the scenes' own poses only, fewer runs | trying things; the full check before it is done |
| `--pose <text>` | only the poses whose name contains it | one pose over budget |
| `--parts` | what each part costs at each pose (houses, palms, ground, clouds, sky…: the names given in the city, `Many`'s first argument), with how many copies and triangles; parts within the noise are not named. ~10 s a pose | what to work on, at a pose over budget (with `--pose`) |
| `--shots` | a picture of each pose (now and before, side by side), in an HTML page whose link it prints | a change that may show (an effect, a far version, a texture): look before keeping it |

The opening (freeze, ready, first frame) is measured once on each side with `--compare`: only a big change (a quarter) is told apart.
A new city names its parts (`new Many("houses", …)`, `mesh.name = "ground"`) so `--parts` can report them.

## Measuring by hand

The card's own timers (`EXT_disjoint_timer_query_webgl2`, on in Edge) are the reliable way to time a step. Waiting for the card by
reading a pixel back only waits when the target is the screen or an 8-bit picture: from a half-float picture it fails at once, and
the time looks free. `scripts/diorama-perf/probe.ts` shows both.
