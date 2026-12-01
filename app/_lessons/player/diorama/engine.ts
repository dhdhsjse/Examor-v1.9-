import * as THREE from "three";
import type { ReliefName } from "../../core/reliefs";
import type { DioramaModel } from "../../core/types";
import { cloudSheet, rng } from "../clouds";
import { buildAures } from "./cities/aures-1954";
import { buildRelief } from "./cities/relief";
import { buildBaghdad, type Light, type Model } from "./cities/baghdad-762";
import { GlowLine, GlowRing } from "./core/glow";
import { Post, cloudShade, withCloudShade } from "./post";

// The diorama's drawing (the parts are in parts/, the cities in cities/; see README.md): one WebGL renderer and one canvas kept for
// the whole lesson (like the map's), a warm sky, the sun and its shadows, cloud shadows sweeping over the land, a field of clouds the
// camera can fly through, and the model; then the finish that makes it read as a model on a table (post.ts: occlusion, the
// tilt-shift blur, bloom, the grade). It draws a frame only when asked (the scene asks while its time runs, or when it is scrubbed).
// It watches its own speed and, on a slow computer, gives things up step by step (LEVELS) so the motion stays smooth; the scene's
// `stats` show what it chose. Its speed budget and the rules that keep it there: PERFORMANCE.md (`npm run check:diorama`).

/** what the camera does: looks at (x, z), from `dist` metres, leaning back `tilt` degrees from straight down, facing `turn` (degrees
 * clockwise from north), through a lens of `fov` degrees */
export interface Aim {
  x: number;
  z: number;
  dist: number;
  tilt: number;
  turn: number;
  fov: number;
}

// the sun behind the usual camera (which mostly faces north-east), so the facades we look at are lit, not grey against the light
const SUN_AZ = (212 * Math.PI) / 180;
const SUN_EL = (36 * Math.PI) / 180;
const SUN = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL));
const FOG = new THREE.Color("#dccfb4");
/** the light a model has unless it brings its own (Model.light): a hard, warm midday sun, a blue sky fill, a warm haze */
const DAY: Light = { sun: SUN, sunColor: "#ffe0b0", sunIntensity: 3.3, sky: "#b9d2ec", ground: "#a8875c", fill: 1.05, haze: FOG, top: "#6f9cc4" };
/** the cities, each built by its file (cities/); a new city is added here and to CITIES (core/types.ts). Reliefs are data
 * (core/reliefs/): one builder makes them all */
const CITIES: Record<Exclude<DioramaModel, `${string}-relief`>, () => Model> = {
  "baghdad-762": () => buildBaghdad(SUN),
  "aures-1954": () => buildAures(),
};
const build = (model: DioramaModel) =>
  model.endsWith("-relief") ? buildRelief(model.slice(0, -"-relief".length) as ReliefName) : CITIES[model as keyof typeof CITIES]();
/** pulses that can spread at once (each up to three rings) */
const RINGS = 3;
// at most 1.25 screen pixels for one of the page's: on a laptop at 150% the model is drawn at 1600 × 900 and stretched to its
// 1920 × 1080 (under the tilt-shift's blur it does not show), a third fewer pixels than in full; drawing all of them would not fit
// the frame on a modest laptop's graphics (PERFORMANCE.md, rule 9)
const MAX_DPR = 1.25;

type Engine = {
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  /** where the sun is (towards it) for the model shown */
  sunDir: THREE.Vector3;
  hemi: THREE.HemisphereLight;
  sky: THREE.ShaderMaterial;
  clouds: Clouds;
  post: Post;
  models: Map<DioramaModel, Model>;
  /** each model's glowing layer: a line per path, and the rings of the pulses (made as it is prepared) */
  glow: Map<DioramaModel, { lines: Map<string, GlowLine>; rings: GlowRing[] }>;
  shown: DioramaModel | null;
  level: number;
  frame: number;
  /** the shadows' strength from the camera's height (0 high up, where a house's shadow is smaller than a pixel) */
  shadowFade: number;
  /** the shadow map was not redrawn while the shadows were off: redraw it as they come back */
  shadowStale: boolean;
  size: [number, number];
  speed: { last: number; sum: number; n: number; fps: number };
};

let E: Engine | null | undefined;

/** the engine, made the first time (null: no WebGL here) */
export function engine(): Engine | null {
  if (E !== undefined) return E;
  try {
    // no antialiasing here: the scene is drawn into a picture (post.ts), whose final pass smooths the edges and makes the frame
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", alpha: false, stencil: false, depth: false });
    renderer.info.autoReset = false; // counted over all the steps of a frame (stats)
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // redrawn only when the shadows' frame moves (aim)
    renderer.setClearColor(FOG);
    const canvas = renderer.domElement;
    canvas.className = "ls-dio-canvas";

    const scene = new THREE.Scene();
    // no background colour: the sky dome covers every pixel nothing else does, so the picture's colour is never cleared (only its
    // depth), a whole picture of memory written less each frame
    scene.background = null;
    scene.fog = new THREE.Fog(FOG, 2000, 12000);
    const dome = sky();
    scene.add(dome);
    // a low sky fill with a warm bounce from the ground, so the shadows stay blue and clean; a hard, warm sun (DAY, or the model's own
    // light: lit in `show`)
    const hemi = new THREE.HemisphereLight(DAY.sky, DAY.ground, DAY.fill);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(DAY.sunColor, DAY.sunIntensity);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.8;
    sun.shadow.camera.near = 100;
    sun.shadow.camera.far = 9000;
    scene.add(sun, sun.target);
    const camera = new THREE.PerspectiveCamera(40, 16 / 9, 1, 40000);
    // the clouds are not in the scene: post.ts draws them at half size over it (they are soft; drawn in full, a few hundred big
    // see-through puffs over the whole picture were the dearest thing in the fall through them)
    const clouds = new Clouds();
    E = { renderer, canvas, scene, camera, sun, sunDir: SUN.clone(), hemi, sky: dome.material as THREE.ShaderMaterial, clouds, post: new Post(), models: new Map(), glow: new Map(), shown: null, level: 0, frame: 0, shadowFade: 1, shadowStale: true, size: [0, 0], speed: { last: 0, sum: 0, n: 0, fps: 0 } };
  } catch {
    E = null;
  }
  return E;
}

/** build a model (once, now: the scene can show it at once) and get it ready on the graphics card (in the background, in short
 * steps, so the page never freezes long): its textures sent one at a time, every shader compiled without blocking, then one hidden
 * frame drawn, shadows and finish included, so the scene's first real frame has nothing left to prepare (PERFORMANCE.md, rules 4–5).
 * The promise resolves when it is all ready. */
export function prepare(model: DioramaModel): Promise<void> {
  const e = engine();
  if (!e) return Promise.resolve();
  const known = ready.get(model);
  if (known) return known;
  const m = step("build", () => build(model));
  e.models.set(model, m);
  m.root.traverse((o) => {
    if (o instanceof THREE.Mesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(withCloudShade);
  });
  const p = warm(e, model, m);
  ready.set(model, p);
  return p;
}
const ready = new Map<DioramaModel, Promise<void>>();
/** let the page do its other work, then go on (a message, not setTimeout(0): browsers stretch those to 4 ms after a few) */
const pause = () =>
  new Promise<void>((r) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => r();
    c.port2.postMessage(0);
  });

/** a step of the background work, timed (`npm run check:diorama` reads these to say which step froze the page) */
function step<T>(name: string, f: () => T): T {
  const a = performance.now();
  const v = f();
  performance.measure(`diorama: ${name}`, { start: a, end: performance.now() });
  return v;
}

async function warm(e: Engine, model: DioramaModel, m: Model) {
  if (m.load) await m.load();
  // the glowing layer, made now so its shaders are compiled with the rest (nothing shows until a scene draws it)
  const lines = new Map(Object.entries(m.paths ?? {}).map(([k, pts]) => [k, new GlowLine(pts)] as const));
  const rings = Array.from({ length: RINGS }, () => new GlowRing());
  for (const g of [...lines.values(), ...rings]) {
    g.mesh.visible = false;
    m.root.add(g.mesh);
  }
  e.glow.set(model, { lines, rings });
  for (let i = 0; m.later.length; i++) {
    await pause();
    step(`later ${i}`, () => m.later.shift()?.());
  }
  // a painted canvas goes to the card as a picture made off the page's thread: sent as it is, the card would draw all its shapes
  // (100,000 or more) in one go, freezing the page for seconds. All the pictures first (waiting for them does not block), then
  // the sending (which would otherwise wait, blocking, behind a picture still being drawn)
  for (const t of m.textures)
    if (t.image instanceof HTMLCanvasElement && typeof createImageBitmap === "function") {
      t.image = await createImageBitmap(t.image, { imageOrientation: "flipY" });
      t.flipY = false; // done by the picture
      t.needsUpdate = true;
    }
  for (const t of m.textures) {
    await pause();
    step(`texture ${(t.image as { width?: number }).width}`, () => e.renderer.initTexture(t));
  }
  await pause();
  const shown = e.shown;
  show(model);
  // at the window's size (the scene's, near enough): its pictures are made now, not on its first frame
  if (!e.size[0]) resize(window.innerWidth, window.innerHeight);
  aim({ x: 0, z: 0, dist: 2000, tilt: 30, turn: 0, fov: 40 });
  // seen while compiling (hidden things are skipped), drawing nothing
  for (const g of [...lines.values(), ...rings]) g.mesh.visible = true;
  await e.post.compileAsync(e.renderer, () => [
    e.renderer.compileAsync(e.scene, e.camera),
    e.renderer.compileAsync(e.clouds.mesh, e.camera, e.scene),
    e.renderer.compileAsync(casters(e.scene), e.sun.shadow.camera, e.scene),
  ]);
  await pause();
  // the hidden frame: whatever was not ready yet (the shadows' shaders, buffers) is made now, not as the scene starts
  const level = e.level;
  e.level = 0;
  e.shadowStale = true;
  step("hidden frame", () => render(0));
  for (const g of [...lines.values(), ...rings]) g.mesh.visible = false;
  e.level = level;
  if (shown && shown !== model) show(shown);
}

/** what asks for the shadow pass's shaders: the shadow map draws each thing that casts a shadow with three's own depth material
 * (its side turned round), so one copy per kind of caster with that material asks for the same shaders, to compile them ahead */
function casters(scene: THREE.Scene) {
  const out = new THREE.Scene();
  const seen = new Set<string>();
  const turned = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide } as const;
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.castShadow || Array.isArray(o.material)) return;
    const mat = o.material as THREE.Material;
    const side = mat.shadowSide ?? turned[mat.side];
    const many = o instanceof THREE.InstancedMesh;
    const key = `${many}-${many && o.instanceColor !== null}-${side}`;
    if (seen.has(key)) return;
    seen.add(key);
    const depth = new THREE.MeshDepthMaterial({ side });
    const copy = many ? new THREE.InstancedMesh(o.geometry, depth, 1) : new THREE.Mesh(o.geometry, depth);
    if (many && o.instanceColor) (copy as THREE.InstancedMesh).setColorAt(0, new THREE.Color());
    copy.receiveShadow = o.receiveShadow;
    copy.frustumCulled = false;
    out.add(copy);
  });
  return out;
}

/** put a model on the stage (each time a scene opens: its first frames are not counted by the speed watch) */
export function show(model: DioramaModel) {
  const e = engine();
  if (!e) return null;
  e.frame = 0;
  e.speed.sum = e.speed.n = 0;
  if (!e.models.has(model)) void prepare(model);
  // shown before its background work is done: what is left is done now
  const m = e.models.get(model)!;
  while (m.later.length) m.later.shift()?.();
  if (e.shown !== model) {
    for (const [k, m] of e.models) m.root.visible = k === model;
    e.shadowStale = true;
    if (!e.models.get(model)!.root.parent) e.scene.add(e.models.get(model)!.root);
    e.clouds.smokeFrom(e.models.get(model)!.smoke);
    e.clouds.layer = e.models.get(model)!.clouds ?? { keep: 1 };
    light(e, e.models.get(model)!.light ?? DAY);
    e.shown = model;
  }
  // a scene starts with its glowing layer off
  const g = e.glow.get(model);
  if (g) for (const x of [...g.lines.values(), ...g.rings]) x.mesh.visible = false;
  return e.models.get(model)!;
}

/** the model's light on the scene: the sun, the sky's fill, the haze (fog, the sky's foot, the clear colour) */
function light(e: Engine, l: Light) {
  e.sunDir.copy(l.sun).normalize();
  e.sun.color.set(l.sunColor);
  e.sun.intensity = l.sunIntensity;
  e.sun.position.copy(e.sun.target.position).addScaledVector(e.sunDir, 4500);
  e.hemi.color.set(l.sky);
  e.hemi.groundColor.set(l.ground);
  e.hemi.intensity = l.fill;
  (e.scene.fog as THREE.Fog).color.set(l.haze);
  e.renderer.setClearColor(l.haze);
  e.sky.uniforms.uHaze.value.set(l.haze);
  e.sky.uniforms.uTop.value.set(l.top);
  e.sky.uniforms.uSun.value.copy(e.sunDir);
  e.shadowStale = true;
}

export function resize(w: number, h: number) {
  const e = engine();
  if (!e || w < 2 || h < 2) return;
  e.size = [w, h];
  e.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR) * LEVELS[e.level].res);
  e.renderer.setSize(w, h, false);
  const pr = e.renderer.getPixelRatio();
  e.post.setSize(w * pr, h * pr);
  e.camera.aspect = w / h;
  e.camera.updateProjectionMatrix();
}

const fwd = new THREE.Vector3();
const look = new THREE.Vector3();

/** place the camera (and what follows it: the fog, the shadows' reach) */
export function aim(a: Aim) {
  const e = engine();
  if (!e) return;
  const c = e.camera;
  const t = THREE.MathUtils.degToRad(a.tilt);
  const h = THREE.MathUtils.degToRad(a.turn);
  fwd.set(Math.sin(h), 0, -Math.cos(h));
  look.set(a.x, 0, a.z);
  c.position.set(a.x - fwd.x * a.dist * Math.sin(t), a.dist * Math.cos(t), a.z - fwd.z * a.dist * Math.sin(t));
  c.up.copy(fwd);
  c.lookAt(look);
  c.fov = a.fov;
  c.near = Math.max(1, a.dist * 0.02);
  c.far = a.dist * 8 + 30000;
  c.updateProjectionMatrix();
  // the air: hazier with height and distance
  const fog = e.scene.fog as THREE.Fog;
  fog.near = a.dist * 0.75 + 300;
  fog.far = a.dist * 3.4 + 6000;
  // the shadows cover what the camera sees, sharper the closer it is. Their size goes in steps of 12% and their centre in steps of an
  // eighth of their size, so the shadow map (everything that casts a shadow stands still) is redrawn only when a step is crossed,
  // not every frame, and the shadows' edges do not crawl as the camera moves
  const want = THREE.MathUtils.clamp(a.dist * (0.75 + Math.sin(t) * 1.1), 260, 3600);
  const reach = Math.pow(1.12, Math.ceil(Math.log(want) / Math.log(1.12)));
  const sc = e.sun.shadow.camera;
  if (sc.right !== reach) {
    sc.left = -reach;
    sc.right = reach;
    sc.top = reach;
    sc.bottom = -reach;
    sc.updateProjectionMatrix();
    e.shadowStale = true;
  }
  // high up, the shadows fade out: a house's shadow is smaller than a pixel there, and redrawing them cost ~9 ms (rule 6)
  e.shadowFade = 1 - THREE.MathUtils.smoothstep(c.position.y, 2200, 3000);
  const ahead = a.dist * Math.sin(t) * 0.45;
  const step = reach / 8;
  const tx = Math.round((a.x + fwd.x * ahead) / step) * step;
  const tz = Math.round((a.z + fwd.z * ahead) / step) * step;
  if (tx !== e.sun.target.position.x || tz !== e.sun.target.position.z) {
    e.sun.target.position.set(tx, 0, tz);
    e.sun.position.copy(e.sun.target.position).addScaledVector(e.sunDir, 4500);
    e.shadowStale = true;
  }
}

/** draw a frame at scene time `t` */
export function render(t: number) {
  const e = engine();
  if (!e || !e.shown) return;
  const m = e.models.get(e.shown)!;
  const L = LEVELS[e.level];
  m.animate(t);
  // the far versions where things look as small as at `near` metres through a 32° lens (a wider lens: nearer)
  const reach = (L.near * Math.tan(THREE.MathUtils.degToRad(16))) / Math.tan(THREE.MathUtils.degToRad(e.camera.fov / 2));
  if (m.lod(e.camera.position, reach)) e.shadowStale = true; // what casts shadows changed
  // the shadows are turned down, never off (turning them off and on would compile the shaders again, mid-flight)
  // redrawn when the shadows' frame moved a step (aim) or they come back on
  const shadows = L.shadows && e.shadowFade > 0;
  e.sun.shadow.intensity = shadows ? e.shadowFade : 0;
  if (!shadows) e.shadowStale = true;
  else if (e.shadowStale) {
    e.renderer.shadowMap.needsUpdate = true;
    e.shadowStale = false;
  }
  e.frame++;
  e.clouds.update(t, e.camera);
  cloudShade.time.value = t;
  e.renderer.info.reset();
  // the tilt-shift band across the middle of the picture (where the camera looks); gentler high up, where the fall through the
  // clouds should read as real before the city becomes a model
  const dist = e.camera.position.distanceTo(look);
  const amount = 0.017 * (m.lens ?? 1) * (1 - 0.7 * THREE.MathUtils.smoothstep(dist, 2600, 5000));
  e.post.render(e.renderer, e.scene, e.camera, { center: 0.5, half: 0.13, amount, focus: dist }, L, e.clouds.mesh);
  watch(e);
}

/** where a point of the model is on the canvas (pixels), or null behind the camera */
const pv = new THREE.Vector3();
export function project(p: THREE.Vector3): [number, number] | null {
  const e = engine();
  if (!e) return null;
  pv.copy(p).project(e.camera);
  if (pv.z > 1 || pv.z < -1) return null;
  return [((pv.x + 1) / 2) * e.size[0], ((1 - pv.y) / 2) * e.size[1]];
}

const res = new THREE.Vector2();
/** draw a path of the shown model as a glowing line, `reveal` of it from its start (0: hidden) */
export function glowLine(path: string, reveal: number, color: THREE.ColorRepresentation, alpha = 1) {
  const e = engine();
  const line = e && e.shown ? e.glow.get(e.shown)?.lines.get(path) : undefined;
  if (!e || !line) return;
  line.mesh.visible = reveal > 0 && alpha > 0;
  line.set(reveal, color, alpha, res.set(e.size[0], e.size[1]));
}

/** the `i`th pulse of the shown model: rings at these phases (0–1) round a point, `radius` wide (none in 0–1: hidden) */
export function glowRing(i: number, at: THREE.Vector3, radius: number, phases: readonly number[], color: THREE.ColorRepresentation) {
  const e = engine();
  const ring = e && e.shown ? e.glow.get(e.shown)?.rings[i] : undefined;
  if (!ring) return;
  ring.mesh.visible = phases.some((p) => p > 0 && p < 1);
  ring.set(at, radius, phases, color);
}

/** the shown model's credit line (its data's sources), if any */
export function credit() {
  const e = engine();
  return e && e.shown ? (e.models.get(e.shown)!.credit ?? "") : "";
}

export function anchor(name: string) {
  const e = engine();
  return e && e.shown ? (e.models.get(e.shown)!.anchors[name] ?? null) : null;
}

/** what the engine chose, for the scene's `stats` */
export function stats() {
  const e = engine();
  if (!e) return "WebGL unavailable";
  const i = e.renderer.info.render;
  const L = LEVELS[e.level];
  const fx = [L.ao && "AO", L.dof && "tilt-shift", L.bloom && "bloom"].filter(Boolean).join("+") || "no effects";
  const sh = !L.shadows ? "off" : e.shadowFade <= 0 ? "off (high up)" : "on";
  return `${e.speed.fps.toFixed(0)} fps · level ${e.level} · resolution ${Math.round(L.res * 100)}% · shadows ${sh} · ${fx} · ${Math.round(i.triangles / 1000)}k triangles · ${i.calls} draws`;
}

/** what the speed watch can give up, step by step, the dearest first (measured on a modest laptop with `npm run check:diorama`;
 * PERFORMANCE.md, rule 8): the occlusion (~2.5 ms at 1080p), then resolution (a share of the screen's; it cuts every step at once), then
 * bloom, how far the palms stay in full (metres, as through a 32° lens), the shadows, and the tilt-shift blur last: it is what makes
 * the model look. Only a change of resolution makes the pictures again. */
const LEVELS = [
  { res: 1, shadows: true, near: 1500, ao: true, dof: true, bloom: true },
  { res: 1, shadows: true, near: 1500, ao: false, dof: true, bloom: true },
  { res: 0.85, shadows: true, near: 1300, ao: false, dof: true, bloom: true },
  { res: 0.85, shadows: true, near: 1100, ao: false, dof: true, bloom: false },
  { res: 0.72, shadows: true, near: 1000, ao: false, dof: true, bloom: false },
  { res: 0.72, shadows: false, near: 900, ao: false, dof: true, bloom: false },
  { res: 0.6, shadows: false, near: 700, ao: false, dof: true, bloom: false },
  { res: 0.6, shadows: false, near: 550, ao: false, dof: false, bloom: false },
] as const;

/** the speed watch: over each 40 frames drawn in a row, too slow (under 38 a second) → one level down; comfortably fast three times
 * in a row → one up (slow to change, so the picture does not flicker between levels) */
let fastRuns = 0;
function watch(e: Engine) {
  const now = performance.now();
  const dt = now - e.speed.last;
  e.speed.last = now;
  if (dt <= 0 || dt > 250) return; // a pause, not a frame
  if (e.frame < 30) return; // the first frames of a scene: still settling
  e.speed.sum += dt;
  if (++e.speed.n < 40) return;
  const avg = e.speed.sum / e.speed.n;
  e.speed.fps = 1000 / avg;
  e.speed.sum = e.speed.n = 0;
  const was = e.level;
  if (avg > 26) {
    fastRuns = 0;
    e.level = Math.min(LEVELS.length - 1, e.level + 1);
  } else if (avg < 17.4 && ++fastRuns >= 3) {
    fastRuns = 0;
    e.level = Math.max(0, e.level - 1);
  }
  if (e.level === was) return;
  // only a change of resolution makes the pictures again (a jolt): the other steps are switches
  if (LEVELS[e.level].res !== LEVELS[was].res) resize(...e.size);
}

/** a dome of sky: deep blue overhead to a warm haze at the horizon (the fog's colour) */
function sky() {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { uTop: { value: new THREE.Color(DAY.top) }, uHaze: { value: FOG.clone() }, uSun: { value: SUN.clone() } },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop, uHaze, uSun;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float up = clamp(d.y, 0.0, 1.0);
          vec3 c = mix(uHaze, uTop, pow(up, 0.55));
          c += vec3(1.0, 0.85, 0.6) * pow(max(dot(d, uSun), 0.0), 24.0) * 0.6;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  m.frustumCulled = false;
  m.name = "sky";
  // drawn after everything solid (at the very back, depth 1): only the pixels where the sky shows are shaded (rule 2)
  m.renderOrder = 2;
  return m;
}

/** Clouds and smoke: soft puffs that always face the camera, sorted far to near each frame (they are see-through); one draw, into
 * post.ts's half-size picture of the clouds (colours already multiplied by their opacity), each puff fading where it meets the ground
 * or a building in front of it (the scene's depth) */
class Clouds {
  mesh: THREE.Mesh;
  private base: { x: number; y: number; z: number; size: number; rot: number; tile: number; tint: number; alpha: number }[] = [];
  private plumes: THREE.Vector3[] = [];
  private geo: THREE.InstancedBufferGeometry;
  private a: { pos: THREE.InstancedBufferAttribute; size: THREE.InstancedBufferAttribute; rot: THREE.InstancedBufferAttribute; tile: THREE.InstancedBufferAttribute; tint: THREE.InstancedBufferAttribute; alpha: THREE.InstancedBufferAttribute };
  private static readonly SMOKE = 10; // puffs in a plume
  private static readonly MAX = 420;

  constructor() {
    const r = rng(41);
    // a broken layer of cumulus over the city, 2.4–3.3 km up; thinner far out
    for (let i = 0; i < 170; i++) {
      const d = Math.sqrt(r()) * 7000;
      const a = r() * Math.PI * 2;
      const cluster = 1 + Math.floor(r() * 3);
      for (let k = 0; k < cluster; k++)
        this.base.push({
          x: Math.sin(a) * d + (r() - 0.5) * 500,
          y: 2400 + r() * 900 + k * 120,
          z: -Math.cos(a) * d + (r() - 0.5) * 500,
          size: 700 + r() * 1100,
          rot: r() * Math.PI * 2,
          tile: Math.floor(r() * 4),
          tint: 0.92 + r() * 0.1,
          alpha: 0.85 + r() * 0.15,
        });
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = quad.index;
    this.geo.setAttribute("position", quad.getAttribute("position"));
    this.geo.setAttribute("uv", quad.getAttribute("uv"));
    const M = Clouds.MAX;
    const attr = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(M * n), n).setUsage(THREE.DynamicDrawUsage);
    this.a = { pos: attr(3), size: attr(1), rot: attr(1), tile: attr(1), tint: attr(1), alpha: attr(1) };
    this.geo.setAttribute("iPos", this.a.pos);
    this.geo.setAttribute("iSize", this.a.size);
    this.geo.setAttribute("iRot", this.a.rot);
    this.geo.setAttribute("iTile", this.a.tile);
    this.geo.setAttribute("iTint", this.a.tint);
    this.geo.setAttribute("iAlpha", this.a.alpha);
    const tex = new THREE.CanvasTexture(cloudSheet());
    tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(
      this.geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false, // tested against the scene's depth in the shader
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        uniforms: {
          uMap: { value: tex },
          uLight: { value: new THREE.Color("#fff6e8") },
          uShade: { value: new THREE.Color("#b8bfcc") },
          // set by post.ts as it draws them
          tDepth: { value: null },
          uNear: { value: 1 },
          uFar: { value: 1000 },
          uRes: { value: new THREE.Vector2(1, 1) },
        },
        vertexShader: /* glsl */ `
          attribute vec3 iPos;
          attribute float iSize, iRot, iTile, iTint, iAlpha;
          varying vec2 vUv;
          varying float vAlpha, vTint, vZ, vSize, vTest;
          void main() {
            vec4 mv = viewMatrix * vec4(iPos, 1.0);
            // nothing in the model stands higher than ~100 m: a puff whose lowest point and the camera are both above 150 m is in front
            // of all of it, and does not need to read the scene's depth (the smoke does)
            vTest = (iPos.y - iSize * 0.71 < 150.0 || cameraPosition.y < 150.0) ? 1.0 : 0.0;
            float c = cos(iRot), s = sin(iRot);
            mv.xy += vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iSize;
            // fade out as the camera comes into it (no hard edge cutting through the picture), and far away
            float d = -mv.z;
            vAlpha = iAlpha * smoothstep(iSize * 0.08, iSize * 0.55, d) * (1.0 - smoothstep(16000.0, 24000.0, d));
            vTint = iTint;
            vZ = -mv.z;
            vSize = iSize;
            vUv = vec2((uv.x + mod(iTile, 2.0)) * 0.5, (uv.y + 1.0 - floor(iTile / 2.0)) * 0.5);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          #include <packing>
          uniform sampler2D uMap, tDepth;
          uniform vec3 uLight, uShade;
          uniform float uNear, uFar;
          uniform vec2 uRes;
          varying vec2 vUv;
          varying float vAlpha, vTint, vZ, vSize, vTest;
          void main() {
            if (vAlpha < 0.004) discard;
            vec4 t = texture2D(uMap, vUv);
            float a = t.a * vAlpha;
            if (vTest > 0.5) {
              // behind the ground or a building: hidden, with a soft edge where it meets it
              float scene = -perspectiveDepthToViewZ(texture2D(tDepth, gl_FragCoord.xy / uRes).x, uNear, uFar);
              a *= clamp((scene - vZ) / max(vSize * 0.15, 1.0), 0.0, 1.0);
            }
            if (a < 0.004) discard;
            vec3 c = mix(uShade, uLight, clamp(t.r * 1.15 - 0.1, 0.0, 1.0)) * vTint;
            gl_FragColor = vec4(c * a, a);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.name = "clouds";
    this.mesh.renderOrder = 5;
  }

  /** how much of the layer is drawn (Model.clouds) */
  layer: { keep: number; clear?: number } = { keep: 1 };

  smokeFrom(points: THREE.Vector3[]) {
    this.plumes = points;
  }

  private order: number[] = [];
  private items: { x: number; y: number; z: number; size: number; rot: number; tile: number; tint: number; alpha: number; d: number }[] = [];

  update(t: number, cam: THREE.Camera) {
    const items = this.items;
    items.length = 0;
    const wind = t * 7;
    const { keep, clear = 0 } = this.layer;
    const every = keep >= 1 ? 1 : Math.max(1, Math.round(1 / Math.max(keep, 0.01)));
    this.base.forEach((b, i) => {
      if (i % every || Math.hypot(b.x, b.z) < clear + b.size * 0.5) return;
      items.push({ ...b, x: b.x + wind, rot: b.rot + t * 0.004, d: 0 });
    });
    // smoke: puffs rising from each plume, growing and fading, leaning with the wind
    const S = Clouds.SMOKE;
    this.plumes.forEach((p, k) => {
      for (let i = 0; i < S; i++) {
        const f = (t * 0.09 + i / S + k * 0.37) % 1;
        items.push({ x: p.x + f * 120 + Math.sin(f * 6 + k) * 8, y: p.y + f * 160, z: p.z - f * 30, size: 14 + f * 70, rot: k + i, tile: (i + k) % 4, tint: 0.62 + f * 0.15, alpha: 0.5 * Math.sin(f * Math.PI) ** 1.2, d: 0 });
      }
    });
    const n = Math.min(items.length, Clouds.MAX);
    const cx = cam.position.x;
    const cy = cam.position.y;
    const cz = cam.position.z;
    for (let i = 0; i < n; i++) items[i].d = (items[i].x - cx) ** 2 + (items[i].y - cy) ** 2 + (items[i].z - cz) ** 2;
    const order = this.order;
    order.length = n;
    for (let i = 0; i < n; i++) order[i] = i;
    order.sort((i, j) => items[j].d - items[i].d);
    const a = this.a;
    for (let k = 0; k < n; k++) {
      const it = items[order[k]];
      a.pos.setXYZ(k, it.x, it.y, it.z);
      a.size.setX(k, it.size);
      a.rot.setX(k, it.rot);
      a.tile.setX(k, it.tile);
      a.tint.setX(k, it.tint);
      a.alpha.setX(k, it.alpha);
    }
    for (const x of Object.values(a)) x.needsUpdate = true;
    this.geo.instanceCount = n;
  }
}
