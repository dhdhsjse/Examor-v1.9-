"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { CLAMP, hasStopcock, RACK, STAND, specOf, surfaceOf } from "../catalog/glass";
import { SHELF } from "../catalog/shelf";
import {
  boxOf,
  childrenMap,
  descendants,
  isInverted,
  jawOf,
  layout,
  type Box,
  type Drop,
  type Item,
  type Override,
  type Pose,
  type Rel,
} from "../core/bench";
import { ROOM_T, volumeOf, type Content } from "../core/contents";
import { balanceReading, formatReading, QUANTITY, readSensor, sensorOnPort, PORTS } from "../core/instruments";
import { isStirred, surroundingsOf } from "../core/heat";
import { collected, holesOf, isStopper, stopperIn } from "../core/gas";
import { SOLIDS } from "../core/solids";
import { bottleLabel } from "../core/labels";
import { pourFromRecipe, recipeOf } from "../core/reagents";
import { receiverOf, underTip } from "../core/pour";
import type { LabSnapshot } from "../core/store";
import { colorOf, paperColor } from "../core/measure";
import { brimOf, holdsLiquid, innerR, levelAt } from "../core/vessel";
import { actions } from "../core/useLab";
import { settleDrops } from "../core/collide";
import { useI18n, type Lang, type T } from "../i18n";
import { drawItem, labelAnchor, loggerPort, PLUG, pressureInlet, stopperHoles, syringeInlet, terminalLocal } from "./draw";
import { solve } from "../core/circuit";
import { bulkOf } from "../core/mixing";
import { isOrganic, layersOf, organicLook } from "../core/layers";
import { vapourRoute } from "../core/evaporation";
import { spotsOf } from "../core/migration";
import { flameColour, inFlame } from "../core/flame";
import { colourTurns, drainCount, forgetColour, formationCount, fresh, keepReadings, keepTemps, lastReading, lastTemp } from "./formation";
import { ui, useUi } from "./uiState";

/** a liquid's colour (an organic liquid on its own: diiodine violet in it) */
export const liquidColor = (c: Content) => colorOf(isOrganic(c) ? organicLook(c) : c);

/** a layer's colour: diiodine violet in the organic one; a colourless organic one a little paler (clearer than water), so
 *  the pair still reads as two */
export function layerColor(c: Content, organic: boolean): string {
  const col = colorOf(organic ? organicLook(c) : c);
  if (!organic || Object.values(c.solutes).some((mol) => mol > 0)) return col;
  const v = col.match(/\d+(\.\d+)?/g)?.map(Number);
  if (!v || v.length < 3) return col;
  const [r, g, b] = v.map((x) => Math.round(x + (255 - x) * 0.55));
  return `rgb(${r}, ${g}, ${b})`;
}

const f1 = (n: number) => Math.round(n * 10) / 10;
/** the user asked for less motion (the tubes' bubbles move by SVG animation, which CSS cannot stop) */
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** gas going through a delivery tube: little pockets sliding along it, more the faster it goes */
function tubeBubbles(d: string, molPerS: number): ReactNode {
  const n = Math.max(1, Math.min(5, Math.round(2 * (Math.log10(molPerS) + 6))));
  const dur = 1.6;
  return (
    <g className="d-tubegas">
      {Array.from({ length: n }, (_, k) => (
        <ellipse key={k} rx={2.6} ry={0.95}>
          <animateMotion dur={`${dur}s`} begin={`${(-(k * dur) / n).toFixed(2)}s`} repeatCount="indefinite" rotate="auto" path={d} />
        </ellipse>
      ))}
    </g>
  );
}

const rgb = (col: string) => (col.match(/\d+(\.\d+)?/g)?.map(Number) ?? [255, 255, 255]).slice(0, 3);
const lerp = (a: number[], b: number[], t: number) => a.map((x, k) => Math.round(x + (b[k] - x) * t));

/** two layers' colours while shaken: both clouded by `e` (the emulsion's share) toward their mix, milky */
export function clouded(top: string, bottom: string, e: number): [string, string] {
  if (!(e > 0)) return [top, bottom];
  const a = rgb(top);
  const b = rgb(bottom);
  const milky = lerp(lerp(a, b, 0.5), [255, 255, 255], 0.45);
  const out = (x: number[]) => {
    const [r, g, bl] = lerp(x, milky, e);
    return `rgb(${r}, ${g}, ${bl})`;
  };
  return [out(a), out(b)];
}

// The bench's picture: the table, the components (real drawings in mm, in the look chosen), their labels, what is selected,
// and where a dragged component would land. It turns pointer moves into the store's actions: select (click, Shift/Ctrl+click,
// a box), drag and let go, move the view (the hand tool, the middle button or Space), zoom with Ctrl+wheel.

/** screen pixels per mm at 100 % */
export const BASE_SCALE = 1.1;
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 3;

export interface View {
  /** the world point (mm; y down, the table's top at 0) at the middle of the bench */
  cx: number;
  cy: number;
  zoom: number;
}

/** ("draw" and "eraser": the Draw tool, whose layer over the bench takes the pointer; the bench does nothing with it) */
export type Tool = "select" | "hand" | "connect" | "pour" | "measure" | "draw" | "eraser";

/** a component's name as its label shows it: "Beaker · 250 mL", "Stand" */
export function labelOf(kind: string, lang: Lang, t: T): string {
  if (kind === "stand") return t("label.stand");
  const s = SHELF.find((i) => i.id === kind);
  if (!s) return kind;
  // the size isolated left to right, so "25 mL" stays "25 mL" inside Arabic
  return s.meta && /mL|L$/.test(s.meta) ? `${s.name[lang]} · \u2066${s.meta}\u2069` : s.name[lang];
}

type Drag =
  | { mode: "pan"; sx: number; sy: number; view: View }
  | {
      mode: "move";
      sx: number;
      sy: number;
      roots: {
        id: string;
        x: number;
        b: number;
        dir: 1 | -1;
        slideOn?: string;
      }[];
      moved: boolean;
      clicked: string;
      additive: boolean;
    }
  | {
      mode: "box";
      sx: number;
      sy: number;
      ex: number;
      ey: number;
      additive: boolean;
    };

/** a pour going on: the source tilted over the target; `flowing` while liquid runs */
export interface PourView {
  source: string | null;
  target: string | null;
  flowing: boolean;
}

export function Scene({
  snap,
  tool,
  view,
  setView,
  size,
  space,
  pour,
  flowFrom,
  onPick,
  onConnect,
}: {
  snap: LabSnapshot;
  tool: Tool;
  view: View;
  setView: (v: View) => void;
  size: { w: number; h: number };
  space: boolean;
  /** the pour going on (the Pour tool) */
  pour?: PourView | null;
  /** a burette whose stopcock is open */
  flowFrom?: string | null;
  /** the Pour tool: a component clicked */
  onPick?: (id: string | null) => void;
  /** the Connect tool: a component clicked, and where (mm, y up) */
  onConnect?: (id: string | null, at: { x: number; b: number }) => void;
}) {
  const uiNow = useUi();
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const { t, lang } = useI18n();
  const { bench, selection } = snap;
  const realistic = bench.mixing === "realistic";
  const items = bench.items;
  // (the thermometers' readings, kept once shown: one drawn anew rises from its last)
  const thermoReadings = items
    .filter((i) => specOf(i.kind).family === "thermometer")
    .map((i) => [i.id, readSensor(items, i.id) ?? 25] as [string, number]);
  useEffect(() => keepReadings(thermoReadings));
  // (each liquid's temperature, kept once shown: whether it is cooling down)
  const liquidTemps = items.filter((i) => i.content && holdsLiquid(i.kind)).map((i) => [i.id, i.content!.T] as [string, number]);
  useEffect(() => keepTemps(liquidTemps));
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<{
    overrides: Map<string, Override>;
    land: Box | null;
  } | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [panning, setPanning] = useState(false);
  const S = BASE_SCALE * view.zoom;

  const poses = useMemo(() => layout(items, preview?.overrides), [items, preview]);
  // the circuit: what the meters read
  const circuit = useMemo(() => solve(items, bench.wires), [items, bench.wires]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const kids = useMemo(() => childrenMap(items), [items]);

  /** screen point (relative to the bench) → world mm (x, y down) */
  const world = (sx: number, sy: number) => ({
    x: view.cx + (sx - size.w / 2) / S,
    y: view.cy + (sy - size.h / 2) / S,
  });
  const local = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top };
  };

  // Ctrl+wheel zooms round the pointer; the wheel alone moves the view (Shift: sideways)
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const sx = e.clientX - r.left;
      const sy = e.clientY - r.top;
      if (e.ctrlKey || e.metaKey) {
        const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom * Math.exp(-e.deltaY * 0.0015)));
        const s1 = BASE_SCALE * z;
        const wx = view.cx + (sx - size.w / 2) / S;
        const wy = view.cy + (sy - size.h / 2) / S;
        setView({
          zoom: z,
          cx: wx - (sx - size.w / 2) / s1,
          cy: wy - (sy - size.h / 2) / s1,
        });
      } else {
        const dx = e.shiftKey ? e.deltaY : e.deltaX;
        const dy = e.shiftKey ? 0 : e.deltaY;
        setView({ ...view, cx: view.cx + dx / S, cy: view.cy + dy / S });
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [view, setView, size, S]);

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const { sx, sy } = local(e);
    if (e.button === 1 || (e.button === 0 && (tool === "hand" || space))) {
      e.preventDefault();
      drag.current = { mode: "pan", sx, sy, view };
      setPanning(true);
      svg.current!.setPointerCapture(e.pointerId);
      return;
    }
    if (e.button !== 0) return;
    const hit = (e.target as Element).closest("[data-item]")?.getAttribute("data-item") ?? null;
    if (tool === "pour") {
      onPick?.(hit);
      return;
    }
    if (tool === "connect") {
      const w = world(sx, sy);
      onConnect?.(hit, { x: w.x, b: -w.y });
      return;
    }
    const cable = (e.target as Element).closest("[data-cable]")?.getAttribute("data-cable") ?? null;
    if (cable) {
      actions.select([]);
      ui.set({ cable, tube: null });
      return;
    }
    const wireHit = (e.target as Element).closest("[data-wire]")?.getAttribute("data-wire") ?? null;
    if (wireHit !== null) {
      actions.select([]);
      ui.set({ wire: Number(wireHit), tube: null, cable: null });
      return;
    }
    if (uiNow.wire !== null) ui.set({ wire: null });
    const tube = (e.target as Element).closest("[data-tube]")?.getAttribute("data-tube") ?? null;
    if (tube) {
      actions.select([]);
      ui.set({ tube, cable: null });
      return;
    }
    if (uiNow.cable || uiNow.tube) ui.set({ cable: null, tube: null });
    const additive = e.shiftKey || e.ctrlKey || e.metaKey;
    svg.current!.setPointerCapture(e.pointerId);
    if (!hit) {
      drag.current = { mode: "box", sx, sy, ex: sx, ey: sy, additive };
      return;
    }
    if (additive) {
      actions.select([hit], "toggle");
      drag.current = null;
      return;
    }
    const sel = selection.includes(hit) ? selection : [hit];
    if (!selection.includes(hit)) actions.select([hit]);
    const roots = sel.filter((id) => !sel.some((o) => o !== id && descendants(items, o).includes(id)) && !byId.get(id)?.locked);
    drag.current = {
      mode: "move",
      sx,
      sy,
      clicked: hit,
      additive: false,
      moved: false,
      roots: roots.map((id) => {
        const p = poses.get(id)!;
        const it = byId.get(id)!;
        return {
          id,
          x: p.x,
          b: p.b,
          dir: p.dir,
          slideOn: it.rel.t === "mounted" ? it.rel.stand : undefined,
        };
      }),
    };
  };

  /** where each dragged root is now; a clamp on a rod slides along it until pulled well away */
  const dragged = (d: Extract<Drag, { mode: "move" }>, sx: number, sy: number) => {
    const dx = (sx - d.sx) / S;
    const db = -(sy - d.sy) / S;
    return d.roots.map((r) => {
      const slide = r.slideOn && Math.abs(dx) <= 90;
      return { ...r, x: slide ? r.x : r.x + dx, b: r.b + db, slide: !!slide };
    });
  };

  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (uiNow.connectFrom) {
      const p = local(e);
      setPointer(world(p.sx, p.sy));
    }
    if (!d) return;
    const { sx, sy } = local(e);
    if (d.mode === "pan") {
      setView({
        ...d.view,
        cx: d.view.cx - (sx - d.sx) / S,
        cy: d.view.cy - (sy - d.sy) / S,
      });
      return;
    }
    if (d.mode === "box") {
      d.ex = sx;
      d.ey = sy;
      const a = world(d.sx, d.sy);
      const b = world(sx, sy);
      setBox({
        x0: Math.min(a.x, b.x),
        x1: Math.max(a.x, b.x),
        y0: -Math.max(a.y, b.y),
        y1: -Math.min(a.y, b.y),
      });
      return;
    }
    if (!d.moved && Math.hypot(sx - d.sx, sy - d.sy) < 3) return;
    d.moved = true;
    if (!d.roots.length) return;
    const now = dragged(d, sx, sy);
    const overrides = new Map<string, Override>(now.map((r) => [r.id, { x: r.x, b: r.b, dir: r.dir }]));
    // where the first one would land, marked
    const first = now[0];
    let land: Box | null = null;
    if (first.slide && first.slideOn) land = rodMark(poses.get(first.slideOn), first.b);
    else {
      const ps = layout(items, overrides);
      // (by the same rule as letting go: where it crosses nothing; no mark when it would go back)
      const drops: Drop[] = now.map((r) => (r.slide && r.slideOn ? { id: r.id, x: r.x, b: r.b, slideOn: r.slideOn } : { id: r.id, x: r.x, b: r.b }));
      const settled = settleDrops(items, drops);
      const rel = settled.items.find((i) => i.id === first.id)!.rel;
      land = settled.back.includes(first.id) ? null : landingMark(rel, items, ps, byId.get(first.id)!);
    }
    setPreview({ overrides, land });
  };

  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    setPanning(false);
    if (!d) return;
    const { sx, sy } = local(e);
    if (d.mode === "box") {
      setBox(null);
      if (Math.hypot(sx - d.sx, sy - d.sy) < 4) {
        if (!d.additive) actions.select([]);
        return;
      }
      const a = world(d.sx, d.sy);
      const b = world(sx, sy);
      const area = {
        x0: Math.min(a.x, b.x),
        x1: Math.max(a.x, b.x),
        y0: -Math.max(a.y, b.y),
        y1: -Math.min(a.y, b.y),
      };
      const hits = items.filter((i) => overlaps(boxOf(i, poses.get(i.id)!), area)).map((i) => i.id);
      actions.select(hits, d.additive ? "add" : "set");
      return;
    }
    if (d.mode !== "move") return;
    setPreview(null);
    if (!d.moved) {
      if (selection.length > 1 && selection.includes(d.clicked)) actions.select([d.clicked]);
      return;
    }
    const drops: Drop[] = dragged(d, sx, sy).map((r) =>
      r.slide && r.slideOn ? { id: r.id, x: r.x, b: r.b, slideOn: r.slideOn } : { id: r.id, x: r.x, b: r.b },
    );
    actions.drop(drops);
  };

  // ---- drawing ----

  const xL = view.cx - size.w / (2 * S) - 40;
  const xR = view.cx + size.w / (2 * S) + 40;
  const heldIn = new Map<string, string>();
  for (const i of items) if (i.rel.t === "held") heldIn.set(i.rel.clamp, i.id);

  const node = (id: string): ReactNode => {
    const it = byId.get(id)!;
    const p = poses.get(id)!;
    const s = specOf(it.kind);
    const held = heldIn.get(id);
    const gripR = s.family === "clamp" && held ? (specOf(byId.get(held)!.kind).grip?.r ?? 4) : null;
    const tilted = pour?.target && pour.source === id ? tilt(id) : null;
    const mL = volumeOf(it.content);
    const recipe = s.family === "bottle" || s.family === "dropper" ? recipeOf(it.kind) : undefined;
    // a tube upside down in a water trough: full of the trough's water, the gas it collected at its closed end
    const inv = isInverted(items, it);
    // two layers (an organic liquid over water)
    const layers = !inv && mL > 0 && !p.lying && !tilted ? layersOf(it.content, realistic) : null;
    // (shaken: an emulsion settling)
    const [topColor, bottomColor] = layers
      ? clouded(layerColor(layers.top, layers.organic === "top"), layerColor(layers.bottom, layers.organic === "bottom"), it.content?.emulsion ?? 0)
      : ["", ""];
    const liqColor = layers ? topColor : mL > 0 ? liquidColor(bulkOf(it.content!)) : "";
    // (its colour turning: an indicator at the end point)
    if (!(mL > 0)) forgetColour(id);
    const turns = !inv && mL > 0 && holdsLiquid(it.kind) ? colourTurns(id, liqColor) : 0;
    const lay = drawItem(it.kind, {
      dir: p.dir,
      turned: turns > 0 && !p.lying && !tilted ? { color: liqColor, n: turns } : undefined,
      // warmed or cooled by what reacted in it (not by a heater or a bath: their own drawings say so)
      warmth: (() => {
        if (inv || !(mL > 0) || p.lying || tilted || !it.content || !holdsLiquid(it.kind)) return undefined;
        if (surroundingsOf(items, id).T !== ROOM_T) return undefined;
        const T = it.content.T;
        return T > 27 ? Math.min(1, (T - 27) / 15) : T < 23 ? -Math.min(1, (23 - T) / 8) : undefined;
      })(),
      // a warm liquid cooling down (its heat leaving it), while the clock runs
      cooling: snap.clock.playing && !!it.content && (lastTemp(id) ?? -Infinity) > it.content.T + 1e-6,
      gripR,
      onSurface: it.rel.t === "table" || it.rel.t === "on",
      liquid: inv
        ? { level: levelAt(it.kind, brimOf(it.kind)), color: TROUGH_WATER }
        : mL > 0 && !p.lying && !tilted && s.family !== "migration"
          ? { level: levelAt(it.kind, mL), color: liqColor }
          : undefined,
      under: layers
        ? {
            level: levelAt(it.kind, volumeOf(layers.bottom)),
            color: bottomColor,
            organic: layers.organic,
            cloud: it.content?.emulsion ?? 0,
          }
        : undefined,
      open: flowFrom === id,
      gasPocket: inv ? levelAt(it.kind, Math.min(brimOf(it.kind), collected(it))) : undefined,
      neckR: s.family === "stopper" && it.rel.t === "in" ? specOf(byId.get(it.rel.target)!.kind).opening?.r : undefined,
      syringeML: s.family === "syringe" ? collected(it) : undefined,
      filling: s.family === "syringe" && snap.clock.playing && (it.fizz ?? 0) > 0,
      // a warm liquid's vapour inside the glass, while the clock runs (from 40 °C; more when boiling)
      vapour: (() => {
        if (!snap.clock.playing || inv || !(mL > 0) || p.lying || tilted || !it.content || !holdsLiquid(it.kind)) return undefined;
        const amount = Math.min(1, Math.max(0, (it.content.T - 40) / 55)) + (it.refluxing || ((it.fizz ?? 0) > 0 && (it.steam ?? 0) > 0) ? 0.4 : 0);
        if (amount <= 0) return undefined;
        return { amount, closed: vapourRoute(items, id).to !== "air" };
      })(),
      paper: s.family === "strip" && it.paper !== undefined ? paperColor(it.paper) : undefined,
      meterText: s.family === "meter" ? meterText(it.kind, circuit.meters[id] ?? 0) : undefined,
      coat: s.family === "electrode" ? it.electrode?.coat : undefined,
      plume:
        it.content?.plume && mL > 0
          ? { color: colorOf({ ...it.content.plume, solids: undefined }), share: volumeOf(it.content.plume as never) / mL }
          : undefined,
      splint: s.family === "splint" ? (it.splint ?? "lit") : undefined,
      bottleLines: s.family === "bottle" ? bottleLabel(it) : undefined,
      solids:
        !inv && it.content?.solids
          ? Object.entries(it.content.solids)
              // (a trace of a precipitate, under a milligram, is not seen as grains)
              .filter(([k, g]) => SOLIDS[k]?.made !== "precipitate" || g >= 1e-3)
              .map(([k, g]) => ({
                color: SOLIDS[k]?.color ?? "#ddd",
                g,
                // (realistic mixing: a soluble solid in water dissolves bit by bit; its grains shimmer and shrink)
                dissolving: realistic && !!SOLIDS[k]?.dissolves && (it.content!.liquids.H2O ?? 0) > 0,
              }))
          : undefined,
      dissolving: (() => {
        if (inv || !(mL > 0) || p.lying || tilted || !it.content) return undefined;
        // realistic mixing: while it dissolves
        const sol = Object.keys(it.content.solids ?? {}).find((k) => SOLIDS[k]?.dissolves);
        if (realistic && sol && (it.content.liquids.H2O ?? 0) > 0) return { color: SOLIDS[sol].color };
        // instant mixing: just poured in, dissolved at once
        const fx = uiNow.dissolveFx;
        return fx && fx.id === id && fresh(fx.at) ? { color: fx.color, flash: true, key: fx.at } : undefined;
      })(),
      // a pipette just emptied: its liquid sinks from where it was (formation.ts counts the times)
      draining: (() => {
        if (s.family !== "pipetteVol" && s.family !== "pipetteGrad") return undefined;
        const dr = drainCount(id, mL);
        return dr.n > 0 && dr.from > mL && !p.lying ? { from: levelAt(it.kind, dr.from), n: dr.n } : undefined;
      })(),
      // a precipitate forming while a gas bubbles through (limewater turning milky): billows of it
      billow: (() => {
        if (!snap.clock.playing || inv || !(mL > 0) || p.lying || tilted || !((it.fizz ?? 0) > 0)) return undefined;
        const ppt = Object.entries(it.content?.solids ?? {}).find(([k, g]) => SOLIDS[k]?.made === "precipitate" && g > 0);
        const inflow = items.some((st) => st.flowing?.[id]);
        return ppt && inflow ? SOLIDS[ppt[0]].color : undefined;
      })(),
      forming: (() => {
        // a precipitate forming: its flakes fall once (formation.ts counts the times)
        // (every container is watched from the start, with or without one: the first one to form counts)
        if (!holdsLiquid(it.kind)) return undefined;
        let g = 0;
        let main = "";
        let most = 0;
        for (const [k, grams] of Object.entries(it.content?.solids ?? {})) {
          if (SOLIDS[k]?.made !== "precipitate") continue;
          g += grams;
          if (grams > most) [main, most] = [k, grams];
        }
        const n = formationCount(id, g);
        if (inv || !(g > 1e-3) || !(mL > 0) || p.lying || tilted) return undefined;
        return n > 0 ? { color: SOLIDS[main].color, n } : undefined;
      })(),
      cellL: it.cell?.L,
      temp: s.family === "thermometer" || s.family === "distill" ? (readSensor(items, id, poses) ?? 25) : undefined,
      tempFrom: s.family === "thermometer" ? lastReading(id) : undefined,
      // drops: out of a distillation set-up collecting; down a reflux condenser over a boiling liquid
      dripping:
        snap.clock.playing &&
        ((s.family === "distill" && (it.fizz ?? 0) > 0) || (s.family === "condenser" && it.rel.t === "in" && !!byId.get(it.rel.target)?.refluxing)),
      screen: s.family === "logger" ? loggerScreen(id) : undefined,
      display: s.family === "balance" ? `${balanceReading(items, id).toFixed(2)} g` : undefined,
      jarLabel: s.family === "jar" ? subscript(SOLIDS[it.kind]?.formula ?? "") : undefined,
      jarColor: s.family === "jar" ? SOLIDS[it.kind]?.color : undefined,
      device: it.device,
      // an ion-migration strip: its coloured spots, where the ions have got to
      spots: s.family === "migration" ? spotsOf(it.content, it.migration) : undefined,
      // a glass rod in a container just stirred: it sweeps round once
      stirred: s.family === "rod" && it.rel.t === "in" && uiNow.stirFx?.id === it.rel.target && fresh(uiNow.stirFx.at) ? uiNow.stirFx.at : undefined,
      // flame tests: the flame takes the colour of the sample held in it; the loop shows what it took up
      flameTint: s.family === "burner" ? (flameColour(inFlame(items, id)) ?? undefined) : undefined,
      loopTint: s.family === "loop" && it.sample?.length ? (flameColour(it.sample) ?? undefined) : undefined,
      // a tripod over a lit burner: its gauze glows
      hot:
        s.family === "tripod" &&
        items.some((b) => specOf(b.kind).family === "burner" && b.device?.on && Math.abs((poses.get(b.id)?.x ?? 1e9) - p.x) < 45),
      // (a stirrer turns when it is on, the clock running or not: it mixes in real time)
      stirBar: it.rel.t === "on" && specOf(byId.get(it.rel.target)?.kind ?? "beaker-100").family === "stirrer" && holdsLiquid(it.kind),
      stirring: isStirred(items, id) && holdsLiquid(it.kind),
      stock: recipe && !tilted ? (DROPPER_STOCK[it.kind] ?? colorOf(pourFromRecipe(recipe, 100, it.bottle?.C))) : undefined,
    });
    const tr = tilted
      ? tilted.tr
      : p.lying
        ? `translate(${p.x} ${-(p.b + s.w / 2)}) rotate(90) translate(0 ${s.h / 2})`
        : inv
          ? `translate(${p.x} ${-(p.b + s.h)}) rotate(180)`
          : `translate(${p.x} ${-p.b})`;
    return (
      <g key={id}>
        <g
          data-item={id}
          transform={tr}
          style={{
            cursor: it.locked ? "not-allowed" : tool === "select" ? "grab" : undefined,
          }}
        >
          {lay.back}
        </g>
        {(kids.get(id) ?? []).filter((k) => !isStopper(byId.get(k)!.kind)).map(node)}
        {lay.front && (
          <g
            data-item={id}
            transform={tr}
            style={{
              cursor: it.locked ? "not-allowed" : tool === "select" ? "grab" : undefined,
            }}
          >
            {lay.front}
          </g>
        )}
        {/* a stopper sits over the neck's front: it can be taken out */}
        {(kids.get(id) ?? []).filter((k) => isStopper(byId.get(k)!.kind)).map(node)}
      </g>
    );
  };
  /** a logger's screen: one line a port with a sensor on it */
  function loggerScreen(id: string): string[] {
    return PORTS.flatMap((port) => {
      const probe = sensorOnPort(bench.cables, id, port);
      const sensor = probe ? specOf(byId.get(probe)!.kind).sensor : undefined;
      if (!probe || !sensor) return [];
      return [`${port}  ${QUANTITY[sensor].symbol} = ${formatReading(sensor, readSensor(items, probe, poses))}`];
    });
  }
  /** where a sensor's cable leaves it (its plug), mm, y down */
  const plugAt = (id: string) => {
    const p = poses.get(id)!;
    const h = specOf(byId.get(id)!.kind).h;
    return p.lying ? { x: p.x + h / 2 + PLUG, y: -(p.b + specOf(byId.get(id)!.kind).w / 2) } : { x: p.x, y: -(p.b + h + PLUG) };
  };
  const portAt = (logger: string, port: number) => {
    const p = poses.get(logger)!;
    const o = loggerPort(port);
    return { x: p.x + o.dx, y: -(p.b + o.up) };
  };
  const cablePath = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    `M${a.x} ${a.y}C${a.x} ${a.y - 70} ${b.x - 70} ${b.y} ${b.x} ${b.y}`;

  /** where a terminal is, mm (y down) */
  const termAt = (id: string, term: string) => {
    const p = poses.get(id)!;
    const o = terminalLocal(byId.get(id)!.kind, term);
    return { x: p.x + o.x, y: -p.b + o.y };
  };
  /** where a stopper's tubes leave it: the tops of its holes (lying on the table: its side) */
  const tubeStarts = (id: string, laying = false): { x: number; y: number }[] => {
    const st = byId.get(id)!;
    const p = poses.get(id)!;
    const neck = st.rel.t === "in" ? specOf(byId.get(st.rel.target)!.kind).opening?.r : undefined;
    if (p.lying) return [0, 1].map(() => ({ x: p.x, y: -(p.b + 10) }));
    // (laying one from the solid stopper: from its middle, where it is bored)
    const kind = laying && !holesOf(st.kind) ? "stopper-1" : st.kind;
    return stopperHoles(kind, neck).map((dx) => ({ x: p.x + dx, y: -(p.b + specOf(st.kind).h) }));
  };
  /** a delivery tube's path: up from the stopper, across, and into what it leads to (a side inlet, under a tube over water,
   *  down into a liquid) */
  const tubePath = (a: { x: number; y: number }, target: string): string | null => {
    const t = byId.get(target);
    const tp = poses.get(target);
    if (!t || !tp) return null;
    const ts = specOf(t.kind);
    const top = (b: number) => Math.min(a.y, -b) - 25;
    let pts: { x: number; y: number }[];
    if (ts.family === "pressure" || ts.family === "syringe") {
      const o = ts.family === "pressure" ? pressureInlet(ts) : syringeInlet(ts);
      const end = { x: tp.x + o.dx, y: -(tp.b + o.up) };
      const y = top(tp.b + ts.h);
      pts = [a, { x: a.x, y }, { x: end.x - 18, y }, { x: end.x - 18, y: end.y }, end];
    } else if (isInverted(items, t) && t.rel.t === "on") {
      const tr = poses.get(t.rel.target)!;
      const trs = specOf(byId.get(t.rel.target)!.kind);
      const floor = -(tr.b + 11);
      const side = a.x < tp.x ? -1 : 1;
      const x = tp.x + side * 30;
      const y = top(Math.max(tr.b + trs.h, tp.b + ts.h * 0.5));
      pts = [a, { x: a.x, y }, { x, y }, { x, y: floor }, { x: tp.x, y: floor }, { x: tp.x, y: -(tp.b + 7) }];
    } else {
      const end = { x: tp.x + 4, y: -(tp.b + (ts.opening?.floor ?? 3) + 7) };
      const y = top(tp.b + ts.h);
      pts = [a, { x: a.x, y }, { x: end.x, y }, end];
    }
    return rounded(pts);
  };
  /** the bubbles rising in what gas bubbles through, while the clock runs */
  const bubbles = (it: Item): ReactNode[] => {
    const p = poses.get(it.id);
    const f = it.fizz ?? 0;
    if (!p || p.lying || !(f > 0)) return [];
    const s = specOf(it.kind);
    let y0: number;
    let y1: number;
    if (isInverted(items, it)) {
      y0 = p.b + 3;
      y1 = p.b + s.h - levelAt(it.kind, Math.min(brimOf(it.kind), collected(it)));
    } else {
      const v = volumeOf(it.content);
      if (v <= 0) return [];
      y0 = p.b + levelAt(it.kind, 0.0001) + 1.5;
      y1 = p.b + levelAt(it.kind, v);
    }
    if (y1 - y0 < 3) return [];
    const r = Math.max(1.5, innerR(it.kind, (y1 - y0) / 2 + levelAt(it.kind, 0.0001)) - 2.5);
    const n = Math.max(2, Math.min(14, Math.round(3 * (Math.log10(f) + 7))));
    return Array.from({ length: n }, (_, k) => {
      const dur = 0.9 + ((k * 13) % 7) / 10;
      const cx = Math.round((p.x - r + (((k * 37) % 100) / 100) * 2 * r) * 10) / 10;
      const br = 0.8 + (k % 3) * 0.45;
      const timing = { "--dur": `${dur}s`, "--delay": `${-((k * 0.37) % dur)}s` };
      return (
        <g key={`${it.id}-${k}`}>
          <circle className="d-bubble" cx={cx} cy={-y0} r={br} style={{ "--rise": `${-(y1 - y0)}px`, ...timing } as CSSProperties} />
          {/* it bursts at the surface: a little ring that spreads and fades, as the bubble gets there */}
          <ellipse className="d-pop" cx={cx} cy={-y1} rx={br + 0.4} ry={(br + 0.4) * 0.4} style={timing as CSSProperties} />
        </g>
      );
    });
  };

  /** wisps rising from the mouth of an open container, while the clock runs: the vapour of a liquid losing itself to the air
   *  (seen only from a warm liquid, from 40 °C; more the hotter, the most when it boils), and the gas a reaction gives off
   *  escaping into the air (more the faster; dichlorine yellow-green) */
  const steamWisps = (it: Item): ReactNode[] => {
    const p = poses.get(it.id);
    if (!p || p.lying || !it.content) return [];
    const T = it.content.T;
    // (stoppered, its vapour goes out through the delivery tube: none at the mouth)
    const vapour = (it.steam ?? 0) > 0 && !stopperIn(items, it.id) ? Math.min(1, Math.max(0, (T - 40) / 55)) + ((it.fizz ?? 0) > 0 ? 0.4 : 0) : 0;
    const gas = (it.escaping ?? 0) > 0 ? Math.min(1.4, Math.max(0.15, (Math.log10(it.escaping!) + 6) / 3)) : 0;
    const hot = Math.min(1.4, vapour + gas);
    if (hot <= 0) return [];
    const s = specOf(it.kind);
    const r = Math.max(3, (s.opening?.r ?? s.w / 4) - 1);
    const st = stopperIn(items, it.id);
    const top = -(p.b + s.h + (st ? specOf(st.kind).h - 12 : 0) + 2);
    const n = Math.max(1, Math.min(6, Math.round(1 + hot * 4)));
    // (a coloured gas coming off shows its colour, steam or not)
    const tint = gas > 0.15 && it.escapingGas === "Cl2" ? " d-steam-cl2" : gas > 0.15 && it.escapingGas === "NO2" ? " d-steam-no2" : "";
    return Array.from({ length: n }, (_, k) => {
      const x = p.x - r * 0.7 + (((k * 41) % 100) / 100) * 1.4 * r;
      const dur = 2.2 + ((k * 7) % 5) / 4;
      const rise = 26 + hot * 22;
      const sway = k % 2 ? 4 : -4;
      return (
        <path
          key={`${it.id}-s${k}`}
          className={`d-steam${tint}`}
          d={`M${f1(x)} ${f1(top)}c${sway} -6 ${-sway} -12 0 -18`}
          style={{ "--rise": `${-rise}px`, "--dur": `${dur}s`, "--delay": `${-((k * 0.61) % dur)}s`, "--peak": 0.25 + hot * 0.35 } as CSSProperties}
        />
      );
    });
  };

  /** the source of a pour, tilted over the target: its mouth just above the target's opening, its bottom up */
  function tilt(id: string): { tr: string; mouth: { x: number; y: number } } | null {
    if (!pour?.target) return null;
    const tp = poses.get(pour.target);
    const target = byId.get(pour.target);
    if (!tp || !target) return null;
    const ts = specOf(target.kind);
    const h = specOf(byId.get(id)!.kind).h;
    const mouth = {
      x: tp.x - Math.min(ts.opening?.r ?? ts.w / 2, 20) * 0.4,
      y: -(tp.b + ts.h + 10),
    };
    return {
      tr: `translate(${mouth.x} ${mouth.y}) rotate(115) translate(0 ${h})`,
      mouth,
    };
  }
  /** a stream of liquid: from the source's mouth (or a burette's tip) down to the surface it falls on */
  /** where what falls from x0 lands: on the liquid's surface in what receives it (its middle when it is off to the side), or
   *  the bench */
  const landing = (x0: number, into: string | null) => {
    const r = into ? byId.get(into) : null;
    const rp = into ? poses.get(into) : null;
    if (!r || !rp) return { x1: x0, y1: 0 };
    return { x1: Math.abs(rp.x - x0) < 30 ? x0 : rp.x, y1: -(rp.b + Math.max(levelAt(r.kind, volumeOf(r.content)), 2)) };
  };
  /** drops falling from a tip to where they land, each making a ring there: one (a "1 drop"; `key` replays it), or one after
   *  another (held open at the slow rate) */
  const drips = (x0: number, y0: number, color: string, into: string | null, loop: boolean, key: string): ReactNode => {
    const { y1 } = landing(x0, into);
    const fall = y1 - y0 - 1.6;
    if (fall < 2) return null;
    return (
      <g key={key}>
        {(loop ? [0, 0.5] : [0]).map((k) => (
          <g key={k} style={{ "--delay": `${-k}s` } as CSSProperties}>
            <circle
              className={loop ? "d-bdrop d-loop" : "d-bdrop"}
              cx={f1(x0)}
              cy={f1(y0 + 1.6)}
              r={1.6}
              style={{ "--liq": color, "--fall": `${f1(fall)}px` } as CSSProperties}
            />
            <ellipse className={loop ? "d-dropring d-loop" : "d-dropring"} cx={f1(x0)} cy={f1(y1)} rx={2.4} ry={0.8} />
          </g>
        ))}
      </g>
    );
  };
  const stream = (x0: number, y0: number, color: string, into: string | null, width: number): ReactNode => {
    const { x1, y1 } = landing(x0, into);
    const d = `M${x0} ${y0}C${x0 + 3} ${(y0 + y1) / 2} ${x1} ${(y0 + y1) / 2} ${x1} ${y1}`;
    // (it runs: lighter streaks moving down it; where it lands, rings spreading and a couple of droplets jumping)
    return (
      <g>
        <path className="d-stream" style={{ "--liq": color, strokeWidth: width } as CSSProperties} d={d} />
        <path className="d-stream-flow" style={{ strokeWidth: width * 0.45, "--dur": `${width > 2 ? 0.3 : 0.45}s` } as CSSProperties} d={d} />
        <g transform={`translate(${f1(x1)} ${f1(y1)})`}>
          {[0, 1].map((k) => (
            <ellipse
              key={k}
              className="d-ripple"
              cx={0}
              cy={0}
              rx={width + 1.5}
              ry={(width + 1.5) * 0.3}
              style={{ "--delay": `${-k * 0.35}s` } as CSSProperties}
            />
          ))}
          {[-1, 1].map((k) => (
            <circle
              key={`s${k}`}
              className="d-splash"
              cx={0}
              cy={-0.5}
              r={Math.max(0.5, width * 0.3)}
              style={{ "--liq": color, "--sx": `${k * (2 + width)}px`, "--delay": `${k > 0 ? -0.25 : 0}s` } as CSSProperties}
            />
          ))}
        </g>
      </g>
    );
  };
  const pourStream = (() => {
    if (!pour?.flowing || !pour.target || !pour.source) return null;
    const t = tilt(pour.source);
    const src = byId.get(pour.source);
    if (!t || !src) return null;
    const recipe = recipeOf(src.kind);
    const L = src.content ? layersOf(src.content, realistic) : null;
    // (two layers: the upper one is poured first)
    const color = recipe
      ? colorOf(pourFromRecipe(recipe, 100, src.bottle?.C))
      : L
        ? clouded(layerColor(L.top, L.organic === "top"), layerColor(L.bottom, L.organic === "bottom"), src.content!.emulsion ?? 0)[0]
        : src.content
          ? liquidColor(src.content)
          : "#cfe6f8";
    return stream(t.mouth.x, t.mouth.y, color, receiverOf(items, pour.target), 2.4);
  })();
  const buretteStream = (() => {
    const b = flowFrom ? byId.get(flowFrom) : null;
    const bp = b ? poses.get(b.id) : null;
    if (!b || !bp || !b.content) return null;
    const under = underTip(items, b.id);
    // (a separating funnel: its lower layer comes out)
    const L = specOf(b.kind).family === "sepFunnel" ? layersOf(b.content, realistic) : null;
    const color = L
      ? clouded(layerColor(L.top, L.organic === "top"), layerColor(L.bottom, L.organic === "bottom"), b.content.emulsion ?? 0)[1]
      : liquidColor(b.content);
    // (held open slowly: it drips)
    if (uiNow.flowSlow) return drips(bp.x, -bp.b, color, under ? receiverOf(items, under) : null, true, `${b.id}-slow`);
    return stream(bp.x, -bp.b, color, under ? receiverOf(items, under) : null, L || specOf(b.kind).family === "sepFunnel" ? 1.6 : 1.2);
  })();
  // a drop let out ("1 drop", or the last one as the stopcock closes): it forms at the tip and falls, once
  const singleDrops = items
    .filter((i) => hasStopcock(i.kind))
    .map((b) => {
      const n = drainCount(b.id, volumeOf(b.content)).n;
      const bp = poses.get(b.id);
      if (!n || !bp || bp.lying || flowFrom === b.id || !b.content) return null;
      const under = underTip(items, b.id);
      return drips(bp.x, -bp.b, liquidColor(b.content), under ? receiverOf(items, under) : null, false, `${b.id}-${n}`);
    });

  // what lies on the table lies in front of what stands there: drawn last
  const roots = items
    .filter((i) => {
      const r = i.rel;
      const parent =
        r.t === "on" || r.t === "in" ? r.target : r.t === "mounted" ? r.stand : r.t === "held" ? r.clamp : r.t === "slot" ? r.rack : null;
      return !parent || !byId.has(parent);
    })
    .sort((a, b) => Number(a.rel.t === "lying") - Number(b.rel.t === "lying"));
  const labels = bench.labels
    ? placeLabels(
        items.map((i) => ({
          item: i,
          pose: poses.get(i.id)!,
          text: labelOf(i.kind, lang, t),
        })),
        1 / S,
      )
    : [];

  const cursor = panning ? "grabbing" : tool === "hand" || space ? "grab" : "default";

  return (
    <svg
      ref={svg}
      className="scene absolute inset-0 h-full w-full touch-none"
      style={{ cursor }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      data-testid="scene"
      role="img"
      aria-label={t("app.chemistry")}
    >
      <defs>
        <filter id="chem-sticker" x="-10%" y="-10%" width="120%" height="120%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="3" result="d" />
          <feFlood style={{ floodColor: "var(--d-outline)" }} result="w0" />
          <feComposite in="w0" in2="d" operator="in" result="w" />
          <feGaussianBlur in="d" stdDeviation="2.5" result="b" />
          <feOffset in="b" dx="0" dy="2" result="bo" />
          <feFlood style={{ floodColor: "var(--d-shadow)" }} result="sc" />
          <feComposite in="sc" in2="bo" operator="in" result="s" />
          <feMerge>
            <feMergeNode in="s" />
            <feMergeNode in="w" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="chem-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g transform={`translate(${size.w / 2} ${size.h / 2}) scale(${S}) translate(${-view.cx} ${-view.cy})`}>
        <g className="drawing">
          <rect className="d-table" x={xL} y={0} width={xR - xL} height={16} rx={3} />
          {bench.spills.map((sp, k) => {
            const r = Math.sqrt(sp.mL);
            return (
              <ellipse
                key={k}
                className="d-puddle"
                style={{ "--liq": sp.color } as CSSProperties}
                cx={sp.x}
                cy={-0.6}
                rx={10 + 7 * r}
                ry={Math.min(5, 1.6 + 0.5 * r)}
                data-testid="spill"
              />
            );
          })}
          {roots.map((r) => {
            // a stopper that just popped out: it flies from its container's mouth to where it lies (once)
            const pf = r.popFrom && fresh(r.popFrom.at) ? r.popFrom : null;
            const lp = pf ? poses.get(r.id) : null;
            return (
              <g key={r.id} className="stk">
                {pf && lp ? (
                  <g className="d-popfly" style={{ "--fx": `${f1(pf.x - lp.x)}px`, "--fy": `${f1(-(pf.b - lp.b))}px` } as CSSProperties}>
                    {node(r.id)}
                  </g>
                ) : (
                  node(r.id)
                )}
              </g>
            );
          })}
          {/* the gas bursting out of the mouth it popped from */}
          {items
            .filter((i) => i.popFrom && fresh(i.popFrom.at))
            .map((i) => (
              <g key={`puff-${i.id}-${i.popFrom!.at}`} transform={`translate(${f1(i.popFrom!.x)} ${f1(-i.popFrom!.b)})`}>
                {[-60, -30, 0, 30, 60].map((a) => (
                  <path key={a} className="d-popburst" d="M0 -4V-12" transform={`rotate(${a})`} />
                ))}
                <circle className="d-poppuff" cx={0} cy={-6} r={6} />
              </g>
            ))}
          {snap.clock.playing && <g>{items.flatMap(bubbles)}</g>}
          {snap.clock.playing && <g data-testid="steam">{items.flatMap(steamWisps)}</g>}
          {/* a hot plate or a heating mantle that is on: heat shimmering up at its two ends (out of the components' outline) */}
          <g>
            {items
              .filter((i) => ["hotPlate", "mantle"].includes(specOf(i.kind).family) && i.device?.on)
              .flatMap((i) => {
                const hp = poses.get(i.id);
                if (!hp) return [];
                const heat = Math.min(1, Math.max(0, ((i.device?.T ?? 60) - 25) / 250));
                const top = -(hp.b + specOf(i.kind).h + 2);
                // (the hot plate: at its plate's ends; the heating mantle: at its bowl's rim)
                const xs = specOf(i.kind).family === "mantle" ? [-66, -58, 58, 66] : [-66, -56, 56, 66];
                return xs.map((x, k) => (
                  <path
                    key={`${i.id}-${x}`}
                    className="d-shimmer"
                    d={`M${f1(hp.x + x)} ${f1(top)}c2 -3 -2 -6 0 -9`}
                    style={
                      {
                        "--dur": `${(1.4 + k * 0.2).toFixed(1)}s`,
                        "--delay": `${(-k * 0.37).toFixed(2)}s`,
                        "--peak": (0.25 + heat * 0.45).toFixed(2),
                      } as CSSProperties
                    }
                  />
                ));
              })}
          </g>
          {items
            .filter((st) => st.tubes?.length && isStopper(st.kind))
            .flatMap((st) => {
              const starts = tubeStarts(st.id);
              // (a stopper with no hole has no tube to draw)
              if (!starts.length) return [];
              return st.tubes!.map((to, k) => {
                const d = tubePath(starts[Math.min(k, starts.length - 1)], to);
                if (!d) return null;
                const key = `${st.id}|${to}`;
                return (
                  <g key={key}>
                    {uiNow.tube === key && <path className="d-pipe-sel" d={d} />}
                    <path className="d-pipe" d={d} />
                    <path className="d-pipe-in" d={d} />
                    {snap.clock.playing && (st.flowing?.[to] ?? 0) > 0 && !reducedMotion() && tubeBubbles(d, st.flowing![to])}
                    <path className="d-pipe-hit" d={d} data-tube={key} />
                  </g>
                );
              });
            })}
          {bench.wires.map((w, k) => {
            if (!byId.has(w.a.id) || !byId.has(w.b.id)) return null;
            const a = termAt(w.a.id, w.a.term);
            const b = termAt(w.b.id, w.b.term);
            const d = `M${a.x} ${a.y}C${a.x} ${a.y - 60} ${b.x} ${b.y - 60} ${b.x} ${b.y}`;
            const red = w.a.term === "+" || w.b.term === "+";
            return (
              <g key={`w${k}`}>
                {uiNow.wire === k && <path className="d-cable-sel" d={d} />}
                <path className={red ? "d-wire-red" : "d-wire-black"} d={d} />
                <path className="d-cable-hit" d={d} data-wire={k} />
              </g>
            );
          })}
          {bench.cables.map((c) => {
            if (!byId.has(c.probe) || !byId.has(c.logger)) return null;
            const d = cablePath(plugAt(c.probe), portAt(c.logger, c.port));
            return (
              <g key={c.probe}>
                {uiNow.cable === c.probe && <path className="d-cable-sel" d={d} />}
                <path className="d-cable" d={d} />
                <path className="d-cable-hit" d={d} data-cable={c.probe} />
              </g>
            );
          })}
          {labels.map((l) => (
            <Label key={l.id} g={l} />
          ))}
        </g>
        {uiNow.connectFrom?.includes("#") && pointer && byId.has(uiNow.connectFrom.split("#")[0]) && (
          <path className="d-cable-temp" d={cablePath(termAt(...(uiNow.connectFrom.split("#") as [string, string])), pointer)} />
        )}
        {uiNow.connectFrom &&
          pointer &&
          byId.has(uiNow.connectFrom) &&
          (isStopper(byId.get(uiNow.connectFrom)!.kind) ? (
            <path className="d-pipe-temp" d={cablePath(tubeStarts(uiNow.connectFrom, true)[0], pointer)} />
          ) : (
            <path className="d-cable-temp" d={cablePath(plugAt(uiNow.connectFrom), pointer)} />
          ))}
        {pourStream}
        {buretteStream}
        {singleDrops}
        {pour?.source &&
          !pour.target &&
          byId.get(pour.source) &&
          (() => {
            const b = boxOf(byId.get(pour.source!)!, poses.get(pour.source!)!);
            return <rect className="landing" x={b.x0 - 6} y={-b.y1 - 6} width={b.x1 - b.x0 + 12} height={b.y1 - b.y0 + 12} rx={8} />;
          })()}
        {preview?.land && (
          <rect
            className="landing"
            x={preview.land.x0}
            y={-preview.land.y1}
            width={preview.land.x1 - preview.land.x0}
            height={preview.land.y1 - preview.land.y0}
            rx={4}
          />
        )}
        {selection.map((id) => {
          const it = byId.get(id);
          if (!it) return null;
          const b = boxOf(it, poses.get(id)!);
          return (
            <g key={`sel${id}`} pointerEvents="none">
              <rect className="sel" x={b.x0 - 5} y={-b.y1 - 5} width={b.x1 - b.x0 + 10} height={b.y1 - b.y0 + 10} rx={6} />
              {it.locked && (
                <g transform={`translate(${b.x1 + 5} ${-b.y1 - 5}) scale(${1 / S})`}>
                  <circle className="lock" r={9} />
                  <rect x={-4} y={-1.5} width={8} height={6} rx={1.2} fill="white" />
                  <path d="M-2.5 -1.5v-1.8a2.5 2.5 0 0 1 5 0v1.8" fill="none" stroke="white" strokeWidth={1.4} />
                </g>
              )}
            </g>
          );
        })}
        {box && <rect className="marquee" x={box.x0} y={-box.y1} width={box.x1 - box.x0} height={box.y1 - box.y0} />}
      </g>
    </svg>
  );
}

interface LabelGeom {
  id: string;
  text: string;
  /** where the leader starts (on the component) and where the text sits, mm (y down) */
  ax: number;
  ay: number;
  lx: number;
  ly: number;
  /** the text ends at lx (a clamp reaching right: its label is on the rod's side) */
  end: boolean;
  /** mm per screen pixel (labels keep their size on screen) */
  k: number;
}

/** Each label beside its component (a clamp's: above its boss on the rod's side; something lying: above it), the same size
 *  on screen at any zoom; a label that would sit on another one, or on another component's drawing, goes up until it is
 *  free, its leader line following. */
function placeLabels(list: { item: Item; pose: Pose; text: string }[], px: number): LabelGeom[] {
  const k = Math.max(px, 0.35); // never smaller than at ~260 %
  const font = 12 * k;
  const placed: Box[] = [];
  // the drawings a label keeps off (not its own, nor what it stands on or hangs from; stands and clamps are mostly air)
  const byId = new Map(list.map((l) => [l.item.id, l]));
  const parentOf = (i: Item) => {
    const r = i.rel;
    return r.t === "on" || r.t === "in" ? r.target : r.t === "mounted" ? r.stand : r.t === "held" ? r.clamp : r.t === "slot" ? r.rack : null;
  };
  const drawings = list
    .filter((l) => !["stand", "clamp"].includes(specOf(l.item.kind).family))
    .map((l) => {
      const b = boxOf(l.item, l.pose);
      return { id: l.item.id, box: { x0: b.x0, x1: b.x1, y0: -b.y1, y1: -b.y0 } };
    });
  const lineOf = (i: Item) => {
    const ids = new Set([i.id]);
    for (let p = parentOf(i); p && !ids.has(p); p = byId.get(p) ? parentOf(byId.get(p)!.item) : null) ids.add(p);
    return ids;
  };
  const out: LabelGeom[] = [];
  const order = [...list].sort((a, b) => a.pose.x - b.pose.x);
  for (const { item, pose, text } of order) {
    const s = specOf(item.kind);
    const a = labelAnchor(item.kind);
    let ax: number, ay: number, lx: number, ly: number;
    if (pose.lying) {
      ax = pose.x;
      ay = -(pose.b + s.w);
      lx = ax + 14 * k;
      ly = ay - 20 * k;
    } else if (s.family === "clamp") {
      ax = pose.x;
      ay = -(pose.b + a.up);
      lx = ax - pose.dir * 16 * k;
      ly = ay - 22 * k;
    } else {
      ax = pose.x + a.dx;
      ay = -(pose.b + a.up);
      lx = ax + 18 * k;
      ly = ay - 14 * k;
    }
    const end = s.family === "clamp" && pose.dir === 1;
    const w = text.length * font * 0.56 + 6 * k;
    const h = font * 1.3;
    const rect = (y: number): Box =>
      end ? { x0: lx - w, x1: lx, y0: y - h * 0.8, y1: y + h * 0.4 } : { x0: lx, x1: lx + w, y0: y - h * 0.8, y1: y + h * 0.4 };
    const mine = lineOf(item);
    const keepOff = drawings.filter((d) => !mine.has(d.id)).map((d) => d.box);
    const taken = (r: Box) => placed.some((p) => overlaps(p, r)) || keepOff.some((b) => overlaps(b, r));
    for (let tries = 0; tries < 20 && taken(rect(ly)); tries++) ly -= h * 0.9;
    placed.push(rect(ly));
    out.push({ id: item.id, text, ax, ay, lx, ly, end, k });
  }
  return out;
}

function Label({ g }: { g: LabelGeom }) {
  const { ax, ay, lx, ly, end, k } = g;
  return (
    <g pointerEvents="none">
      <path className="d-leader" d={`M${ax} ${ay}L${lx} ${ly}`} style={{ strokeWidth: k }} />
      <circle className="d-dot" cx={ax} cy={ay} r={1.8 * k} />
      <text
        className="d-label"
        x={lx + (end ? -3 : 3) * k}
        y={ly + 4 * k}
        textAnchor={end ? "end" : "start"}
        style={{
          direction: "ltr",
          unicodeBidi: "plaintext",
          ["--lk" as string]: k,
        }}
      >
        {g.text}
      </text>
    </g>
  );
}

const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** the place marked while dragging: the stand's base, the clamp's jaws, the rack's slot, the opening, the rod */
function landingMark(rel: Rel, items: readonly Item[], poses: Map<string, Pose>, self: Item): Box | null {
  const P = (id: string) => poses.get(id)!;
  switch (rel.t) {
    case "on": {
      const p = P(rel.target);
      const f = surfaceOf(items.find((i) => i.id === rel.target)!.kind, p.dir);
      if (!f) return null;
      return {
        x0: p.x + f.from,
        x1: p.x + f.to,
        y0: p.b + f.h - 6,
        y1: p.b + f.h,
      };
    }
    case "held": {
      const j = jawOf(P(rel.clamp));
      return { x0: j.x - 16, x1: j.x + 16, y0: j.b - 14, y1: j.b + 14 };
    }
    case "slot": {
      const k = P(rel.rack);
      const x = k.x + RACK.slotXs[rel.slot];
      const h = specOf(items.find((i) => i.id === rel.rack)!.kind).h;
      return {
        x0: x - RACK.slotR,
        x1: x + RACK.slotR,
        y0: k.b + h - 12,
        y1: k.b + h + 2,
      };
    }
    case "in": {
      const c = P(rel.target);
      const ts = specOf(items.find((i) => i.id === rel.target)!.kind);
      const r = Math.max(ts.opening?.r ?? 6, specOf(self.kind).insert?.r ?? 3) + 4;
      return {
        x0: c.x - r,
        x1: c.x + r,
        y0: c.b + ts.h - 6,
        y1: c.b + ts.h + 6,
      };
    }
    case "mounted":
      return rodMark(P(rel.stand), P(rel.stand).b + rel.h);
    default:
      return null;
  }
}

function rodMark(stand: Pose | undefined, h: number): Box | null {
  if (!stand) return null;
  const y = Math.min(stand.b + STAND.clampMax, Math.max(stand.b + STAND.clampMin, h));
  return {
    x0: stand.x - CLAMP.bossW / 2 - 2,
    x1: stand.x + CLAMP.bossW / 2 + 2,
    y0: y - CLAMP.bossH / 2 - 2,
    y1: y + CLAMP.bossH / 2 + 2,
  };
}

const SUB: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
};
/** "CuSO4·5H2O" → CuSO₄·5H₂O (digits after a letter or a bracket are subscripts) */
export const subscript = (f: string) => f.replace(/([A-Za-z)])(\d+)/g, (_, a: string, d: string) => a + d.replace(/\d/g, (x) => SUB[x]));

/** what an indicator's stock looks like in its bottle (in alcohol, at its own pH: not what a drop shows in a titration) */
export const DROPPER_STOCK: Readonly<Record<string, string>> = {
  phenolphthalein: "rgb(236 240 245)",
  bbt: "rgb(70 128 84)",
  "methyl-orange": "rgb(226 118 38)",
  starch: "rgb(236 234 224)",
};

/** the water of a water trough (and of the tubes upside down in it) */
export const TROUGH_WATER = "rgb(207 230 248)";

/** a line through points, its corners rounded */
function rounded(pts: { x: number; y: number }[]): string {
  const r1 = (v: number) => Math.round(v * 10) / 10;
  let d = `M${r1(pts[0].x)} ${r1(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const ab = Math.hypot(b.x - a.x, b.y - a.y);
    const bc = Math.hypot(c.x - b.x, c.y - b.y);
    const r = Math.min(8, ab / 2, bc / 2);
    if (r < 0.01) {
      d += `L${r1(b.x)} ${r1(b.y)}`;
      continue;
    }
    const p1 = { x: b.x + ((a.x - b.x) / ab) * r, y: b.y + ((a.y - b.y) / ab) * r };
    const p2 = { x: b.x + ((c.x - b.x) / bc) * r, y: b.y + ((c.y - b.y) / bc) * r };
    d += `L${r1(p1.x)} ${r1(p1.y)}Q${r1(b.x)} ${r1(b.y)} ${r1(p2.x)} ${r1(p2.y)}`;
  }
  const z = pts[pts.length - 1];
  return `${d}L${r1(z.x)} ${r1(z.y)}`;
}

/** a meter's display: volts to the hundredth; amperes in mA under 1 A */
export function meterText(kind: string, v: number): string {
  if (kind === "voltmeter") return `${v.toFixed(2)} V`;
  return Math.abs(v) < 1 ? `${(v * 1000).toFixed(1)} mA` : `${v.toFixed(3)} A`;
}
