import * as THREE from "three";
import { cloudShade, cloudShadeMap } from "../post";
import { RELIEFS, type ReliefName, type ReliefSpec } from "../../../core/reliefs";
import type { Light, Model } from "./baghdad-762";

// A relief: a region on its real land, as a map in 3D (app/_lessons/maps.md, section 6). Real elevation and real satellite
// imagery, made by scripts/gen-lesson-relief.py from the region's spec (core/reliefs/<name>.json) into
// public/lesson-files/maps/relief/<name>/: the heights exaggerated and lit by a low sun whose shadows are baked into the picture, the
// sea shaded by its depth. Two levels: the land around (wide) and the place the camera comes close to (fine), the wide one cut away
// under the fine one. For the glowing layer the engine draws over it: the spec's `paths` (a zone's edge, a route) and its `places`
// (anchors for labels and pulses).
//
// A miniature: one unit of the model is `unit` metres of land (50), so the engine's camera, fog and clouds (made for a city a few
// kilometres across) fit a region 800 km across. x runs east, z south; 0 is the spec's `origin`.

/** the light of a relief: the low sun the picture was baked with (its only use here is the sky's glow), a warm haze, a clear sky */
function lightOf(spec: ReliefSpec): Light {
  const az = (spec.sun.az * Math.PI) / 180;
  const el = (spec.sun.el * Math.PI) / 180;
  const sun = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  return { sun, sunColor: "#ffd29c", sunIntensity: 3.2, sky: "#c4cbd4", ground: "#93785a", fill: 1.4, haze: "#d3c4a8", top: "#6f8fbe" };
}

type Level = { name: string; box: [number, number, number, number]; px: [number, number]; grid: [number, number] };
type Meta = { levels: Level[]; credit: string };
type Grid = Level & { h: Int16Array };

export function buildRelief(name: ReliefName): Model {
  const spec: ReliefSpec = RELIEFS[name];
  const dir = `/lesson-files/maps/relief/${name}/`;
  const root = new THREE.Group();
  root.name = "relief";
  const anchors: Record<string, THREE.Vector3> = {};
  const paths: Record<string, THREE.Vector3[]> = {};
  const textures: THREE.Texture[] = [];
  const model: Model = {
    root,
    anchors,
    paths,
    animate() {},
    lod: () => false,
    smoke: [],
    textures,
    later: [],
    light: lightOf(spec),
    lens: 0.45,
    clouds: { keep: 0.25, clear: 2200 },
    credit: "",
  };

  model.load = async () => {
    const meta = (await (await fetch(`${dir}meta.json`)).json()) as Meta;
    const [lon0, lat0] = spec.origin;
    const kx = (111320 * Math.cos((lat0 * Math.PI) / 180)) / spec.unit;
    const kz = 110950 / spec.unit;
    const up = spec.exaggerate / spec.unit;
    const grids: Grid[] = await Promise.all(
      meta.levels.map(async (l) => ({ ...l, h: new Int16Array(await (await fetch(`${dir}${l.name}.bin`)).arrayBuffer()) })),
    );
    // the finest level holding a point gives its height (metres)
    const height = (lon: number, lat: number) => {
      for (let k = grids.length - 1; k >= 0; k--) {
        const g = grids[k];
        const [W, S, E, N] = g.box;
        const [gw, gh] = g.grid;
        const fx = ((lon - W) / (E - W) - 0.5 / g.px[0]) / (1 - 1 / g.px[0]) * (gw - 1);
        const fy = ((N - lat) / (N - S) - 0.5 / g.px[1]) / (1 - 1 / g.px[1]) * (gh - 1);
        if (fx < 0 || fy < 0 || fx > gw - 1 || fy > gh - 1) continue;
        const x = Math.min(Math.floor(fx), gw - 2);
        const y = Math.min(Math.floor(fy), gh - 2);
        const u = fx - x;
        const v = fy - y;
        const at = (i: number, j: number) => g.h[j * gw + i];
        return (at(x, y) * (1 - u) + at(x + 1, y) * u) * (1 - v) + (at(x, y + 1) * (1 - u) + at(x + 1, y + 1) * u) * v;
      }
      return 0;
    };
    const xz = (lon: number, lat: number): [number, number] => [(lon - lon0) * kx, -(lat - lat0) * kz];
    const point = (lon: number, lat: number, lift = 0) => {
      const [x, z] = xz(lon, lat);
      return new THREE.Vector3(x, Math.max(0, height(lon, lat)) * up + lift, z);
    };

    const fine = grids[grids.length - 1];
    for (const [k, g] of grids.entries()) {
      const pic = await fetch(`${dir}${g.name}.webp`).then((r) => r.blob());
      const tex = new THREE.Texture(await createImageBitmap(pic, { imageOrientation: "flipY" }));
      tex.flipY = false; // done by the picture
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
      textures.push(tex);
      // the wide level has a hole under the finer one: its cells wholly inside it (a little in from its edge) are left out, and the
      // rest sits a little lower, so the seam never fights. Cut in the mesh, not thrown away pixel by pixel in the shader: a
      // `discard` there drew the wide land under the fine one anyway and kept the card from skipping hidden pixels (17 ms a frame
      // looking low over the fine level, 7.6 ms of it the ground)
      const inner = g === fine ? null : ([fine.box[0] + 0.02, fine.box[1] + 0.02, fine.box[2] - 0.02, fine.box[3] - 0.02] as const);
      const mesh = new THREE.Mesh(surface(g, xz, up, g === fine ? 0 : -1.5, inner), material(tex));
      mesh.name = `ground ${g.name}`;
      // the fine level first: the wide one's pixels behind it are then skipped before they are shaded
      mesh.renderOrder = grids.length - 1 - k;
      root.add(mesh);
    }

    for (const [k, [lon, lat]] of Object.entries(spec.places)) anchors[k] = point(lon, lat, 2);
    // the lines on the ground, a point every ~1 km, lifted a little over it
    for (const [k, line] of Object.entries(spec.paths)) paths[k] = densify(line.map(([lon, lat]) => [lon, lat]), 0.01).map(([lon, lat]) => point(lon, lat, 3));
    model.credit = `${meta.credit} · relief ×${spec.exaggerate}`;
  };
  return model;
}

/** a ground mesh for one level: its own height grid (not the finest's: along the hole's edge the wide level must keep its own), the
 * picture over it. `xz`: where a point of the land is on the model */
function surface(g: Grid, xz: (lon: number, lat: number) => [number, number], up: number, lift: number, hole: readonly number[] | null) {
  const [W, S, E, N] = g.box;
  const [gw, gh] = g.grid;
  const pos = new Float32Array(gw * gh * 3);
  const uv = new Float32Array(gw * gh * 2);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const u = 0.5 / g.px[0] + (i / (gw - 1)) * (1 - 1 / g.px[0]);
      const v = 0.5 / g.px[1] + (j / (gh - 1)) * (1 - 1 / g.px[1]);
      const [x, z] = xz(W + u * (E - W), N - v * (N - S));
      const k = j * gw + i;
      pos.set([x, Math.max(0, g.h[k]) * up + lift, z], k * 3);
      uv.set([u, 1 - v], k * 2);
    }
  // a cell is in the hole when all four of its corners are
  const lonOf = (i: number) => W + (0.5 / g.px[0] + (i / (gw - 1)) * (1 - 1 / g.px[0])) * (E - W);
  const latOf = (j: number) => N - (0.5 / g.px[1] + (j / (gh - 1)) * (1 - 1 / g.px[1])) * (N - S);
  const inHole = (i: number, j: number) => !!hole && lonOf(i) > hole[0] && lonOf(i + 1) < hole[2] && latOf(j + 1) > hole[1] && latOf(j) < hole[3];
  const idx = new Uint32Array((gw - 1) * (gh - 1) * 6);
  let n = 0;
  for (let j = 0; j < gh - 1; j++)
    for (let i = 0; i < gw - 1; i++) {
      if (inHole(i, j)) continue;
      const a = j * gw + i;
      idx.set([a, a + gw, a + 1, a + 1, a + gw, a + gw + 1], n);
      n += 6;
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx.slice(0, n), 1));
  geo.computeBoundingSphere();
  return geo;
}

/** the ground's material: the baked picture as it is (its light is in it), the fog, the clouds' shadows drifting over it */
function material(tex: THREE.Texture) {
  const m = new THREE.MeshBasicMaterial({ map: tex });
  cloudShade.map.value ??= cloudShadeMap();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCsTime = cloudShade.time;
    sh.uniforms.uCsMap = cloudShade.map;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWorld;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWorld;\nuniform float uCsTime;\nuniform sampler2D uCsMap;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float csv = texture2D(uCsMap, vWorld / 9000.0 + vec2(uCsTime * 0.0042, uCsTime * 0.0016)).r;
        diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(0.3, 0.8, csv);`,
      );
  };
  return m;
}

/** a line with a point at least every `step` degrees */
function densify(line: [number, number][], step: number) {
  const out: [number, number][] = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}
