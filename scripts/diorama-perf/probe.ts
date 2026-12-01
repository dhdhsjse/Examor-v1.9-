// The page side of `npm run check:diorama` (scripts/check-diorama-perf.mts bundles it as `window.<name>`, opens it in a headless
// browser and calls these one by one). With `--compare`, two copies are loaded in the same page: the engine as it is now and as it
// was before (a snapshot or a git commit), each with its own canvas, measured in turns, so heat and other apps weigh on both alike.
// Uses the engine's exports, and its objects as they are at run time (`engine()`'s fields), never its files' insides.
import * as THREE from "three";
import type { DioramaModel } from "../../app/_lessons/core/types";
import { aim, engine, prepare, render, resize, show, type Aim } from "../../app/_lessons/player/diorama/engine";

export interface Opening {
  /** the build (the page is frozen while it runs) */
  build: number;
  /** the longest freeze of the page while the model is made ready (the build included) */
  longestFreeze: number;
  /** the engine's timed steps of the opening (ms), the longest first */
  steps: [string, number][];
  /** from the start until the model is ready on the card (the page is free most of that time) */
  ready: number;
  /** the scene's first frame (whatever was not made ready stalls it) */
  firstFrame: number;
}
/** a part of the model (meshes of one name: "houses", "palms", "ground"…) and what it costs */
export interface Part {
  name: string;
  /** the card's time it adds to a frame (ms; drawn, its shadows, what it hides) */
  cost: number;
  /** how far apart the measures were (ms): a cost under it is not told apart from nothing */
  noise: number;
  /** copies drawn (instances; 0 for a single mesh) and triangles, at this pose */
  copies: number;
  triangles: number;
}

const now = () => performance.now();
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
const round = (x: number) => Math.round(x * 100) / 100;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Engine = NonNullable<ReturnType<typeof engine>>;
let e: Engine;
let gl: WebGL2RenderingContext;
let model: DioramaModel;
let tq: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = null;
const px = new Uint8Array(4);

/** waiting for the card to finish (reading a pixel back), so a time is the card's too. From the screen: reading a half-float picture
 * this way fails at once, without waiting, and the work looks free */
function finish() {
  e.renderer.setRenderTarget(null);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
}

/** a frame at full quality, the worst kind: the shadow map redrawn (it is, each time the camera crosses a step) */
function full() {
  e.level = 0;
  e.shadowStale = true;
  render(5);
}

// ---- the card's timers ----

// around each drawing call of a frame (the steps follow post.ts: the scene, the clouds, occlusion, the blur's two steps, bloom's
// three, the final pass), and around the shadow map's redraw inside the scene's. Only on while `steps` runs: on, they weigh on the
// other measures (the page and the card stop working side by side)
const STEPS = ["scene", "clouds", "ao", "blur", "blur", "bloom", "bloom", "bloom", "final"];
let spans: { q: WebGLQuery; label: string }[] = [];
let open: string | null = null;
let timing = false;
let call = 0;
function begin(label: string | null) {
  if (!tq || !timing) return;
  if (open !== null) gl.endQuery(tq.TIME_ELAPSED_EXT);
  open = label;
  if (label === null) return;
  const q = gl.createQuery()!;
  gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
  spans.push({ q, label });
}
async function results(qs: WebGLQuery[]) {
  for (let k = 0; k < 100 && !qs.every((q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)); k++) await wait(4);
  const disjoint = gl.getParameter(tq!.GPU_DISJOINT_EXT); // the card's clock jumped: not valid
  const v = qs.map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
  qs.forEach((q) => gl.deleteQuery(q));
  return disjoint ? null : v;
}
/** the card's time of `f`, over `n` calls in a row (ms each) */
async function gpuTime(f: () => void, n = 6) {
  if (!tq) return NaN;
  f();
  finish();
  const q = gl.createQuery()!;
  gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
  for (let i = 0; i < n; i++) f();
  gl.endQuery(tq.TIME_ELAPSED_EXT);
  finish();
  const v = await results([q]);
  return v ? v[0] / n : NaN;
}

// ---- the API ----

/** the engine made, its canvas on the page, the timers ready; what the card is */
export function init(size: [number, number]) {
  const made = engine();
  if (!made) throw new Error("WebGL unavailable");
  e = made;
  e.canvas.style.cssText = "position:absolute;left:0;top:0";
  document.body.appendChild(e.canvas);
  gl = e.renderer.getContext() as WebGL2RenderingContext; // three draws with WebGL 2
  tq = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  const info = gl.getExtension("WEBGL_debug_renderer_info");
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
  sizeWanted = size;
  return { gpu: String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)), dpr: window.devicePixelRatio || 1, timers: !!tq };
}
let sizeWanted: [number, number] = [1280, 720];

/** the model made ready as the lesson does (the build, then the background work), then the scene's first frame at `first` */
export async function openModel(m: DioramaModel, first: Aim): Promise<Opening> {
  model = m;
  const freezes: number[] = [];
  const watch = new PerformanceObserver((l) => l.getEntries().forEach((x) => freezes.push(x.duration)));
  watch.observe({ type: "longtask" });
  performance.clearMeasures();
  let a = now();
  const done = prepare(m);
  const build = now() - a;
  await done;
  const ready = now() - a;
  await wait(100); // the last long tasks reported
  watch.disconnect();
  const steps = performance
    .getEntriesByType("measure")
    .filter((x) => x.name.startsWith("diorama: "))
    .map((x) => [x.name.slice(9), Math.round(x.duration)] as [string, number])
    .sort((x, y) => y[1] - x[1]);
  show(m);
  e.level = 0;
  resize(...sizeWanted);
  aim(first);
  a = now();
  render(0);
  finish();
  const firstFrame = now() - a;
  return { build: Math.round(build), longestFreeze: Math.round(Math.max(build, ...freezes)), steps, ready: Math.round(ready), firstFrame: Math.round(firstFrame) };
}

/** the pixels drawn */
export function canvas(): [number, number] {
  return [e.canvas.width, e.canvas.height];
}

/** a frame's time at `a` (ms): frames drawn one after the other, as the page does (the page preparing the next while the card draws
 * this one), waited for once at the end; the best of `runs` runs of `n` (other apps and heat only ever slow a run down) */
export function frame(a: Aim, runs = 5, n = 16) {
  aim(a);
  full();
  full();
  finish();
  let best = Infinity;
  for (let k = 0; k < runs; k++) {
    const t = now();
    for (let i = 0; i < n; i++) full();
    finish();
    best = Math.min(best, (now() - t) / n);
  }
  return round(best);
}

/** the page's own time to prepare a frame at `a` (JavaScript and three.js sending the calls; ms, median), and what it drew */
export function page(a: Aim) {
  aim(a);
  const ts: number[] = [];
  for (let i = 0; i < 12; i++) {
    finish();
    const t = now();
    full();
    ts.push(now() - t);
  }
  return { cpu: round(median(ts)), draws: e.renderer.info.render.calls, triangles: e.renderer.info.render.triangles };
}

/** the card's time for each step of a frame at `a` (ms, median of `n` frames), or null without timers */
export async function steps(a: Aim, n = 12) {
  if (!tq) return null;
  aim(a);
  full();
  finish();
  const per: Record<string, number[]> = {};
  for (let i = 0; i < n; i++) {
    spans = [];
    call = 0;
    timing = true;
    full();
    begin(null);
    timing = false;
    finish();
    const mine = spans;
    spans = [];
    const v = await results(mine.map((s) => s.q));
    if (!v) continue;
    const sum: Record<string, number> = {};
    mine.forEach((s, k) => (sum[s.label] = (sum[s.label] ?? 0) + v[k]));
    for (const [k, x] of Object.entries(sum)) (per[k] ??= []).push(x);
  }
  return Object.fromEntries(Object.entries(per).map(([k, v]) => [k, round(median(v))]));
}

/** what each part of the model costs at `a`: the card's time of a whole frame with it and without it, in turns (3 pairs, the
 * median difference), the dearest first */
export async function parts(a: Aim): Promise<Part[]> {
  if (!tq) return [];
  aim(a);
  full();
  const m = e.models.get(model)!;
  const groups = new Map<string, THREE.Object3D[]>();
  const add = (o: THREE.Object3D) => {
    const name = o.name || "unnamed";
    const list = groups.get(name) ?? [];
    list.push(o);
    groups.set(name, list);
  };
  m.root.children.forEach(add);
  e.scene.children.forEach((o) => o.name && add(o)); // the sky
  add(e.clouds.mesh);
  // what is seen now stays as it is (the far versions are not switched while parts are hidden)
  const lod = m.lod;
  m.lod = () => false;
  const out: Part[] = [];
  try {
    for (const [name, list] of groups) {
      const shown = list.filter((o) => o.visible);
      if (!shown.length) continue;
      let copies = 0;
      let triangles = 0;
      for (const o of shown)
        o.traverseVisible((x) => {
          if (!(x instanceof THREE.Mesh)) return;
          const g = x.geometry as THREE.BufferGeometry;
          const tri = (g.index ? g.index.count : g.attributes.position.count) / 3;
          const n = x instanceof THREE.InstancedMesh ? x.count : 1;
          if (x instanceof THREE.InstancedMesh) copies += n;
          triangles += tri * n;
        });
      const diffs: number[] = [];
      for (let k = 0; k < 3; k++) {
        const all = await gpuTime(full, 8);
        shown.forEach((o) => (o.visible = false));
        const without = await gpuTime(full, 8);
        shown.forEach((o) => (o.visible = true));
        diffs.push(all - without);
      }
      // how far apart the three were: a cost within that is not told apart from nothing
      const noise = Math.max(...diffs) - Math.min(...diffs);
      out.push({ name, cost: round(median(diffs)), noise: round(noise), copies, triangles: Math.round(triangles) });
    }
  } finally {
    m.lod = lod;
  }
  return out.sort((x, y) => y.cost - x.cost);
}

/** the picture at `a` (a JPEG data URL), as the lesson shows it */
export function shot(a: Aim) {
  aim(a);
  full();
  full();
  return e.canvas.toDataURL("image/jpeg", 0.85);
}

/** how fast the card is right now: the card's time of a fixed piece of work (a picture-sized pass reading a texture many times; ms).
 * The same work every run, so a slower result means a hot or busy card, not slower code */
let gauge: { mesh: THREE.Mesh; cam: THREE.Camera; target: THREE.WebGLRenderTarget } | null = null;
export async function calibrate() {
  if (!gauge) {
    const data = new Uint8Array(512 * 512 * 4);
    for (let i = 0; i < data.length; i++) data[i] = (i * 2654435761) >>> 24;
    const tex = new THREE.DataTexture(data, 512, 512);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    const mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: tex } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `
        uniform sampler2D t;
        varying vec2 vUv;
        void main() {
          vec4 c = vec4(0.0);
          for (int i = 0; i < 24; i++) c += texture2D(t, vUv * (1.0 + float(i) * 0.37) + float(i) * 0.11);
          gl_FragColor = c / 24.0;
        }`,
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    gauge = { mesh, cam: new THREE.OrthographicCamera(), target: new THREE.WebGLRenderTarget(1600, 900) };
  }
  const { mesh, cam, target } = gauge;
  const pass = () => {
    e.renderer.setRenderTarget(target);
    e.renderer.render(mesh, cam);
  };
  const v: number[] = [];
  for (let k = 0; k < 3; k++) v.push(await gpuTime(pass, 10));
  return round(Math.min(...v));
}
