"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { InkView } from "@/app/_lib/ink/marks";
import { Arrow, isHand } from "./draw";
import { ATTACH, handlesOf, withGroups, type ConnectState } from "./edit";
import { jointsOf, withGroupsNotTracks } from "./links";
import { BF, axesOf, type Sim } from "./engine";
import { endPoint, rad } from "./geom";
import { useLab } from "./i18n";
import { SceneSvg, boxOf, vectorScales, vectorStyle, viewMath, type Scales } from "./SceneSvg";
import { SCENES, minZoom } from "./scenes";
import type { Body, End, Experiment, Vec } from "./types";

// The live scene: the picture (SceneSvg) plus everything the pointer does on it. Selecting (click, Shift+click, Shift+drag for a
// frame), moving, resizing with handles, setting the initial velocity and the forces by dragging arrows, placing the axes,
// connecting ropes and springs, panning (drag the background) and zooming (wheel).

interface Props {
  exp: Experiment;
  sim: Sim;
  frame: number;
  running: boolean;
  dark: boolean;
  /** pixels covered on the right by a box over the scene (the scale bar and the legend move to its left) */
  coverRight?: number;
  selected: string[];
  issues: { id: string; msg: string }[];
  connect: ConnectState | null;
  onSelect: (ids: string[]) => void;
  onMoveBy: (ids: string[], delta: Vec, done: boolean) => void;
  onHandle: (id: string, key: string, p: Vec, mPerN: number, done: boolean) => void;
  onView: (view: Experiment["view"]) => void;
  onDropTool: (tool: string, p: Vec) => void;
  onConnectClick: (p: Vec, id: string | null) => void;
  onV0: (id: string, v0: number, angle: number, done: boolean) => void;
  onMenu: (ids: string[], x: number, y: number, world: Vec) => void;
  onSize: (w: number, h: number) => void;
  /** the drawings over the scene (the Draw tool), given how the scene's metres land on the screen */
  ink?: (view: InkView) => ReactNode;
}

type Drag =
  | { mode: "pan"; sx: number; sy: number; cx: number; cy: number }
  | { mode: "move"; ids: string[]; start: Vec; moved: boolean }
  | { mode: "handle"; id: string; key: string; mPerN: number }
  | { mode: "v0"; id: string; px: number } // px: the velocity scale, held for the whole drag
  | { mode: "frame"; a: Vec; b: Vec };

export default function Scene(p: Props) {
  const { exp, sim, frame } = p;
  const { t } = useLab();
  const host = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const coords = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState({ w: 900, h: 600 });
  const [cursor, setCursor] = useState<Vec | null>(null);
  // an element being dragged: the closed-hand cursor everywhere until it is let go
  const [dragging, setDragging] = useState(false);
  const [frameBox, setFrameBox] = useState<{ a: Vec; b: Vec } | null>(null);
  const drag = useRef<Drag | null>(null);
  const onSize = p.onSize;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const measure = () => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
      onSize(el.clientWidth, el.clientHeight);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [onSize]);

  const W = size.w;
  const H = size.h;
  const { s, P, toWorld } = viewMath(exp, W, H);
  const frameIdx = Math.max(0, Math.min(frame, sim.n - 1));
  const live = useMemo(() => vectorScales(exp, sim, frameIdx), [exp, sim, frameIdx]);
  // while v⃗₀ is drawn by its tip the scales stay those of the start of the drag (else the arrow would run from the pointer)
  const [held, setHeld] = useState<Scales | null>(null);
  const scales = held ?? live;
  const byId = useMemo(() => new Map(exp.elements.map((e) => [e.id, e] as const)), [exp.elements]);
  const hand = isHand({ look: exp.look, style: exp.style, dark: false, P, s, scene: exp.scene });
  const posOf = (id: string): Vec | null => {
    const bi = sim.bodyIndex(id);
    return bi >= 0 ? { x: sim.get(frameIdx, bi, BF.x), y: sim.get(frameIdx, bi, BF.y) } : null;
  };
  const endAt = (end: End) => endPoint(end, byId, posOf);

  const elementAt = (target: EventTarget | null): string | null => (target as globalThis.Element | null)?.closest?.("[data-id]")?.getAttribute("data-id") ?? null;
  const local = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const q = local(e);
    const w = toWorld(q.x, q.y);
    const id = elementAt(e.target);
    if (p.connect) {
      p.onConnectClick(w, id && byId.has(id) ? id : null);
      return;
    }
    (e.currentTarget as SVGSVGElement).setPointerCapture?.(e.pointerId);
    const pan = (): Drag => ({ mode: "pan", sx: q.x, sy: q.y, cx: exp.view.cx, cy: exp.view.cy });
    if (id?.startsWith("h:") && p.selected.length === 1) {
      drag.current = { mode: "handle", id: p.selected[0], key: id.slice(2), mPerN: scales.pxPerN / s };
    } else if (id?.startsWith("x:")) {
      drag.current = { mode: "handle", id: "axes", key: id.slice(2), mPerN: 0 };
    } else if (id === "v0" && p.selected.length === 1) {
      drag.current = { mode: "v0", id: p.selected[0], px: scales.pxPerV0 };
      setHeld(scales);
    } else if (id?.startsWith("vec:")) {
      // a vector: its own panel opens (dragging from it moves the view)
      if (p.selected.length !== 1 || p.selected[0] !== id) p.onSelect([id]);
      drag.current = pan();
    } else if (id && byId.has(id)) {
      if (e.shiftKey) {
        p.onSelect(p.selected.includes(id) ? p.selected.filter((x) => x !== id) : [...p.selected, id]);
        return;
      }
      // (a piece of a track is picked alone: its own panel opens; dragging it still moves the whole track)
      const ids = p.selected.includes(id) ? p.selected : e.altKey ? [id] : withGroupsNotTracks(exp, [id], withGroups);
      if (ids !== p.selected) p.onSelect(ids);
      drag.current = p.running || byId.get(id)?.kind === "force" ? pan() : { mode: "move", ids, start: w, moved: false };
    } else if (e.shiftKey) {
      drag.current = { mode: "frame", a: q, b: q };
      setFrameBox({ a: q, b: q });
    } else {
      p.onSelect([]);
      drag.current = pan();
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const q = local(e);
    const w = toWorld(q.x, q.y);
    // (a value that rounds to zero is written 0, not -0.0)
    const num = (v: number, d: number) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d);
    if (coords.current) coords.current.textContent = exp.scene === "space" ? `x = ${num(w.x / 1000, 0)} km   y = ${num(w.y / 1000, 0)} km` : `x = ${num(w.x, exp.scene === "outdoors" ? 1 : 3)} m   y = ${num(w.y, exp.scene === "outdoors" ? 1 : 3)} m`;
    if (p.connect) setCursor(w);
    const d = drag.current;
    if (!d) return;
    if (d.mode === "pan") p.onView({ ...exp.view, cx: d.cx - (q.x - d.sx) / s, cy: d.cy + (q.y - d.sy) / s });
    else if (d.mode === "move") {
      const delta = { x: w.x - d.start.x, y: w.y - d.start.y };
      if (!d.moved && Math.hypot(delta.x, delta.y) * s < 3) return;
      if (!d.moved) setDragging(true);
      d.moved = true;
      p.onMoveBy(d.ids, delta, false);
    } else if (d.mode === "handle") p.onHandle(d.id, d.key, w, d.mPerN, false);
    else if (d.mode === "frame") {
      d.b = q;
      setFrameBox({ a: d.a, b: q });
    } else {
      const b = byId.get(d.id) as Body | undefined;
      if (!b) return;
      const c = P({ x: b.x, y: b.y });
      const dx = q.x - c.x;
      const dy = c.y - q.y;
      const raw = Math.hypot(dx, dy) / d.px;
      const v0 = raw < 1 ? Math.round(raw * 100) / 100 : +raw.toPrecision(3);
      p.onV0(d.id, v0, Math.round((Math.atan2(dy, dx) * 180) / Math.PI), false);
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (!d) return;
    const q = local(e);
    const w = toWorld(q.x, q.y);
    if (d.mode === "move" && d.moved) p.onMoveBy(d.ids, { x: w.x - d.start.x, y: w.y - d.start.y }, true);
    else if (d.mode === "handle") p.onHandle(d.id, d.key, w, d.mPerN, true);
    else if (d.mode === "v0") {
      setHeld(null);
      const b = byId.get(d.id) as Body | undefined;
      if (b) p.onV0(d.id, b.v0, b.v0Angle, true);
    } else if (d.mode === "frame") {
      setFrameBox(null);
      const x1 = Math.min(d.a.x, d.b.x);
      const x2 = Math.max(d.a.x, d.b.x);
      const y1 = Math.min(d.a.y, d.b.y);
      const y2 = Math.max(d.a.y, d.b.y);
      const inside = exp.elements.filter((el) => {
        if (el.kind === "force" || (el.kind === "floor" && !el.bench && el.length > 3)) return false;
        const b = boxOf(el, P, s, posOf, endAt, byId);
        if (!b) return false;
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        return cx >= x1 && cx <= x2 && cy >= y1 && cy <= y2;
      });
      p.onSelect(withGroups(exp, inside.map((el) => el.id)));
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    const q = local(e);
    const before = toWorld(q.x, q.y);
    const zoom = Math.min(40, Math.max(minZoom(exp.scene), exp.view.zoom * Math.exp(-e.deltaY * 0.0012)));
    const s2 = SCENES[exp.scene].pxPerM * zoom;
    p.onView({ zoom, cx: before.x - (q.x - W / 2) / s2, cy: before.y - (H / 2 - q.y) / s2 });
  };

  // ---------- what is drawn over the picture for the pointer ----------
  const over: ReactNode[] = [];
  const accent = "var(--color-accent)";
  const sel = p.selected.length === 1 ? byId.get(p.selected[0]) : undefined;
  const mPerN = scales.pxPerN / s;

  // applied forces can be clicked (their arrows are drawn in the picture, which lets clicks through)
  for (const f of exp.elements) {
    if (f.kind !== "force") continue;
    const b = posOf(f.body);
    if (!b) continue;
    const a = P(b);
    const tip = P({ x: b.x + f.F * mPerN * Math.cos(rad(f.angle)), y: b.y + f.F * mPerN * Math.sin(rad(f.angle)) });
    over.push(
      <g key={`f${f.id}`} data-id={f.id} style={{ cursor: "pointer" }}>
        <line x1={a.x} y1={a.y} x2={tip.x} y2={tip.y} stroke="transparent" strokeWidth={14} />
        {p.selected.includes(f.id) && <line x1={a.x} y1={a.y} x2={tip.x} y2={tip.y} stroke={accent} strokeWidth={7} opacity={0.22} strokeLinecap="round" />}
      </g>,
    );
  }

  if (!p.running && !p.connect) {
    const square = (q: Vec, id: string, cursorStyle: string) => (
      <g key={id} data-id={id} style={{ cursor: cursorStyle }}>
        <rect x={q.x - 11} y={q.y - 11} width={22} height={22} fill="transparent" />
        <rect x={q.x - 4.5} y={q.y - 4.5} width={9} height={9} rx={2} fill="#fff" stroke={accent} strokeWidth={1.6} />
      </g>
    );
    // the joints of the track the selection belongs to (surfaces linked end to end)
    const selGroups = new Set(exp.elements.filter((e) => p.selected.includes(e.id) && e.group).map((e) => e.group));
    const inSel = (id: string) => p.selected.includes(id) || selGroups.has(byId.get(id)?.group);
    for (const j of jointsOf(exp))
      if (j.linked && (inSel(j.a) || inSel(j.b))) {
        const q = P(j.p);
        over.push(
          <g key={`j${j.a}${j.ai}${j.b}${j.bi}`} pointerEvents="none">
            <circle cx={q.x} cy={q.y} r={6.5} fill="none" stroke={accent} strokeWidth={1.4} />
            <circle cx={q.x} cy={q.y} r={2.6} fill={accent} />
          </g>,
        );
      }
    if (sel) for (const h of handlesOf(sel, exp, 1 / s, mPerN)) over.push(square(P(h.p), `h:${h.key}`, h.key === "top" || h.key === "level" ? "ns-resize" : h.key === "a" || h.key === "b" || h.key === "foot" ? "ew-resize" : "crosshair"));
    // the origin O and the direction of the axes are dragged from here (in a study too: its own O is only the default)
    if (exp.display.axes.on) {
      const ax = axesOf(exp);
      const o = P({ x: ax.x, y: ax.y });
      const a = rad(ax.angle);
      const r = { x: o.x + Math.cos(a) * 150, y: o.y - Math.sin(a) * 150 };
      over.push(
        <g key="x:o" data-id="x:o" style={{ cursor: "move" }}>
          <circle cx={o.x} cy={o.y} r={11} fill="transparent" />
          <circle cx={o.x} cy={o.y} r={6} fill="none" stroke={accent} strokeWidth={1.6} />
        </g>,
        <g key="x:r" data-id="x:r" style={{ cursor: "grab" }}>
          <circle cx={r.x} cy={r.y} r={11} fill="transparent" />
          <circle cx={r.x} cy={r.y} r={4.5} fill={accent} stroke="#fff" strokeWidth={1.5} />
        </g>,
      );
    }
    if (sel?.kind === "body" && !sel.fixed) {
      const c = P({ x: sel.x, y: sel.y });
      const d = { x: sel.v0 * Math.cos(rad(sel.v0Angle)) * scales.pxPerV0, y: -sel.v0 * Math.sin(rad(sel.v0Angle)) * scales.pxPerV0 };
      const tip = sel.v0 > 0 ? { x: c.x + d.x, y: c.y + d.y } : { x: c.x + 46, y: c.y - 30 };
      const vcol = vectorStyle(exp, "velocity").color;
      // a launch into the air is already drawn by the scene (v⃗₀ and α at the starting point)
      const sbi = sim.bodyIndex(sel.id);
      const launchDrawn = !!sel.show.velocity && exp.scene !== "space" && sbi >= 0 && !sim.surfaceOf(0, sbi);
      over.push(
        <g key="v0">
          {sel.v0 > 0 && !launchDrawn && (
            <g pointerEvents="none">
              <Arrow p={c} d={d} color={vcol === "#111111" && p.dark && exp.look === "real" && !exp.display.plainBg ? "#f1f5f9" : vcol} label={vectorStyle(exp, "velocity").label} sub="0" hand={hand} dashed />
            </g>
          )}
          <g data-id="v0" style={{ cursor: "grab" }}>
            <circle cx={tip.x} cy={tip.y} r={11} fill={accent} opacity={0.16} />
            <circle cx={tip.x} cy={tip.y} r={5} fill={accent} stroke="#fff" strokeWidth={1.5} />
          </g>
          {sel.v0 === 0 && (
            <text x={tip.x + 12} y={tip.y - 8} fontSize={11} fill={accent} fontFamily="-apple-system, BlinkMacSystemFont, var(--font-inter), Segoe UI, sans-serif" pointerEvents="none" paintOrder="stroke" stroke={p.dark ? "rgba(28,28,30,0.9)" : "rgba(255,255,255,0.85)"} strokeWidth={3}>
              {t("Drag to set v₀")}
            </text>
          )}
        </g>,
      );
    }
  }

  if (p.connect) {
    // where a rope or a spring can hold
    for (const e of exp.elements) {
      if (!ATTACH.has(e.kind) || e.kind === "floor" || e.kind === "incline" || e.kind === "wall") continue;
      const c = P(posOf(e.id) ?? { x: (e as { x: number }).x, y: (e as { y: number }).y });
      const isVia = p.connect.via === e.id;
      over.push(<circle key={`at${e.id}`} cx={c.x} cy={c.y} r={isVia ? 9 : 7} fill="none" stroke={accent} strokeWidth={isVia ? 2.4 : 1.6} strokeDasharray={isVia ? undefined : "3 2"} pointerEvents="none" />);
    }
    if (p.connect.first && cursor) {
      const A = endAt(p.connect.first);
      if (A) {
        const a = P(A);
        const b = P(cursor);
        over.push(<line key="preview" x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={accent} strokeWidth={1.6} strokeDasharray="6 4" pointerEvents="none" />);
      }
    }
  }

  if (frameBox) {
    const x = Math.min(frameBox.a.x, frameBox.b.x);
    const y = Math.min(frameBox.a.y, frameBox.b.y);
    over.push(<rect key="frame" x={x} y={y} width={Math.abs(frameBox.b.x - frameBox.a.x)} height={Math.abs(frameBox.b.y - frameBox.a.y)} fill={accent} fillOpacity={0.08} stroke={accent} strokeDasharray="4 3" pointerEvents="none" />);
  }

  return (
    <div ref={host} className={`lab-scene absolute inset-0 overflow-hidden ${p.running ? "is-running" : ""} ${p.connect ? "is-connecting" : ""} ${dragging ? "is-dragging" : ""}`} dir="ltr">
      <style>{`.lab-scene svg [data-id]{cursor:move}.lab-scene svg .lab-grab{cursor:grab;transition:fill .12s}.lab-scene svg .lab-grab:hover{fill:color-mix(in srgb,var(--color-accent,#4f46e5) 10%,transparent);stroke:color-mix(in srgb,var(--color-accent,#4f46e5) 35%,transparent);stroke-width:1}.lab-scene.is-dragging svg,.lab-scene.is-dragging svg *{cursor:grabbing!important}.lab-scene.is-running svg .lab-grab{cursor:pointer}.lab-scene.is-running svg [data-id]{cursor:pointer}.lab-scene.is-connecting svg,.lab-scene.is-connecting svg [data-id]{cursor:crosshair}`}</style>
      <SceneSvg
        exp={exp}
        sim={sim}
        frame={frameIdx}
        W={W}
        H={H}
        dark={p.dark}
        coverRight={p.coverRight}
        scales={scales}
        selected={p.selected}
        issues={p.issues}
        running={p.running}
        svgRef={svg}
        svgProps={{
          onPointerDown,
          onPointerMove,
          onPointerUp,
          // (a drag cut short, the window losing the pointer: it ends where it was)
          onPointerCancel: onPointerUp,
          onPointerLeave: () => {
            setCursor(null);
            if (coords.current) coords.current.textContent = "";
          },
          onWheel,
          onContextMenu: (e) => {
            e.preventDefault();
            const q = local(e);
            const id = elementAt(e.target);
            const ids = id && byId.has(id) ? (p.selected.includes(id) ? p.selected : withGroupsNotTracks(exp, [id], withGroups)) : [];
            p.onSelect(ids);
            p.onMenu(ids, e.clientX, e.clientY, toWorld(q.x, q.y));
          },
          onDragOver: (e) => e.preventDefault(),
          onDrop: (e) => {
            e.preventDefault();
            const tool = e.dataTransfer.getData("text/lab-tool");
            if (!tool) return;
            const q = local(e);
            p.onDropTool(tool, toWorld(q.x, q.y));
          },
        }}
      >
        {over}
      </SceneSvg>
      {p.ink?.({ a: s, d: -s, e: W / 2 - exp.view.cx * s, f: H / 2 + exp.view.cy * s })}
      <span ref={coords} className="pointer-events-none absolute bottom-10 left-4 rounded bg-black/55 px-1.5 py-0.5 font-mono text-[10px] text-white empty:hidden" />
    </div>
  );
}
