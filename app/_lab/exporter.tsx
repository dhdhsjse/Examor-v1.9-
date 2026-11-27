"use client";

import { renderToStaticMarkup } from "react-dom/server";
import { graphPreset } from "@/app/_components/graph-studio/graphPreset";
import { CONTENT_WIDTH } from "@/app/_lib/a4";
import type { BlockPreset } from "@/app/_lib/blocks";
import { fitPaper } from "@/app/_lib/graph/grid";
import { renderGraphSvg } from "@/app/_lib/graph/svg";
import { DEFAULT_GRAPH_CONFIG, type GraphConfig } from "@/app/_lib/graph/types";
import { svgUrl, type Asset } from "@/app/_lib/library";
import { loadUserAssets, saveFile, saveUserAssets } from "@/app/_lib/storage";
import { BF, QTY_LABEL, axesFrame, pendulumAngle, qtyTitle, quantity, type Quantity, type Sim } from "./engine";
import { archimedesState, ballVolume } from "./edit";
import { SceneSvg } from "./SceneSvg";
import type { Body, Experiment, LabWindow } from "./types";

// What leaves the Lab: pictures of the scene, the chronophotography record, graphs and tables. They go to the app's library
// (the link with the exam section: the teacher inserts them from there like any other item) or to a file.
// An item made from an experiment keeps the experiment's id in its own id: saving it again replaces it (it is updated).

export type ItemKind = "setup" | "chrono" | "graph" | "table" | "motion";

const safeName = (s: string) => s.replace(/[\\/:*?"<>|]/g, " ").trim() || "experiment";

/** The scene as a standalone SVG picture, as it shows now. `chrono`: only the record (exam look, the dots, the axes and the scale). */
export function scenePicture(exp: Experiment, sim: Sim, frame: number, W: number, H: number, o: { bw: boolean; chrono?: boolean }): { svg: string; w: number; h: number } {
  let e = exp;
  if (o.chrono) {
    const any = exp.elements.some((x) => x.kind === "body" && x.show.chrono);
    e = {
      ...exp,
      look: "exam",
      elements: exp.elements.map((x) => (x.kind === "body" ? { ...x, show: { chrono: any ? !!x.show.chrono : true, trajectory: x.show.trajectory } } : x)),
    };
  }
  const svg = renderToStaticMarkup(<SceneSvg exp={e} sim={sim} frame={frame} W={Math.round(W)} H={Math.round(H)} dark={false} bw={o.bw} selected={[]} issues={[]} />);
  return { svg, w: Math.round(W), h: Math.round(H) };
}

function nice(x: number) {
  const p = 10 ** Math.floor(Math.log10(x));
  const m = x / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

/** One curve of a Lab graph: its points up to the moment shown. */
export function series(exp: Experiment, sim: Sim, frame: number, body: string, xq: Quantity, yq: Quantity, max = 900): [number, number][] {
  const bi = sim.bodyIndex(body);
  if (bi < 0) return [];
  const fr = axesFrame(exp);
  const step = Math.max(1, Math.floor(sim.n / max));
  const out: [number, number][] = [];
  for (let i = 0; i <= frame; i += step) out.push([quantity(sim, exp, fr, i, bi, xq), quantity(sim, exp, fr, i, bi, yq)]);
  // (ln a where a = 0, 1/r at r = 0: no value, the point is kept so the series stays one point per frame step)
  return out;
}

/** A Lab graph as a Graph Studio paper: millimetre grid, a real scale on each axis (1 cm ↔ a round value), the curves as measured series. */
export function graphConfig(exp: Experiment, sim: Sim, frame: number, win: LabWindow, bw: boolean): GraphConfig | null {
  const bodies = exp.elements.filter((e): e is Body => e.kind === "body");
  const ids = [win.body ?? bodies[0]?.id, win.body2].filter((x): x is string => !!x && bodies.some((b) => b.id === x));
  const xq = (win.xqty ?? "t") as Quantity;
  const yq = (win.qty ?? "v") as Quantity;
  const curves = ids.map((id) => series(exp, sim, frame, id, xq, yq, 70).filter(finite));
  const all = curves.flat();
  if (all.length < 2) return null;
  const lo = (k: 0 | 1) => Math.min(0, ...all.map((p) => p[k]));
  const hi = (k: 0 | 1) => Math.max(...all.map((p) => p[k]), lo(k) + 1e-9);
  const axis = (k: 0 | 1, cells: number) => {
    const step = nice((hi(k) - lo(k)) / cells);
    return { min: Math.floor(lo(k) / step + 1e-9) * step, max: Math.max(Math.ceil(hi(k) / step - 1e-9), 1) * step, step };
  };
  const x = axis(0, 14);
  const y = axis(1, 10);
  const colors = bw ? ["#111111", "#111111"] : ["#4f46e5", "#e04e1b"];
  const base: GraphConfig = {
    ...DEFAULT_GRAPH_CONFIG,
    xMin: +x.min.toPrecision(10),
    xMax: +x.max.toPrecision(10),
    yMin: +y.min.toPrecision(10),
    yMax: +y.max.toPrecision(10),
    xLabel: qtyTitle(xq, QTY_LABEL, ""),
    yLabel: qtyTitle(yq, QTY_LABEL, ""),
    majorGridStep: x.step,
    minorGridStep: x.step / 5,
    xMajorStep: x.step,
    yMajorStep: y.step,
    xMinorStep: x.step / 5,
    yMinorStep: y.step / 5,
    midGrid: false,
    functions: curves.map((pts, k) => ({
      id: `lab-${k}`,
      type: "data" as const,
      color: colors[k],
      strokeWidth: 2,
      params: {},
      points: pts.map(([px, py], i) => ({ id: `p${k}-${i}`, x: +px.toPrecision(6), y: +py.toPrecision(6) })),
      showPoints: false,
      lineStyle: "smooth" as const,
      ...(k === 1 ? { dash: "dashed" as const } : {}),
    })),
    annotations: [],
  };
  const paper = fitPaper(base, 1, CONTENT_WIDTH - 90);
  return paper ? { ...base, width: paper.width, height: paper.height } : base;
}

/** a number in an equation: 4 significant figures, a true minus sign */
const eqNum = (v: number) => (+v.toPrecision(4)).toString().replace("-", "−");
/** a·t² + b·t + c written as an exam writes it (the terms that are zero left out) */
function poly(a: number, b: number, c: number): string {
  const terms: [number, string][] = [
    [a, "·t²"],
    [b, "·t"],
    [c, ""],
  ];
  const tiny = (v: number) => Math.abs(v) < 1e-9 * (1 + Math.abs(a) + Math.abs(b) + Math.abs(c));
  let out = "";
  for (const [k, tail] of terms) {
    if (tiny(k)) continue;
    const neg = k < 0;
    const mag = eqNum(Math.abs(k));
    out += out ? (neg ? " − " : " + ") : neg ? "−" : "";
    out += tail && mag === "1" ? tail.slice(1) : mag + tail;
  }
  return out || "0";
}

/** The equations of x, y, vx, vy against t of one object (in the axes), with the numbers of its run; null when its
 *  acceleration does not stay the same from start to end (air resistance, a surface, a rope…) */
export function motionEquations(exp: Experiment, sim: Sim, bodyId: string): Partial<Record<Quantity, string>> | null {
  const bi = sim.bodyIndex(bodyId);
  const n = sim.n;
  if (bi < 0 || n < 3) return null;
  // a satellite on a circular orbit: x = r·cos(ω·t + φ₀), y = r·sin(ω·t + φ₀), v and r constant
  if (exp.readyMade === "satellite" || exp.readyMade === "circular-airtable") {
    const o = axesFrame(exp).origin;
    let rMin = Infinity;
    let rMax = 0;
    let vSum = 0;
    for (let i = 0; i < n; i++) {
      const rr = Math.hypot(sim.get(i, bi, BF.x) - o.x, sim.get(i, bi, BF.y) - o.y);
      rMin = Math.min(rMin, rr);
      rMax = Math.max(rMax, rr);
      vSum += Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy));
    }
    const r = (rMin + rMax) / 2;
    if (!(r > 0) || (rMax - rMin) / r > 1e-3) return null;
    const v = vSum / n;
    const x0 = sim.get(0, bi, BF.x) - o.x;
    const y0 = sim.get(0, bi, BF.y) - o.y;
    const turn = x0 * sim.get(0, bi, BF.vy) - y0 * sim.get(0, bi, BF.vx) >= 0 ? 1 : -1;
    const w = (turn * v) / r;
    const ph = Math.atan2(y0, x0);
    const arg = `${eqNum(w)}·t ${ph < 0 ? "−" : "+"} ${eqNum(Math.abs(ph))}`;
    return { x: `x = ${eqNum(r)}·cos(${arg})`, y: `y = ${eqNum(r)}·sin(${arg})`, v: `v = ${eqNum(v)}`, r: `r = ${eqNum(r)}` };
  }
  // a pendulum let go without air: the small-angle solution θ ≈ θ₀·cos(ω₀·t), ω₀ = √(g/l)
  if (exp.readyMade === "pendulum") {
    const body = exp.elements.find((e): e is Body => e.id === bodyId && e.kind === "body");
    const th0 = pendulumAngle(exp, bodyId, sim.get(0, bi, BF.x), sim.get(0, bi, BF.y));
    const rope = exp.elements.find((e) => e.kind === "rope" && (e.a.id === bodyId || e.b.id === bodyId));
    const sup = rope && rope.kind === "rope" ? exp.elements.find((e) => e.kind === "support" && (e.id === rope.a.id || e.id === rope.b.id)) : undefined;
    if (exp.air.on || !body || body.v0 > 0 || !sup || sup.kind !== "support" || exp.g <= 0) return null;
    const l = Math.hypot(sim.get(0, bi, BF.x) - sup.x, sim.get(0, bi, BF.y) - sup.y);
    return { th: `θ ≈ ${eqNum(th0)}·cos(${eqNum(Math.sqrt(exp.g / l))}·t)` };
  }
  // a block held by a horizontal spring, let go without speed and no friction: x = x₀·cos(ω₀·t), ω₀ = √(k/m)
  if (exp.readyMade === "spring-energy") {
    const spring = exp.elements.find((e) => e.kind === "spring");
    const body = exp.elements.find((e): e is Body => e.id === bodyId && e.kind === "body");
    const table = exp.elements.find((e) => e.kind === "floor" && e.bench);
    if (!spring || spring.kind !== "spring" || !body || body.v0 > 0 || (table && table.kind === "floor" && table.mu > 0)) return null;
    const x0 = quantity(sim, exp, axesFrame(exp), 0, bi, "x");
    const w = Math.sqrt(spring.k / body.mass);
    return { x: `x = ${eqNum(x0)}·cos(${eqNum(w)}·t)`, vx: `vₓ = ${eqNum(-x0 * w)}·sin(${eqNum(w)}·t)` };
  }
  // a ball let go in a liquid: m·dv/dt = m·g − ρ·V·g − k·v, so v = v_lim·(1 − e^(−t/τ)) with τ = m / k (until the bottom)
  if (exp.readyMade === "archimedes") {
    const body = exp.elements.find((e): e is Body => e.id === bodyId && e.kind === "body");
    const tank = exp.elements.find((e) => e.kind === "tank");
    const st = archimedesState(exp);
    const vl = body ? limitSpeed(exp, body) : null;
    if (!body || !tank || tank.kind !== "tank" || !st?.inLiquid || body.v0 > 0 || vl === null) return null;
    const tau = body.mass / tank.k;
    const ex = `e^(−t/${eqNum(tau)})`;
    return {
      y: `y = −${eqNum(vl)}·t + ${eqNum(vl * tau)}·(1 − ${ex})`,
      vy: `vᵧ = −${eqNum(vl)}·(1 − ${ex})`,
      v: `v = ${eqNum(vl)}·(1 − ${ex})`,
      ay: `aᵧ = −${eqNum(vl / tau)}·${ex}`,
      a: `a = ${eqNum(vl / tau)}·${ex}`,
    };
  }
  const fr = axesFrame(exp);
  const at = (i: number, q: Quantity) => quantity(sim, exp, fr, i, bi, q);
  const last = n - 2;
  const ax = at(0, "ax");
  const ay = at(0, "ay");
  for (const i of [Math.floor(last / 3), Math.floor((2 * last) / 3), last])
    if (Math.abs(at(i, "ax") - ax) > 1e-6 * (1 + Math.abs(ax)) || Math.abs(at(i, "ay") - ay) > 1e-6 * (1 + Math.abs(ay))) return null;
  const x0 = at(0, "x");
  const y0 = at(0, "y");
  const vx0 = at(0, "vx");
  const vy0 = at(0, "vy");
  const out: Partial<Record<Quantity, string>> = {
    x: `x = ${poly(ax / 2, vx0, x0)}`,
    y: `y = ${poly(ay / 2, vy0, y0)}`,
    vx: `vₓ = ${poly(0, ax, vx0)}`,
    vy: `vᵧ = ${poly(0, ay, vy0)}`,
    ax: `aₓ = ${poly(0, 0, ax)}`,
    ay: `aᵧ = ${poly(0, 0, ay)}`,
    a: `a = ${poly(0, 0, Math.hypot(ax, ay))}`,
  };
  // a motion along a vertical line that never turns back: its speed is |vᵧ|, a straight line too
  const vyEnd = at(last, "vy");
  if (Math.abs(vx0) < 1e-9 && Math.abs(ax) < 1e-9 && vy0 * vyEnd >= 0) {
    const sg = vy0 + vyEnd < 0 ? -1 : 1;
    out.v = `v = ${poly(0, sg * ay, sg * vy0)}`;
  }
  // along a horizontal line (a car on the road) the same: v = |vₓ|
  const vxEnd = at(last, "vx");
  if (Math.abs(vy0) < 1e-9 && Math.abs(ay) < 1e-9 && vx0 * vxEnd >= 0 && Math.abs(vx0) + Math.abs(vxEnd) > 0) {
    const sg = vx0 + vxEnd < 0 ? -1 : 1;
    out.v = `v = ${poly(0, sg * ax, sg * vx0)}`;
  }
  return out;
}

/** The quantities the graphs window shows at first: the falling ball y, v, a and its energy; any other motion x, y, vx, vy */
const MOTION_DEFAULTS: Record<string, Quantity[]> = {
  fall: ["y", "v", "a", "Em"],
  pendulum: ["th", "Ec", "Ep", "Em"],
  satellite: ["x", "y", "v", "r"],
  "table-pulley": ["x", "v", "a", "Ec"],
  "incline-pulley": ["x", "v", "a", "Ec"],
  archimedes: ["y", "v", "a", "Ec"],
  "uniform-road": ["x", "v", "a", "Ec"],
  braking: ["x", "v", "a", "Ec"],
  "hanging-equilibrium": ["y", "v", "a", "Ep"],
  "friction-pull": ["x", "v", "a", "Ec"],
  "collision-airtable": ["x", "vx", "a", "Ec"],
  "circular-airtable": ["x", "y", "v", "r"],
  "incline-friction": ["v", "Ec", "Ep", "Em"],
  "spring-energy": ["x", "Ec", "Ep", "Em"],
  kepler: ["x", "y", "v", "r"],
  planets: ["x", "y", "v", "r"],
  moon: ["x", "y", "v", "r"],
  gravitation: ["r", "v", "a", "x"],
  frames: ["x", "y", "v", "r"],
  ellipse: ["r", "v", "x", "y"],
  parachute: ["y", "v", "a", "Ec"],
  balloon: ["y", "v", "a", "Ec"],
  crane: ["y", "v", "a", "Ec"],
  ramp: ["x", "y", "vx", "vy"],
};
export function motionDefaults(exp: Experiment): Quantity[] {
  return MOTION_DEFAULTS[exp.readyMade ?? ""] ?? ["x", "y", "vx", "vy"];
}
/** the four quantities of a graphs window */
export function motionCols(exp: Experiment, win: LabWindow): Quantity[] {
  const def = motionDefaults(exp);
  return [0, 1, 2, 3].map((k) => ((win.cols?.[k] as Quantity | undefined) ?? def[k]));
}
/** the name of a quantity on a graph (the indices written small) */
export const QTY_NAME: Record<Quantity, string> = { t: "t", t2: "t²", lna: "ln a", f: "f", invr: "1/r", x: "x", y: "y", vx: "vₓ", vy: "vᵧ", v: "v", v2: "v²", ax: "aₓ", ay: "aᵧ", a: "a", Ec: "Ec", Ep: "Ep", Em: "Em", th: "θ", r: "r" };

/** The tangent at t = 0 to the graph of the speed v (or vᵧ): it starts at v(0) and its slope is the acceleration then
 *  (dv/dt = v⃗·a⃗ / v, or a when the object starts at rest). With v_lim (a fall in the air) it meets that line at t = τ. */
export function speedTangent(exp: Experiment, sim: Sim, bodyId: string, q: Quantity): { v0: number; slope: number; lim: number | null; tau: number | null } | null {
  if (q !== "v" && q !== "vy") return null;
  const bi = sim.bodyIndex(bodyId);
  const body = exp.elements.find((e): e is Body => e.id === bodyId && e.kind === "body");
  if (bi < 0 || !body || sim.n < 2) return null;
  const fr = axesFrame(exp);
  const at = (k: Quantity) => quantity(sim, exp, fr, 0, bi, k);
  let v0: number;
  let slope: number;
  if (q === "vy") {
    v0 = at("vy");
    slope = at("ay");
  } else {
    const vx = at("vx");
    const vy = at("vy");
    const sp = Math.hypot(vx, vy);
    v0 = sp;
    slope = sp > 1e-9 ? (vx * at("ax") + vy * at("ay")) / sp : Math.hypot(at("ax"), at("ay"));
  }
  const vl = limitSpeed(exp, body);
  // vᵧ goes to −v_lim falling, to +v_lim for a balloon lighter than the air
  const up = (exp.air.rho ?? 0) > body.density;
  const lim = vl === null ? null : q === "v" || up ? vl : -vl;
  const tau = lim !== null && Math.abs(slope) > 1e-12 ? (lim - v0) / slope : null;
  return { v0, slope, lim, tau: tau !== null && tau > 0 ? tau : null };
}

/** The limit speed of a fall in the air: m·g/k (f = k·v) or √(m·g/k) (f = k·v²); null without air.
 *  A ball sinking in a liquid: (m − ρ·V)·g / k (P, Archimedes' thrust Π = ρ·V·g and f = k·v); null if it does not sink. */
export function limitSpeed(exp: Experiment, body: Body): number | null {
  if (exp.readyMade === "archimedes") {
    const tank = exp.elements.find((e) => e.kind === "tank");
    if (!tank || tank.kind !== "tank" || tank.k <= 0 || exp.g <= 0) return null;
    const drive = (body.mass - tank.rho * ballVolume(body)) * exp.g;
    return drive > 0 ? drive / tank.k : null;
  }
  // the parachutist: the friction of the parachute once it is open (a change of the air's k during the run)
  // an object in a vacuum has no limit speed; one with its own k (two balls of different sizes) uses its own
  if (body.vacuum) return null;
  const k = exp.readyMade === "parachute" ? (exp.changes.find((c) => c.target === "exp" && c.prop === "airK")?.to ?? 0) : (body.airK ?? exp.air.k);
  if (!exp.air.on || k <= 0 || exp.g <= 0) return null;
  // with Archimedes' thrust of the air: m·g·(1 − ρ_air/ρ_s) drives it (upwards for a balloon lighter than the air)
  const drive = Math.abs(body.mass * exp.g * (1 - (exp.air.rho ?? 0) / Math.max(1e-9, body.density)));
  return exp.air.model === "linear" ? drive / k : Math.sqrt(drive / k);
}

/** The four graphs of a motion window as one picture for a sheet: x, y, vx, vy against t, each on its graph paper (as the
 *  single graph is exported), two by two, each with its name and (when shown in the window) its equation over it. */
export function motionPicture(exp: Experiment, sim: Sim, frame: number, win: LabWindow, bw: boolean): { svg: string; w: number; h: number } | null {
  const bodies = exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed);
  const body = bodies.find((b) => b.id === win.body) ?? bodies[0];
  if (!body) return null;
  const qs: [Quantity, string][] = motionCols(exp, win).map((q) => [q, qtyTitle(q, QTY_NAME)]);
  const imgs = qs.map(([q]) => {
    const cfg = graphConfig(exp, sim, frame, { ...win, body: body.id, body2: undefined, qty: q, xqty: undefined }, bw);
    if (!cfg) return null;
    // on a graph of the speed: v_lim, and the tangent at the origin up to v_lim (τ) or to the edge of the paper
    const tg = speedTangent(exp, sim, body.id, q);
    if (tg) {
      // drawn as the graph's own annotations: dashed lines, the mark of τ on the time axis with its guide up to v_lim
      const ink = (c: string) => (bw ? "#111111" : c);
      const r = (v: number) => +v.toPrecision(6);
      const notes: GraphConfig["annotations"] = [];
      if (tg.lim !== null) {
        notes.push({ id: "vlim", type: "line", x: r(cfg.xMin), y: r(tg.lim), x2: r(cfg.xMax), y2: r(tg.lim), dashed: true, color: ink("#7c3aed") });
        notes.push({ id: "vlimText", type: "text", x: r(cfg.xMin + (cfg.xMax - cfg.xMin) * 0.82), y: r(tg.lim + (cfg.yMax - cfg.yMin) * (tg.lim > 0 ? 0.05 : -0.05)), text: "v_lim", color: ink("#6d28d9") });
      }
      if (win.tangent !== false && Math.abs(tg.slope) > 1e-12) {
        const edge = tg.slope > 0 ? cfg.yMax : cfg.yMin;
        const tEnd = Math.min(cfg.xMax, tg.tau ?? Infinity, (edge - tg.v0) / tg.slope);
        notes.push({ id: "tan", type: "line", x: 0, y: r(tg.v0), x2: r(tEnd), y2: r(tg.v0 + tg.slope * tEnd), dashed: true, color: ink("#334155") });
        if (tg.tau !== null && tg.tau <= cfg.xMax) notes.push({ id: "tau", type: "axisMark", axis: "x", value: r(tg.tau), text: "τ", guides: true, guideTo: r(tg.lim!), color: "#000000" });
      }
      cfg.annotations = [...cfg.annotations, ...notes];
    }
    return renderGraphSvg(cfg);
  });
  if (imgs.some((x) => !x)) return null;
  const eqs = win.fit !== false ? motionEquations(exp, sim, body.id) : null;
  const gap = 18;
  const head = 24;
  const cw = Math.floor((CONTENT_WIDTH - gap) / 2);
  const cells = imgs.map((img) => ({ img: img!, h: Math.round((img!.height * cw) / img!.width) }));
  const rowH = [Math.max(cells[0].h, cells[1].h) + head, Math.max(cells[2].h, cells[3].h) + head];
  const W = 2 * cw + gap;
  const H = rowH[0] + rowH[1] + gap;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const parts = cells.map(({ img, h }, k) => {
    const x = (k % 2) * (cw + gap);
    const y = k < 2 ? 0 : rowH[0] + gap;
    // the graph's own picture, put in its cell at the cell's width
    const inner = img.svg.replace(/^<svg ([^>]*?)width="[^"]*" height="[^"]*"/, `<svg $1x="${x}" y="${y + head}" width="${cw}" height="${h}"`);
    const title = `<text x="${x + 4}" y="${y + 16}" font-size="14" font-style="italic" font-weight="700" fill="#111">${esc(qs[k][1])}</text>`;
    const e = eqs?.[qs[k][0]];
    const eq = e ? `<text x="${x + cw - 4}" y="${y + 16}" font-size="13" font-style="italic" text-anchor="end" fill="#111">${esc(e)}</text>` : "";
    return title + eq + inner;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Times New Roman, serif"><rect width="${W}" height="${H}" fill="#ffffff"/>${parts.join("")}</svg>`;
  return { svg, w: W, h: H };
}

export const TABLE_DEFAULT: Quantity[] = ["x", "y", "v"];

/** a value of the table: "—" where it has none (ln a when a = 0) */
const cell = (x: number, dec: number) => (Number.isFinite(x) ? x.toFixed(dec) : "—");
export const finite = (p: [number, number]) => Number.isFinite(p[0]) && Number.isFinite(p[1]);

/** The rows of the data table up to the moment shown, as text cells (first row: the titles). */
export function tableCells(exp: Experiment, sim: Sim, frame: number, win: LabWindow): string[][] {
  const bodies = exp.elements.filter((e): e is Body => e.kind === "body");
  const body = bodies.find((b) => b.id === win.body) ?? bodies[0];
  if (!body) return [];
  const bi = sim.bodyIndex(body.id);
  const cols = (win.cols?.length ? win.cols : TABLE_DEFAULT) as Quantity[];
  const fr = axesFrame(exp);
  const every = Math.max(1, Math.round(exp.display.tau / sim.dt));
  const dec = exp.display.decimals;
  const name = body.chronoName || "M";
  const rows: string[][] = [["", "t (s)", ...cols.map((c) => qtyTitle(c))]];
  for (let k = 0; k * every <= frame && k < 400; k++) {
    const i = k * every;
    rows.push([`${name}${k}`, (i * sim.dt).toFixed(dec), ...cols.map((c) => cell(quantity(sim, exp, fr, i, bi, c), dec))]);
  }
  return rows;
}

const itemId = (exp: Experiment, kind: ItemKind, extra = "") => `lab-${exp.id}-${kind}${extra}`;

/** A library item (My blocks) for a picture of the scene. */
export function pictureAsset(exp: Experiment, pic: { svg: string; w: number; h: number }, kind: "setup" | "chrono" | "motion", name: string): Asset {
  const width = Math.min(CONTENT_WIDTH, pic.w);
  return {
    id: itemId(exp, kind),
    name,
    kind: "block",
    subjects: ["Physics"],
    cycles: ["college", "lycee"],
    svg: pic.svg,
    block: { type: "image", preset: { src: svgUrl(pic.svg), ratio: pic.w / pic.h, width, height: (width * pic.h) / pic.w } },
  };
}

export function graphAsset(exp: Experiment, config: GraphConfig, win: LabWindow, name: string): Asset | null {
  const preset = graphPreset(config);
  if (!preset) return null;
  return { id: itemId(exp, "graph", `-${win.xqty ?? "t"}-${win.qty ?? "v"}`), name, kind: "block", subjects: ["Physics"], cycles: ["college", "lycee"], block: { type: "image", preset } };
}

export function tableAsset(exp: Experiment, cells: string[][], name: string): Asset {
  return { id: itemId(exp, "table"), name, kind: "block", subjects: ["Physics"], cycles: ["college", "lycee"], cells, block: { type: "table", preset: { cells, header: true } as BlockPreset } };
}

/** Puts the item in the library; one with the same id (the same experiment and kind) is replaced. False when it could not be written. */
export async function saveToLibrary(asset: Asset): Promise<"added" | "updated" | "failed"> {
  const list = await loadUserAssets().catch(() => [] as Asset[]);
  const had = list.some((a) => a.id === asset.id);
  const next = had ? list.map((a) => (a.id === asset.id ? asset : a)) : [asset, ...list];
  return (await saveUserAssets(next)) ? (had ? "updated" : "added") : "failed";
}

// ---- files ----

export const downloadSvg = (exp: Experiment, svg: string, suffix: string) => saveFile(svg, `${safeName(exp.name)} ${suffix}.svg`, { name: "SVG picture", extensions: ["svg"] });

export async function downloadPng(exp: Experiment, pic: { svg: string; w: number; h: number }, suffix: string): Promise<boolean> {
  const img = new Image();
  const loaded = new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error("picture"));
  });
  img.src = svgUrl(pic.svg);
  await loaded;
  const k = 2; // twice the size: sharp when printed
  const canvas = document.createElement("canvas");
  canvas.width = pic.w * k;
  canvas.height = pic.h * k;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
  if (!blob) return false;
  return saveFile(new Uint8Array(await blob.arrayBuffer()), `${safeName(exp.name)} ${suffix}.png`, { name: "PNG picture", extensions: ["png"] });
}

export const downloadCsv = (exp: Experiment, cells: string[][]) => saveFile("﻿" + cells.map((r) => r.map((c) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(";")).join("\r\n"), `${safeName(exp.name)}.csv`, { name: "CSV table", extensions: ["csv"] });

export const cellsAsText = (cells: string[][]) => cells.map((r) => r.join("\t")).join("\n");
