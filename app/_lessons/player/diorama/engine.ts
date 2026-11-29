import * as THREE from "three";
import type { DioramaModel } from "../../core/types";
import { cloudSheet, rng } from "../clouds";
import { buildBaghdad, type Model } from "./cities/baghdad-762";

// The diorama's drawing (the parts are in parts/, the cities in cities/; see README.md): one WebGL renderer and one canvas kept for the whole lesson (like the map's), a warm morning sky, the sun
// and its shadows, a field of clouds the camera can fly through, and the model. It draws a frame only when asked (the scene asks
// while its time runs, or when it is scrubbed). It watches its own speed and, on a slow computer, lowers its resolution, then turns
// the shadows off, so the motion stays smooth; the scene's `stats` show what it chose.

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

const SUN_AZ = (118 * Math.PI) / 180; // a morning sun over the Tigris
const SUN_EL = (30 * Math.PI) / 180;
const SUN = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL));
const FOG = new THREE.Color("#dccfb4");
const MAX_DPR = 1.5;

type Engine = {
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  clouds: Clouds;
  models: Map<DioramaModel, Model>;
  shown: DioramaModel | null;
  level: number;
  frame: number;
  size: [number, number];
  speed: { last: number; sum: number; n: number; fps: number };
};

let E: Engine | null | undefined;

/** the engine, made the first time (null: no WebGL here) */
export function engine(): Engine | null {
  if (E !== undefined) return E;
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", alpha: false, stencil: false });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // redrawn every frame or every few (the speed watch decides)
    renderer.setClearColor(FOG);
    const canvas = renderer.domElement;
    canvas.className = "ls-dio-canvas";

    const scene = new THREE.Scene();
    scene.background = FOG;
    scene.fog = new THREE.Fog(FOG, 2000, 12000);
    scene.add(sky());
    scene.add(new THREE.HemisphereLight("#c8dcef", "#9a8160", 1.25));
    const sun = new THREE.DirectionalLight("#ffe2b8", 2.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.8;
    sun.shadow.camera.near = 100;
    sun.shadow.camera.far = 9000;
    scene.add(sun, sun.target);
    const camera = new THREE.PerspectiveCamera(40, 16 / 9, 1, 40000);
    const clouds = new Clouds();
    scene.add(clouds.mesh);
    E = { renderer, canvas, scene, camera, sun, clouds, models: new Map(), shown: null, level: 1, frame: 0, size: [0, 0], speed: { last: 0, sum: 0, n: 0, fps: 0 } };
  } catch {
    E = null;
  }
  return E;
}

/** build a model (once) and get it onto the graphics card, so the scene that shows it opens without waiting */
export function prepare(model: DioramaModel) {
  const e = engine();
  if (!e || e.models.has(model)) return;
  const m = buildBaghdad(SUN);
  e.models.set(model, m);
  m.textures.forEach((t) => e.renderer.initTexture(t));
  show(model);
  e.renderer.compile(e.scene, e.camera);
}

/** put a model on the stage */
export function show(model: DioramaModel) {
  const e = engine();
  if (!e) return null;
  if (!e.models.has(model)) prepare(model);
  if (e.shown !== model) {
    for (const [k, m] of e.models) m.root.visible = k === model;
    if (!e.models.get(model)!.root.parent) e.scene.add(e.models.get(model)!.root);
    e.clouds.smokeFrom(e.models.get(model)!.smoke);
    e.shown = model;
  }
  return e.models.get(model)!;
}

export function resize(w: number, h: number) {
  const e = engine();
  if (!e || w < 2 || h < 2) return;
  e.size = [w, h];
  e.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR) * LEVELS[e.level].res);
  e.renderer.setSize(w, h, false);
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
  // the shadows cover what the camera sees, sharper the closer it is
  const reach = THREE.MathUtils.clamp(a.dist * (0.75 + Math.sin(t) * 1.1), 260, 3600);
  const sc = e.sun.shadow.camera;
  if (sc.right !== reach) {
    sc.left = -reach;
    sc.right = reach;
    sc.top = reach;
    sc.bottom = -reach;
    sc.updateProjectionMatrix();
  }
  const ahead = a.dist * Math.sin(t) * 0.45;
  e.sun.target.position.set(a.x + fwd.x * ahead, 0, a.z + fwd.z * ahead);
  e.sun.position.copy(e.sun.target.position).addScaledVector(SUN, 4500);
}

/** draw a frame at scene time `t` */
export function render(t: number) {
  const e = engine();
  if (!e || !e.shown) return;
  const m = e.models.get(e.shown)!;
  const L = LEVELS[e.level];
  m.animate(t);
  m.lod(e.camera.position, L.near);
  if (L.shadowEvery && e.frame++ % L.shadowEvery === 0) e.renderer.shadowMap.needsUpdate = true;
  e.clouds.update(t, e.camera);
  e.renderer.render(e.scene, e.camera);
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
  return `${e.speed.fps.toFixed(0)} fps · level ${e.level} · resolution ${Math.round(L.res * 100)}% · shadows ${L.shadowEvery ? `1/${L.shadowEvery} frames` : "off"} · ${Math.round(i.triangles / 1000)}k triangles · ${i.calls} draws`;
}

/** what the speed watch can give up, step by step: resolution (a share of the screen's), how often the shadows are redrawn (0: no
 * shadows), and how far the full models reach before the simple far ones (metres) */
const LEVELS = [
  { res: 1, shadowEvery: 1, near: 1500 },
  { res: 1, shadowEvery: 2, near: 1300 },
  { res: 0.85, shadowEvery: 2, near: 1100 },
  { res: 0.85, shadowEvery: 3, near: 900 },
  { res: 0.72, shadowEvery: 3, near: 800 },
  { res: 0.72, shadowEvery: 0, near: 700 },
  { res: 0.6, shadowEvery: 0, near: 550 },
] as const;

/** the speed watch: over each 40 frames drawn in a row, too slow (under 42 a second) → one level down; comfortably fast twice in a
 * row → one up */
let fastRuns = 0;
function watch(e: Engine) {
  const now = performance.now();
  const dt = now - e.speed.last;
  e.speed.last = now;
  if (dt <= 0 || dt > 250) return; // a pause, not a frame
  e.speed.sum += dt;
  if (++e.speed.n < 40) return;
  const avg = e.speed.sum / e.speed.n;
  e.speed.fps = 1000 / avg;
  e.speed.sum = e.speed.n = 0;
  const was = e.level;
  if (avg > 24) {
    fastRuns = 0;
    e.level = Math.min(LEVELS.length - 1, e.level + 1);
  } else if (avg < 17.4 && ++fastRuns >= 2) {
    fastRuns = 0;
    e.level = Math.max(0, e.level - 1);
  }
  if (e.level === was) return;
  const on = LEVELS[e.level].shadowEvery > 0;
  if (e.sun.castShadow !== on) e.sun.castShadow = on;
  resize(...e.size);
}

/** a dome of sky: deep blue overhead to a warm haze at the horizon (the fog's colour) */
function sky() {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { uTop: { value: new THREE.Color("#6f9cc4") }, uHaze: { value: FOG }, uSun: { value: SUN } },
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
  m.renderOrder = -1;
  return m;
}

/** Clouds and smoke: soft puffs that always face the camera, sorted far to near each frame (they are see-through); one draw */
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
        uniforms: { uMap: { value: tex }, uLight: { value: new THREE.Color("#fff6e8") }, uShade: { value: new THREE.Color("#b8bfcc") } },
        vertexShader: /* glsl */ `
          attribute vec3 iPos;
          attribute float iSize, iRot, iTile, iTint, iAlpha;
          varying vec2 vUv;
          varying float vAlpha, vTint;
          void main() {
            vec4 mv = viewMatrix * vec4(iPos, 1.0);
            float c = cos(iRot), s = sin(iRot);
            mv.xy += vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iSize;
            // fade out as the camera comes into it (no hard edge cutting through the picture), and far away
            float d = -mv.z;
            vAlpha = iAlpha * smoothstep(iSize * 0.08, iSize * 0.55, d) * (1.0 - smoothstep(16000.0, 24000.0, d));
            vTint = iTint;
            vUv = vec2((uv.x + mod(iTile, 2.0)) * 0.5, (uv.y + 1.0 - floor(iTile / 2.0)) * 0.5);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform vec3 uLight, uShade;
          varying vec2 vUv;
          varying float vAlpha, vTint;
          void main() {
            vec4 t = texture2D(uMap, vUv);
            float a = t.a * vAlpha;
            if (a < 0.004) discard;
            vec3 c = mix(uShade, uLight, clamp(t.r * 1.15 - 0.1, 0.0, 1.0)) * vTint;
            gl_FragColor = vec4(c, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  smokeFrom(points: THREE.Vector3[]) {
    this.plumes = points;
  }

  private order: number[] = [];
  private items: { x: number; y: number; z: number; size: number; rot: number; tile: number; tint: number; alpha: number; d: number }[] = [];

  update(t: number, cam: THREE.Camera) {
    const items = this.items;
    items.length = 0;
    const wind = t * 7;
    for (const b of this.base) items.push({ ...b, x: b.x + wind, rot: b.rot + t * 0.004, d: 0 });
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
