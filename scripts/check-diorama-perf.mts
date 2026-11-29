// Times every 3D (diorama) scene of the app's lessons on this computer's graphics card: npm run check:diorama [lesson-id …]
// (no id: every lesson in public/lesson-files/ that has a diorama scene). The model is built as the player builds it, then a frame is
// timed at each camera pose of each scene and halfway between them, at full quality and the reference size, in a headless Edge or
// Chrome (DIORAMA_BROWSER=<path> to choose one). The budgets are the rules of app/_lessons/player/diorama/PERFORMANCE.md: over budget,
// it says which and exits 1. The budgets are for a modest laptop's graphics (Intel HD 620 class): on a fast card, a pass means little.
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { DioramaCamera, DioramaScene, Lesson } from "../app/_lessons/core/types";
import type { Aim } from "../app/_lessons/player/diorama/engine";
import type { ProbeJob, ProbeResult } from "./diorama-perf/probe";

/** the budgets (PERFORMANCE.md, "The budget") */
const BUDGET = { frame: 16.7, hidden: 33.3, freeze: 1000, ready: 3000, firstFrame: 150 };
// the reference screen: a 1920 × 1080 laptop screen at 150% (Windows' usual setting for it), so a full-screen lesson is 1280 × 720
// page pixels and as many screen pixels as the engine draws at that ratio (all 1920 × 1080 with its 1.5 cap)
const SIZE: [number, number] = [1280, 720];
const DPR = 1.5;
const FOV = 40; // the player's default lens (DioramaView.tsx)

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lessonsDir = path.join(root, "public", "lesson-files");

// ---- the lessons and their poses ----

const wanted = process.argv.slice(2);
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
    for (const p of posesOf(scene)) list.push({ lesson: lesson.id, scene: scene.id, ...p });
    byModel.set(scene.model, list);
  }
}
if (!byModel.size) {
  console.log(wanted.length ? `No diorama scene in: ${wanted.join(", ")}` : "No lesson has a diorama scene.");
  process.exit(wanted.length ? 1 : 0);
}

/** a scene's camera poses as the player reads them (tilt, turn and lens carry on from the pose before), and halfway between each two.
 * A scene opening in the clouds (`intro: "clouds"`) shows its first pose under the opaque white of the clouds it came out of: that
 * frame is `hidden`, and only has to keep 30 frames a second (PERFORMANCE.md, "The budget") */
function posesOf(s: DioramaScene): { name: string; aim: Aim; hidden?: boolean }[] {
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
    if (!b) return;
    const mix = (p: number, q: number) => (p + q) / 2;
    out.push({
      name: `${keys[i].name}→${keys[i + 1].name}`,
      // the player moves the distance in log
      aim: { x: mix(a.x, b.x), z: mix(a.z, b.z), dist: Math.sqrt(a.dist * b.dist), tilt: mix(a.tilt, b.tilt), turn: mix(a.turn, b.turn), fov: mix(a.fov, b.fov) },
    });
  });
  return out;
}

// ---- the page, in a headless browser ----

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

const work = mkdtempSync(path.join(tmpdir(), "diorama-perf-"));
let result: ProbeResult;
try {
  await build({
    entryPoints: [path.join(root, "scripts", "diorama-perf", "probe.ts")],
    bundle: true,
    format: "iife",
    outfile: path.join(work, "probe.js"),
    logLevel: "warning",
  });
  const jobs: ProbeJob[] = [...byModel].map(([model, poses]) => ({ model: model as ProbeJob["model"], poses: poses.map((p) => ({ name: label(p), aim: p.aim })) }));
  writeFileSync(
    path.join(work, "index.html"),
    `<!doctype html><meta charset="utf-8"><body style="margin:0"><script>window.__DIORAMA_JOBS__=${JSON.stringify(jobs)};window.__DIORAMA_SIZE__=${JSON.stringify(SIZE)};</script><script src="probe.js"></script>`,
  );
  result = await inBrowser(pathToFileURL(path.join(work, "index.html")).href, path.join(work, "profile"));
} finally {
  for (let i = 0; i < 10; i++)
    try {
      rmSync(work, { recursive: true, force: true });
      break;
    } catch {
      await sleep(300); // the browser lets go of its files a moment after it closes
    }
}
if (result.error) {
  console.error("The page failed:\n" + result.error);
  process.exit(2);
}

// ---- the report ----

const hiddenNames = new Set([...byModel.values()].flat().filter((p) => p.hidden).map(label));

const bad: string[] = [];
const mark = (v: number, max: number) => (v > max ? " ✗" : "  ");
console.log(`GPU: ${result.gpu} · ${result.size.join("×")} at ${Math.round(result.dpr * 100)}% (${result.canvas.join("×")} pixels drawn) · full quality`);
console.log("(a laptop throttles when hot, and other apps share its graphics: plugged in, other apps closed; two runs differing, take the better)");
if (!/Intel.*(HD|UHD|Iris)/i.test(result.gpu)) console.log("(not a modest laptop's GPU: the budgets are for Intel HD 620 class graphics; passing here means little)");
for (const m of result.models) {
  console.log(`\n${m.model}`);
  console.log(`  opening, the page's longest freeze: ${m.longestFreeze} ms${mark(m.longestFreeze, BUDGET.freeze)} (budget ${BUDGET.freeze}; the build: ${m.build} ms)`);
  console.log(`  opening, until ready on the card:  ${m.ready} ms${mark(m.ready, BUDGET.ready)} (budget ${BUDGET.ready})`);
  console.log(`  first frame of the scene:          ${m.firstFrame} ms${mark(m.firstFrame, BUDGET.firstFrame)} (budget ${BUDGET.firstFrame})`);
  console.log(`  the opening's longest steps:        ${m.steps.slice(0, 5).map(([s, v]) => `${s} ${v} ms`).join(" · ")}`);
  if (m.longestFreeze > BUDGET.freeze) bad.push(`${m.model}: the page froze ${m.longestFreeze} ms while it opened > ${BUDGET.freeze} (rules 3, 4)`);
  if (m.ready > BUDGET.ready) bad.push(`${m.model}: ready after ${m.ready} ms > ${BUDGET.ready} (rules 3, 4, 5)`);
  if (m.firstFrame > BUDGET.firstFrame) bad.push(`${m.model}: first frame ${m.firstFrame} ms > ${BUDGET.firstFrame} (rule 5)`);
  const w = Math.max(...m.poses.map((p) => p.name.length));
  const steps = ["scene", "shadows", "clouds", "ao", "blur", "bloom", "final"];
  console.log(`  ${"pose".padEnd(w)}   frame │ page    │ on the graphics card: ${steps.map((s) => s.padStart(7)).join("")} │  draws  triangles   (ms; budget ${BUDGET.frame} a frame)`);
  for (const p of m.poses) {
    const n = (v: number | undefined, k = 7) => (v === undefined ? "—" : v.toFixed(1)).padStart(k);
    const g = steps.map((s) => n(p.gpu ? (p.gpu[s] ?? 0) : undefined)).join("");
    const max = hiddenNames.has(p.name) ? BUDGET.hidden : BUDGET.frame;
    console.log(`  ${p.name.padEnd(w)} ${n(p.frame)}${mark(p.frame, max)}│${n(p.cpu)}  │${" ".repeat(22)}${g} │ ${String(p.draws).padStart(6)} ${String(Math.round(p.triangles / 1000) + "k").padStart(10)}`);
    if (p.frame > max) bad.push(`${p.name}: frame ${p.frame} ms > ${max}`);
  }
}
if (bad.length) {
  console.error(`\nOver budget (${bad.length}); what to look at: app/_lessons/player/diorama/PERFORMANCE.md\n` + bad.map((b) => "  - " + b).join("\n"));
  process.exit(1);
}
console.log("\nAll diorama scenes within budget.");

/** opens the page in a headless browser and waits for its result, through the DevTools protocol (no extra package) */
async function inBrowser(url: string, profile: string): Promise<ProbeResult> {
  const port = 9300 + Math.floor(Math.random() * 600);
  const args = ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${SIZE[0]},${SIZE[1]}`];
  args.push(`--force-device-scale-factor=${DPR}`, "--ignore-gpu-blocklist", url);
  const child = spawn(browser(), args, { stdio: "ignore" });
  const json = async (p: string) => (await fetch(`http://127.0.0.1:${port}${p}`)).json();
  try {
    let page: string | undefined;
    for (let i = 0; i < 150 && !page; i++) {
      try {
        const list = (await json("/json/list")) as { type: string; url: string; webSocketDebuggerUrl: string }[];
        page = list.find((t) => t.type === "page" && t.url.startsWith("file:"))?.webSocketDebuggerUrl;
      } catch {
        // not listening yet
      }
      if (!page) await sleep(200);
    }
    if (!page) throw new Error("The browser did not open the page.");
    const ws = new WebSocket(page);
    await new Promise((ok, fail) => ((ws.onopen = ok), (ws.onerror = fail)));
    let id = 0;
    const waiting = new Map<number, (v: unknown) => void>();
    ws.onmessage = (m) => {
      const d = JSON.parse(String(m.data)) as { id?: number };
      if (d.id === undefined) return;
      waiting.get(d.id)?.(d);
      waiting.delete(d.id);
    };
    const evaluate = (expression: string) =>
      new Promise<{ result?: { result?: { value?: string } } }>((ok) => {
        waiting.set(++id, ok as (v: unknown) => void);
        ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, returnByValue: true } }));
      });
    const end = Date.now() + 15 * 60 * 1000;
    while (Date.now() < end) {
      const v = (await evaluate("window.__DIORAMA_RESULT__ ? JSON.stringify(window.__DIORAMA_RESULT__) : ''")).result?.result?.value;
      if (v) {
        ws.close();
        return JSON.parse(v) as ProbeResult;
      }
      await sleep(500);
    }
    throw new Error("The page gave no result in 15 minutes.");
  } finally {
    try {
      const { webSocketDebuggerUrl } = (await json("/json/version")) as { webSocketDebuggerUrl: string };
      const b = new WebSocket(webSocketDebuggerUrl);
      await new Promise((ok) => (b.onopen = ok));
      b.send(JSON.stringify({ id: 1, method: "Browser.close" }));
    } catch {
      child.kill();
    }
    await new Promise((ok) => (child.exitCode !== null ? ok(null) : child.once("exit", ok)));
  }
}

function label(p: Pose) {
  return `${p.lesson} · ${p.scene} · ${p.name}${p.hidden ? " (under the clouds' white)" : ""}`;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
