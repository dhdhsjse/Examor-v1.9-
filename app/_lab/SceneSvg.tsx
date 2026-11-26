import type { ReactNode, Ref, SVGProps } from "react";
import { BF, axesFrame, axesOf, energy, quantity, summitOf, targetOutcome, wallOutcome, type ForceVec, type Sim } from "./engine";
import { curvePoints, endPoint, halfH, inclineHeight, onSegment, rad, ropePath } from "./geom";
import { vecId } from "./vectors";
import { Arrow, HAND_FONT, arrowText, drawTarget, type Box, SERIF, VecLabel, drawBody, drawCurve, drawDynamometer, drawFloor, drawIncline, drawPlanet, drawProtractor, drawPulley, drawRope, drawRuler, drawSpring, drawStopwatch, drawSupport, drawTankBack, drawTankWater, drawWall, ink, isExam, isHand, type Pen } from "./draw";
import { hostOf } from "./pulleys";
import { useLab } from "./i18n";
import { EARTH_ROT0, GLOBE_MIN, GLOBE_NAME, SIDEREAL, SPACE_TRAILS, SpaceDefs, centralOf, drawGlobe, drawSatellite, firstLap, glowPath, orbitLine, orbitPlane, globeOfLabel, isCine, nameTag, pathArrows, rotatingSim, spaceSky, spriteOf, type Globe } from "./space";
import { SCENES, VECTOR_DEFAULTS } from "./scenes";
import type { Body, Element, End, Experiment, Pulley, Vec, VectorKind, Wall } from "./types";

// The picture of the scene at one moment of the run. No state and no events of its own: the live scene (Scene.tsx), the thumbnails
// of the start screen and the pictures saved to the library all draw with it.

export const CM = 96 / 2.54; // screen pixels in one centimetre
const UI_FONT = "Segoe UI, Tahoma, sans-serif";

export const fmt = (x: number, d: number) => (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d));

export function vectorStyle(exp: Experiment, k: VectorKind) {
  return { ...VECTOR_DEFAULTS[k], ...exp.display.vectors[k] };
}

export interface ViewMath {
  s: number;
  P: (q: Vec) => Vec;
  toWorld: (x: number, y: number) => Vec;
}

export function viewMath(exp: Experiment, W: number, H: number): ViewMath {
  const s = SCENES[exp.scene].pxPerM * exp.view.zoom;
  return {
    s,
    P: (q) => ({ x: (q.x - exp.view.cx) * s + W / 2, y: H / 2 - (q.y - exp.view.cy) * s }),
    toWorld: (x, y) => ({ x: (x - W / 2) / s + exp.view.cx, y: (H / 2 - y) / s + exp.view.cy }),
  };
}

export interface Scales {
  forces: ForceVec[][];
  pxPerN: number;
  pxPerV: number;
  pxPerA: number;
  pxPerV0: number;
  /** what 1 cm of arrow stands for: a round value (1, 2, 2.5 or 5 ×10ⁿ) when automatic (at the zoom of the scale) */
  perCm: { force: number; velocity: number; acceleration: number };
  /** the arrows drawn this much longer than 1 cm ↔ perCm (zoomed in from the zoom of the scale; 1 = as the scale says) */
  zoomed?: number;
}

/** The smallest round value (1, 2, 2.5 or 5 ×10ⁿ) at least x */
export function niceUp(x: number) {
  if (!(x > 0) || !Number.isFinite(x)) return 1;
  const p = 10 ** Math.floor(Math.log10(x));
  const m = x / p;
  return +((m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p).toPrecision(6);
}

/** A speed typical of each scene (m/s): the velocity scale when nothing moves yet */
export const TYPICAL_SPEED: Record<Experiment["scene"], number> = { bench: 2, airtable: 1, outdoors: 20, space: 8000 };

/** Lengths of the vectors: set by the teacher (1 cm ↔ a value) or a round value chosen so that the longest ones stay readable
 *  (so a length measured on the screen gives a real value). v⃗₀ uses the scale of the velocity. */
export function vectorScales(exp: Experiment, sim: Sim, frame: number): Scales {
  const forces = sim.forcesAt(frame);
  let m = 0;
  for (const list of sim.forcesAt(0)) for (const f of list) m = Math.max(m, Math.hypot(f.x, f.y));
  for (const list of forces) for (const f of list) m = Math.max(m, Math.hypot(f.x, f.y) * 0.5);
  const sc = exp.display.scale;
  const v0max = Math.max(0, ...exp.elements.map((e) => (e.kind === "body" ? e.v0 : 0)));
  // nothing moves yet (before Play, every v0 at 0): the scale of a typical speed of the scene, so v⃗₀ can be drawn from 0
  const vref = Math.max(sim.vmax, v0max) > 1e-9 ? Math.max(sim.vmax, v0max) : TYPICAL_SPEED[exp.scene];
  const perCm = sc.auto
    ? { force: niceUp(((m || 1) * CM) / 80), velocity: niceUp((vref * CM) / 110), acceleration: niceUp((Math.max(1e-9, sim.amax) * CM) / 60) }
    : { force: Math.max(1e-12, sc.force), velocity: Math.max(1e-12, sc.velocity), acceleration: Math.max(1e-12, sc.acceleration) };
  // zoomed in or out from the zoom of the scale: the arrows grow and shrink with the picture
  const f = vecZoomFactor(exp);
  const pxPerV = (CM / perCm.velocity) * f;
  return { forces, pxPerN: (CM / perCm.force) * f, pxPerV, pxPerA: (CM / perCm.acceleration) * f, pxPerV0: pxPerV, perCm, zoomed: f };
}

/** How much longer the vectors are drawn than their scale says (1 cm ↔ …): the zoom now over the zoom of the scale */
export function vecZoomFactor(exp: Experiment): number {
  const z0 = exp.display.vecZoom;
  if (exp.display.vecLook?.screen || !z0 || !(z0 > 0)) return 1;
  return Math.min(50, Math.max(0.02, exp.view.zoom / z0));
}

/** a value written by a vector: 3 significant figures, a true minus sign */
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** (very large or very small values, the forces between planets: 1.98×10²⁰ N) */
const vval = (x: number, unit: string) => {
  const a = Math.abs(x);
  if (a > 0 && (a >= 1e6 || a < 1e-3)) {
    const e = Math.floor(Math.log10(a));
    const m = +(x / 10 ** e).toPrecision(3);
    return `${String(m).replace("-", "−")}×10${String(e).replace("-", "⁻").replace(/\d/g, (k) => SUP[+k])} ${unit}`;
  }
  return `${(+x.toPrecision(3)).toString().replace("-", "−")} ${unit}`;
};
const VEC_UNIT = (k: VectorKind) => (k === "velocity" ? "m/s" : k === "acceleration" ? "m/s²" : "N");

export interface SceneSvgProps {
  exp: Experiment;
  sim: Sim;
  frame: number;
  W: number;
  H: number;
  dark: boolean;
  scales?: Scales;
  selected?: string[];
  issues?: { id: string; msg: string }[];
  running?: boolean;
  /** no scale bar, legend or selection: a thumbnail */
  bare?: boolean;
  /** black and white (a picture for a photocopied exam) */
  bw?: boolean;
  /** pixels covered on the right by a box over the scene (the projectile's conditions): the scale bar and the legend go
   *  to its left */
  coverRight?: number;
  cursor?: string;
  svgRef?: Ref<SVGSVGElement>;
  svgProps?: SVGProps<SVGSVGElement>;
  children?: ReactNode;
}

export function SceneSvg({ exp, sim: simIn, W, H, frame, dark, scales: given, selected, issues, bare, bw, coverRight = 0, cursor, svgRef, svgProps, children }: SceneSvgProps) {
  const { t } = useLab();
  const scene = SCENES[exp.scene];
  // Space seen from the terrestrial frame: the run turned back with the Earth
  const earthFrame = exp.scene === "space" && exp.display.frame === "earth";
  const sim = earthFrame ? rotatingSim(simIn, (2 * Math.PI) / SIDEREAL) : simIn;
  const { s, P, toWorld } = viewMath(exp, W, H);
  // a dark background: the app's dark mode, or the night sky of space (flat style)
  const realDark = exp.look === "real" && !exp.display.plainBg && (dark || (exp.scene === "space" && exp.style === "flat"));
  const pen: Pen = { look: exp.look, style: exp.style, dark: realDark, P, s, scene: exp.scene };
  const exam = isExam(pen);
  const hand = isHand(pen);
  // the cinematic look of Space
  const cine = isCine(pen) && !exp.display.plainBg;
  const dec = exp.display.decimals;
  const byId = new Map(exp.elements.map((e) => [e.id, e] as const));
  const bodies = exp.elements.filter((e): e is Body => e.kind === "body");
  const frameIdx = Math.max(0, Math.min(frame, sim.n - 1));
  const time = frameIdx * sim.dt;
  const axes = axesFrame(exp);
  const scales = given ?? vectorScales(exp, sim, frameIdx);
  const { forces, pxPerN, pxPerV, pxPerA } = scales;
  const vl = exp.display.vecLook ?? {};
  const wk = vl.width === "thin" ? 0.65 : vl.width === "thick" ? 1.45 : 1;
  const tk = vl.text === "small" ? 0.8 : vl.text === "large" ? 1.3 : 1;
  const withValues = !!vl.values;
  // graduations written under the x axis: the range dimension line goes lower
  const AX = axesOf(exp);
  const gradsOn = !!exp.display.gridLook?.numbers && AX.on && Math.abs(AX.angle) < 1e-9;
  // the kinds of vectors on the sheet now: the legend gives their scale
  const onSheet = new Set<"force" | "velocity" | "acceleration">();
  const halo = exam || exp.display.plainBg ? "#ffffff" : hand ? (realDark ? "#1c2130" : "#faf7ee") : realDark ? "rgba(10,14,24,0.75)" : "rgba(255,255,255,0.8)";

  const posOf = (id: string): Vec | null => {
    const bi = sim.bodyIndex(id);
    return bi >= 0 ? { x: sim.get(frameIdx, bi, BF.x), y: sim.get(frameIdx, bi, BF.y) } : null;
  };
  const endAt = (end: End) => endPoint(end, byId, posOf);

  let emax = 1e-12;
  if (bodies.some((b) => b.show.energy)) {
    for (let b = 0; b < sim.bodyIds.length; b++)
      for (let i = 0; i < sim.n; i += Math.max(1, Math.floor(sim.n / 200))) {
        const e = energy(sim, exp, axes, i, b);
        emax = Math.max(emax, Math.abs(e.ec), Math.abs(e.ep), Math.abs(e.em));
      }
  }

  const view = { left: 0, right: W, bottom: H };
  const grounds = exp.elements.filter((e) => e.kind === "floor" && !e.bench).map((e) => (e as { y: number }).y);
  const groundY = grounds.length ? Math.max(...grounds) : null;

  const vecColor = (k: VectorKind) => {
    const c = vectorStyle(exp, k).color;
    return realDark && (c === "#111111" || c === "#111") ? "#f1f5f9" : c;
  };

  const layer: Record<string, ReactNode[]> = { ground: [], back: [], fixed: [], links: [], grabs: [], bodies: [], front: [], tools: [] };
  // Space (cinematic): the light comes from the Sun when it is in the scene, else from the upper left; the names on leader lines
  const sunEl = cine ? exp.elements.find((e) => e.kind === "planet" && globeOfLabel(e.label) === "sun") : undefined;
  const sunAt = sunEl && sunEl.kind === "planet" ? P({ x: sunEl.x, y: sunEl.y }) : null;
  const lightAt = (c: Vec): Vec => {
    if (sunAt) {
      const L = Math.hypot(sunAt.x - c.x, sunAt.y - c.y);
      if (L > 1) return { x: (sunAt.x - c.x) / L, y: (sunAt.y - c.y) / L };
    }
    return { x: -0.85, y: -0.53 };
  };
  const earthRot = EARTH_ROT0 + (earthFrame ? 0 : (360 * time) / SIDEREAL);
  const tags: { node: ReactNode; box: Box }[] = [];
  const movers = bodies.filter((b) => !b.fixed);
  const trailOf = (b: Body) => SPACE_TRAILS[Math.max(0, movers.indexOf(b)) % SPACE_TRAILS.length];
  const wrap = (id: string, node: ReactNode, extra?: ReactNode) => (
    <g key={id} data-id={id}>
      {node}
      {extra}
    </g>
  );

  const hooks: ReactNode[] = [];
  const hookAt = (key: string, body: Body, from: Vec, toward: Vec) => {
    if (exam || hand) return;
    const c = P(from);
    const t = P(toward);
    const L = Math.hypot(t.x - c.x, t.y - c.y);
    if (L < 1) return;
    const reach = Math.min(L, (Math.min(body.w, body.h) * s) / 2);
    hooks.push(<circle key={key} cx={c.x + ((t.x - c.x) / L) * reach} cy={c.y + ((t.y - c.y) / L) * reach} r={2.6} fill={realDark ? "#e2e8f0" : "#2f3640"} />);
  };

  for (const e of exp.elements) {
    switch (e.kind) {
      case "floor":
        (e.bench ? layer.fixed : layer.ground).push(wrap(e.id, drawFloor(e, pen, view, e.bench ? groundY : null)));
        break;
      case "incline":
        layer.fixed.push(wrap(e.id, drawIncline(e, pen)));
        break;
      case "curve":
        layer.fixed.push(wrap(e.id, drawCurve(e, pen)));
        break;
      case "wall":
        layer.fixed.push(wrap(e.id, drawWall(e, pen)));
        break;
      case "target": {
        // green once the run has ended in it
        const bi = sim.impact ? sim.impact.body : -1;
        const hit = bi >= 0 && time >= sim.maxT - sim.dt / 2 && targetOutcome(sim, bi, e).kind === "in";
        layer.fixed.push(wrap(e.id, drawTarget(e, pen, hit)));
        break;
      }
      case "tank":
        layer.back.push(wrap(e.id, drawTankBack(e, pen)));
        layer.front.push(
          <g key={`w${e.id}`} pointerEvents="none">
            {drawTankWater(e, pen)}
          </g>,
        );
        break;
      case "pulley": {
        // its arm fixed to what holds it (the edge of the table, the top of the incline…), or fixed in the air
        const h = hostOf(exp, e);
        layer.fixed.push(wrap(e.id, drawPulley(e, pen, h ? P(h.at) : null)));
        break;
      }
      case "support":
        layer.fixed.push(wrap(e.id, drawSupport(e, pen)));
        break;
      case "planet": {
        if (!cine) {
          layer.fixed.push(wrap(e.id, drawPlanet(e, pen)));
          break;
        }
        const g = globeOfLabel(e.label);
        const c = P({ x: e.x, y: e.y });
        const r = Math.max(GLOBE_MIN[g], e.r * s);
        const site = g === "earth" && (exp.readyMade === "satellite" || exp.readyMade === "frames");
        layer.fixed.push(
          wrap(
            e.id,
            <g>
              {drawGlobe(g, c, r, { light: lightAt(c), rot: earthRot, site, time })}
              <circle cx={c.x} cy={c.y} r={r} fill="transparent" />
            </g>,
          ),
        );
        if (c.x > -r && c.x < W + r && c.y > -r && c.y < H + r) tags.push(nameTag(c, g === "sun" ? r * 1.15 : r * 1.05, t(GLOBE_NAME[g]).toLocaleUpperCase(), c.x > W * 0.7, g === "sun" ? "#fde68a" : "#e2e8f0"));
        break;
      }
      case "rope": {
        const A = endAt(e.a);
        const B = endAt(e.b);
        if (!A || !B) break;
        const pu = e.via ? byId.get(e.via) : undefined;
        const pul = pu?.kind === "pulley" ? (pu as Pulley) : undefined;
        const path = ropePath(A, B, pul);
        const ri = sim.ropeIndex(e.id);
        const slack = ri >= 0 && path.L < sim.ropeRest(ri) - 1e-3;
        const hit = path.points.map(P);
        layer.links.push(wrap(e.id, drawRope(e.id, A, B, pul, pen, P, slack), <path d={"M" + hit.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" L")} stroke="transparent" strokeWidth={12} fill="none" />));
        const ea = e.a.id ? byId.get(e.a.id) : undefined;
        const eb = e.b.id ? byId.get(e.b.id) : undefined;
        if (ea?.kind === "body") hookAt(`ha${e.id}`, ea, A, path.points[1]);
        if (eb?.kind === "body") hookAt(`hb${e.id}`, eb, B, path.points[path.points.length - 2]);
        break;
      }
      case "spring": {
        const A = endAt(e.a);
        const B = endAt(e.b);
        if (!A || !B) break;
        const a = P(A);
        const b = P(B);
        layer.links.push(wrap(e.id, drawSpring(e, a, b, pen), <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={16} />));
        break;
      }
      case "stopwatch":
        if (!e.hidden) layer.tools.push(wrap(e.id, drawStopwatch(e, pen, time, `${fmt(time, exp.scene === "space" ? 0 : 2)} s`)));
        break;
      case "ruler":
        if (!e.hidden) layer.tools.push(wrap(e.id, drawRuler(e, pen, e.length >= 1 ? `${+e.length.toFixed(dec)} m` : `${+(e.length * 100).toFixed(Math.max(0, dec - 2))} cm`)));
        break;
      case "protractor":
        if (!e.hidden) layer.tools.push(wrap(e.id, drawProtractor(e, pen)));
        break;
      case "dynamometer": {
        if (e.hidden) break;
        const value = readDynamometer(e.target, exp, sim, frameIdx);
        const full = value > 0 ? niceLength(value * 1.25) : 1;
        layer.tools.push(wrap(e.id, drawDynamometer(e, pen, `${fmt(value, Math.min(dec, 3))} N`, value / full)));
        break;
      }
      default:
        break;
    }
  }

  const gl = exp.display.gridLook ?? {};
  const gridRaw = exp.display.grid || gl.numbers ? grid(W, H, P, toWorld, s, scene.gridStep, realDark ? "#f59e0b" : "#c2410c", gl, AX.on ? { o: { x: AX.x, y: AX.y }, angle: AX.angle } : null, exam ? "#111" : ink(pen), halo) : { lines: null, numbers: null, major: 0, boxes: [] };

  // the places already written on (graduations, S, H, I, d, the names of the images, the arrows and their labels): each new
  // label goes where it covers none of them, so nothing is written on top of something else
  // (a graduation counts less: better over a number of the axis than over another label)
  const taken: (Box & { own?: string; weight?: number })[] = gridRaw.boxes.map((q) => ({ ...q, weight: 0.1 }));
  // under a box over the scene nothing can be read: labels keep out of it
  if (coverRight > 0) taken.push({ x0: W - coverRight - 14, y0: 0, x1: W, y1: H });
  for (const tg of tags) taken.push(tg.box);
  const meet = (q: Box, t: Box) => Math.max(0, Math.min(q.x1, t.x1) - Math.max(q.x0, t.x0)) * Math.max(0, Math.min(q.y1, t.y1) - Math.max(q.y0, t.y0));
  const hit = (q: Box, own?: string) => {
    let a = 0;
    for (const t of taken) if (!own || t.own !== own) a += meet(q, t) * (t.weight ?? 1);
    // off the sheet counts as covered
    const inW = Math.max(0, Math.min(q.x1, W) - Math.max(q.x0, 0));
    const inH = Math.max(0, Math.min(q.y1, H) - Math.max(q.y0, 0));
    return a + (q.x1 - q.x0) * (q.y1 - q.y0) - inW * inH;
  };
  /** the first of the places offered that is free (or the least covered one); it is then taken */
  const pick = <T,>(options: T[], boxesOf: (o: T) => Box[], own?: string): T => {
    let best = options[0];
    let bestHit = Infinity;
    for (const o of options) {
      const h = boxesOf(o).reduce((sum, q) => sum + hit(q, own), 0);
      if (h < bestHit - 0.5) {
        best = o;
        bestHit = h;
      }
      if (h < 1) break;
    }
    boxesOf(best).forEach((q) => taken.push(own ? { ...q, own } : q));
    return best;
  };
  const textBox = (x: number, y: number, chars: number, size: number, anchor: "start" | "middle" | "end"): Box => {
    const w = chars * size * 0.55;
    const x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
    return { x0: x0 - 2, y0: y - size * 0.8 - 2, x1: x0 + w + 2, y1: y + size * 0.25 + 2 };
  };
  /** the line of an arrow, as small squares along it, and a little past its tip: other labels keep off it (its own label
   *  may touch it near the tip only), so no value seems to belong to another arrow */
  const takeLine = (p: Vec, d: Vec, own: string) => {
    const L = Math.hypot(d.x, d.y);
    for (let k = 0; k <= L + 24; k += 5) {
      const q = { x: p.x + (d.x * k) / L, y: p.y + (d.y * k) / L };
      taken.push({ x0: q.x - 3.5, y0: q.y - 3.5, x1: q.x + 3.5, y1: q.y + 3.5, own: L - k < 18 ? own : undefined });
    }
  };
  /** The sides of a group of arrows their labels go on, chosen together (one label alone could take the place the next one
   *  needs): every way of putting each label on one side or the other is tried, the one where they cover least of the sheet
   *  and of each other wins (the side offered first when it is a tie); a label still covering something then goes further
   *  out. The lines of the arrows must be taken before. */
  type LabelOf = { p: Vec; d: Vec; prefer: number; o: Parameters<typeof arrowText>[2]; own: string };
  const placeLabels = (labs: LabelOf[]): number[] => {
    const boxesAt = (l: LabelOf, sd: number) => (l.o.label || l.o.value ? (arrowText(l.p, l.d, { ...l.o, labelSide: sd })?.boxes ?? []) : []);
    const cover = (l: LabelOf, bx: Box[]) => bx.reduce((sum, q) => sum + hit(q, l.own), 0);
    const between = (a: Box[], b: Box[]) => a.reduce((sum, q) => sum + b.reduce((s2, t) => s2 + meet(q, t), 0), 0);
    const n = labs.length;
    // the places tried together: both sides; with few labels also both sides further out (they cost a little more)
    const steps = n <= 6 ? [1, -1, 1.9, -1.9] : n <= 9 ? [1, -1] : [1];
    const extra = [0, 0.5, 30, 30.5];
    const at = labs.map((l) => steps.map((k) => boxesAt(l, k * l.prefer)));
    const own = labs.map((l, i) => at[i].map((bx, k) => cover(l, bx) + extra[k]));
    const pair = at.map((a, i) => at.map((b, j) => (j > i ? a.map((x) => b.map((y) => between(x, y))) : [])));
    const pick = new Array<number>(n).fill(0);
    const cur = new Array<number>(n).fill(0);
    let bestCost = Infinity;
    // every way, label after label (a way already costing more than the best one is not followed further)
    const walk = (i: number, cost: number) => {
      if (cost >= bestCost - 1e-6) return;
      if (i === n) {
        bestCost = cost;
        cur.forEach((v, k) => (pick[k] = v));
        return;
      }
      for (let k = 0; k < steps.length; k++) {
        let c2 = cost + own[i][k];
        for (let j = 0; j < i; j++) c2 += pair[j][i][cur[j]][k];
        cur[i] = k;
        walk(i + 1, c2);
      }
    };
    walk(0, 0);
    const sides = labs.map((l, i) => steps[pick[i]] * l.prefer);
    const chosen = labs.map((l, i) => at[i][pick[i]]);
    labs.forEach((l, i) => {
      const others = chosen.filter((_, j) => j !== i).flat();
      const costAt = (bx: Box[]) => cover(l, bx) + between(bx, others);
      if (costAt(chosen[i]) < 1) return;
      let bestC = costAt(chosen[i]);
      // further out only when it frees the label clearly (a label far from its arrow reads badly too)
      for (const sd of [1.9, -1.9, 2.8, -2.8].map((k) => k * Math.sign(sides[i]))) {
        const bx = boxesAt(l, sd);
        const cst = costAt(bx) + (Math.abs(sd) > 2 ? 90 : 30);
        if (cst < bestC) {
          bestC = cst;
          sides[i] = sd;
          chosen[i] = bx;
        }
      }
    });
    labs.forEach((l, i) => chosen[i].forEach((q) => taken.push({ ...q, own: l.own })));
    return sides;
  };

  // the axes: their names (O, x, y, i, j) are kept free; their lines count less (a label may cross an axis if it must)
  if (exp.display.axes.on) {
    const o = P({ x: AX.x, y: AX.y });
    const iS = { x: axes.i.x, y: -axes.i.y };
    const jS = { x: axes.j.x, y: -axes.j.y };
    for (const u of [iS, jS])
      for (let k = -30; k <= 150; k += 6) taken.push({ x0: o.x + u.x * k - 3, y0: o.y + u.y * k - 3, x1: o.x + u.x * k + 3, y1: o.y + u.y * k + 3, weight: 0.3 });
    const name = (x: number, y: number) => taken.push({ x0: x - 2, y0: y - 15, x1: x + 12, y1: y + 4 });
    name(o.x + iS.x * 158 + 4, o.y + iS.y * 158 + (gradsOn ? -8 : 16));
    name(o.x + jS.x * 158 + 8, o.y + jS.y * 158);
    name(o.x - 16, o.y + 16);
    name(o.x + iS.x * 20 - jS.x * 12 - 6, o.y + iS.y * 20 - jS.y * 12 + 9);
    name(o.x + jS.x * 20 - iS.x * 12 - 6, o.y + jS.y * 20 - iS.y * 12 + 5);
  }

  // bodies, their vectors and readouts
  const overlays: ReactNode[] = [];
  // strips along the vectors that pick them (under the objects: a click on an object still takes the object)
  const vecHits: ReactNode[] = [];
  const vecHit = (id: string, from: Vec, d: Vec, color: string) => {
    if (bare) return;
    const picked = !!selected?.includes(id);
    if (picked) overlays.push(<line key={`pick${id}`} x1={from.x} y1={from.y} x2={from.x + d.x} y2={from.y + d.y} stroke={color} strokeWidth={10} strokeLinecap="round" opacity={0.22} />);
    vecHits.push(
      <g key={id} data-id={id} style={{ cursor: "pointer" }}>
        <line x1={from.x} y1={from.y} x2={from.x + d.x} y2={from.y + d.y} stroke="transparent" strokeWidth={12} strokeLinecap="round" />
      </g>,
    );
  };
  const paths: ReactNode[] = [];
  bodies.forEach((b) => {
    const bi = sim.bodyIndex(b.id);
    if (bi < 0) return;
    const wpos = { x: sim.get(frameIdx, bi, BF.x), y: sim.get(frameIdx, bi, BF.y) };
    const c = P(wpos);
    const seg = sim.surfaceOf(frameIdx, bi);
    // turned with the surface under it (on a curved one, its tangent where the object is)
    const segAt = seg ? onSegment(wpos, halfH(b), seg) : null;
    // (its top towards the surface's normal: on a dome the tangent runs the other way round)
    const up = segAt && segAt.n.x * -segAt.t.y + segAt.n.y * segAt.t.x < 0 ? -1 : 1;
    const rot = segAt ? (-Math.atan2(up * segAt.t.y, up * segAt.t.x) * 180) / Math.PI : 0;
    const vx = sim.get(frameIdx, bi, BF.vx);
    const vy = sim.get(frameIdx, bi, BF.vy);
    const speed = Math.hypot(vx, vy);
    const travelled = segAt ? segAt.along : 0;
    const braking = !!b.rolling && b.brakeAt !== undefined && time >= b.brakeAt;
    const show = b.show;

    const wheelTurn = braking ? 0 : ((travelled / Math.max(1e-6, b.h * 0.22)) * 180) / Math.PI;
    // a slider on a curved surface takes the curve of the track
    const arcAt = b.shape === "slider" && seg?.arc ? { C: P(seg.arc.c), R: seg.arc.r * s, inside: seg.arc.inside, phi: Math.atan2(wpos.y - seg.arc.c.y, wpos.x - seg.arc.c.x) } : undefined;
    if (cine) {
      // a satellite (its dish towards what it turns round), the Moon, a planet; its name on a leader line
      const sp = spriteOf(exp, b);
      const cen = centralOf(exp, b);
      let r = 9;
      if (sp === "satellite") {
        const toward = cen ? P({ x: cen.x, y: cen.y }) : { x: c.x, y: c.y + 1 };
        const k = movers.length > 3 ? 0.95 : movers.length > 1 ? 1.15 : 1.45;
        layer.bodies.push(
          wrap(
            b.id,
            <g>
              {drawSatellite(c, (Math.atan2(toward.y - c.y, toward.x - c.x) * 180) / Math.PI, k)}
              <circle cx={c.x} cy={c.y} r={1.6} fill="#ffffff" />
            </g>,
          ),
        );
        r = 16 * k;
      } else {
        const g = sp as Globe;
        r = Math.max(GLOBE_MIN[g], (b.point ? 0 : b.w / 2) * s);
        layer.bodies.push(wrap(b.id, drawGlobe(g, c, r, { light: lightAt(c), rot: earthRot, time })));
      }
      const name = sp === "satellite" ? b.label : `${t(GLOBE_NAME[sp as Globe]).toLocaleUpperCase()}${/^S/.test(b.label) ? "" : ` (${b.label})`}`;
      if (name) {
        // on the side where it covers no other name
        const overlaps = (q: Box) => tags.some((o) => q.x0 < o.box.x1 && q.x1 > o.box.x0 && q.y0 < o.box.y1 && q.y1 > o.box.y0);
        let tg = nameTag(c, r, name, c.x > W * 0.72, trailOf(b));
        if (overlaps(tg.box)) {
          const other = nameTag(c, r, name, !(c.x > W * 0.72), trailOf(b));
          if (!overlaps(other.box)) tg = other;
        }
        tags.push(tg);
        taken.push(tg.box);
      }
    } else layer.bodies.push(wrap(b.id, drawBody(b, c, rot, pen, { wheelTurn, shadow: !!seg && scene.view === "side" && !arcAt, arc: arcAt })));
    // room around the object to take it with the pointer (objects are often only a few pixels): an invisible disc under every
    // object, so a neighbour's room never covers an object itself; it shows faintly under the pointer
    if (!bare)
      layer.grabs.push(
        <g key={`grab${b.id}`} data-id={b.id}>
          <circle className="lab-grab" cx={c.x} cy={c.y} r={grabRadius(b, s)} fill="transparent" />
        </g>,
      );
    if (b.fixed && !exam) {
      layer.bodies.push(
        <g key={`pin${b.id}`} transform={`translate(${c.x + (b.w * s) / 2 - 2},${c.y - (b.h * s) / 2 - 2})`} pointerEvents="none">
          <circle r={6.5} fill={realDark ? "#1e293b" : "#fff"} stroke="#64748b" />
          <path d="M-2.4,0.4 v-2.2 a2.4,2.4 0 0 1 4.8,0 v2.2 M-3.4,0.2 h6.8 v3.6 h-6.8 z" fill="none" stroke="#475569" strokeWidth={1.1} />
        </g>,
      );
    }

    // trajectory and chronophotography
    if (show.trajectory && cine) {
      // the path travelled glows in the object's colour, the path still to come is dashed, arrows show the way it goes
      const col = trailOf(b);
      const step = Math.max(1, Math.floor(sim.n / 1500));
      const past: Vec[] = [];
      for (let i = 0; i <= frameIdx; i += step) past.push(P({ x: sim.get(i, bi, BF.x), y: sim.get(i, bi, BF.y) }));
      past.push(c);
      const ahead: Vec[] = [c];
      for (let i = frameIdx + step; i < sim.n; i += step) ahead.push(P({ x: sim.get(i, bi, BF.x), y: sim.get(i, bi, BF.y) }));
      if (sim.n > frameIdx + 1) ahead.push(P({ x: sim.get(sim.n - 1, bi, BF.x), y: sim.get(sim.n - 1, bi, BF.y) }));
      const dOf = (pts: Vec[]) => (pts.length > 1 ? `M${pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join("L")}` : "");
      // (as the posters draw an orbit: long dashes, arrows along it, the plane inside it shaded)
      const whole = [...past, ...ahead.slice(1)];
      const lap = firstLap(whole);
      if (lap) paths.push(orbitPlane(lap, col, `plane${b.id}`));
      if (ahead.length > 2) paths.push(orbitLine(dOf(ahead), col, `ahead${b.id}`, true));
      if (past.length > 2) paths.push(glowPath(dOf(past), col, `traj${b.id}`));
      paths.push(pathArrows(whole, col, `arr${b.id}`));
    } else if (show.trajectory && frameIdx > 0) {
      const step = Math.max(1, Math.floor(frameIdx / 1500));
      let d = "";
      for (let i = 0; i <= frameIdx; i += step) {
        const q = P({ x: sim.get(i, bi, BF.x), y: sim.get(i, bi, BF.y) });
        d += `${i === 0 ? "M" : "L"}${q.x.toFixed(1)},${q.y.toFixed(1)}`;
      }
      d += `L${c.x.toFixed(1)},${c.y.toFixed(1)}`;
      paths.push(<path key={`traj${b.id}`} d={d} fill="none" stroke={exam ? "#555" : realDark ? "#94a3b8" : "#64748b"} strokeWidth={1.3} />);
    }
    if (show.chrono) {
      const namesOn = exp.display.chronoNames !== false;
      const every = Math.max(1, Math.round(exp.display.tau / sim.dt));
      const count = Math.floor(frameIdx / every) + 1;
      const labelEvery = count > 40 ? Math.ceil(count / 20) : 1;
      const name = b.chronoName || "M";
      const col = exam ? "#111" : cine ? trailOf(b) : ink(pen);
      let last: Vec | null = null;
      // the last image named: a name too close to it (an object slowing down to a stop) is left out
      let named: Vec | null = null;
      for (let k = 0; k < count; k++) {
        const i = k * every;
        const q = P({ x: sim.get(i, bi, BF.x), y: sim.get(i, bi, BF.y) });
        // at rest (landed, stopped): the next images fall on the same point, only the first one is named
        // (the first image on the origin O of the axes: O names it already, so M₀ is not written over the launch figure)
        const onO = k === 0 && exp.display.axes.on && Math.hypot(q.x - P({ x: AX.x, y: AX.y }).x, q.y - P({ x: AX.x, y: AX.y }).y) < 1;
        const crowded = !!named && Math.hypot(q.x - named.x, q.y - named.y) < 14;
        const still = (!!last && Math.hypot(q.x - last.x, q.y - last.y) < 1) || onO || crowded;
        last = q;
        if (k % labelEvery === 0 && !still && namesOn) named = q;
        if (k % labelEvery === 0 && !still && namesOn) taken.push({ x0: q.x + 4, y0: q.y - 16, x1: q.x + 7 + name.length * 7 + String(k).length * 5, y1: q.y - 2 });
        paths.push(
          <g key={`ch${b.id}${k}`}>
            <circle cx={q.x} cy={q.y} r={2.8} fill={col} />
            {k % labelEvery === 0 && !still && namesOn && (
              <text x={q.x + 5} y={q.y - 6} fontSize={11} fontFamily={hand ? HAND_FONT : SERIF} fill={col} paintOrder="stroke" stroke={halo} strokeWidth={2.5}>
                {name}
                <tspan fontSize={8} dy={3}>
                  {k}
                </tspan>
              </text>
            )}
          </g>,
        );
      }
    }

    // vectors from the centre (the point mass)
    const prime = b.label.endsWith("'") ? "'" : "";

    // the launch, drawn as an exercise draws it: v⃗₀ at the starting point and its angle α with the horizontal (with the x axis
    // when the axes are shown). It stays at the starting point during the run; at t = 0 it replaces the velocity vector.
    const launch = !!show.velocity && b.v0 > 0 && !b.fixed && exp.scene !== "space" && !sim.surfaceOf(0, bi);
    if (launch) {
      const o = P({ x: sim.get(0, bi, BF.x), y: sim.get(0, bi, BF.y) });
      const a0 = rad(b.v0Angle);
      const d = { x: b.v0 * Math.cos(a0) * scales.pxPerV0, y: -b.v0 * Math.sin(a0) * scales.pxPerV0 };
      const st = vectorStyle(exp, "velocity");
      const col = vecColor("velocity");
      const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
      let ref = exp.display.axes.on ? Math.atan2(axes.i.y, axes.i.x) : 0;
      let alpha = wrapPi(a0 - ref);
      // thrown backwards: α is measured from the other side of the line, so it stays the acute angle the exercise gives
      if (Math.abs(alpha) > Math.PI / 2 + 1e-9) {
        ref += Math.PI;
        alpha = wrapPi(a0 - ref);
      }
      const L = Math.hypot(d.x, d.y);
      onSheet.add("velocity");
      const v0Text = { tk, label: st.hidden ? undefined : st.label + prime, sub: "0", value: withValues ? vval(b.v0, "m/s") : undefined };
      takeLine(o, d, `v0${b.id}`);
      const [v0Side] = placeLabels([{ p: o, d, prefer: alpha > 0 ? -1 : 1, o: v0Text, own: `v0${b.id}` }]);
      vecHit(vecId(b.id, "velocity", 0), o, d, col);
      overlays.push(<Arrow key={`v0${b.id}`} p={o} d={d} color={col} label={v0Text.label} sub="0" hand={hand} labelSide={v0Side} halo={halo} wk={wk} tk={tk} value={v0Text.value} />);
      if (Math.abs(alpha) > rad(0.5) && L > 12 && exp.readyMade === "projectile") {
        const ink2 = exam ? "#111" : ink(pen);
        const R = Math.max(16, Math.min(30, L * 0.45));
        const at = (a: number, r: number) => ({ x: o.x + Math.cos(a) * r, y: o.y - Math.sin(a) * r });
        const A = at(ref, R);
        const B = at(ref + alpha, R);
        const M = at(ref + alpha / 2, R + 11);
        const refEnd = at(ref, Math.max(46, L * 0.8));
        taken.push({ x0: M.x - 7, y0: M.y - 9, x1: M.x + 7, y1: M.y + 8 });
        overlays.push(
          <g key={`alpha${b.id}`} pointerEvents="none">
            <line x1={o.x} y1={o.y} x2={refEnd.x} y2={refEnd.y} stroke={ink2} strokeWidth={1} strokeDasharray="4 3" />
            <path d={`M${A.x},${A.y} A${R},${R} 0 0 ${alpha > 0 ? 0 : 1} ${B.x},${B.y}`} fill="none" stroke={ink2} strokeWidth={1.2} />
            <text x={M.x} y={M.y + 5} textAnchor="middle" fontStyle="italic" fontFamily={hand ? HAND_FONT : SERIF} fontSize={16} fill={ink2} paintOrder="stroke" stroke={halo} strokeWidth={3}>
              α
            </text>
          </g>,
        );
      }
    }

    // the vectors of this object now (their labels are placed further down)
    // the satellite: its radius r from O, and a place on the Earth's surface turning with the Earth (one turn in a sidereal
    // day), under the satellite at the start: a geostationary satellite stays over it
    if (exp.readyMade === "satellite") {
      const pl = exp.elements.find((e) => e.kind === "planet");
      if (pl && pl.kind === "planet") {
        const o = P({ x: pl.x, y: pl.y });
        const col = exam ? "#111" : ink(pen);
        const phi0 = Math.atan2(sim.get(0, bi, BF.y) - pl.y, sim.get(0, bi, BF.x) - pl.x);
        const phiE = phi0 + (2 * Math.PI * time) / 86164.1;
        const site = P({ x: pl.x + pl.r * Math.cos(phiE), y: pl.y + pl.r * Math.sin(phiE) });
        const mid = { x: (o.x + c.x) / 2, y: (o.y + c.y) / 2 };
        const L = Math.hypot(c.x - o.x, c.y - o.y) || 1;
        const nx = -(c.y - o.y) / L;
        const ny = (c.x - o.x) / L;
        paths.push(
          <g key={`orbit${b.id}`} pointerEvents="none">
            <line x1={o.x} y1={o.y} x2={c.x} y2={c.y} stroke={col} strokeWidth={1} strokeDasharray="6 5" />
            <text x={mid.x + nx * 12} y={mid.y + ny * 12 + 5} textAnchor="middle" fontStyle="italic" fontFamily={hand ? HAND_FONT : SERIF} fontSize={17} fill={col} paintOrder="stroke" stroke={halo} strokeWidth={3}>
              r
            </text>
            {!cine && <circle cx={site.x} cy={site.y} r={5} fill={exam ? "#111" : "#dc2626"} stroke={halo} strokeWidth={1.5} />}
          </g>,
        );
        taken.push({ x0: mid.x + nx * 12 - 7, y0: mid.y + ny * 12 - 10, x1: mid.x + nx * 12 + 7, y1: mid.y + ny * 12 + 8 });
      }
    }

    // the pendulum: the vertical under the pivot (down to O) and the angle θ between it and the rope, as it is now
    if (exp.readyMade === "pendulum") {
      const rope = exp.elements.find((e) => e.kind === "rope" && (e.a.id === b.id || e.b.id === b.id));
      const end = rope && rope.kind === "rope" ? (rope.a.id === b.id ? rope.b : rope.a) : null;
      const sup = end ? byId.get(end.id ?? "") : undefined;
      if (sup && sup.kind === "support") {
        const piv = { x: sup.x + end!.ox, y: sup.y + end!.oy };
        const l = Math.hypot(wpos.x - piv.x, wpos.y - piv.y);
        const pv = P(piv);
        const down = P({ x: piv.x, y: piv.y - l });
        const th = Math.atan2(wpos.x - piv.x, piv.y - wpos.y);
        const col = exam ? "#111" : ink(pen);
        const R = Math.max(22, Math.min(54, l * s * 0.32));
        const pt = (a: number, r: number) => ({ x: pv.x + Math.sin(a) * r, y: pv.y + Math.cos(a) * r });
        const A = pt(0, R);
        const B = pt(th, R);
        const M = pt(th / 2, R + 13);
        paths.push(
          <g key={`theta${b.id}`} pointerEvents="none">
            <line x1={pv.x} y1={pv.y} x2={down.x} y2={down.y} stroke={col} strokeWidth={1} strokeDasharray="5 4" />
            {Math.abs(th) > rad(0.8) && (
              <>
                <path d={`M${A.x},${A.y} A${R},${R} 0 0 ${th > 0 ? 0 : 1} ${B.x},${B.y}`} fill="none" stroke={col} strokeWidth={1.3} />
                <text x={M.x} y={M.y + 5} textAnchor="middle" fontStyle="italic" fontFamily={hand ? HAND_FONT : SERIF} fontSize={16} fill={col} paintOrder="stroke" stroke={halo} strokeWidth={3}>
                  θ
                </text>
              </>
            )}
          </g>,
        );
        taken.push({ x0: M.x - 8, y0: M.y - 10, x1: M.x + 8, y1: M.y + 8 });
      }
    }

    const list = forces[bi] ?? [];
    const counts = new Map<string, number>();
    list.forEach((f) => counts.set(f.kind, (counts.get(f.kind) ?? 0) + 1));
    const seen = new Map<string, number>();
    const vecs: { kind: VectorKind; fx: number; fy: number; d: Vec; ki: number }[] = [];
    const nth = new Map<string, number>();
    for (const f of list) {
      const ki = (nth.get(f.kind) ?? 0) + 1;
      nth.set(f.kind, ki);
      if (show[f.kind as keyof typeof show]) vecs.push({ kind: f.kind, fx: f.x, fy: f.y, d: { x: f.x * pxPerN, y: -f.y * pxPerN }, ki });
    }
    if (show.velocity && !(launch && frameIdx === 0)) vecs.push({ kind: "velocity", fx: vx, fy: vy, d: { x: vx * pxPerV, y: -vy * pxPerV }, ki: 1 });
    if (show.acceleration) {
      const ax = sim.get(frameIdx, bi, BF.ax);
      const ay = sim.get(frameIdx, bi, BF.ay);
      vecs.push({ kind: "acceleration", fx: ax, fy: ay, d: { x: ax * pxPerA, y: -ay * pxPerA }, ki: 1 });
    }
    const drawn = vecs.filter((v) => Math.hypot(v.d.x, v.d.y) >= 2);

    // the key points of the flight, once the run reaches them: the summit S with its height H above the launch, the impact
    // point I and the range d = OI (measured along the ground line through O)
    if (launch && exp.stopOnLanding && exp.readyMade === "projectile") {
      const col = exam ? "#111" : ink(pen);
      const font = hand ? HAND_FONT : SERIF;
      const start = { x: sim.get(0, bi, BF.x), y: sim.get(0, bi, BF.y) };
      const o = P(start);
      const txt = (x: number, y: number, s: ReactNode, anchor: "start" | "middle" | "end", italic = true, size = 15) => (
        <text x={x} y={y} textAnchor={anchor} fontStyle={italic ? "italic" : undefined} fontFamily={font} fontSize={size} fill={col} paintOrder="stroke" stroke={halo} strokeWidth={3.5} strokeLinejoin="round">
          {s}
        </text>
      );
      const summit = exp.display.summit !== false ? summitOf(sim, bi) : null;
      if (summit && time >= summit.t - sim.dt / 2) {
        const s = P(summit);
        const foot = P({ x: summit.x, y: start.y });
        const H = summit.y - start.y;
        // S: above the point, else above on its left or right, a little further, then higher
        const sAt = pick(
          [
            { x: s.x, y: s.y - 17, a: "middle" as const },
            { x: s.x - 8, y: s.y - 10, a: "end" as const },
            { x: s.x + 8, y: s.y - 10, a: "start" as const },
            { x: s.x - 16, y: s.y - 12, a: "end" as const },
            { x: s.x - 6, y: s.y - 24, a: "end" as const },
            { x: s.x + 6, y: s.y - 24, a: "start" as const },
            { x: s.x, y: s.y - 34, a: "middle" as const },
          ],
          (q) => [textBox(q.x, q.y, 1.2, 17, q.a)],
        );
        // H: written by the dashed line, on the side the ball has already left (its vectors are on the other side)
        const back = Math.cos(rad(b.v0Angle)) >= 0 ? -1 : 1;
        const hText = `H = ${fmt(H, dec)} m`;
        const hAt = pick(
          [back, -back].flatMap((sd) => [0.5, 0.3, 0.7].map((f) => ({ x: s.x + 7 * sd, y: s.y + (foot.y - s.y) * f + 5, a: sd > 0 ? ("start" as const) : ("end" as const) }))),
          (q) => [textBox(q.x, q.y, hText.length, 13, q.a)],
        );
        // the dashed lines themselves
        taken.push({ x0: s.x - 1.5, y0: s.y, x1: s.x + 1.5, y1: foot.y });
        paths.push(
          <g key={`summit${b.id}`} pointerEvents="none">
            <line x1={s.x} y1={s.y} x2={foot.x} y2={foot.y} stroke={col} strokeWidth={1} strokeDasharray="5 4" />
            <line x1={s.x} y1={s.y} x2={o.x} y2={s.y} stroke={col} strokeWidth={1} strokeDasharray="5 4" opacity={0.55} />
            <circle cx={s.x} cy={s.y} r={3.6} fill={col} />
            {txt(sAt.x, sAt.y, "S", sAt.a, true, 17)}
            {txt(hAt.x, hAt.y, hText, hAt.a, false, 13)}
          </g>,
        );
      }
      if (exp.display.range !== false && sim.impact && sim.impact.body === bi && time >= sim.maxT - sim.dt / 2) {
        const im = P(sim.impact);
        const d = sim.impact.x - start.x;
        // not on the ground at the launch level (against a wall, on a roof): its two coordinates instead of the range
        const level = Math.abs(sim.impact.y - start.y) < 1e-6;
        const yI = sim.impact.y - start.y;
        // under the ground line, and under the vectors drawn at I, so it crosses none of their labels
        const below = drawn.reduce((m, v) => Math.max(m, c.y + v.d.y), -Infinity);
        const yLine = Math.max(Math.max(o.y, im.y) + 30 + (gradsOn ? 16 : 0), below > im.y + 12 ? below + 18 * tk : -Infinity);
        const dir = Math.sign(im.x - o.x) || 1;
        const head = (x: number, sgn: number) => `M${x},${yLine} l${-7 * sgn},-3.5 l0,7 Z`;
        // the dimension line and its text are taken first; I goes where neither they nor the names of the images are
        const dText = level ? `d = OI = ${fmt(Math.abs(d), dec)} m` : `xI = ${fmt(d, dec).replace("-", "−")} m`;
        taken.push({ x0: Math.min(o.x, im.x), y0: yLine - 4, x1: Math.max(o.x, im.x), y1: yLine + 4 });
        taken.push({ x0: im.x - 1.5, y0: im.y + 6, x1: im.x + 1.5, y1: yLine + 6 });
        // its text in the middle of the line, else a little to one side (an axis name, a graduation may be there)
        const dAt = pick([0.5, 0.32, 0.68, 0.2, 0.8].map((f) => o.x + (im.x - o.x) * f), (x) => [textBox(x, yLine - 6, dText.length, 13, "middle")]);
        const fw = (dir > 0 ? "start" : "end") as "start" | "end";
        const bw = (dir > 0 ? "end" : "start") as "start" | "end";
        // above it on the far side (the ball's vectors point down and forward), else below it on the near side…
        // (against a wall: the far side is the wall, so the near side first)
        const iPlaces = [
          { x: im.x + 9 * dir, y: im.y - 9, a: fw },
          { x: im.x - 9 * dir, y: im.y + 18, a: bw },
          { x: im.x - 10 * dir, y: im.y - 12, a: bw },
          { x: im.x + 9 * dir, y: im.y - 26, a: fw },
        ];
        const iAt = pick(sim.impact.face === "side" ? [iPlaces[2], iPlaces[1], iPlaces[0], iPlaces[3]] : iPlaces, (q) => [textBox(q.x, q.y, 1, 17, q.a)]);
        // its height, written by the line from I down to the ground (on the side away from the wall)
        const ground = P({ x: sim.impact.x, y: start.y });
        const yText = `yI = ${fmt(yI, dec).replace("-", "−")} m`;
        const yAt = level
          ? null
          : pick(
              [-dir, dir].flatMap((sd) => [0.5, 0.75, 0.3].map((f) => ({ x: im.x + 7 * sd, y: im.y + (ground.y - im.y) * f + 5, a: sd > 0 ? ("start" as const) : ("end" as const) }))),
              (q) => [textBox(q.x, q.y, yText.length, 13, q.a)],
            );
        paths.push(
          <g key={`impact${b.id}`} pointerEvents="none">
            <circle cx={im.x} cy={im.y} r={3.6} fill={col} />
            {txt(iAt.x, iAt.y, "I", iAt.a, true, 17)}
            <line x1={o.x} y1={o.y + 6} x2={o.x} y2={yLine + 6} stroke={col} strokeWidth={1} />
            <line x1={im.x} y1={im.y + 6} x2={im.x} y2={yLine + 6} stroke={col} strokeWidth={1} />
            <line x1={o.x + 6 * dir} y1={yLine} x2={im.x - 6 * dir} y2={yLine} stroke={col} strokeWidth={1.2} />
            <path d={`${head(o.x, -dir)} ${head(im.x, dir)}`} fill={col} />
            {txt(dAt, yLine - 6, sub2(dText), "middle", false, 13)}
            {yAt && txt(yAt.x, yAt.y, sub2(yText), yAt.a, false, 13)}
          </g>,
        );
      }
      // a wall or a building the ball has gone over: how far above its top it passed
      if (exp.display.range !== false)
        exp.elements
          .filter((e): e is Wall => e.kind === "wall" && !e.launch)
          .forEach((w) => {
            const out = wallOutcome(sim, bi, w);
            if (out.kind !== "over" || time < out.t - sim.dt / 2) return;
            const top = P({ x: out.x, y: out.top });
            const pass = P({ x: out.x, y: out.top + out.gap });
            const back = Math.sign(o.x - top.x) || -1;
            const gText = `${fmt(out.gap, dec)} m`;
            const at = pick(
              [back, -back].map((sd) => ({ x: top.x + 8 * sd, y: (top.y + pass.y) / 2 + 4, a: sd > 0 ? ("start" as const) : ("end" as const) })),
              (q) => [textBox(q.x, q.y, gText.length, 12, q.a)],
            );
            const tall = top.y - pass.y > 14;
            paths.push(
              <g key={`gap${b.id}${w.id}`} pointerEvents="none">
                <line x1={top.x} y1={top.y} x2={pass.x} y2={pass.y} stroke={col} strokeWidth={1} strokeDasharray={tall ? undefined : "3 2"} />
                {tall && <path d={`M${top.x},${top.y} l-3,-6 l6,0 Z M${pass.x},${pass.y} l-3,6 l6,0 Z`} fill={col} />}
                <circle cx={pass.x} cy={pass.y} r={2.4} fill={col} />
                {txt(at.x, at.y, gText, at.a, false, 12)}
              </g>,
            );
          });
    }

    // the ellipse: the areas swept by the radius in the same time τ from the perigee and from the apogee (Kepler's second law)
    if (exp.readyMade === "ellipse" && exp.display.range !== false) {
      const pl = exp.elements.find((e) => e.kind === "planet");
      if (pl && pl.kind === "planet") {
        let kP = 0;
        let kA = 0;
        let rMin = Infinity;
        let rMax = -Infinity;
        for (let k = 0; k < sim.n; k++) {
          const r = Math.hypot(sim.get(k, bi, BF.x) - pl.x, sim.get(k, bi, BF.y) - pl.y);
          if (r < rMin) [rMin, kP] = [r, k];
          if (r > rMax) [rMax, kA] = [r, k];
        }
        const step = Math.max(1, Math.round(exp.display.tau / sim.dt));
        const o = P({ x: pl.x, y: pl.y });
        const col = exam ? "#111" : ink(pen);
        [
          [kP, "A₁", "#f59e0b"],
          [kA, "A₂", "#22c55e"],
        ].forEach(([k0, name, fill]) => {
          const k1 = k0 as number;
          const k2 = Math.min(sim.n - 1, k1 + step);
          if (frameIdx < k2) return;
          const pts: Vec[] = [o];
          for (let j = 0; j <= 24; j++) {
            const k = Math.round(k1 + ((k2 - k1) * j) / 24);
            pts.push(P({ x: sim.get(k, bi, BF.x), y: sim.get(k, bi, BF.y) }));
          }
          const c = { x: (o.x + pts[12].x * 2) / 3, y: (o.y + pts[12].y * 2) / 3 };
          paths.push(
            <g key={`area${b.id}${name}`} pointerEvents="none">
              <path d={`M${pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join("L")}Z`} fill={exam ? "url(#lab-hand-hatch)" : (fill as string)} fillOpacity={exam ? 1 : 0.35} stroke={col} strokeWidth={1} />
              <text x={c.x} y={c.y} textAnchor="middle" fontFamily={hand ? HAND_FONT : SERIF} fontSize={15} fill={col} paintOrder="stroke" stroke={halo} strokeWidth={3}>
                {name as string}
              </text>
            </g>,
          );
        });
      }
    }

    // the braking car, as the road-safety lesson draws it: under the road the reaction distance d_R (until the brakes lock),
    // the braking distance d_F, and under them the stopping distance d_A
    if (exp.readyMade === "braking" && b.brakeAt !== undefined && exp.display.range !== false) {
      const col = exam ? "#111" : ink(pen);
      const font = hand ? HAND_FONT : SERIF;
      const kB = Math.min(sim.n - 1, sim.frameIndex(b.brakeAt));
      let kS = -1;
      for (let k = kB + 1; k < sim.n; k++)
        if (Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy)) < 1e-6) {
          kS = k;
          break;
        }
      const yRoad = sim.get(0, bi, BF.y) - halfH(b);
      const at = (k: number) => P({ x: sim.get(k, bi, BF.x), y: yRoad });
      const p0 = at(0);
      const y1 = p0.y + 30 + (gradsOn ? 16 : 0);
      const y2 = y1 + 30;
      const dimLine = (xa: number, xb: number, y: number, text: string, key: string) => {
        const dir = Math.sign(xb - xa) || 1;
        const head = (x: number, sgn: number) => `M${x},${y} l${-7 * sgn},-3.5 l0,7 Z`;
        taken.push({ x0: Math.min(xa, xb), y0: y - 18, x1: Math.max(xa, xb), y1: y + 4 });
        return (
          <g key={key} pointerEvents="none">
            <line x1={xa + 6 * dir} y1={y} x2={xb - 6 * dir} y2={y} stroke={col} strokeWidth={1.2} />
            <path d={`${head(xa, -dir)} ${head(xb, dir)}`} fill={col} />
            <text x={(xa + xb) / 2} y={y - 6} textAnchor="middle" fontFamily={font} fontSize={13} fill={col} paintOrder="stroke" stroke={halo} strokeWidth={3.5} strokeLinejoin="round">
              {sub2(text)}
            </text>
          </g>
        );
      };
      const tick = (x: number, yTo: number, key: string) => <line key={key} x1={x} y1={p0.y + 4} x2={x} y2={yTo + 6} stroke={col} strokeWidth={1} strokeDasharray="4 3" />;
      if (time >= b.brakeAt - sim.dt / 2 && kB > 0) {
        const pB = at(kB);
        const done = kS > 0 && frameIdx >= kS;
        const pS = done ? at(kS) : null;
        paths.push(
          <g key={`brk${b.id}`} pointerEvents="none">
            {tick(p0.x, done ? y2 : y1, "t0")}
            {tick(pB.x, y1, "tB")}
            {pS && tick(pS.x, y2, "tS")}
            {dimLine(p0.x, pB.x, y1, `dR = ${fmt(sim.get(kB, bi, BF.x) - sim.get(0, bi, BF.x), dec)} m`, "dR")}
            {pS && dimLine(pB.x, pS.x, y1, `dF = ${fmt(sim.get(kS, bi, BF.x) - sim.get(kB, bi, BF.x), dec)} m`, "dF")}
            {pS && dimLine(p0.x, pS.x, y2, `dA = ${fmt(sim.get(kS, bi, BF.x) - sim.get(0, bi, BF.x), dec)} m`, "dA")}
          </g>,
        );
      }
    }

    drawn.forEach((v, vi) => takeLine(c, v.d, `${b.id}v${vi}`));
    // each label goes on the side with more room: away from the other arrows of this object
    const sides = drawn.map((v, vi) => {
      if (drawn.length < 2) return 1;
      const L = Math.hypot(v.d.x, v.d.y);
      const nx = -v.d.y / L;
      const ny = v.d.x / L;
      let score = 0;
      drawn.forEach((o, oi) => {
        if (oi === vi) return;
        const ol = Math.hypot(o.d.x, o.d.y);
        score += ((o.d.x - v.d.x) * nx + (o.d.y - v.d.y) * ny) / (ol + L);
      });
      return score > 0 ? -1 : 1;
    });
    const items = drawn.map((v, vi) => {
      const st = vectorStyle(exp, v.kind);
      const n = (seen.get(v.kind) ?? 0) + 1;
      seen.set(v.kind, n);
      const many = (counts.get(v.kind) ?? 0) > 1;
      const label = st.hidden ? undefined : st.label + prime;
      // the Earth and the Moon: the force of the Earth on the Moon, F_T/L
      const sub = many ? String(n) : exp.readyMade === "moon" && v.kind === "gravity" ? "T/L" : undefined;
      const value = withValues ? vval(Math.hypot(v.fx, v.fy), VEC_UNIT(v.kind)) : undefined;
      return { v, vi, n, label, sub, value };
    });
    const parts = items.map(({ v, vi }) => {
      if (!show.components) return null;
      const px = Math.hypot(v.d.x, v.d.y) / Math.max(1e-12, Math.hypot(v.fx, v.fy));
      const fi = v.fx * axes.i.x + v.fy * axes.i.y;
      const fj = v.fx * axes.j.x + v.fy * axes.j.y;
      const di = { x: axes.i.x * fi * px, y: -axes.i.y * fi * px };
      const dj = { x: axes.j.x * fj * px, y: -axes.j.y * fj * px };
      if (!(Math.hypot(di.x, di.y) > 3 && Math.hypot(dj.x, dj.y) > 3)) return null;
      takeLine(c, di, `${b.id}x${vi}`);
      takeLine(c, dj, `${b.id}y${vi}`);
      const unit = VEC_UNIT(v.kind);
      return { di, dj, xv: withValues ? vval(fi, unit) : undefined, yv: withValues ? vval(fj, unit) : undefined };
    });
    // all the labels of this object placed together, the arrows and their components
    const labs: LabelOf[] = [];
    items.forEach(({ v, vi, label, sub, value }) => {
      labs.push({ p: c, d: v.d, prefer: sides[vi], o: { tk, label, sub, value }, own: `${b.id}v${vi}` });
      const pt = parts[vi];
      if (pt) {
        labs.push({ p: c, d: pt.di, prefer: -1, o: { tk, label, sub: "x", value: pt.xv, dashed: true }, own: `${b.id}x${vi}` });
        labs.push({ p: c, d: pt.dj, prefer: 1, o: { tk, label, sub: "y", value: pt.yv, dashed: true }, own: `${b.id}y${vi}` });
      }
    });
    const placedSides = placeLabels(labs);
    let li = 0;
    items.forEach(({ v, vi, n, label, sub, value }) => {
      const col = vecColor(v.kind);
      onSheet.add(v.kind === "velocity" || v.kind === "acceleration" ? v.kind : "force");
      if (v.kind !== "applied") vecHit(vecId(b.id, v.kind, v.ki), c, v.d, col);
      overlays.push(<Arrow key={`${b.id}${v.kind}${n}`} p={c} d={v.d} color={col} label={label} sub={sub} hand={hand} labelSide={placedSides[li++]} halo={halo} wk={wk} tk={tk} value={value} />);
      const pt = parts[vi];
      if (pt) {
        overlays.push(<Arrow key={`${b.id}${v.kind}${n}x`} p={c} d={pt.di} color={col} label={label} sub="x" dashed hand={hand} width={1.6} labelSide={placedSides[li++]} halo={halo} wk={wk} tk={tk} value={pt.xv} />);
        overlays.push(<Arrow key={`${b.id}${v.kind}${n}y`} p={c} d={pt.dj} color={col} label={label} sub="y" dashed hand={hand} width={1.6} labelSide={placedSides[li++]} halo={halo} wk={wk} tk={tk} value={pt.yv} />);
      }
    });
    // the Earth and the Moon: the force of the Moon on the Earth, F_L/T, at the Earth's centre (as large, the other way)
    if (exp.readyMade === "moon") {
      const gv = items.find((it) => it.v.kind === "gravity");
      const cen = centralOf(exp, b);
      if (gv && cen) {
        const o = P({ x: cen.x, y: cen.y });
        const d = { x: -gv.v.d.x, y: -gv.v.d.y };
        onSheet.add("force");
        overlays.push(<Arrow key={`fLT${b.id}`} p={o} d={d} color={vecColor("gravity")} label={gv.label} sub="L/T" hand={hand} halo={halo} wk={wk} tk={tk} value={gv.value} />);
      }
    }
    if (exam || b.point || drawn.length > 0) overlays.push(<circle key={`dot${b.id}`} cx={c.x} cy={c.y} r={exam ? 3.4 : 2.4} fill={exam ? "#111" : realDark ? "#e2e8f0" : "#1f2937"} />);
    if (exam) {
      const r = b.point ? 4 : (Math.max(b.w, b.h) * s) / 2;
      overlays.push(
        <text key={`lab${b.id}`} x={c.x - r - 8} y={c.y - r * 0.4} fontFamily={SERIF} fontSize={17} fill="#111" textAnchor="end" paintOrder="stroke" stroke="#fff" strokeWidth={3}>
          ({b.label})
        </text>,
      );
    }

    if (show.values) {
      const rows = [`t = ${fmt(time, dec)} s`, `x = ${fmt(quantity(sim, exp, axes, frameIdx, bi, "x"), dec)} m`, `y = ${fmt(quantity(sim, exp, axes, frameIdx, bi, "y"), dec)} m`, `v = ${fmt(speed, dec)} m/s`];
      const bx = c.x + (b.w * s) / 2 + 14;
      const wBox = Math.max(...rows.map((r) => r.length)) * 6.2 + 14;
      overlays.push(
        <g key={`val${b.id}`} fontFamily={UI_FONT} fontSize={11}>
          <rect x={bx - 6} y={c.y - 34} width={wBox} height={rows.length * 15 + 9} rx={6} fill={realDark ? "rgba(15,23,42,0.88)" : "rgba(255,255,255,0.94)"} stroke={realDark ? "#334155" : "#d4d4d8"} />
          {rows.map((r, k) => (
            <text key={k} x={bx} y={c.y - 19 + k * 15} fill={realDark ? "#e2e8f0" : "#1f2937"}>
              {r}
            </text>
          ))}
        </g>,
      );
    }
    if (show.energy) {
      const en = energy(sim, exp, axes, frameIdx, bi);
      const bars: [string, number, string][] = [
        ["Ec", en.ec, "#2563eb"],
        ["Ep", en.ep, "#16a34a"],
        ["Em", en.em, "#6b7280"],
      ];
      const H0 = 60;
      const bx = c.x - 70;
      const by = c.y - (Math.max(b.w, b.h) * s) / 2 - 40;
      overlays.push(
        <g key={`en${b.id}`} fontFamily={UI_FONT} fontSize={10} transform={`translate(0,${by - c.y})`}>
          <rect x={bx - 6} y={c.y - H0 - 8} width={58} height={H0 + 30} rx={6} fill={realDark ? "rgba(15,23,42,0.88)" : "rgba(255,255,255,0.94)"} stroke={realDark ? "#334155" : "#d4d4d8"} />
          {bars.map(([name, val, col], k) => {
            const hgt = (Math.abs(val) / emax) * H0;
            return (
              <g key={name}>
                <rect x={bx + k * 16} y={c.y - hgt} width={11} height={hgt} rx={1.5} fill={col} opacity={val < 0 ? 0.45 : 1} />
                <text x={bx + k * 16 + 5.5} y={c.y + 14} textAnchor="middle" fill={realDark ? "#e2e8f0" : "#374151"}>
                  {name}
                </text>
              </g>
            );
          })}
          <line x1={bx - 2} y1={c.y} x2={bx + 46} y2={c.y} stroke={realDark ? "#64748b" : "#9ca3af"} />
        </g>,
      );
    }
  });

  // axes
  if (exp.display.axes.on) {
    const o = P({ x: AX.x, y: AX.y });
    const iS = { x: axes.i.x, y: -axes.i.y };
    const jS = { x: axes.j.x, y: -axes.j.y };
    const L = 150;
    const col = exam ? "#111" : ink(pen);
    const font = hand ? HAND_FONT : SERIF;
    // the names stand out from what is drawn under them (a cliff's hatching, the grid)
    const nameHalo = { paintOrder: "stroke" as const, stroke: halo, strokeWidth: 3.5, strokeLinejoin: "round" as const };
    overlays.unshift(
      <g key="axes">
        <Arrow p={{ x: o.x - iS.x * 30, y: o.y - iS.y * 30 }} d={{ x: iS.x * (L + 30), y: iS.y * (L + 30) }} color={col} width={1.2} hand={hand} />
        <Arrow p={{ x: o.x - jS.x * 30, y: o.y - jS.y * 30 }} d={{ x: jS.x * (L + 30), y: jS.y * (L + 30) }} color={col} width={1.2} hand={hand} />
        <text x={o.x + iS.x * (L + 8) + 4} y={o.y + iS.y * (L + 8) + (gradsOn ? -8 : 16)} fontStyle="italic" fontFamily={font} fontSize={16} fill={col} {...nameHalo}>
          x
        </text>
        <text x={o.x + jS.x * (L + 8) + 8} y={o.y + jS.y * (L + 8)} fontStyle="italic" fontFamily={font} fontSize={16} fill={col} {...nameHalo}>
          y
        </text>
        <text x={o.x - 16} y={o.y + 16} fontStyle="italic" fontFamily={font} fontSize={15} fill={col} {...nameHalo}>
          O
        </text>
        <Arrow p={o} d={{ x: iS.x * 34, y: iS.y * 34 }} color={col} width={2} hand={hand} />
        <Arrow p={o} d={{ x: jS.x * 34, y: jS.y * 34 }} color={col} width={2} hand={hand} />
        <VecLabel x={o.x + iS.x * 20 - jS.x * 12} y={o.y + iS.y * 20 - jS.y * 12 + 4} text="i" color={col} hand={hand} small halo={halo} />
        <VecLabel x={o.x + jS.x * 20 - iS.x * 12} y={o.y + jS.y * 20 - iS.y * 12} text="j" color={col} hand={hand} small halo={halo} />
      </g>,
    );
  }

  // problems that stop the run
  const marks: ReactNode[] = [];
  for (const is of issues ?? []) {
    const e = byId.get(is.id);
    if (!e) continue;
    const pts: Vec[] = [];
    if (e.kind === "rope" || e.kind === "spring") {
      for (const end of [e.a, e.b]) if (!end.id) pts.push({ x: end.ox, y: end.oy });
      if (!pts.length) {
        const A = endAt(e.a) ?? endAt(e.b);
        if (A) pts.push(A);
      }
    } else if ("x" in e) pts.push({ x: (e as { x: number }).x, y: (e as { y: number }).y });
    pts.forEach((q, k) => {
      const c = P(q);
      marks.push(
        <g key={`iss${is.id}${k}`}>
          <circle cx={c.x} cy={c.y} r={13} fill="rgba(220,38,38,0.12)" stroke="#dc2626" strokeWidth={2} strokeDasharray="4 3" />
          <circle cx={c.x + 12} cy={c.y - 12} r={8} fill="#dc2626" />
          <text x={c.x + 12} y={c.y - 8.5} fontSize={11} fontWeight={700} fill="#fff" textAnchor="middle" fontFamily={UI_FONT}>
            !
          </text>
        </g>,
      );
    });
  }

  const boxes = (selected ?? [])
    .map((id) => {
      const e = byId.get(id);
      const b = e ? boxOf(e, P, s, posOf, endAt, byId) : null;
      return b ? <rect key={id} x={b.x - 6} y={b.y - 6} width={b.w + 12} height={b.h + 12} rx={6} fill="none" stroke="var(--color-accent, #4f46e5)" strokeWidth={1.5} strokeDasharray="5 4" /> : null;
    })
    .filter(Boolean);

  // the graduations can be shown without the squares
  const gridLayer = exp.display.grid ? gridRaw : { ...gridRaw, lines: null, major: 0 };
  if (gridLayer.numbers) overlays.unshift(<g key="gridnums">{gridLayer.numbers}</g>);
  const nice = niceLength(110 / s);
  const barPx = nice * s;
  const unitText = lengthText(nice);
  const uiInk = realDark ? "#cbd5e1" : "#334155";
  const chronoOn = bodies.some((b) => b.show.chrono);
  const uid = `lab${W}x${H}${bare ? "t" : ""}`;
  // the legend, from the bottom up: what 1 cm of each kind of vector stands for, the size of a square, τ
  const legendRows: { key: string; kind: "arrow" | "square" | "text"; color: string; text: string }[] = [];
  // the arrow of the legend: 1 cm at the zoom of the scale, as long as the vectors' 1 cm when zoomed
  const legendArrow = CM * (scales.zoomed ?? 1);
  if (vl.legend !== false) {
    const per = scales.perCm;
    // (zoomed in or out: the arrow of the legend grows with the vectors, and stands for the same value)
    const lead = Math.abs((scales.zoomed ?? 1) - 1) < 1e-3 ? "1 cm ↔ " : "↔ ";
    if (onSheet.has("force")) legendRows.push({ key: "f", kind: "arrow", color: uiInk, text: `${lead}${vval(per.force, "N")}` });
    if (onSheet.has("velocity")) legendRows.push({ key: "v", kind: "arrow", color: vecColor("velocity"), text: `${lead}${vval(per.velocity, "m/s")}` });
    if (onSheet.has("acceleration")) legendRows.push({ key: "a", kind: "arrow", color: vecColor("acceleration"), text: `${lead}${vval(per.acceleration, "m/s²")}` });
  }
  if (gridLayer.major > 0) legendRows.push({ key: "sq", kind: "square", color: realDark ? "#f59e0b" : "#c2410c", text: `1 □ = ${lengthText(gridLayer.major)}` });
  if (chronoOn) legendRows.push({ key: "tau", kind: "text", color: uiInk, text: `τ = ${exp.display.tau >= 1 ? `${+exp.display.tau.toPrecision(4)} s` : `${+(exp.display.tau * 1000).toPrecision(4)} ms`}` });

  // the right edge of the scale bar and the legend: the scene's corner, or the left of a box over the scene
  const xr = W - 24 - Math.max(0, Math.min(coverRight, W / 2));
  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" className="keep-ink" width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: "block", cursor: cursor, touchAction: "none", userSelect: "none" }} {...svgProps}>
      <defs>
        <pattern id="lab-hand-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="9" stroke={realDark ? "#6d88b3" : "#8aa5c8"} strokeWidth="1" />
        </pattern>
        <radialGradient id="lab-earth" cx="0.35" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#60a5fa" />
          <stop offset="1" stopColor="#1e3a8a" />
        </radialGradient>
        <linearGradient id="lab-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={realDark ? "#0f1a2e" : "#cfe7fb"} />
          <stop offset="1" stopColor={realDark ? "#1b2a44" : "#f2f8fe"} />
        </linearGradient>
        {exp.scene === "space" && <SpaceDefs />}
        {bw && (
          <filter id={`${uid}-bw`}>
            <feColorMatrix type="saturate" values="0" />
          </filter>
        )}
      </defs>
      <g filter={bw ? `url(#${uid}-bw)` : undefined}>
        {background(exp, realDark, hand, exam, W, H, P, s)}
        {gridLayer.lines}
        <g>{layer.ground}</g>
        <g>{layer.back}</g>
        <g>{layer.fixed}</g>
        <g>{layer.links}</g>
        <g pointerEvents="none">{hooks}</g>
        <g pointerEvents="none">{paths}</g>
        <g pointerEvents="none">
          {tags.map((tg, k) => (
            <g key={k}>{tg.node}</g>
          ))}
        </g>
        <g>{vecHits}</g>
        <g>{layer.grabs}</g>
        <g>{layer.bodies}</g>
        <g>{layer.front}</g>
        <g>{layer.tools}</g>
        {/* vectors, labels and readouts never take the pointer: a click goes to the object under them */}
        <g pointerEvents="none">{overlays}</g>
        {!bare && (
          <g pointerEvents="none" fontFamily={UI_FONT} fontSize={11} fill={uiInk}>
            <line x1={xr - barPx} y1={H - 22} x2={xr} y2={H - 22} stroke={uiInk} strokeWidth={2} />
            <line x1={xr - barPx} y1={H - 27} x2={xr - barPx} y2={H - 17} stroke={uiInk} strokeWidth={1.5} />
            <line x1={xr} y1={H - 27} x2={xr} y2={H - 17} stroke={uiInk} strokeWidth={1.5} />
            <text x={xr - barPx / 2} y={H - 30} textAnchor="middle">
              {unitText}
            </text>
            {legendRows.map((r, k) => {
              const y = H - 56 - k * 22;
              const x1 = xr;
              return (
                <g key={r.key}>
                  {r.kind === "arrow" ? <Arrow p={{ x: x1 - legendArrow, y }} d={{ x: legendArrow, y: 0 }} color={r.color} width={2} /> : r.kind === "square" ? <rect x={x1 - 14} y={y - 7} width={14} height={14} fill="none" stroke={r.color} strokeWidth={1.2} /> : null}
                  <text x={r.kind === "arrow" ? x1 - legendArrow - 8 : r.kind === "square" ? x1 - 22 : x1} y={y + 4} textAnchor="end" fontSize={12}>
                    {r.text}
                  </text>
                </g>
              );
            })}
          </g>
        )}
      </g>
      {!bare && exp.readyMade === "frames" && (
        <g pointerEvents="none" fontFamily={UI_FONT}>
          <rect x={14} y={14} width={Math.max(150, t(earthFrame ? "Terrestrial frame" : "Geocentric frame").length * 7.6 + 30)} height={28} rx={14} fill={realDark ? "rgba(15,23,42,0.75)" : "rgba(255,255,255,0.9)"} stroke={earthFrame ? "#4ade80" : "#38bdf8"} strokeWidth={1.2} />
          <circle cx={30} cy={28} r={4} fill={earthFrame ? "#4ade80" : "#38bdf8"} />
          <text x={42} y={32.5} fontSize={12.5} fontWeight={600} fill={realDark ? "#e2e8f0" : "#1e293b"}>
            {t(earthFrame ? "Terrestrial frame" : "Geocentric frame")}
          </text>
        </g>
      )}
      {!bare && <g pointerEvents="none">{marks}</g>}
      {!bare && <g pointerEvents="none">{boxes}</g>}
      {children}
    </svg>
  );
}

/** What a dynamometer reads: the tension of its rope, or the force of its spring. */
export function readDynamometer(target: string | undefined, exp: Experiment, sim: Sim, frame: number): number {
  const e = exp.elements.find((x) => x.id === target);
  if (!e) return 0;
  if (e.kind === "rope") {
    const ri = sim.ropeIndex(e.id);
    return ri >= 0 ? sim.tension(frame, ri) : 0;
  }
  if (e.kind === "spring") {
    const byId = new Map(exp.elements.map((x) => [x.id, x] as const));
    const pos = (id: string) => sim.posAt(frame, id);
    const A = endPoint(e.a, byId, pos);
    const B = endPoint(e.b, byId, pos);
    const k = (sim.epochAt(frame).els.get(e.id) as typeof e | undefined)?.k ?? e.k;
    return A && B ? Math.abs(k * (Math.hypot(B.x - A.x, B.y - A.y) - e.l0)) : 0;
  }
  return 0;
}

/** a length in the unit that suits it: km, m, cm or mm */
/** "xI = 3 m" with the I written below the x (the index of a point), for SVG text */
function sub2(s: string): ReactNode {
  const m = /^([a-z])([A-Z]) (.*)$/.exec(s);
  if (!m) return s;
  return (
    <>
      {m[1]}
      <tspan fontSize="0.72em" dy="0.25em">
        {m[2]}
      </tspan>
      <tspan dy="-0.25em"> {m[3]}</tspan>
    </>
  );
}

export function lengthText(x: number) {
  if (x >= 1e9) {
    const e = Math.floor(Math.log10(x / 1000));
    return `${+(x / 1000 / 10 ** e).toPrecision(3)}×10${String(e).replace(/\d/g, (k) => SUP[+k])} km`;
  }
  return x >= 1000 ? `${+(x / 1000).toPrecision(3)} km` : x >= 1 ? `${+x.toPrecision(3)} m` : x >= 0.01 ? `${+(x * 100).toPrecision(3)} cm` : `${+(x * 1000).toPrecision(3)} mm`;
}

export function niceLength(x: number) {
  const p = 10 ** Math.floor(Math.log10(x));
  const m = x / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

function background(exp: Experiment, dark: boolean, hand: boolean, exam: boolean, W: number, H: number, P: (p: Vec) => Vec, s: number): ReactNode {
  if (exam || exp.display.plainBg) return <rect width={W} height={H} fill="#fff" />;
  if (hand) {
    const step = 62;
    const lines: ReactNode[] = [];
    for (let x = step / 2; x < W; x += step) lines.push(<line key={`x${x}`} x1={x} y1={0} x2={x} y2={H} />);
    for (let y = step / 2; y < H; y += step) lines.push(<line key={`y${y}`} x1={0} y1={y} x2={W} y2={y} />);
    return (
      <g>
        <rect width={W} height={H} fill={dark ? "#1c2130" : "#faf7ee"} />
        <g stroke={dark ? "#283044" : "#ece6d3"} strokeWidth={1}>
          {lines}
        </g>
      </g>
    );
  }
  switch (exp.scene) {
    case "bench":
      return <rect width={W} height={H} fill={dark ? "#1b2232" : "#e8edf1"} />;
    case "outdoors":
      return <rect width={W} height={H} fill="url(#lab-sky)" />;
    case "airtable": {
      const g: ReactNode[] = [];
      const step = 0.05 * s;
      const o = P({ x: 0, y: 0 });
      if (step > 6) {
        for (let x = ((o.x % step) + step) % step; x < W; x += step) g.push(<line key={`x${x}`} x1={x} y1={0} x2={x} y2={H} />);
        for (let y = ((o.y % step) + step) % step; y < H; y += step) g.push(<line key={`y${y}`} x1={0} y1={y} x2={W} y2={y} />);
      }
      return (
        <g>
          <rect width={W} height={H} fill={dark ? "#182231" : "#e3eaf0"} />
          <g stroke={dark ? "#223047" : "#d2dce6"}>{g}</g>
        </g>
      );
    }
    case "space": {
      if (exp.style === "flat") return spaceSky(W, H, P({ x: 0, y: 0 }));
      const stars: ReactNode[] = [];
      let a = 12345;
      for (let i = 0; i < 160; i++) {
        a = (a * 1103515245 + 12345) & 0x7fffffff;
        const x = (a % 10000) / 10000;
        a = (a * 1103515245 + 12345) & 0x7fffffff;
        const y = (a % 10000) / 10000;
        a = (a * 1103515245 + 12345) & 0x7fffffff;
        stars.push(<circle key={i} cx={x * W} cy={y * H} r={(a % 3) * 0.4 + 0.5} fill="#fff" opacity={0.25 + (a % 5) * 0.1} />);
      }
      return (
        <g>
          <rect width={W} height={H} fill={dark ? "#05070f" : "#0b1224"} />
          {stars}
        </g>
      );
    }
  }
}

/** Graph paper: a square of `look.step` metres (missing: a round size that follows the zoom), a line every tenth of it
 *  (millimetre lines, thicker every half), drawn light, medium or strong. With the axes shown (not turned) its lines pass
 *  through the origin O and the graduations are written along the axes, so positions are read on the sheet. */
function grid(
  W: number,
  H: number,
  P: (p: Vec) => Vec,
  toWorld: (x: number, y: number) => Vec,
  s: number,
  step: number,
  color: string,
  look: NonNullable<Experiment["display"]["gridLook"]>,
  axes: { o: Vec; angle: number } | null,
  ink: string,
  halo: string,
): { lines: ReactNode; numbers: ReactNode; major: number; boxes: Box[] } {
  let major = look.step && look.step > 0 ? look.step : step;
  if (!(look.step && look.step > 0)) {
    while (major * s < 60) major *= 2;
    while (major * s > 240) major /= 2;
  } else while (major * s < 6) major *= 10; // too small to draw at this zoom: every tenth line only
  const minor = major / 10;
  const o0 = axes && Math.abs(axes.angle) < 1e-9 ? axes.o : { x: 0, y: 0 };
  const a = toWorld(0, H);
  const b = toWorld(W, 0);
  const out: ReactNode[] = [];
  const drawMinor = look.minor !== false && minor * s >= 5;
  const unit = drawMinor ? minor : major;
  const i0 = Math.floor((a.x - o0.x) / unit);
  const i1 = Math.ceil((b.x - o0.x) / unit);
  const j0 = Math.floor((a.y - o0.y) / unit);
  const j1 = Math.ceil((b.y - o0.y) / unit);
  if (i1 - i0 > 1200 || j1 - j0 > 1200) return { lines: null, numbers: null, major: 0, boxes: [] };
  const strong = look.strength === "strong" ? 1.6 : look.strength === "light" ? 0.6 : 1;
  const w = (k: number) => (k === 0 ? 0.9 : k === 5 ? 0.6 : 0.3) * strong;
  for (let i = i0; i <= i1; i++) {
    const x = P({ x: o0.x + i * unit, y: 0 }).x;
    const k = drawMinor ? ((i % 10) + 10) % 10 : 0;
    out.push(<line key={`gx${i}`} x1={x} y1={0} x2={x} y2={H} strokeWidth={w(k)} />);
  }
  for (let j = j0; j <= j1; j++) {
    const y = P({ x: 0, y: o0.y + j * unit }).y;
    const k = drawMinor ? ((j % 10) + 10) % 10 : 0;
    out.push(<line key={`gy${j}`} x1={0} y1={y} x2={W} y2={y} strokeWidth={w(k)} />);
  }
  const lines = (
    <g stroke={color} opacity={look.strength === "strong" ? 0.75 : look.strength === "light" ? 0.28 : 0.45} pointerEvents="none">
      {out}
    </g>
  );
  // graduations along the axes: every square, or every 2, 5, 10… squares when they would touch
  let numbers: ReactNode = null;
  const boxes: Box[] = [];
  if (look.numbers && axes && Math.abs(axes.angle) < 1e-9) {
    const every = [1, 2, 5, 10, 20, 50, 100].find((n) => n * major * s >= 34) ?? 200;
    const o = P(o0);
    const txt = (v: number) => (+v.toPrecision(6)).toString().replace("-", "−");
    const nums: ReactNode[] = [];
    const style = { fontSize: 11, fontFamily: UI_FONT, fill: ink, paintOrder: "stroke" as const, stroke: halo, strokeWidth: 3, strokeLinejoin: "round" as const };
    for (let i = Math.ceil((a.x - o0.x) / major / every) * every; i * major <= b.x - o0.x; i += every) {
      if (i === 0) continue;
      const x = P({ x: o0.x + i * major, y: 0 }).x;
      nums.push(<line key={`tx${i}`} x1={x} y1={o.y - 4} x2={x} y2={o.y + 4} stroke={ink} strokeWidth={1} />);
      const tw = txt(i * major).length * 6.2;
      boxes.push({ x0: x - tw / 2 - 2, y0: o.y + 5, x1: x + tw / 2 + 2, y1: o.y + 19 });
      nums.push(
        <text key={`nx${i}`} x={x} y={o.y + 16} textAnchor="middle" {...style}>
          {txt(i * major)}
        </text>,
      );
    }
    for (let j = Math.ceil((a.y - o0.y) / major / every) * every; j * major <= b.y - o0.y; j += every) {
      if (j === 0) continue;
      const y = P({ x: 0, y: o0.y + j * major }).y;
      nums.push(<line key={`ty${j}`} x1={o.x - 4} y1={y} x2={o.x + 4} y2={y} stroke={ink} strokeWidth={1} />);
      boxes.push({ x0: o.x - 9 - txt(j * major).length * 6.2, y0: y - 6, x1: o.x - 5, y1: y + 7 });
      nums.push(
        <text key={`ny${j}`} x={o.x - 7} y={y + 4} textAnchor="end" {...style}>
          {txt(j * major)}
        </text>,
      );
    }
    numbers = <g pointerEvents="none">{nums}</g>;
  }
  return { lines, numbers, major, boxes };
}

/** How far from an object's centre the pointer still takes it (px): its half size and 8 px more, never under 22 px. */
export function grabRadius(b: Body, s: number) {
  return Math.max(22, (b.point ? 0 : (Math.max(b.w, b.h) * s) / 2) + 8);
}

export function boxOf(e: Element, P: (p: Vec) => Vec, s: number, posOf: (id: string) => Vec | null, endAt: (e: End) => Vec | null, byId: Map<string, Element>) {
  const fromPts = (pts: Vec[]) => {
    const xs = pts.map((q) => q.x);
    const ys = pts.map((q) => q.y);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  };
  switch (e.kind) {
    case "body": {
      const c = P(posOf(e.id) ?? { x: e.x, y: e.y });
      // (never a tiny box round a small object: it is what you aim at to drag it)
      const r = Math.max(14, e.point ? 0 : (Math.max(e.w, e.h) * s) / 2);
      return { x: c.x - r, y: c.y - r, w: 2 * r, h: 2 * r };
    }
    case "floor":
      return fromPts([P({ x: e.x, y: e.y }), P({ x: e.x + e.length, y: e.y })]);
    case "incline":
      return fromPts([P({ x: e.x, y: e.y }), P({ x: e.x + e.base, y: e.y + inclineHeight(e) })]);
    case "curve":
      return fromPts(curvePoints(e, 72).map(P));
    case "wall":
      return fromPts([P({ x: e.x, y: e.y }), P({ x: e.x + (e.thick ?? 0), y: e.y + e.height })]);
    case "tank":
      return fromPts([P({ x: e.x, y: e.y }), P({ x: e.x + e.w, y: e.y + e.h })]);
    case "pulley":
    case "planet": {
      const c = P({ x: e.x, y: e.y });
      const r = Math.max(8, e.r * s);
      return { x: c.x - r, y: c.y - r, w: 2 * r, h: 2 * r };
    }
    case "support":
    case "stopwatch": {
      const c = P({ x: e.x, y: e.y });
      return { x: c.x - 26, y: c.y - 30, w: 52, h: 60 };
    }
    case "dynamometer": {
      const c = P({ x: e.x, y: e.y });
      return { x: c.x - 14, y: c.y - 46, w: 28, h: 96 };
    }
    case "protractor": {
      const c = P({ x: e.x, y: e.y });
      return { x: c.x - 72, y: c.y - 72, w: 144, h: 74 };
    }
    case "target": {
      const a = P({ x: e.x, y: e.y });
      if (e.vertical) {
        const top = P({ x: e.x, y: e.y + e.width });
        return { x: a.x - 14, y: top.y - 4, w: 28, h: a.y - top.y + 8 };
      }
      const b = P({ x: e.x + e.width, y: e.y });
      return { x: a.x - 4, y: a.y - 18, w: b.x - a.x + 8, h: 26 };
    }
    case "ruler":
      return fromPts([P({ x: e.x, y: e.y }), P({ x: e.x + e.length * Math.cos(rad(e.angle)), y: e.y + e.length * Math.sin(rad(e.angle)) })]);
    case "rope":
    case "spring": {
      const pts = [endAt(e.a), endAt(e.b)].filter((q): q is Vec => !!q).map(P);
      if (e.kind === "rope" && e.via) {
        const pu = byId.get(e.via);
        if (pu && pu.kind === "pulley") pts.push(P({ x: pu.x, y: pu.y + pu.r }));
      }
      return pts.length ? fromPts(pts) : null;
    }
    case "force": {
      const c = posOf(e.body);
      if (!c) return null;
      const q = P(c);
      return { x: q.x - 10, y: q.y - 10, w: 20, h: 20 };
    }
  }
}
