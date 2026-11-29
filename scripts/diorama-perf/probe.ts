// The page side of `npm run check:diorama` (scripts/check-diorama-perf.mts bundles it, opens it in a headless browser and reads
// `window.__DIORAMA_RESULT__`). For each model: prepares it the way the player does as the lesson opens (the build, then the
// background work), noting the page's longest freeze; draws the scene's first frame; then times a frame at each camera pose given,
// at full quality (level 0), on this computer's graphics card, and splits it into its steps with the card's own timers (GPU time,
// not disturbed by the waiting). Uses only the engine's exports.
import type { DioramaModel } from "../../app/_lessons/core/types";
import { aim, engine, prepare, render, resize, show, type Aim } from "../../app/_lessons/player/diorama/engine";

export interface ProbeJob {
  model: DioramaModel;
  poses: { name: string; aim: Aim }[];
}
export interface ProbePose {
  name: string;
  /** a whole frame, everything on (ms): frames drawn one after the other, as the page does (the CPU preparing the next while the
   * card draws this one), the time of each */
  frame: number;
  /** the page's own time to prepare a frame (JavaScript and three.js sending the drawing calls; ms, median) */
  cpu: number;
  /** the card's time for each step of the frame (ms, median): scene, shadows, clouds, ao, blur, bloom, final */
  gpu: Record<string, number> | null;
  draws: number;
  triangles: number;
}
export interface ProbeResult {
  gpu: string;
  size: [number, number];
  /** the screen's pixels for one of the page's (the device pixel ratio) */
  dpr: number;
  /** the pixels drawn (the canvas) */
  canvas: [number, number];
  models: {
    model: DioramaModel;
    /** the build (the page is frozen while it runs) */
    build: number;
    /** the longest freeze of the page while the model is made ready (the build included) */
    longestFreeze: number;
    /** the engine's timed steps of the opening (ms), the longest first */
    steps: [string, number][];
    /** from the start until the model is ready on the card (the page is free most of that time) */
    ready: number;
    firstFrame: number;
    poses: ProbePose[];
  }[];
  error?: string;
}

declare global {
  interface Window {
    __DIORAMA_JOBS__: ProbeJob[];
    __DIORAMA_SIZE__: [number, number];
    __DIORAMA_RESULT__?: ProbeResult;
  }
}

const now = () => performance.now();
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
const round = (x: number) => Math.round(x * 10) / 10;

async function run(): Promise<ProbeResult> {
  const [W, H] = window.__DIORAMA_SIZE__;
  const dpr = window.devicePixelRatio || 1;
  const e = engine();
  if (!e) return { gpu: "none", size: [W, H], dpr, canvas: [0, 0], models: [], error: "WebGL unavailable" };
  document.body.appendChild(e.canvas);
  const gl = e.renderer.getContext() as WebGL2RenderingContext; // three draws with WebGL 2
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const px = new Uint8Array(4);
  // waiting for the graphics card to finish (reading a pixel back), so the time is the card's too, not only the CPU's. Read from the
  // screen: reading a half-float picture this way fails at once, without waiting
  const finish = () => {
    e.renderer.setRenderTarget(null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  };
  /** frames one after the other, waited for once at the end: the time of each, in the best of 5 runs (other apps and heat only
   * ever slow a run down: the best is what this computer can do) */
  const each = (f: () => void, n = 16) => {
    f();
    f();
    finish();
    let best = Infinity;
    for (let k = 0; k < 5; k++) {
      const a = now();
      for (let i = 0; i < n; i++) f();
      finish();
      best = Math.min(best, (now() - a) / n);
    }
    return best;
  };

  // the card's timers, around each drawing call of a frame (the steps follow post.ts: the scene, occlusion, the blur's two steps,
  // bloom's three, the final pass), and around the shadow map's redraw inside the scene's
  const tq = gl.getExtension("EXT_disjoint_timer_query_webgl2") as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  const STEPS = ["scene", "clouds", "ao", "blur", "blur", "bloom", "bloom", "bloom", "final"];
  let spans: { q: WebGLQuery; label: string }[] = [];
  let open: string | null = null;
  let timing = false; // only while gpuSteps runs: the timers must not weigh on the other measures
  const begin = (label: string | null) => {
    if (!tq || !timing) return;
    if (open !== null) gl.endQuery(tq.TIME_ELAPSED_EXT);
    open = label;
    if (label === null) return;
    const q = gl.createQuery()!;
    gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
    spans.push({ q, label });
  };
  let call = 0;
  const draw = e.renderer.render.bind(e.renderer);
  e.renderer.render = (scene, camera) => {
    begin(STEPS[call++] ?? "other");
    draw(scene, camera);
    begin(null);
  };
  const shadowDraw = e.renderer.shadowMap.render.bind(e.renderer.shadowMap);
  e.renderer.shadowMap.render = (...args: Parameters<typeof shadowDraw>) => {
    const was = open;
    begin("shadows");
    shadowDraw(...args);
    begin(was);
  };
  /** the card's time of each step over `n` frames (median), or null without timers */
  const gpuSteps = async (frame: () => void, n = 12) => {
    if (!tq) return null;
    const per: Record<string, number[]> = {};
    for (let i = 0; i < n; i++) {
      spans = [];
      call = 0;
      timing = true;
      frame();
      begin(null);
      timing = false;
      finish();
      const mine = spans;
      spans = [];
      // the results come a moment later
      for (let k = 0; k < 50 && !mine.every((s) => gl.getQueryParameter(s.q, gl.QUERY_RESULT_AVAILABLE)); k++) await new Promise((r) => setTimeout(r, 4));
      if (gl.getParameter(tq.GPU_DISJOINT_EXT)) continue; // the card's clock jumped: not a valid frame
      const sum: Record<string, number> = {};
      for (const s of mine) {
        sum[s.label] = (sum[s.label] ?? 0) + gl.getQueryParameter(s.q, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(s.q);
      }
      for (const [k, v] of Object.entries(sum)) (per[k] ??= []).push(v);
    }
    return Object.fromEntries(Object.entries(per).map(([k, v]) => [k, round(median(v))]));
  };

  const models: ProbeResult["models"] = [];
  for (const job of window.__DIORAMA_JOBS__) {
    // as the lesson opens: the model built, then made ready on the card in the background
    const freezes: number[] = [];
    const watch = new PerformanceObserver((l) => l.getEntries().forEach((x) => freezes.push(x.duration)));
    watch.observe({ type: "longtask" });
    let a = now();
    open = null;
    performance.clearMeasures();
    const done = prepare(job.model);
    const build = now() - a;
    await done;
    const ready = now() - a;
    await new Promise((r) => setTimeout(r, 100)); // the last long tasks reported
    watch.disconnect();
    const steps = performance
      .getEntriesByType("measure")
      .filter((m) => m.name.startsWith("diorama: "))
      .map((m) => [m.name.slice(9), Math.round(m.duration)] as [string, number])
      .sort((a, b) => b[1] - a[1]);

    show(job.model);
    e.level = 0;
    resize(W, H);
    aim(job.poses[0].aim);
    // the scene's first frame: whatever was not made ready in prepare stalls here
    a = now();
    render(0);
    finish();
    const first = now() - a;

    const poses: ProbePose[] = [];
    for (const p of job.poses) {
      aim(p.aim);
      const full = () => {
        e.level = 0; // full quality, every frame (the speed watch would step down on a slow card)
        e.shadowStale = true; // the worst frame: the shadow map redrawn (it is, each time the camera crosses a step)
        render(5);
      };
      const frame = each(full);
      const cpus: number[] = [];
      for (let i = 0; i < 12; i++) {
        finish();
        const a = now();
        full();
        cpus.push(now() - a);
      }
      const cpu = round(median(cpus));
      const draws = e.renderer.info.render.calls;
      const triangles = e.renderer.info.render.triangles;
      const gpu = await gpuSteps(full);
      poses.push({ name: p.name, frame: round(frame), cpu, gpu, draws, triangles });
    }
    models.push({ model: job.model, steps, build: Math.round(build), longestFreeze: Math.round(Math.max(build, ...freezes)), ready: Math.round(ready), firstFrame: Math.round(first), poses });
  }
  return { gpu, size: [W, H], dpr, canvas: [e.canvas.width, e.canvas.height], models };
}

run().then(
  (r) => (window.__DIORAMA_RESULT__ = r),
  (err) => (window.__DIORAMA_RESULT__ = { gpu: "?", size: window.__DIORAMA_SIZE__, dpr: window.devicePixelRatio, canvas: [0, 0], models: [], error: String(err instanceof Error ? err.stack : err) }),
);
