// Times every 3D (diorama) scene of the app's lessons on this computer's graphics card, against the budgets of
// app/_lessons/player/diorama/PERFORMANCE.md (over budget: exit 1). `npm run check:diorama -- --help` for the options: compare with
// the code as it was (`--snapshot`, then `--compare`), what each part costs (`--parts`), pictures (`--shots`), quick runs (`--quick`).
// It builds each model as the player does, then draws each camera pose of each scene (and halfway between them) in a headless Edge or
// Chrome (DIORAMA_BROWSER=<path> to choose one), driven through the DevTools protocol; the page side is diorama-perf/probe.ts.
import { build } from "esbuild";
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { DioramaCamera, DioramaScene, Lesson } from "../app/_lessons/core/types";
import type { Aim } from "../app/_lessons/player/diorama/engine";
import type { Opening, Part } from "./diorama-perf/probe";

/** the page and the lessons' data (a relief's heights and pictures: /lesson-files/…) over http on this computer, as the app serves
 * them (a page opened from a file may not fetch) */
function serve(dir: string): Promise<string> {
  const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".bin": "application/octet-stream" };
  const server = createServer((req, res) => {
    const url = decodeURIComponent((req.url ?? "/").split("?")[0]);
    const file = url.startsWith("/lesson-files/") ? path.join(lessonsDir, url.slice("/lesson-files/".length)) : path.join(dir, url);
    const inside = [dir, lessonsDir].some((d) => path.resolve(file).startsWith(path.resolve(d) + path.sep));
    if (!inside || !existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  server.unref();
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${(server.address() as { port: number }).port}/`)));
}

const HELP = `npm run check:diorama -- [lesson-id …] [options]

  (no option)          check every pose of every diorama scene against the budgets (~2 min)
  --quick              only the scenes' own poses (not halfway between), fewer runs (~40 s): for trying things
  --pose <text>        only the poses whose name contains <text> (e.g. --pose to, --pose "then[4]")
  --snapshot [name]    save the diorama code as it is now (default name: before), to compare with later; then stop
  --compare [base]     measure now and <base> in the same page, in turns, and show what changed (faster, slower, same within
                       the noise). <base>: a snapshot's name (default: before) or any git commit (HEAD, main, a1b2c3…)
  --parts              what each part of the model costs at each pose (houses, palms, ground, clouds…); ~10 s a pose,
                       so with --pose for the pose that is over budget
  --shots              a picture of each pose (now and before, side by side with --compare), in an HTML page
  --help               this

A typical change:  --snapshot   →  edit the code  →  --compare --quick (repeat)  →  plain run (the full check) before it is done.`;

/** the budgets (PERFORMANCE.md, "The budget") */
const BUDGET = { frame: 16.7, hidden: 33.3, freeze: 1000, ready: 4000, firstFrame: 150 };
// the reference screen: a 1920 × 1080 laptop screen at 150% (Windows' usual setting for it), so a full-screen lesson is 1280 × 720
// page pixels and as many screen pixels as the engine draws at that ratio
const SIZE: [number, number] = [1280, 720];
const DPR = 1.5;
const FOV = 40; // the player's default lens (DioramaView.tsx)

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lessonsDir = path.join(root, "public", "lesson-files");
const cache = path.join(root, "node_modules", ".cache", "diorama-perf"); // snapshots, git commits taken out, the card's best speed

// ---- the options ----

const argv = process.argv.slice(2);
const TAKES = new Set(["--pose", "--snapshot", "--compare"]); // options that take a value (optional for the last two)
const opt: { quick: boolean; parts: boolean; shots: boolean; help: boolean; pose?: string; snapshot?: string; compare?: string } = {
  quick: false,
  parts: false,
  shots: false,
  help: false,
};
const wanted: string[] = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) {
    wanted.push(a);
    continue;
  }
  const value = TAKES.has(a) && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "";
  if (a === "--quick") opt.quick = true;
  else if (a === "--parts") opt.parts = true;
  else if (a === "--shots") opt.shots = true;
  else if (a === "--help" || a === "-h") opt.help = true;
  else if (a === "--pose") opt.pose = value;
  else if (a === "--snapshot") opt.snapshot = value || "before";
  else if (a === "--compare") opt.compare = value;
  else {
    console.error(`Unknown option ${a}\n\n${HELP}`);
    process.exit(2);
  }
}
if (opt.help) {
  console.log(HELP);
  process.exit(0);
}

// ---- a snapshot: the diorama code (app/_lessons) copied aside ----

if (opt.snapshot !== undefined) {
  const dir = path.join(cache, "snapshots", opt.snapshot);
  rmSync(dir, { recursive: true, force: true });
  cpSync(path.join(root, "app", "_lessons"), path.join(dir, "app", "_lessons"), { recursive: true });
  console.log(`Saved the diorama code as it is now as "${opt.snapshot}". After a change: npm run check:diorama -- --compare${opt.snapshot === "before" ? "" : ` ${opt.snapshot}`} --quick`);
  process.exit(0);
}

/** the folder holding the code to compare with: a snapshot, or a git commit's app/_lessons taken out (kept, by its hash) */
function baseline(name: string): { dir: string; label: string } {
  const snap = path.join(cache, "snapshots", name || "before");
  if (existsSync(snap)) return { dir: snap, label: `snapshot "${name || "before"}"` };
  const ref = name || "HEAD";
  let sha: string;
  try {
    sha = execFileSync("git", ["rev-parse", "--verify", `${ref}^{commit}`], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    console.error(`No snapshot or git commit called "${ref}". Save one first: npm run check:diorama -- --snapshot${ref === "before" ? "" : ` ${ref}`}`);
    process.exit(2);
  }
  const dir = path.join(cache, "commits", sha);
  if (!existsSync(path.join(dir, "app", "_lessons"))) {
    mkdirSync(dir, { recursive: true });
    const tar = path.join(dir, "code.tar");
    execFileSync("git", ["archive", "-o", tar, sha, "app/_lessons"], { cwd: root });
    execFileSync("tar", ["-xf", "code.tar"], { cwd: dir }); // a relative name: GNU tar reads "D:" as a remote host
    rmSync(tar);
  }
  return { dir, label: `${name ? ref : "HEAD (no snapshot saved)"} ${sha.slice(0, 8)}` };
}

// ---- the lessons and their poses ----

const files = readdirSync(lessonsDir).filter((f) => f.endsWith(".json") && f !== "index.json");
type Pose = { lesson: string; scene: string; name: string; aim: Aim; hidden?: boolean };
const byModel = new Map<string, Pose[]>();
for (const f of files) {
  const lesson = JSON.parse(readFileSync(path.join(lessonsDir, f), "utf8")) as Lesson;
  if (wanted.length && !wanted.includes(lesson.id)) continue;
  for (const s of lesson.scenes) {
    if (s.type !== "diorama") continue;
    const scene = s as DioramaScene;
    const list = byModel.get(scene.model) ?? [];
    for (const p of posesOf(scene, !opt.quick)) list.push({ lesson: lesson.id, scene: scene.id, ...p });
    byModel.set(scene.model, list);
  }
}
if (!byModel.size) {
  console.log(wanted.length ? `No diorama scene in: ${wanted.join(", ")}` : "No lesson has a diorama scene.");
  process.exit(wanted.length ? 1 : 0);
}

/** a scene's camera poses as the player reads them (tilt, turn and lens carry on from the pose before), and (`between`) halfway
 * between each two. A scene opening in the clouds (`intro: "clouds"`) shows its first pose under the opaque white of the clouds it
 * came out of: that frame is `hidden`, and only has to keep 30 frames a second (PERFORMANCE.md, "The budget") */
function posesOf(s: DioramaScene, between: boolean): { name: string; aim: Aim; hidden?: boolean }[] {
  const { from, to, then = [] } = s.camera;
  const keys: { name: string; c: DioramaCamera }[] = [{ name: "from", c: from }];
  if (to) keys.push({ name: "to", c: to });
  then.forEach((m, i) => keys.push({ name: `then[${i}]`, c: m.to }));
  const aims: Aim[] = [];
  let last = { tilt: 0, turn: 0, fov: FOV };
  for (const { c } of keys) {
    last = { tilt: c.tilt ?? last.tilt, turn: c.turn ?? last.turn, fov: c.fov ?? last.fov };
    aims.push({ x: c.look[0], z: c.look[1], dist: c.dist, ...last });
  }
  const out: { name: string; aim: Aim; hidden?: boolean }[] = [];
  aims.forEach((a, i) => {
    out.push({ name: keys[i].name, aim: a, hidden: i === 0 && s.intro === "clouds" });
    const b = aims[i + 1];
    if (!b || !between) return;
    const mix = (p: number, q: number) => (p + q) / 2;
    out.push({
      name: `${keys[i].name}→${keys[i + 1].name}`,
      // the player moves the distance in log
      aim: { x: mix(a.x, b.x), z: mix(a.z, b.z), dist: Math.sqrt(a.dist * b.dist), tilt: mix(a.tilt, b.tilt), turn: mix(a.turn, b.turn), fov: mix(a.fov, b.fov) },
    });
  });
  return out;
}

const label = (p: Pose) => `${p.lesson} · ${p.scene} · ${p.name}${p.hidden ? " (under the clouds' white)" : ""}`;
const posesFor = (list: Pose[]) => (opt.pose ? list.filter((p) => label(p).toLowerCase().includes(opt.pose!.toLowerCase())) : list);

// ---- the measuring ----

type PoseResult = {
  name: string;
  hidden: boolean;
  frame: number;
  noise: number;
  cpu: number;
  draws: number;
  triangles: number;
  gpu: Record<string, number> | null;
  parts?: Part[];
  shot?: string;
  before?: { frame: number; gpu: Record<string, number> | null; shot?: string };
};
type ModelResult = { model: string; opening: Opening; openingBefore?: Opening; poses: PoseResult[] };

const base = opt.compare !== undefined ? baseline(opt.compare) : null;
const work = mkdtempSync(path.join(tmpdir(), "diorama-perf-"));
let gpuName = "";
let dpr = 1;
let canvas: [number, number] = [0, 0];
const gauge: [number, number] = [NaN, NaN];
const results: ModelResult[] = [];
const started = Date.now();
try {
  // the page: the engine now (__A) and, with --compare, as it was (__B: this probe bundled against the old code)
  await bundle(path.join(root, "scripts", "diorama-perf", "probe.ts"), "__A", "now.js");
  if (base) {
    const probe = path.join(base.dir, "scripts", "diorama-perf", "probe.ts");
    mkdirSync(path.dirname(probe), { recursive: true });
    cpSync(path.join(root, "scripts", "diorama-perf", "probe.ts"), probe);
    await bundle(probe, "__B", "before.js");
  }
  writeFileSync(
    path.join(work, "index.html"),
    `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><script src="now.js"></script>${base ? '<script src="before.js"></script>' : ""}`,
  );
  const page = await openBrowser(`${await serve(work)}index.html`, path.join(work, "profile"));
  try {
    const sides = base ? ["__A", "__B"] : ["__A"];
    const j = JSON.stringify;
    for (const s of sides) {
      const info = (await page(`${s}.init(${j(SIZE)})`)) as { gpu: string; dpr: number; timers: boolean };
      gpuName = info.gpu;
      dpr = info.dpr;
    }
    gauge[0] = (await page("__A.calibrate()")) as number;
    for (const [model, all] of byModel) {
      const poses = posesFor(all);
      if (!poses.length) continue;
      const first = all[0].aim;
      progress(`opening ${model}`);
      const opening = (await page(`__A.openModel(${j(model)}, ${j(first)})`)) as Opening;
      const openingBefore = base ? ((await page(`__B.openModel(${j(model)}, ${j(first)})`)) as Opening) : undefined;
      canvas = (await page("__A.canvas()")) as [number, number];
      const out: PoseResult[] = [];
      for (const [i, p] of poses.entries()) {
        progress(`${model}: pose ${i + 1}/${poses.length} ${p.name}`);
        const a = j(p.aim);
        // the frame: in turns with the code as it was, so heat and other apps weigh on both alike; the best of each
        const runs = opt.quick ? 3 : 5;
        const rounds = base ? (opt.quick ? 2 : 3) : 1;
        const now: number[] = [];
        const before: number[] = [];
        for (let r = 0; r < rounds; r++) {
          now.push((await page(`__A.frame(${a}, ${runs})`)) as number);
          if (base) before.push((await page(`__B.frame(${a}, ${runs})`)) as number);
        }
        const own = (await page(`__A.page(${a})`)) as { cpu: number; draws: number; triangles: number };
        // the card's time per step: in turns too with --compare, the lowest of each step kept
        const n = opt.quick ? 6 : 12;
        const stepsNow: (Record<string, number> | null)[] = [];
        const stepsBefore: (Record<string, number> | null)[] = [];
        for (let r = 0; r < (base ? 2 : 1); r++) {
          stepsNow.push((await page(`__A.steps(${a}, ${n})`)) as Record<string, number> | null);
          if (base) stepsBefore.push((await page(`__B.steps(${a}, ${n})`)) as Record<string, number> | null);
        }
        const res: PoseResult = {
          name: label(p),
          hidden: !!p.hidden,
          frame: Math.min(...now),
          noise: rounds > 1 ? Math.max(Math.max(...now) - Math.min(...now), Math.max(...before) - Math.min(...before)) : 0,
          ...own,
          gpu: lowest(stepsNow),
        };
        if (base) res.before = { frame: Math.min(...before), gpu: lowest(stepsBefore) };
        if (opt.parts) res.parts = (await page(`__A.parts(${a})`)) as Part[];
        if (opt.shots) {
          res.shot = (await page(`__A.shot(${a})`)) as string;
          if (res.before) res.before.shot = (await page(`__B.shot(${a})`)) as string;
        }
        out.push(res);
      }
      results.push({ model, opening, openingBefore, poses: out });
    }
    gauge[1] = (await page("__A.calibrate()")) as number;
  } finally {
    await page.close();
    progress("");
  }
} finally {
  for (let i = 0; i < 10; i++)
    try {
      rmSync(work, { recursive: true, force: true });
      break;
    } catch {
      await sleep(300); // the browser lets go of its files a moment after it closes
    }
}

// ---- the report ----

const bad: string[] = [];
const mark = (v: number, max: number) => (v > max ? " ✗" : "  ");
const ms = (v: number | undefined, k = 6) => (v === undefined || Number.isNaN(v) ? "—" : v.toFixed(1)).padStart(k);
console.log(`GPU: ${gpuName} · ${SIZE.join("×")} at ${Math.round(dpr * 100)}% (${canvas.join("×")} pixels drawn) · full quality${opt.quick ? " · quick" : ""}`);
if (base) console.log(`Compared with: ${base.label} (measured in turns in the same page)`);
if (!/Intel.*(HD|UHD|Iris)/i.test(gpuName)) console.log("(not a modest laptop's GPU: the budgets are for Intel HD 620 class graphics; passing here means little)");
reportGauge();

for (const m of results) {
  console.log(`\n${m.model}`);
  const o = m.opening;
  const was = m.openingBefore;
  // the opening is measured once on each side (it cannot be repeated in the same page): only a big change is told apart
  const vs = (now: number, before: number | undefined) => (before === undefined ? "" : `   before: ${before} ms (${change(now, before, Math.max(60, before * 0.25))}; measured once)`);
  console.log(`  opening, the page's longest freeze: ${o.longestFreeze} ms${mark(o.longestFreeze, BUDGET.freeze)} (budget ${BUDGET.freeze}; the build: ${o.build} ms)${vs(o.longestFreeze, was?.longestFreeze)}`);
  console.log(`  opening, until ready on the card:  ${o.ready} ms${mark(o.ready, BUDGET.ready)} (budget ${BUDGET.ready})${vs(o.ready, was?.ready)}`);
  console.log(`  first frame of the scene:          ${o.firstFrame} ms${mark(o.firstFrame, BUDGET.firstFrame)} (budget ${BUDGET.firstFrame})${vs(o.firstFrame, was?.firstFrame)}`);
  console.log(`  the opening's longest steps:        ${o.steps.slice(0, 5).map(([s, v]) => `${s} ${v} ms`).join(" · ")}`);
  if (o.longestFreeze > BUDGET.freeze) bad.push(`${m.model}: the page froze ${o.longestFreeze} ms while it opened > ${BUDGET.freeze} (rules 3, 4)`);
  if (o.ready > BUDGET.ready) bad.push(`${m.model}: ready after ${o.ready} ms > ${BUDGET.ready} (rules 3, 4, 5)`);
  if (o.firstFrame > BUDGET.firstFrame) bad.push(`${m.model}: first frame ${o.firstFrame} ms > ${BUDGET.firstFrame} (rule 5)`);

  const w = Math.max(...m.poses.map((p) => p.name.length));
  const steps = ["scene", "shadows", "clouds", "ao", "blur", "bloom", "final"];
  const head = base ? `${"now".padStart(6)}  ${"before".padStart(6)}  ${"change".padEnd(26)}` : `${"frame".padStart(6)}  ${"page".padStart(6)}`;
  const sw = base ? 11 : 8; // a step's column (with --compare, its change too)
  console.log(`\n  ${"pose".padEnd(w)}  ${head} │ on the graphics card:${steps.map((s) => s.padStart(sw)).join("")} │  draws  triangles`);
  for (const p of m.poses) {
    const max = p.hidden ? BUDGET.hidden : BUDGET.frame;
    if (p.frame > max) bad.push(`${p.name}: frame ${p.frame} ms > ${max}`);
    const cols = base
      ? `${ms(p.frame)}${mark(p.frame, max)}${ms(p.before!.frame)}  ${change(p.frame, p.before!.frame, Math.max(p.noise, 0.3)).padEnd(26)}`
      : `${ms(p.frame)}${mark(p.frame, max)}${ms(p.cpu)}`;
    // each step's time; with --compare, the change from before when it is worth seeing
    const g = steps
      .map((s) => {
        const v = p.gpu?.[s] ?? (p.gpu ? 0 : undefined);
        const was = p.before?.gpu?.[s] ?? (p.before?.gpu ? 0 : undefined);
        // a change shown only when clearly over the steps' own noise: 0.5 ms and a tenth
        const big = v !== undefined && was !== undefined && Math.abs(v - was) >= Math.max(0.5, was * 0.1);
        const d = big ? ` ${v! - was! > 0 ? "+" : "−"}${Math.abs(v! - was!).toFixed(1)}` : "";
        return (ms(v, 4) + d.padEnd(base ? 6 : 0)).padStart(sw);
      })
      .join("");
    console.log(`  ${p.name.padEnd(w)}  ${cols} │                      ${g} │ ${String(p.draws).padStart(6)} ${String(Math.round(p.triangles / 1000) + "k").padStart(10)}`);
    if (p.parts) {
      // only what stands out from its own noise (a part under it is not told apart from nothing)
      const real = p.parts.filter((x) => x.cost >= Math.max(0.15, x.noise));
      const what = (x: Part) => `${x.name} ${x.cost.toFixed(1)}${x.copies ? ` (${k(x.copies)} copies, ${k(x.triangles)} tri)` : x.triangles > 1000 ? ` (${k(x.triangles)} tri)` : ""}`;
      const rest = p.parts.length - real.length;
      console.log(`  ${" ".repeat(w)}  parts: ${real.map(what).join(" · ") || "none told apart from the noise"}${rest ? ` · ${rest} within the noise` : ""}`);
    }
  }
  if (m.poses.some((p) => p.gpu)) console.log(`  (the card's time per step, worst frame: shadows redrawn${base ? "; +/− the change from before" : ""})`);
}

if (opt.shots) writeShots();
console.log(`\n(${Math.round((Date.now() - started) / 1000)} s)`);
if (bad.length) {
  console.error(`\nOver budget (${bad.length}); what to look at: app/_lessons/player/diorama/PERFORMANCE.md\n` + bad.map((b) => "  - " + b).join("\n"));
  process.exit(1);
}
console.log(opt.pose || opt.quick ? "\nWithin budget (a partial run: the full check is the plain one)." : "\nAll diorama scenes within budget.");

// ---- helpers ----

/** how a time compares with before: faster, slower, or the same within `noise` (ms) */
function change(now: number, before: number, noise: number) {
  const d = now - before;
  const pct = before ? Math.round((d / before) * 100) : 0;
  if (Math.abs(d) <= noise) return `≈ same (±${noise.toFixed(1)})`;
  return d < 0 ? `▼ ${(-d).toFixed(1)} faster (${pct}%)` : `▲ ${d.toFixed(1)} slower (+${pct}%)`;
}

/** the lowest time of each step over several measures (null without the card's timers) */
function lowest(list: (Record<string, number> | null)[]) {
  const ok = list.filter((x): x is Record<string, number> => !!x);
  if (!ok.length) return null;
  const out: Record<string, number> = {};
  for (const x of ok) for (const [s, v] of Object.entries(x)) out[s] = Math.min(out[s] ?? Infinity, v);
  return out;
}

function k(n: number) {
  return n >= 1000 ? `${Math.round(n / 1000)}k` : String(n);
}

/** the card's speed on a fixed piece of work, at the start and the end, against the best seen on this computer: a hot or busy card
 * makes every number worse, whatever the code */
function reportGauge() {
  const file = path.join(cache, "gauge.json");
  let best: Record<string, number> = {};
  try {
    best = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    // first run here
  }
  const [start, end] = gauge;
  if (Number.isNaN(start)) return;
  const known = best[gpuName];
  const fastest = Math.min(start, end, known ?? Infinity);
  best[gpuName] = fastest;
  mkdirSync(cache, { recursive: true });
  writeFileSync(file, JSON.stringify(best, null, 1));
  const slower = Math.round((start / fastest - 1) * 100);
  const drift = Math.round((end / start - 1) * 100);
  const notes: string[] = [];
  if (known !== undefined && slower >= 12) notes.push(`${slower}% slower than its best here: hot or busy (close other apps, plug in, let it cool)`);
  if (drift >= 10) notes.push(`${drift}% slower at the end than at the start: it heated up during the run`);
  console.log(`Graphics card speed: ${start} ms on the gauge at the start, ${end} at the end (best seen here: ${fastest})${notes.length ? `\n  ⚠ ${notes.join("; ")}: the numbers are worse than this computer can do` : ""}`);
}

/** an HTML page with each pose's picture (now, and before with --compare), in the system's temporary folder */
function writeShots() {
  const dir = path.join(realpathSync.native(tmpdir()), "diorama-perf-shots"); // the long name of the folder, not C:\Users\ABCDEF~1
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const rows: string[] = [];
  let n = 0;
  for (const m of results)
    for (const p of m.poses) {
      if (!p.shot) continue;
      const save = (data: string, name: string) => (writeFileSync(path.join(dir, name), Buffer.from(data.split(",")[1], "base64")), name);
      const a = save(p.shot, `${++n}-now.jpg`);
      const b = p.before?.shot ? save(p.before.shot, `${n}-before.jpg`) : null;
      const cap = `${p.name} · ${p.frame.toFixed(1)} ms${p.before ? ` (before ${p.before.frame.toFixed(1)})` : ""}`;
      rows.push(`<h2>${cap.replace(/</g, "&lt;")}</h2><div class="row"><figure><img src="${a}"><figcaption>now</figcaption></figure>${b ? `<figure><img src="${b}"><figcaption>before</figcaption></figure>` : ""}</div>`);
    }
  writeFileSync(
    path.join(dir, "index.html"),
    `<!doctype html><meta charset="utf-8"><title>Diorama poses</title><style>body{margin:16px;font:14px system-ui;background:#16181c;color:#ddd}h2{font-size:14px;font-weight:600;margin:20px 0 6px}.row{display:flex;gap:8px}figure{margin:0;flex:1;min-width:0}img{width:100%;display:block;border-radius:4px}figcaption{opacity:.6;margin-top:2px}</style>${rows.join("")}`,
  );
  console.log(`\nPictures: ${pathToFileURL(path.join(dir, "index.html")).href}`);
}

/** one line that rewrites itself while the run goes on (only on a terminal) */
function progress(text: string) {
  if (!process.stdout.isTTY) return;
  process.stdout.write(`\r\x1b[2K${text ? `… ${text}` : ""}`);
}

async function bundle(entry: string, globalName: string, out: string) {
  await build({
    entryPoints: [entry],
    bundle: true,
    format: "iife",
    globalName,
    outfile: path.join(work, out),
    nodePaths: [path.join(root, "node_modules")], // the old code's copy has no node_modules of its own
    logLevel: "warning",
  });
}

function browser() {
  const env = process.env.DIORAMA_BROWSER;
  const candidates = [
    env,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/microsoft-edge",
  ];
  const found = candidates.find((c) => c && existsSync(c));
  if (!found) {
    console.error("No Edge or Chrome found: set DIORAMA_BROWSER to a Chromium browser's path.");
    process.exit(2);
  }
  return found;
}

/** opens the page in a headless browser; returns a function that runs an expression there (waiting for it when it is a promise)
 * and gives back its value, through the DevTools protocol (no extra package) */
async function openBrowser(url: string, profile: string) {
  const port = 9300 + Math.floor(Math.random() * 600);
  const args = ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${SIZE[0]},${SIZE[1]}`];
  args.push(`--force-device-scale-factor=${DPR}`, "--ignore-gpu-blocklist", url);
  const child = spawn(browser(), args, { stdio: "ignore" });
  const json = async (p: string) => (await fetch(`http://127.0.0.1:${port}${p}`)).json();
  const close = async () => {
    try {
      const { webSocketDebuggerUrl } = (await json("/json/version")) as { webSocketDebuggerUrl: string };
      const b = new WebSocket(webSocketDebuggerUrl);
      await new Promise((ok) => (b.onopen = ok));
      b.send(JSON.stringify({ id: 1, method: "Browser.close" }));
    } catch {
      child.kill();
    }
    await new Promise((ok) => (child.exitCode !== null ? ok(null) : child.once("exit", ok)));
  };
  let target: string | undefined;
  for (let i = 0; i < 150 && !target; i++) {
    try {
      const list = (await json("/json/list")) as { type: string; url: string; webSocketDebuggerUrl: string }[];
      target = list.find((t) => t.type === "page" && t.url.startsWith(url.slice(0, url.lastIndexOf("/") + 1)))?.webSocketDebuggerUrl;
    } catch {
      // not listening yet
    }
    if (!target) await sleep(200);
  }
  if (!target) {
    await close();
    throw new Error("The browser did not open the page.");
  }
  const ws = new WebSocket(target);
  await new Promise((ok, fail) => ((ws.onopen = ok), (ws.onerror = fail)));
  let id = 0;
  const waiting = new Map<number, (v: unknown) => void>();
  ws.onmessage = (m) => {
    const d = JSON.parse(String(m.data)) as { id?: number };
    if (d.id === undefined) return;
    waiting.get(d.id)?.(d);
    waiting.delete(d.id);
  };
  // the page's scripts are loaded before the first call
  const run = async (expression: string): Promise<unknown> => {
    const r = await new Promise<{ result?: { result?: { value?: unknown }; exceptionDetails?: { exception?: { description?: string }; text?: string } } }>((ok) => {
      waiting.set(++id, ok as (v: unknown) => void);
      ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
    });
    const ex = r.result?.exceptionDetails;
    if (ex) throw new Error(`In the page, ${expression.slice(0, 60)}: ${ex.exception?.description ?? ex.text}`);
    return r.result?.result?.value;
  };
  for (let i = 0; i < 100 && !(await run("typeof __A !== 'undefined' && document.readyState === 'complete'")); i++) await sleep(100);
  return Object.assign(run, {
    close: async () => {
      ws.close();
      await close();
    },
  });
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
