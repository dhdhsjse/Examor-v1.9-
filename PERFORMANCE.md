# Performance baseline

Measured **2026-12-01** on this machine, before any speed work. After each fix, add an **After** column next to **Before**
(same commands, same machine, nothing else heavy running) so the numbers can be compared.

**What was measured**

| | |
|---|---|
| Code | branch `1november`, commit `22a2165`, plus the uncommitted edits to `public/lesson-files/1-november.json` and `cold-war.json` |
| Build | `npm run build` (static export to `out/`): 349 JS files, 12.1 MB of JS in total |
| Served by | `perf/serve.mjs`, a plain local file server on `127.0.0.1:4321` with no compression and `Cache-Control: no-cache`, like the desktop app reading `out/` from disk |
| Browser | Microsoft Edge 158.0.4370.45, the same engine as WebView2. It stands in for the Tauri window; the Tauri app itself was not measured |
| Lab tool | Lighthouse 13.6.0 (run with `npx`, not added to the project), median of 3 runs per page |
| CPU | Lighthouse's CPU benchmark for this PC is about 450–650 (it warns that the CPU is slower than it expects). Re-run on the same PC for After |

## The 5 pages

Chosen from the reported problem, which is moving between the big sections:

1. `/`: the home screen, where the app opens
2. `/labs`: the Labs hub
3. `/lessons`: video lessons (the reported slow switch labs → lessons)
4. `/exams`: the exam editor (the largest page)
5. `/chemistry/3d`: the heaviest 3D lab (three.js). Swap it for `/lab`, `/biology` or `/electricity` if another lab matters more.

## Endpoints: none

Examor has **no HTTP API and no database**. It is a static export, and its data lives in `localStorage`. So "average and slowest response
time" and "database queries per request" don't apply: **0 database queries** everywhere.

The closest equivalents are measured below:
- **Local data files** that pages load with `fetch`. `/lessons` reads `lesson-files/index.json` and then every lesson JSON when it opens.
- **The one Tauri command**, `export_pdf` (`src-tauri/src/lib.rs`), is **not measured** (it needs the running desktop app; steps below).

### Before: local data files (10 loads each, `node perf/dataload.mjs 10`)

| File | Size | Average | Slowest | DB queries | After |
|---|---:|---:|---:|---:|---|
| `lesson-files/index.json` | 0.1 KB | 13.6 ms | 61.7 ms | 0 | |
| `lesson-files/cold-war.json` | 196 KB | 9.3 ms | 17.2 ms | 0 | |
| `lesson-files/1-november.json` | 127 KB | 13.4 ms | 18.6 ms | 0 | |
| `rdkit/RDKit_minimal.js` | 104 KB | 11.3 ms | 17.9 ms | 0 | |
| `rdkit/RDKit_minimal.wasm` | 7,207 KB | 44.7 ms | 84.2 ms | 0 | |
| Tauri `export_pdf` | – | not measured | not measured | 0 | |

These are times from Node to the local server. They show reading the files is not the bottleneck; parsing and using them in the page is
not included.

**To measure `export_pdf`:** run the desktop app (`npm run tauri dev` is fine for a rough number, a release build is better), open DevTools
in the app window (right-click → Inspect), export the same exam 5 times, and note each time in the Performance panel or with
`console.time` around the export button click.

---

## Before: section switches in a real window (the slowness you feel)

Every section switch is a full page load (plain `<a href>` links). `perf/switch.mjs` opens a **visible, unthrottled** Edge window,
clicks the real links, and times **click → the next section's first usable element exists**. That is the "Ready" column. The "Settled"
column is click → the last entrance fade/rise animation on the new page has ended, which is when the page looks finished. One run is 5
rounds through the steps, with the browser cache cleared at the start of each round. **Runs on the same PC differed a lot**, so the table
shows two full runs (A and B), each as a median with its range.

| Step | Ready, run A | Ready, run B | Settled, A / B | After fix 1: Ready A / B (Settled A / B) |
|---|---:|---:|---:|---|
| Open app (home, cold cache), from navigation start | 171 ms (149–501) | 238 ms (225–484) | 2,300 / 2,544 ms | 182 / 211 ms (2,473 / 2,465) |
| home → labs | 202 ms (198–214) | 331 ms (253–382) | 1,242 / 1,612 ms | 227 / 190 ms (1,491 / 1,430) |
| **labs → lessons** | **1,045 ms (1,026–1,058)** | **405 ms (383–456)** | 1,694 / 1,388 ms | 401 / 410 ms (1,390 / 1,414); one slow round of 1,071 ms in B |
| lessons → labs (back link) | 194 ms (171–205) | 269 ms (252–280) | 1,241 / 1,515 ms | 208 / 204 ms (1,465 / 1,454) |
| labs → chemistry 3D ¹ | 1,003 ms (993–1,029) | 304 ms (303–346) | 1,700 / 397 ms | 304 / 318 ms (407 / 446) |
| chemistry 3D → home ¹ | 183 ms (176–204) | 385 ms (366–551) | 2,302 / 2,681 ms | 308 / 324 ms (2,614 / 2,609) |
| home → exams | 507 ms (490–745) | 505 ms (488–798) | 703 / 982 ms | 526 / 774 ms (1,019 / 1,037) |

¹ A direct URL load (`location.assign`). It skips the hub's 3D/2D chooser and the loading screen a real click goes through.

Ready element for each page: home `a[href="/labs"]`, labs `a[href="/lessons"]`, lessons `.cr-course`, exams `[data-testid="exam-summary"]`,
chemistry 3D `[data-testid="chemistry"]`.

**Findings from these runs, recorded as found. Nothing was changed.**

1. **`/lessons` and `/chemistry/3d` load in one of two modes, about 400 ms or about 1,000 ms.** In run A every round was slow. In run B
   every round was fast. In other runs only the first round was slow, including arriving at `/lessons` from home, not from the hub. No
   other page showed this. The two affected pages are the only ones that load web fonts (lessons: 5 font preloads, 309 KB; chemistry 3D:
   2 font preloads, 111 KB), but that has not been shown to be the cause. The cause is not known yet.
2. **Most of the "settled" time is entrance animation, not loading.** The home screen is usable after about 200–250 ms, but its fade-ins
   end at about 2.3–2.5 s. The Labs hub's end at about 1.2–1.6 s.
3. **For After:** do at least two full runs of `perf/switch.mjs` and compare both modes, not a single median.

---

## Before: Lighthouse, desktop preset (main lab numbers for a desktop app)

`bash perf/run-lh-desktop.sh <outDir> 3`, then `node perf/summarize.mjs <outDir>`. The desktop preset applies only light throttling:
40 ms latency, 10 Mbps, no CPU slowdown. Median of 3 runs (`/exams`: 2 runs, because the third failed with a Lighthouse protocol error).

| Metric | `/` | `/labs` | `/lessons` | `/exams` | `/chemistry/3d` |
|---|---:|---:|---:|---:|---:|
| Performance score | 75 | 92 | 82 | 67 | 68 |
| First Contentful Paint | 451 ms | 491 ms | 776 ms | 415 ms | 449 ms |
| **Largest Contentful Paint (LCP)** | 1,690 ms | 1,829 ms | 2,749 ms | 415 ms | 449 ms |
| **Cumulative Layout Shift (CLS)** | 0 | 0 | 0 | 0.013 | 0.009 |
| **Total Blocking Time (TBT)** | 379 ms | 81 ms | 78 ms | 908 ms | 854 ms |
| Time to Interactive | 1,690 ms | 1,829 ms | 2,749 ms | 5,977 ms | 3,239 ms |
| **Total JS size** (transferred, files) | 1,310 KB (12) | 1,357 KB (14) | 1,423 KB (11) | 5,403 KB (30) | 2,443 KB (20) |
| **Image weight** | 0 KB | 0 KB | 0 KB | 0 KB | 0 KB |
| Font weight | 0 KB | 0 KB | 309 KB | 0 KB | 111 KB |
| Total page weight | 1,579 KB | 1,639 KB | 2,374 KB | 5,649 KB | 2,843 KB |
| **Request count** | 16 | 22 | 27 | 33 | 27 |
| **INP** | not measured yet | not measured yet | not measured yet | not measured yet | not measured yet |

Add one **After** table (same layout) per fix, or add an "After" value under each number.

## After fix 1 (2026-12-01): home and labs no longer load the exam editor

**The fix:** the window buttons on home and the Labs hub (`app/_lib/desktopWindow.ts`) took `isTauri` from `app/_lib/storage.ts`. That
one import pulled in the exam model and, through it, Konva and TipTap: a 761 KB file, 684 KB of it unused. `isTauri` now lives in its
own file, `app/_lib/isTauri.ts`, which imports nothing (`storage.ts` still exports it for the editor).

Lighthouse desktop preset, median of 3 runs, same PC (`/lessons`: 2 runs on their own, because all 3 runs in the batch hit Lighthouse's
NO_FCP flake):

| Metric | `/` Before → After | `/labs` Before → After | `/lessons` | `/exams` | `/chemistry/3d` |
|---|---:|---:|---:|---:|---:|
| Performance score | 75 → **98** | 92 → **98** | 82 → 84 | 67 → 72 | 68 → 79 |
| LCP | 1,690 → **1,013 ms** | 1,829 → **1,097 ms** | 2,749 → 2,704 ms | 415 → 416 ms | 449 → 460 ms |
| TBT | 379 → **36 ms** | 81 → **29 ms** | 78 → 82 ms | 908 → 551 ms | 854 → 378 ms |
| Time to Interactive | 1,690 → **1,025 ms** | 1,829 → **1,138 ms** | 2,749 → 2,704 ms | 5,977 → 5,784 ms | 3,239 → 3,171 ms |
| Total JS (files) | 1,310 → **485 KB (9)** | 1,357 → **524 KB (11)** | 1,423 KB (11), same | 5,403 KB (30), same | 2,443 KB (20), same |
| Total page weight | 1,579 → **756 KB** | 1,639 → **809 KB** | 2,374 KB, same | 5,653 KB, same | 2,847 KB, same |
| Requests | 16 → **13** | 22 → **19** | 27, same | 33, same | 27, same |
| CLS | 0 → 0 | 0 → 0 | 0 | 0.013 | 0.009 |

- Only `/` and `/labs` changed: their JS is down by about 60%. The other three pages load exactly the same files as before. Their TBT
  moved anyway (for example `/chemistry/3d` 854 → 378 ms), which shows how much this PC varies between runs. Treat changes of that
  size on unchanged pages as noise.
- **The section-switch "Ready" times did not change measurably** (table above). In an unthrottled window on this PC, the extra 700 KB
  cost little once cached. The gain shows on a fresh load and on slower machines (Lighthouse). "Settled" is still mostly the entrance
  animations.

### Local speed log (new)

`app/_lib/perfLog.ts` adds a small script to every page (in `app/layout.tsx`). It keeps the last 200 page loads in `localStorage` under
`examor.perf`, with first paint, LCP, load time, and the slowest click or key press (`inp`, a rough INP). Nothing leaves the computer.
To read it in the desktop app or the browser: open DevTools → Console and run `examorPerf()`. This is the source for real INP numbers:
use the app normally for a while, then read the log.

## Before: Lighthouse, mobile preset (worst case only)

`bash perf/run-lh-mobile.sh <outDir> 3`. This is Lighthouse's standard throttled test: slow 4G plus a 4× slower CPU. **Examor is a desktop
app, so this is not a phone target.** Treat it as a stress test: it magnifies costs that are small on a fast PC. Median of the runs that
succeeded.

| Metric | `/` | `/labs` | `/lessons` | `/exams` | `/chemistry/3d` |
|---|---:|---:|---:|---:|---:|
| Runs used | 3 | 1 (see note) | 2 | 3 | 2 |
| Performance score | 43 | 79 | 42 | 58 | 69 |
| First Contentful Paint | 2,112 ms | 2,262 ms | 5,306 ms | 1,981 ms | 2,112 ms |
| **LCP** | 9,584 ms | 2,262 ms | 15,253 ms | 1,981 ms | 2,112 ms |
| **CLS** | 0 | 0 | 0 | 0 | 0 |
| **TBT** | 2,247 ms | 701 ms | 861 ms | 6,480 ms | 2,395 ms |
| Time to Interactive | 9,606 ms | 10,545 ms | 15,253 ms | 35,032 ms | 11,812 ms |
| **Total JS size** (files) | 1,310 KB (12) | 1,357 KB (14) | 1,423 KB (11) | 5,403 KB (30) | 1,334 KB (14)* |
| **Image weight** | 0 KB | 0 KB | 0 KB | 0 KB | 0 KB |
| Total page weight | 1,579 KB | 1,639 KB | 2,374 KB | 5,649 KB | 1,734 KB* |
| **Request count** | 16 | 22 | 27 | 33 | 21* |
| **INP** | not measured yet | not measured yet | not measured yet | not measured yet | not measured yet |

\* For `/chemistry/3d`, the throttled run stopped before the 3D code had loaded. The desktop run shows the full 2,443 KB of JS in 20 files.

**Note on `/labs` (mobile):** in a visible window Lighthouse reported "no contentful paint" (NO_FCP) in all 3 runs, and `/lessons` once.
The page does paint normally in a real browser, with FCP at about 0.4 s unthrottled. Content on both pages starts at `opacity: 0` and
fades in, which this Lighthouse mode sometimes misses. The `/labs` column is the single run that succeeded, in headless mode.

## INP (responsiveness): not measured yet

Lab audits can't measure INP. It needs real-user data, and there is none: no monitoring, and the Chrome UX Report doesn't cover an offline
desktop app. To get it later, without sending data anywhere: in the desktop app's DevTools → Performance panel, the live "Interactions"
view shows the INP of clicks you make. Record the same clicks (for example opening a tile, or typing in the exam editor) before and after.
Since fix 1, the app also logs a rough INP for every page it opens (`examorPerf()` in the console; see "Local speed log").

---

## Caveats (they decide whether Before and After are comparable)

- **Same PC, same conditions.** This CPU is slower than Lighthouse expects, so absolute numbers are higher than on a fast PC. Compare only
  runs from this machine, with no build or other heavy work running.
- **LCP may be measuring the placeholder.** Every section loads its app client-only behind a placeholder, so on `/exams` and
  `/chemistry/3d` LCP equals FCP, the first text drawn, not the finished editor or lab. The switch table's "Ready" column is the better
  "finished" signal.
- **Edge, not the Tauri window.** Headless and visible Edge share the WebView2 engine but not the Tauri shell. If the slowness is felt in
  `npm run dev` or `tauri dev`, that is a different thing: dev mode compiles each route on its first visit and runs development React.
  These numbers are for the production build.
- **No images**: all artwork is inline SVG or CSS, so image weight is 0 everywhere. Lesson pictures load only when a lesson plays.
- **Lessons data**: the lessons list fetches every built-in lesson JSON (about 345 KB today) before the courses appear. This grows as
  lessons are added.

## How to re-run (for the After column)

Scripts are in `perf/`. Run them in Git Bash from the repo root:

```bash
npm run build
node perf/serve.mjs out 4321                    # leave running in its own terminal
bash perf/run-lh-desktop.sh "$TEMP/lh-desktop" 3 && node perf/summarize.mjs "$TEMP/lh-desktop"
bash perf/run-lh-mobile.sh  "$TEMP/lh-mobile"  3 && node perf/summarize.mjs "$TEMP/lh-mobile"
node perf/switch.mjs 5 "$TEMP/edge-switch"      # section switches (visible Edge window, its own profile folder); prints JSON rows
NOSETTLE=1 node perf/switch.mjs 2 "$TEMP/edge-switch"   # same, clicking as soon as each page is ready
node perf/dataload.mjs 10                       # data files
```

The Lighthouse scripts open visible Edge windows (headless mode missed the first paint on the fade-in pages). Don't use the PC while they
run.
