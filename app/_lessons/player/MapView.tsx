"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { linePoints, partOf, project, reachOf, ringsOf, scaleOf, tilesInView, VIEW_W } from "../core/geo";
import type { Camera, CameraMove, MapData, MapScene } from "../core/types";
import { cloudUrls } from "./clouds";
import { fontsOf, fontsReady, makeLabel, type Label, type LabelStyle, type Run } from "./maplabels";
import { mapGL, rgba, type InkState, type StrokeGeo } from "./mapgl";

gsap.registerPlugin(useGSAP);

// A map scene: the camera moving over the lesson's map, regions spreading like ink, lines drawn, places, pulses and numbered points,
// with cards, a big year and haze over it. The map is drawn on the graphics card (mapgl.ts), only on frames where something on it
// changed; the camera's lean and turn and the breathing drift move the canvas as a whole (a CSS transform), which costs nothing to
// draw. The scene's GSAP timeline moves plain numbers (the camera, how far each region has spread, each label's opacity…); every
// change asks for one new frame of the map.

type Dir = "ltr" | "rtl";
type OnTimeline = (tl: gsap.core.Timeline) => void;
type P = [number, number];

const EASES = { smooth: "power3.inOut", whip: "expo.inOut", gentle: "sine.inOut", arrive: "power3.out" } as const;
// the puffs a map scene dives through (outro "clouds"): where each starts (% of the stage), where it flies (share of the stage's
// width, outward), and when (seconds after the dive starts)
const CLOUD_SPOTS = [
  { left: 50, top: 50, dx: 0.02, dy: 0.01, delay: 0.55 },
  { left: 38, top: 44, dx: -0.42, dy: -0.18, delay: 0.1 },
  { left: 62, top: 42, dx: 0.44, dy: -0.2, delay: 0.2 },
  { left: 42, top: 60, dx: -0.36, dy: 0.26, delay: 0.32 },
  { left: 60, top: 58, dx: 0.4, dy: 0.24, delay: 0.42 },
  { left: 50, top: 36, dx: 0.04, dy: -0.32, delay: 0.5 },
  { left: 30, top: 54, dx: -0.5, dy: 0.06, delay: 0.62 },
  { left: 70, top: 50, dx: 0.52, dy: 0.02, delay: 0.7 },
  { left: 52, top: 64, dx: 0.06, dy: 0.34, delay: 0.8 },
] as const;
// an arrowhead, in stage units, pointing along +x (two triangles: it is notched at the back)
const ARROWHEAD = new Float32Array([-3, -8, 13, 0, 1, 0, 1, 0, 13, 0, -3, 8]);
// a pointer's stem: a 2-unit wide bar from y 0 to y 1 (stretched to its length)
const STEM = new Float32Array([-1, 0, 1, 0, -1, 1, -1, 1, 1, 0, 1, 1]);
// the land where a map draws none: a pale block behind the Middle East and the Mediterranean (the sample maps)
const LAND_EXTENT: P[] = [project([-20, 70]), project([100, 70]), project([100, -20]), project([-20, -20])];

/** how each look draws the map (the colours the SVG map had in its CSS) */
const LOOKS = {
  parchment: {
    land: "#cbb68c",
    landLine: { color: "#6d5a3a", width: 1 },
    borders: { color: "rgba(40, 30, 15, 0.35)", width: 0.8 },
    regionAlpha: 0.55,
    regionLabel: { family: "serif", weight: 700, fill: "rgba(90, 63, 18, 0.6)", baseline: "middle", size: 46 },
    place: { family: "serif", weight: 700, fill: "#1b1408", stroke: "rgba(240, 226, 190, 0.85)", size: 27 },
    dot: { fill: "#1b1408", line: "#fff4dc" },
    ring: { color: "#1b1408", alpha: 0.35 },
  },
  atlas: {
    land: "#5d6b4c",
    landLine: { color: "rgba(170, 214, 235, 0.45)", width: 1.2 },
    borders: { color: "rgba(235, 240, 225, 0.2)", width: 0.8 },
    regionAlpha: 0.62,
    regionLabel: { family: "sans", weight: 800, fill: "rgba(255, 255, 255, 0.92)", stroke: "rgba(0, 0, 0, 0.45)", strokePx: 4, baseline: "middle", size: 30 },
    place: { family: "sans", weight: 700, fill: "#fff", stroke: "rgba(6, 14, 24, 0.85)", size: 22 },
    dot: { fill: "#fff", line: "#0a1c2e" },
    ring: { color: "#fff", alpha: 0.5 },
  },
} as const;
/** on the painted world: regions tint the terrain, and the labels are light on it */
const PAINTED = {
  regionAlpha: 0.85,
  borders: { color: "rgba(20, 16, 10, 0.45)", width: 0.9 },
  regionLabel: { family: "serif", weight: 700, fill: "rgba(246, 239, 224, 0.95)", stroke: "rgba(10, 8, 5, 0.55)", strokePx: 5, baseline: "middle", size: 34 },
  place: { family: "serif", weight: 700, fill: "#f6efe0", stroke: "rgba(10, 8, 5, 0.7)", size: 24 },
} as const;
const WATER = { fill: "#12303a", line: "#6d5a3a" };
const ISLAND = "#cbb68c";
const RIVER = { color: "#2f5f6a", alpha: 0.85 };

type LabelSpec = { family: "serif" | "sans"; weight: number; fill: string; stroke?: string; strokePx?: number; baseline?: "middle" | "alphabetic"; size: number };
const styleOf = (l: LabelSpec, baseline: LabelStyle["baseline"] = l.baseline ?? "alphabetic"): LabelStyle => ({
  family: l.family,
  weight: l.weight,
  fill: l.fill,
  stroke: l.stroke,
  strokeEm: l.stroke ? (l.strokePx ?? 5) / l.size : 0,
  baseline,
});

export function MapView({ scene, map, dir, onTimeline }: { scene: MapScene; map: MapData; dir: Dir; onTimeline: OnTimeline }) {
  const root = useRef<HTMLDivElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const wait = useRef<HTMLDivElement>(null);
  const painted = !!map.tiles;
  const look = LOOKS[map.look ?? "parchment"];

  useGSAP(
    () => {
      const tl = gsap.timeline({ paused: true });
      const gl = mapGL();
      const lens = rig.current!;
      const stage = root.current!;

      // ---- what the timeline moves ----

      const growing = (scene.regions ?? []).map((r) => r.region);
      const regionIds = [...(scene.shown ?? []).filter((r) => !growing.includes(r)), ...growing];
      const appearing = (scene.places ?? []).map((p) => p.place);
      const placeIds = [...(scene.known ?? []).filter((p) => !appearing.includes(p)), ...appearing];
      const keep = scene.focus?.keep;
      const { from, to, at = 0, duration = 4, ease, then = [] } = scene.camera;
      // the zoom moves in log(span), so it feels even from the whole world down to a city; the camera can lean back (an oblique view,
      // the picture tilted in perspective) and turn
      const cam = { lon: from.center[0], lat: from.center[1], z: Math.log(from.span), tilt: from.tilt ?? 0, rot: from.rotate ?? 0 };
      const drift = { d: 0 };
      const st = {
        dim: 0,
        regions: Object.fromEntries(regionIds.map((r) => [r, { ink: growing.includes(r) ? 0 : 1, edge: 1, flash: 0, label: 1 }])),
        places: Object.fromEntries(placeIds.map((p) => [p, { dot: 1, ring: 1, ringAlpha: 1, txt: 1 }])),
        lines: (scene.lines ?? []).map(() => ({ f: 0, label: 1 })),
        pulses: (scene.pulses ?? []).map((p) => ({ rings: Array.from({ length: Math.max(1, p.count ?? 2) }, () => ({ a: 0, s: 0.2 })), flash: { a: 0, s: 0.1 } })),
        points: (scene.points ?? []).map(() => ({ dot: 1, stem: 1, txt: 1, y: 0 })),
      };

      // ---- drawing: one frame of the map when something on it changed ----

      let dirty = true;
      const mark = () => void (dirty = true);
      /** a tween of the map's numbers: each change asks for a new frame */
      const to_ = (target: object, vars: gsap.TweenVars, pos: number) => tl.to(target, { ...vars, onUpdate: mark, onReverseComplete: mark }, pos);
      const fromTo = (target: object, a: gsap.TweenVars, b: gsap.TweenVars, pos: number) => tl.fromTo(target, a, { ...b, onUpdate: mark, onReverseComplete: mark }, pos);

      // the canvas leans and turns as a whole: the far edge recedes, so the picture grows to still fill the frame; a little closer
      // and turned by the end of the scene (the breathing drift); the far edge fades into the atmosphere while it leans
      const last = { lens: "", horizon: "" };
      const lean = () => {
        const grow = (1 + (cam.tilt / 60) * 1.15 + Math.abs(cam.rot) * 0.006) / (1 - drift.d * 0.05);
        const horizon = `${((cam.tilt / 45) * 22).toFixed(1)}%`;
        if (horizon !== last.horizon) {
          lens.style.setProperty("--horizon", (last.horizon = horizon));
          lens.classList.toggle("ls-rig--lean", horizon !== "0.0%");
        }
        const t = `perspective(1100px) rotateX(${cam.tilt.toFixed(2)}deg) rotateZ(${(cam.rot + drift.d * 0.8).toFixed(3)}deg) scale(${grow.toFixed(4)})`;
        if (t !== last.lens) lens.style.transform = last.lens = t;
      };
      const camera = (): Camera => ({ center: [cam.lon, cam.lat], span: Math.exp(cam.z) });
      const applyCam = () => {
        lean();
        mark();
      };

      const moves: CameraMove[] = [...(to ? [{ to, at, duration, ease }] : []), ...then];
      const poses = [from, ...moves.map((m) => m.to)];
      // the canvas gets more pixels when the scene leans back (the picture is then enlarged); more would cost more than it shows
      const sharp = Math.min(1.35, Math.max(...poses.map((p) => 1 + ((p.tilt ?? 0) / 60) * 1.15)) / 0.95);

      let frame = () => {};
      const cleanups: (() => void)[] = [];
      if (gl) {
        lens.prepend(gl.canvas);
        gl.onChange = mark;
        const size = () => {
          gl.resize(stage.getBoundingClientRect().width || VIEW_W, sharp);
          mark();
        };
        size();
        const ro = new ResizeObserver(size);
        ro.observe(stage);
        cleanups.push(() => ro.disconnect());

        // geometry: the map's (once per lesson, on the card) and the scene's lines
        const ring = (r: readonly (readonly [number, number])[]) => r.map((p) => project(p));
        const fillOf = (key: string, rings: () => P[][]) => gl.memo(map, `fill:${key}`, () => gl.fillGeo(rings()));
        const strokeOf = (key: string, paths: () => P[][], closed: boolean) => gl.memo(map, `stroke:${key}`, () => gl.strokeGeo(paths(), closed));
        const regionGeo = Object.fromEntries(
          regionIds.map((r) => {
            const rings = () => ringsOf(map.regions[r].shape).map(ring);
            return [r, { fill: fillOf(`region:${r}`, rings), edge: strokeOf(`region:${r}`, rings, true) }];
          }),
        );
        const land = map.land && { fill: fillOf("land", () => map.land!.map(ring)), edge: strokeOf("land", () => map.land!.map(ring), true) };
        const extent = !painted && !map.land ? gl.memo(map, "fill:extent", () => gl.fillGeo([LAND_EXTENT])) : null;
        const borders = map.borders && !painted ? strokeOf("borders", () => map.borders!.map(ring), false) : null;
        const water = map.water.map((w, i) => ({ fill: fillOf(`water:${i}`, () => [ring(w)]), edge: strokeOf(`water:${i}`, () => [ring(w)], true) }));
        const islands = (map.islands ?? []).map((w, i) => ({ fill: fillOf(`island:${i}`, () => [ring(w)]), edge: strokeOf(`island:${i}`, () => [ring(w)], true) }));
        const rivers = (map.rivers ?? []).map((w, i) => strokeOf(`river:${i}`, () => [ring(w)], false));
        const lineGeo: StrokeGeo[] = (scene.lines ?? []).map((l) => gl.strokeGeo([linePoints(l.points, l.bend)], false));
        cleanups.push(() => lineGeo.forEach((g) => gl.dropGeo(g)));

        // the ink stains: each grows from its region's start, to well past its farthest point (its lobes dip to 0.6 of its radius)
        const inks = Object.fromEntries(
          growing.map((r) => {
            const def = map.regions[r];
            const [cx, cy] = project(def.from);
            return [r, { cx, cy, reach: reachOf(def.from, def.shape) * 1.7, seed: r.length * 1.7 + cx * 0.001 }];
          }),
        );
        const inkAt = (r: string, p: number, seed: number): InkState | undefined => {
          const k = inks[r];
          return k && p < 1 ? { cx: k.cx, cy: k.cy, r: k.reach * p, t: p * 3, seed: k.seed + seed } : undefined;
        };

        // the labels, made once the lesson's fonts are loaded (until then the map shows without them)
        let made: Labels | null = null;
        const fonts = fontsOf(stage);
        const sizeNow = gl.px;
        const makeAll = () => {
          if (made) free();
          const px = Math.max(1, gl.px) * sharp * 1.15; // pixels an em-unit of stage, with room for the canvas being enlarged
          const ps = painted ? PAINTED : look;
          const L = (runs: Run[], s: LabelStyle, size: number, scale = px): Made => ({ label: makeLabel(gl, runs, s, Math.min(220, size * scale), dir, fonts), size });
          const maxScale = Math.max(...poses.map((p) => scaleOf(p)));
          made = {
            map: (map.labels ?? []).map((l) => {
              const size = (l.size ?? 3) * 40; // map units
              const sea = l.kind === "sea";
              const s: LabelStyle = {
                family: "serif",
                weight: sea ? 400 : 700,
                italic: sea,
                fill: sea ? "rgba(205, 225, 240, 0.7)" : "rgba(250, 244, 230, 0.82)",
                stroke: sea ? undefined : "rgba(30, 22, 12, 0.35)",
                strokeEm: 0.06,
                spacingEm: dir === "rtl" ? 0 : 0.12,
                baseline: "middle",
              };
              return L([{ text: l.text }], s, size, px * maxScale);
            }),
            regions: Object.fromEntries(
              regionIds.filter((r) => map.regions[r].label).map((r) => [r, L([{ text: map.regions[r].label!.text }], styleOf(ps.regionLabel, "middle"), ps.regionLabel.size)]),
            ),
            places: Object.fromEntries(placeIds.map((p) => [p, L([{ text: map.places[p].name }], styleOf({ ...ps.place, strokePx: 5 }), ps.place.size)])),
            lines: (scene.lines ?? []).map((l) =>
              l.label ? L([{ text: l.label.text }], { family: "sans", weight: 800, fill: l.color ?? "#f2ead8", stroke: "rgba(0, 0, 0, 0.6)", strokeEm: 4 / 24, baseline: "alphabetic" }, 24) : null,
            ),
            points: (scene.points ?? []).map((p) =>
              L([...(p.n ? [{ text: `${p.n}. `, fill: "#ffd23f" }] : []), { text: p.title }], { family: "sans", weight: 800, fill: "#fff", stroke: "rgba(0, 0, 0, 0.75)", strokeEm: 6 / 30, baseline: "alphabetic" }, 30),
            ),
          };
          mark();
        };
        const free = () => {
          if (!made) return;
          for (const m of [...made.map, ...Object.values(made.regions), ...Object.values(made.places), ...made.lines, ...made.points]) if (m) gl.drop(m.label.tex);
          made = null;
        };
        let alive = true;
        void fontsReady(fonts, [
          ...(map.labels ?? []).map((l) => l.text),
          ...regionIds.map((r) => map.regions[r].label?.text ?? ""),
          ...placeIds.map((p) => map.places[p].name),
          ...(scene.lines ?? []).map((l) => l.label?.text ?? ""),
          ...(scene.points ?? []).map((p) => `${p.n ?? ""} ${p.title}`),
        ]).then(() => alive && makeAll());
        cleanups.push(() => ((alive = false), free()));
        // the canvas grew a lot (full screen): the labels are drawn again, sharp at the new size
        let madeAt = sizeNow;
        const relabel = () => {
          if (made && gl.px > madeAt * 1.25) {
            madeAt = gl.px;
            makeAll();
          }
        };

        // the painted world: its coarse picture first (it shows under everything, and wherever there is no tile: open sea), then the
        // tiles along the whole camera path, fetched as the scene opens (each move in steps, in log(span))
        if (map.tiles) {
          gl.picture(map.tiles.dir + map.tiles.world.src, true);
          const urls = new Set<string>();
          let prev = { center: from.center, span: from.span, tilt: from.tilt ?? 0 };
          for (const m of moves) {
            const next = { center: m.to.center, span: m.to.span, tilt: m.to.tilt ?? prev.tilt };
            for (let k = 0; k <= 8; k++) {
              const f = k / 8;
              const span = Math.exp(Math.log(prev.span) + (Math.log(next.span) - Math.log(prev.span)) * f);
              const center: P = [prev.center[0] + (next.center[0] - prev.center[0]) * f, prev.center[1] + (next.center[1] - prev.center[1]) * f];
              for (const t of tilesInView(map.tiles, { center, span }, prev.tilt + (next.tilt - prev.tilt) * f)) urls.add(`${map.tiles.dir}${t.key}.webp`);
            }
            prev = next;
          }
          gl.prefetch([...urls].slice(0, 60));
        }
        const [wx, wy] = project([-180, 90]);
        const [wx2, wy2] = project([180, -90]);
        const WORLD = [wx, wy, wx2 - wx, wy2 - wy] as const;

        const stripe = 9 / scaleOf(from); // hatching about 9 pixels apart at the scene's first view
        const dimOf = (kept: boolean) => (keep && !kept ? 1 - st.dim * (painted ? 0.35 : 0.62) : 1);

        frame = () => {
          relabel();
          if (!dirty && !gl.busy) return;
          dirty = false;
          const c = camera();
          gl.begin(c);
          const inv = 1 / scaleOf(c); // map units a stage unit
          const now = performance.now();
          const dimAll = dimOf(false);

          // the terrain
          if (map.tiles) {
            gl.terrain(() => {
              const world = gl.picture(map.tiles!.dir + map.tiles!.world.src, true);
              if (world) gl.image(world, WORLD, 1);
              for (const t of tilesInView(map.tiles!, c, cam.tilt)) {
                const tex = gl.picture(`${map.tiles!.dir}${t.key}.webp`);
                if (!tex) continue;
                const [x, y] = project([t.west, t.north]);
                const [x2, y2] = project([t.west + t.deg, t.north - t.deg]);
                const fade = Math.min(1, (now - tex.at) / 450); // a tile fades in as it arrives
                if (fade < 1) dirty = true;
                // a hair wider, so neighbouring tiles leave no seam between them
                gl.image(tex, [x, y, x2 - x + 0.6, y2 - y + 0.6], fade);
              }
            }, dimAll);
          } else if (land) {
            gl.fill(land.fill, rgba(look.land), dimAll);
            gl.stroke(land.edge, rgba(look.landLine.color), look.landLine.width, dimAll);
          } else if (extent) gl.fill(extent, rgba(LOOKS.parchment.land), dimAll);
          if (borders) gl.stroke(borders, rgba(look.borders.color), look.borders.width, dimAll);

          // the regions: their colour (tinting the painted terrain), then their glow and border
          const regionAlpha = painted ? PAINTED.regionAlpha : look.regionAlpha;
          for (const r of regionIds) {
            const def = map.regions[r];
            const s = st.regions[r];
            gl.fill(regionGeo[r].fill, rgba(def.color), regionAlpha * dimOf(!!keep?.includes(r)), {
              hatch: def.hatch ? stripe : 0,
              ink: inkAt(r, s.ink, 0),
              tint: painted,
            });
          }
          for (const r of regionIds) {
            const def = map.regions[r];
            const s = st.regions[r];
            const kept = !!keep?.includes(r);
            const a = dimOf(kept) * s.edge;
            const ink = inkAt(r, Math.min(1, s.ink * 1.6), 1); // the border runs ahead of the colour
            const color = rgba(def.color);
            const glowW = painted ? 6 + s.flash * 16 : 7;
            gl.stroke(regionGeo[r].edge, color, glowW, a * (painted ? 0.2 + s.flash * 0.22 : 0.22), { ink });
            const edgeW = kept ? 2.2 + st.dim * 1.6 : painted ? 1.6 + s.flash * 4 : 2.2;
            gl.stroke(regionGeo[r].edge, color, edgeW, a * (painted ? 0.75 + s.flash * 0.25 : 1), { ink });
          }

          // seas, islands, rivers (over the regions: their coasts come out right)
          for (const w of water) {
            gl.fill(w.fill, rgba(WATER.fill), 1);
            gl.stroke(w.edge, rgba(WATER.line), 1.3, 1);
          }
          for (const w of islands) {
            gl.fill(w.fill, rgba(ISLAND), 1);
            gl.stroke(w.edge, rgba(WATER.line), 1.3, 1);
          }
          for (const r of rivers) gl.stroke(r, rgba(RIVER.color), 1.6, RIVER.alpha);

          const m = made as Labels | null;
          // names printed on the map: they grow and shrink with it
          if (m)
            (map.labels ?? []).forEach((l, i) => {
              const { label, size } = m.map[i];
              const em = size / inv; // stage units an em
              gl.text(label.tex, project(l.at), [label.w * em, label.h * em], label.anchor, { turn: ((l.rotate ?? 0) * Math.PI) / 180, alpha: dimAll });
            });
          // region names
          if (m)
            for (const r of regionIds) {
              const made = m.regions[r];
              if (!made) continue;
              const { label, size } = made;
              gl.text(label.tex, project(map.regions[r].label!.at), [label.w * size, label.h * size], label.anchor, { alpha: st.regions[r].label * dimOf(!!keep?.includes(r)) });
            }

          // lines: a dark halo under the line, the arrowhead at the end of what is drawn, the label once drawn
          (scene.lines ?? []).forEach((l, i) => {
            const s = st.lines[i];
            const g = lineGeo[i];
            const color = rgba(l.color ?? "#f2ead8");
            if (s.f > 0) {
              gl.stroke(g, rgba("rgba(0, 0, 0, 0.45)"), 7, 1, { upTo: g.length * s.f });
              gl.stroke(g, color, 3.5, 1, { upTo: g.length * s.f });
              if (l.arrow && s.f > 0.02) {
                const part = partOf(linePoints(l.points, l.bend), s.f);
                gl.shape(ARROWHEAD, part.end, color, { turn: part.angle });
              }
            }
            const lab = m?.lines[i];
            if (lab && l.label) gl.text(lab.label.tex, project(l.label.at), [lab.label.w * lab.size, lab.label.h * lab.size], lab.label.anchor, { alpha: s.label });
          });

          // pulses: rings spreading from a place, and a flash
          (scene.pulses ?? []).forEach((p, i) => {
            const at = project(map.places[p.place].at);
            const color = rgba(p.color ?? "#fff4dc");
            const s = st.pulses[i];
            if (p.big) gl.circle(at, 22 * s.flash.s, { fill: color, alpha: s.flash.a * 0.75, soft: true });
            for (const r of s.rings) gl.circle(at, 14 * r.s, { ring: color, line: 2.5, alpha: r.a });
          });

          // places: a ring, a dot, the name above
          const ps = painted ? PAINTED : look;
          for (const p of placeIds) {
            const at = project(map.places[p].at);
            const s = st.places[p];
            gl.circle(at, 16 * s.ring, { ring: rgba(look.ring.color), line: 1.5, alpha: look.ring.alpha * s.ringAlpha });
            gl.circle(at, 7 * s.dot, { fill: rgba(look.dot.fill), ring: rgba(look.dot.line), line: 2.5 });
            const made = m?.places[p];
            if (made) gl.text(made.label.tex, at, [made.label.w * ps.place.size, made.label.h * ps.place.size], made.label.anchor, { offset: [0, -22], alpha: s.txt });
          }

          // numbered points: a stem up (or down) from the place, a dot, the number and title at its end
          (scene.points ?? []).forEach((p, i) => {
            const at = project(map.places[p.place].at);
            const s = st.points[i];
            const down = p.below ? 1 : -1;
            gl.shape(STEM, at, rgba("#fff"), { stretch: [1, 62 * down * s.stem] });
            gl.circle(at, 6 * s.dot, { fill: rgba("#ffd23f"), ring: rgba("#10141a"), line: 2 });
            const made = m?.points[i];
            if (made) gl.text(made.label.tex, at, [made.label.w * made.size, made.label.h * made.size], made.label.anchor, { offset: [0, down * 62 + (p.below ? 30 : -12) + s.y], alpha: s.txt });
          });
        };
        // the painted world: the scene stays covered (dark, as it rises from) until the world's picture is drawn, so a first showing,
        // with nothing loaded yet, never shows holes where the tiles will be. The lesson preloads it (Player), so this is rarely seen.
        const cover = wait.current;
        const worldUrl = map.tiles ? map.tiles.dir + map.tiles.world.src : "";
        let covered = !!cover && !!map.tiles && !gl.has(worldUrl);
        if (cover && !covered) cover.classList.add("ls-map-wait--off", "ls-map-wait--now");
        const tick = () => {
          frame();
          if (covered && gl.has(worldUrl)) {
            covered = false;
            cover!.classList.add("ls-map-wait--off");
          }
        };
        gsap.ticker.add(tick);
        cleanups.push(() => gsap.ticker.remove(tick));
        cleanups.push(() => {
          if (gl.canvas.parentElement === lens) gl.canvas.remove();
          gl.onChange = () => {};
        });
      }
      else wait.current?.classList.add("ls-map-wait--off", "ls-map-wait--now");
      lean();

      // ---- the timeline ----

      let pose = { tilt: cam.tilt, rot: cam.rot };
      for (const m of moves) {
        pose = { tilt: m.to.tilt ?? pose.tilt, rot: m.to.rotate ?? pose.rot };
        const vars = { lon: m.to.center[0], lat: m.to.center[1], z: Math.log(m.to.span), tilt: pose.tilt, rot: pose.rot };
        tl.to(cam, { ...vars, duration: m.duration ?? 4, ease: EASES[m.ease ?? "smooth"], onUpdate: applyCam, onReverseComplete: applyCam }, m.at);
      }
      // a map scene rises out of the dark, unless it carries on from the map before
      if ((scene.intro ?? "rise") === "rise") tl.fromTo(".ls-outro", { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.9, ease: "power2.out" }, 0);

      if (scene.year) {
        const y0 = scene.year.at ?? 0;
        const y1 = scene.year.until ?? y0 + 2.6;
        tl.fromTo(".ls-year-shade", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: "power1.out" }, y0)
          .fromTo(".ls-year", { autoAlpha: 0, scale: 1.18 }, { autoAlpha: 1, scale: 1, duration: 1.2, ease: "power3.out" }, y0)
          // it keeps growing slowly while it is there, then the camera goes through it
          .to(".ls-year", { scale: 1.06, duration: Math.max(0.1, y1 - y0 - 1.2), ease: "none" }, y0 + 1.2)
          .to(".ls-year", { autoAlpha: 0, scale: 2.2, duration: 1, ease: "power2.in" }, y1)
          .to(".ls-year-shade", { autoAlpha: 0, duration: 1.1, ease: "power1.in" }, y1);
      }

      // a region spreads like ink from its start, its border running ahead; the border flares as it fills, then settles
      for (const r of scene.regions ?? []) {
        const s = st.regions[r.region];
        const t = r.at ?? 0;
        const d = r.duration ?? 3;
        fromTo(s, { ink: 0 }, { ink: 1, duration: d, ease: "power2.inOut" }, t);
        fromTo(s, { edge: 0 }, { edge: 1, duration: 0.4 }, t);
        fromTo(s, { flash: 0 }, { flash: 1, duration: d * 0.6, ease: "power1.in" }, t);
        to_(s, { flash: 0, duration: 1.4, ease: "power2.out" }, t + d * 0.6);
        if (map.regions[r.region].label) fromTo(s, { label: 0 }, { label: 1, duration: 1.2, ease: "power2.out" }, t + d * 0.6);
      }

      if (scene.focus) fromTo(st, { dim: 0 }, { dim: 1, duration: 1.2, ease: "power1.inOut" }, scene.focus.at ?? 0);

      (scene.lines ?? []).forEach((l, i) => {
        const s = st.lines[i];
        const t = l.at ?? 0;
        const d = l.duration ?? 2;
        fromTo(s, { f: 0 }, { f: 1, duration: d, ease: "power1.inOut" }, t);
        if (l.label) fromTo(s, { label: 0 }, { label: 1, duration: 0.8 }, t + d * 0.8);
      });

      (scene.pulses ?? []).forEach((p, i) => {
        const t = p.at ?? 0;
        st.pulses[i].rings.forEach((ring, k) => {
          const s = t + k * 0.55;
          fromTo(ring, { a: 0, s: 0.2 }, { a: 0.95, duration: 0.05 }, s);
          to_(ring, { a: 0, s: 3.4, duration: 1.7, ease: "power2.out" }, s + 0.05);
        });
        if (p.big) {
          const f = st.pulses[i].flash;
          fromTo(f, { a: 0, s: 0.1 }, { a: 0.95, s: 1, duration: 0.25, ease: "power2.out" }, t);
          to_(f, { a: 0, s: 5, duration: 1.6, ease: "power2.out" }, t + 0.25);
        }
      });

      for (const p of scene.places ?? []) {
        const s = st.places[p.place];
        const t = p.at ?? 0;
        fromTo(s, { dot: 0 }, { dot: 1, duration: 0.55, ease: "back.out(3)" }, t);
        fromTo(s, { ring: 0.2, ringAlpha: 0.9 / (look.ring.alpha || 1) }, { ring: 1, ringAlpha: 1, duration: 1.2, ease: "power2.out" }, t);
        fromTo(s, { txt: 0 }, { txt: 1, duration: 0.6 }, t + 0.15);
      }

      (scene.points ?? []).forEach((p, i) => {
        const s = st.points[i];
        const t = p.at ?? 0;
        fromTo(s, { dot: 0 }, { dot: 1, duration: 0.45, ease: "back.out(3)" }, t);
        fromTo(s, { stem: 0 }, { stem: 1, duration: 0.4, ease: "power2.out" }, t + 0.15);
        fromTo(s, { txt: 0, y: p.below ? -8 : 8 }, { txt: 1, y: 0, duration: 0.5, ease: "back.out(2)" }, t + 0.4);
      });

      (scene.cards ?? []).forEach((c, i) => {
        const fromStart = (c.side ?? "end") === "start";
        const x = fromStart === (dir === "ltr") ? -40 : 40;
        tl.from(`[data-card="${i}"]`, { autoAlpha: 0, x, duration: 0.8, ease: "power3.out" }, c.at);
        if (c.until !== undefined) tl.to(`[data-card="${i}"]`, { autoAlpha: 0, x: x / 2, duration: 0.5, ease: "power2.in" }, c.until);
      });

      // the dive out: the camera plunges on into the map, leaning in, as it goes dark (into the next, non-map scene)
      if (scene.outro?.kind === "dive") {
        const o = scene.outro.at ?? tl.duration() + 0.3;
        tl.to(cam, { z: `-=1.3`, tilt: "+=12", duration: 1.1, ease: "power3.in", onUpdate: applyCam, onReverseComplete: applyCam }, o);
        tl.to(".ls-outro", { autoAlpha: 1, duration: 0.9, ease: "power2.in" }, o + 0.2);
        tl.to(".ls-cards", { autoAlpha: 0, duration: 0.5, ease: "power1.in" }, o);
      }

      // into the clouds: the camera falls on, faster and faster, puffs of cloud rush past it outward, and it ends in white (the
      // diorama scene after it opens in the same clouds)
      if (scene.outro?.kind === "clouds") {
        const o = scene.outro.at ?? tl.duration() + 0.2;
        const urls = cloudUrls();
        const w = () => stage.getBoundingClientRect().width || VIEW_W;
        tl.to(cam, { z: "-=2.3", tilt: "+=14", duration: 1.7, ease: "power2.in", onUpdate: applyCam, onReverseComplete: applyCam }, o);
        stage.querySelectorAll<HTMLElement>(".ls-cloudpuff").forEach((el, i) => {
          const s = CLOUD_SPOTS[i];
          el.style.backgroundImage = `url("${urls[i % urls.length]}")`;
          tl.fromTo(
            el,
            { autoAlpha: 0, scale: 0.3, x: 0, y: 0 },
            { autoAlpha: 1, scale: 3.4, x: () => s.dx * w(), y: () => s.dy * w(), duration: 1.25, ease: "power2.in" },
            o + s.delay,
          );
        });
        tl.to(".ls-cloudwash", { autoAlpha: 1, duration: 0.55, ease: "power1.in" }, o + 1.05);
        tl.to(".ls-cards", { autoAlpha: 0, duration: 0.5, ease: "power1.in" }, o);
      }

      // never still: the camera drifts over the whole scene (moving the canvas only), and two layers of haze slide across
      const length = Math.max(tl.duration(), 6);
      tl.to(drift, { d: 1, duration: length, ease: "none", onUpdate: lean }, 0);
      if (map.haze) {
        tl.fromTo(".ls-haze--far", { xPercent: 0 }, { xPercent: -8, duration: length, ease: "none" }, 0);
        tl.fromTo(".ls-haze--near", { xPercent: -4 }, { xPercent: -18, duration: length, ease: "none" }, 0);
      }
      onTimeline(tl);
      return () => cleanups.forEach((f) => f());
    },
    { scope: root },
  );

  return (
    <div ref={root} className={`ls-scene ls-map ls-map--${map.look ?? "parchment"}${painted ? " ls-map--painted" : ""}`}>
      <div ref={rig} className="ls-rig" />
      {painted && <div ref={wait} className="ls-map-wait" />}
      {map.haze && (
        <>
          <div className="ls-haze ls-haze--far" style={{ backgroundImage: `url("${map.haze}")` }} />
          <div className="ls-haze ls-haze--near" style={{ backgroundImage: `url("${map.haze}")` }} />
        </>
      )}
      {scene.outro?.kind === "clouds" && (
        <div className="ls-cloudfly">
          {CLOUD_SPOTS.map((s, i) => (
            <div key={i} className="ls-cloudpuff" style={{ left: `${s.left}%`, top: `${s.top}%` }} />
          ))}
          <div className="ls-cloudwash" />
        </div>
      )}
      <div className="ls-outro" />
      {scene.year && (
        <>
          <div className="ls-year-shade" />
          <div className="ls-year" dir="ltr">
            {scene.year.text}
          </div>
        </>
      )}
      <div className="ls-cards">
        {(scene.cards ?? []).map((c, i) => (
          <div key={i} data-card={i} className={`ls-card ls-card--${c.side ?? "end"}`}>
            {c.kicker && <div className="ls-card-kicker">{c.kicker}</div>}
            <div className="ls-card-title">{c.title}</div>
            {c.text && <div className="ls-card-text">{c.text}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** a label made for this scene, and its size (stage units an em, or map units for names printed on the map) */
type Made = { label: Label; size: number };
type Labels = { map: Made[]; regions: Record<string, Made>; places: Record<string, Made>; lines: (Made | null)[]; points: (Made | null)[] };
