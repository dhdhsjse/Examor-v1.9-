"use client";

import type { ReactNode } from "react";
import { CURVE_SPAN, curvePoints, inclineHeight, ropePath } from "./geom";
import type { Body, Curve, Dynamometer, Floor, Incline, Look, Planet, Protractor, Pulley, RealStyle, Ruler, SceneKind, Spring, Stopwatch, Support, Tank, Target, Vec, Wall } from "./types";

// How each element looks: realistic (flat illustration or hand-drawn) or exam (black line drawing, hatched fixed surfaces,
// objects as labelled points in a faint dashed outline). Everything here works in SCREEN pixels; Scene.tsx converts.

export interface Pen {
  look: Look;
  style: RealStyle;
  dark: boolean; // realistic look on a dark background (the app's dark mode)
  P: (p: Vec) => Vec; // world → screen
  s: number; // px per metre
  scene: SceneKind;
}

export const isExam = (p: Pen) => p.look === "exam";
// (an experiment saved with the "sketch" style, since removed, is drawn hand-drawn)
export const isHand = (p: Pen) => p.look === "real" && p.style !== "flat";
export const ink = (p: Pen) => (isExam(p) ? "#111" : isHand(p) ? (p.dark ? "#e8e4da" : "#2a2a2a") : p.dark ? "#cbd5e1" : "#2f3640");
export const HAND_FONT = '"Segoe Print", "Comic Sans MS", "Bradley Hand", cursive';
export const SERIF = '"Cambria Math", Cambria, "Times New Roman", serif';

// ---------- hand-drawn strokes ----------

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedOf(id: string, k = 0) {
  let h = 2166136261 ^ k;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A line through the points: straight, or with a hand's small wobble (stable for a given seed). */
export function line(pts: Vec[], closed: boolean, hand: boolean, seed = 1, amp = 1.1): string {
  if (!hand) return "M" + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L") + (closed ? " Z" : "");
  return pass(pts, closed, seed, amp);
}

function pass(pts: Vec[], closed: boolean, seed: number, amp: number): string {
  const rnd = rng(seed);
  const all = closed ? [...pts, pts[0]] : pts;
  const out: Vec[] = [];
  for (let k = 0; k < all.length - 1; k++) {
    const a = all[k];
    const b = all[k + 1];
    const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const n = Math.max(2, Math.round(L / 26));
    const nx = -(b.y - a.y) / L;
    const ny = (b.x - a.x) / L;
    if (k === 0) out.push({ x: a.x + (rnd() - 0.5) * amp, y: a.y + (rnd() - 0.5) * amp });
    for (let i = 1; i <= n; i++) {
      const f = i / n;
      const o = (rnd() - 0.5) * 2 * amp * (i === n ? 0.5 : 1);
      out.push({ x: a.x + (b.x - a.x) * f + nx * o, y: a.y + (b.y - a.y) * f + ny * o });
    }
  }
  let d = `M${out[0].x.toFixed(1)},${out[0].y.toFixed(1)}`;
  for (let i = 1; i < out.length - 1; i++) {
    const m = { x: (out[i].x + out[i + 1].x) / 2, y: (out[i].y + out[i + 1].y) / 2 };
    d += ` Q${out[i].x.toFixed(1)},${out[i].y.toFixed(1)} ${m.x.toFixed(1)},${m.y.toFixed(1)}`;
  }
  const last = out[out.length - 1];
  return d + ` L${last.x.toFixed(1)},${last.y.toFixed(1)}`;
}

export function circlePts(c: Vec, r: number, n = 28, start = 0): Vec[] {
  return Array.from({ length: n }, (_, i) => ({ x: c.x + r * Math.cos(start + (i / n) * 2 * Math.PI), y: c.y + r * Math.sin(start + (i / n) * 2 * Math.PI) }));
}

/** Short diagonal ticks along a segment on one side: how fixed surfaces are drawn in exams. */
export function hatch(a: Vec, b: Vec, side: 1 | -1, color: string, step = 9, size = 8): ReactNode {
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  if (L < 1) return null;
  const tx = (b.x - a.x) / L;
  const ty = (b.y - a.y) / L;
  const nx = -ty * side;
  const ny = tx * side;
  let d = "";
  for (let s = step / 2; s < L; s += step) {
    const x = a.x + tx * s;
    const y = a.y + ty * s;
    d += `M${x.toFixed(1)},${y.toFixed(1)} l${(nx * size - tx * size * 0.8).toFixed(1)},${(ny * size - ty * size * 0.8).toFixed(1)} `;
  }
  return <path d={d} stroke={color} strokeWidth={0.9} fill="none" />;
}

// ---------- surfaces and fixed things ----------

export function drawFloor(e: Floor, pen: Pen, view: { left: number; right: number; bottom: number }, groundY: number | null): ReactNode {
  const a = pen.P({ x: e.x, y: e.y });
  const b = pen.P({ x: e.x + e.length, y: e.y });
  const x1 = Math.max(a.x, view.left - 20);
  const x2 = Math.min(b.x, view.right + 20);
  if (x2 <= x1) return null;
  const c = ink(pen);
  const hand = isHand(pen);
  if (isExam(pen)) {
    // a table standing on the ground: its legs too
    const foot = e.bench && groundY !== null ? pen.P({ x: 0, y: groundY }).y : null;
    return (
      <g>
        <line x1={x1} y1={a.y} x2={x2} y2={a.y} stroke="#111" strokeWidth={1.6} />
        {hatch({ x: x1, y: a.y }, { x: x2, y: a.y }, -1, "#333")}
        {foot !== null && foot > a.y + 4 && [x1 + Math.min(8, (x2 - x1) / 5), x2 - Math.min(8, (x2 - x1) / 5)].map((lx, k) => <line key={k} x1={lx} y1={a.y} x2={lx} y2={foot} stroke="#111" strokeWidth={1.6} />)}
      </g>
    );
  }
  if (e.bench) {
    const board = Math.max(8, 0.025 * pen.s);
    const legW = Math.max(6, 0.025 * pen.s);
    const legBottom = groundY !== null ? pen.P({ x: 0, y: groundY }).y : a.y + 0.45 * pen.s;
    const legs = [x1 + legW * 1.4, x2 - legW * 2.4];
    if (hand) {
      return (
        <g>
          {legs.map((lx, i) => (
            <path key={i} d={line([{ x: lx + legW / 2, y: a.y + board }, { x: lx + legW / 2, y: legBottom }], false, isHand(pen), seedOf(e.id, i))} stroke={c} strokeWidth={2} fill="none" />
          ))}
          <path d={line([{ x: x1, y: a.y }, { x: x2, y: a.y }, { x: x2, y: a.y + board }, { x: x1, y: a.y + board }], true, isHand(pen), seedOf(e.id, 9))} fill={pen.dark ? "#6b5235" : "#f4d9ae"} stroke={c} strokeWidth={2} />
        </g>
      );
    }
    return (
      <g>
        {legs.map((lx, i) => (
          <rect key={i} x={lx} y={a.y + board} width={legW} height={Math.max(0, legBottom - a.y - board)} fill="#8b6a45" />
        ))}
        <rect x={x1} y={a.y} width={x2 - x1} height={board} rx={2} fill="#c69a6b" />
        <rect x={x1} y={a.y + board * 0.72} width={x2 - x1} height={board * 0.28} fill="#a67c52" />
      </g>
    );
  }
  // the ground: a band to the bottom of the view
  const h = Math.max(0, view.bottom - a.y);
  if (hand) return <path d={line([{ x: x1, y: a.y }, { x: x2, y: a.y }], false, true, seedOf(e.id))} stroke={c} strokeWidth={2} fill="none" />;
  if (pen.scene === "outdoors") {
    if (e.ground === "road") {
      const dashes: ReactNode[] = [];
      for (let x = x1 - ((x1 - a.x) % 46); x < x2; x += 46) dashes.push(<rect key={x} x={x} y={a.y + 6} width={22} height={2.2} fill="#f1f5f9" opacity={0.75} />);
      return (
        <g>
          <rect x={x1} y={a.y} width={x2 - x1} height={h} fill={pen.dark ? "#2c2a22" : "#cdb994"} />
          <rect x={x1} y={a.y} width={x2 - x1} height={Math.min(h, 14)} fill={pen.dark ? "#3a3f48" : "#5d646f"} />
          {h > 10 && dashes}
        </g>
      );
    }
    return (
      <g>
        <rect x={x1} y={a.y} width={x2 - x1} height={h} fill={pen.dark ? "#2c2a22" : "#cdb994"} />
        <rect x={x1} y={a.y} width={x2 - x1} height={Math.min(h, 7)} fill={pen.dark ? "#2f5a35" : "#79b465"} />
      </g>
    );
  }
  return <rect x={x1} y={a.y} width={x2 - x1} height={h} fill={pen.dark ? "#121826" : "#d3dae2"} />;
}

export function drawIncline(e: Incline, pen: Pen): ReactNode {
  const h = inclineHeight(e);
  const pts = (e.rising === "right"
    ? [{ x: e.x, y: e.y }, { x: e.x + e.base, y: e.y }, { x: e.x + e.base, y: e.y + h }]
    : [{ x: e.x, y: e.y }, { x: e.x + e.base, y: e.y }, { x: e.x, y: e.y + h }]
  ).map(pen.P);
  const foot = e.rising === "right" ? pts[0] : pts[1];
  const top = pts[2];
  const arc = angleArc(foot, e.rising === "right" ? 1 : -1, e.angle, pen, seedOf(e.id, 3));
  if (isExam(pen))
    return (
      <g>
        <path d={line(pts, true, false)} fill="none" stroke="#111" strokeWidth={1.6} />
        {arc}
      </g>
    );
  if (isHand(pen))
    return (
      <g>
        <path d={line(pts, true, isHand(pen), seedOf(e.id))} fill={pen.dark ? "#253247" : "#e6eef8"} />
        <path d={line(pts, true, false)} fill="url(#lab-hand-hatch)" />
        <path d={line(pts, true, isHand(pen), seedOf(e.id, 1))} fill="none" stroke={ink(pen)} strokeWidth={2} />
        {arc}
      </g>
    );
  // flat: body plus a lighter band along the slope
  const n = { x: -(top.y - foot.y), y: top.x - foot.x };
  const nl = Math.hypot(n.x, n.y) || 1;
  const band = 7;
  const dir = e.rising === "right" ? 1 : -1;
  const off = { x: (n.x / nl) * band * dir, y: (n.y / nl) * band * dir };
  return (
    <g>
      <path d={line(pts, true, false)} fill={pen.dark ? "#3c4c63" : "#9fb3c8"} />
      <path d={line([foot, top, { x: top.x - off.x, y: top.y - off.y }, { x: foot.x - off.x, y: foot.y - off.y }], true, false)} fill={pen.dark ? "#4d5f7a" : "#b7c8d8"} />
      {arc}
    </g>
  );
}

function angleArc(foot: Vec, dir: 1 | -1, angleDeg: number, pen: Pen, seed: number): ReactNode {
  const r = 34;
  const a = (angleDeg * Math.PI) / 180;
  const p1 = { x: foot.x + dir * r, y: foot.y };
  const p2 = { x: foot.x + dir * r * Math.cos(a), y: foot.y - r * Math.sin(a) };
  const lab = { x: foot.x + dir * (r + 14) * Math.cos(a / 2), y: foot.y - (r + 14) * Math.sin(a / 2) + 6 };
  const c = isExam(pen) ? "#111" : ink(pen);
  const d = isHand(pen)
    ? line(Array.from({ length: 8 }, (_, i) => ({ x: foot.x + dir * r * Math.cos((a * i) / 7), y: foot.y - r * Math.sin((a * i) / 7) })), false, isHand(pen), seed, 0.6)
    : `M${p1.x},${p1.y} A${r},${r} 0 0 ${dir === 1 ? 0 : 1} ${p2.x},${p2.y}`;
  return (
    <g>
      <path d={d} fill="none" stroke={c} strokeWidth={1.4} />
      <text x={lab.x} y={lab.y} fontSize={18} fontStyle="italic" fontFamily={isHand(pen) ? HAND_FONT : SERIF} fill={c} textAnchor="middle">
        α
      </text>
    </g>
  );
}

/** A target zone on the ground: a striped mat with a post at each end (green once the ball has landed in it);
 *  in the exam look a thick line under the ground between two ticks. */
export function drawTarget(e: Target, pen: Pen, hit: boolean): ReactNode {
  if (e.vertical) return drawStandingTarget(e, pen, hit);
  const a = pen.P({ x: e.x, y: e.y });
  const b = pen.P({ x: e.x + e.width, y: e.y });
  const w = Math.max(2, b.x - a.x);
  if (isExam(pen))
    return (
      <g>
        <line x1={a.x} y1={a.y + 4} x2={b.x} y2={b.y + 4} stroke="#111" strokeWidth={3} />
        <line x1={a.x} y1={a.y - 6} x2={a.x} y2={a.y + 9} stroke="#111" strokeWidth={1.4} />
        <line x1={b.x} y1={b.y - 6} x2={b.x} y2={b.y + 9} stroke="#111" strokeWidth={1.4} />
      </g>
    );
  const main = hit ? "#16a34a" : "#dc2626";
  const id = `target-${e.id}`;
  const post = Math.max(10, Math.min(22, 0.5 * pen.s));
  if (isHand(pen))
    return (
      <g>
        <path d={line([{ x: a.x, y: a.y - 3 }, { x: b.x, y: b.y - 3 }, { x: b.x, y: b.y + 5 }, { x: a.x, y: a.y + 5 }], true, isHand(pen), seedOf(e.id))} fill={hit ? "rgba(22,163,74,0.35)" : "rgba(220,38,38,0.3)"} stroke={ink(pen)} strokeWidth={1.8} />
        <path d={line([{ x: a.x, y: a.y }, { x: a.x, y: a.y - post }], false, isHand(pen), seedOf(e.id, 1))} stroke={ink(pen)} strokeWidth={1.8} fill="none" />
        <path d={line([{ x: b.x, y: b.y }, { x: b.x, y: b.y - post }], false, isHand(pen), seedOf(e.id, 2))} stroke={ink(pen)} strokeWidth={1.8} fill="none" />
      </g>
    );
  return (
    <g>
      <defs>
        <pattern id={id} x={a.x} y={0} width={14} height={10} patternUnits="userSpaceOnUse">
          <rect width={14} height={10} fill={main} />
          <rect width={7} height={10} fill="#ffffff" opacity={0.9} />
        </pattern>
      </defs>
      <rect x={a.x} y={a.y - 3} width={w} height={8} rx={2} fill={`url(#${id})`} stroke={main} strokeWidth={1.2} />
      {[a.x, b.x].map((x, k) => (
        <g key={k}>
          <line x1={x} y1={a.y} x2={x} y2={a.y - post} stroke={pen.dark ? "#cbd5e1" : "#475569"} strokeWidth={1.6} />
          <path d={`M${x},${a.y - post} l${k ? -9 : 9},3.5 l${k ? 9 : -9},3.5 Z`} fill={main} />
        </g>
      ))}
    </g>
  );
}

/** A target standing up (on a wall, a panel): a striped board from its bottom up, a flag at each end; in the exam look a thick
 *  line between two ticks. */
function drawStandingTarget(e: Target, pen: Pen, hit: boolean): ReactNode {
  const a = pen.P({ x: e.x, y: e.y });
  const b = pen.P({ x: e.x, y: e.y + e.width });
  const h = Math.max(2, a.y - b.y);
  if (isExam(pen))
    return (
      <g>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#111" strokeWidth={3} />
        <line x1={a.x - 7} y1={a.y} x2={a.x + 7} y2={a.y} stroke="#111" strokeWidth={1.4} />
        <line x1={b.x - 7} y1={b.y} x2={b.x + 7} y2={b.y} stroke="#111" strokeWidth={1.4} />
      </g>
    );
  const main = hit ? "#16a34a" : "#dc2626";
  if (isHand(pen))
    return (
      <g>
        <path d={line([{ x: a.x - 4, y: b.y }, { x: a.x + 4, y: b.y }, { x: a.x + 4, y: a.y }, { x: a.x - 4, y: a.y }], true, isHand(pen), seedOf(e.id))} fill={hit ? "rgba(22,163,74,0.35)" : "rgba(220,38,38,0.3)"} stroke={ink(pen)} strokeWidth={1.8} />
      </g>
    );
  const id = `target-${e.id}`;
  return (
    <g>
      <defs>
        <pattern id={id} x={0} y={b.y} width={10} height={14} patternUnits="userSpaceOnUse">
          <rect width={10} height={14} fill={main} />
          <rect width={10} height={7} fill="#ffffff" opacity={0.9} />
        </pattern>
      </defs>
      <rect x={a.x - 4} y={b.y} width={8} height={h} rx={2} fill={`url(#${id})`} stroke={main} strokeWidth={1.2} />
      {[a.y, b.y].map((y, k) => (
        <path key={k} d={`M${a.x + 4},${y} l9,${k ? 3.5 : -3.5} l0,${k ? 3.5 : -3.5} Z`} fill={main} />
      ))}
    </g>
  );
}

/** A wall with a thickness (a brick wall, a building): a block of bricks with a stone top; hatched in the exam look. */
function drawThickWall(e: Wall, pen: Pen): ReactNode {
  const tl = pen.P({ x: e.x, y: e.y + e.height });
  const br = pen.P({ x: e.x + (e.thick ?? 0), y: e.y });
  const x = tl.x;
  const y = tl.y;
  const w = Math.max(1, br.x - tl.x);
  const h = Math.max(1, br.y - tl.y);
  const id = `wall-${e.id}`;
  if (isExam(pen))
    return (
      <g>
        <defs>
          <pattern id={id} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1={0} y1={0} x2={0} y2={7} stroke="#333" strokeWidth={0.9} />
          </pattern>
        </defs>
        <rect x={x} y={y} width={w} height={h} fill={`url(#${id})`} stroke="#111" strokeWidth={1.6} />
      </g>
    );
  if (isHand(pen)) {
    const pts = [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ];
    return (
      <g>
        <path d={line(pts, true, false)} fill="url(#lab-hand-hatch)" />
        <path d={line(pts, true, isHand(pen), seedOf(e.id))} fill="none" stroke={ink(pen)} strokeWidth={2} />
      </g>
    );
  }
  // a cliff: rock in layers, grass on top
  if (e.look === "rock") {
    const rock = pen.dark ? "#4a3f35" : "#a0825f";
    const layers: ReactNode[] = [];
    const step = Math.max(10, Math.min(40, 1.6 * pen.s));
    for (let k = 1, yy = y + step; yy < y + h - 4; k++, yy += step)
      layers.push(<path key={k} d={`M${x},${yy} q${w * 0.25},${k % 2 ? 4 : -4} ${w * 0.5},0 t${w * 0.5},0`} fill="none" stroke={pen.dark ? "#2f2720" : "#7d6446"} strokeWidth={1} opacity={0.6} />);
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} fill={rock} />
        {layers}
        <rect x={x} y={y} width={w} height={Math.min(h, 7)} fill={pen.dark ? "#2f5a35" : "#79b465"} />
        <line x1={x + w} y1={y} x2={x + w} y2={y + h} stroke={pen.dark ? "#2f2720" : "#6b5236"} strokeWidth={1.5} />
      </g>
    );
  }
  // a building: a facade with rows of windows, a flat roof
  if (e.look === "building") {
    const wall = pen.dark ? "#475569" : "#cbd5e1";
    const glass = pen.dark ? "#1e3a5f" : "#bfdbfe";
    const floorH = Math.max(8, 3 * pen.s);
    const cols = Math.max(1, Math.floor(w / Math.max(10, 2.4 * pen.s)));
    const rows = Math.max(1, Math.floor((h - 4) / floorH));
    const ww = (w / cols) * 0.5;
    const wh = floorH * 0.5;
    const windows: ReactNode[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) windows.push(<rect key={`${r}-${c}`} x={x + (w / cols) * (c + 0.25)} y={y + 4 + floorH * (r + 0.25)} width={ww} height={wh} fill={glass} stroke={pen.dark ? "#0f172a" : "#64748b"} strokeWidth={0.8} />);
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} fill={wall} stroke={pen.dark ? "#1e293b" : "#64748b"} strokeWidth={1.2} />
        {windows}
        <rect x={x - 1.5} y={y - 1} width={w + 3} height={Math.max(3, Math.min(8, 0.06 * pen.s))} fill={pen.dark ? "#334155" : "#94a3b8"} />
      </g>
    );
  }
  // bricks of about 25 cm, kept readable at every zoom
  const bh = Math.max(5, Math.min(14, 0.22 * pen.s));
  const bw = bh * 2.6;
  const brick = pen.dark ? "#8a4a33" : "#c0643f";
  const mortar = pen.dark ? "#5b4a40" : "#ead8c8";
  const cap = Math.max(3, Math.min(10, 0.08 * pen.s));
  return (
    <g>
      <defs>
        <pattern id={id} x={x} y={y + cap} width={bw} height={2 * bh} patternUnits="userSpaceOnUse">
          <rect width={bw} height={2 * bh} fill={brick} />
          <path d={`M0,${bh} H${bw} M0,${2 * bh} H${bw} M0,0 H${bw} M${bw / 2},0 V${bh} M0.5,${bh} V${2 * bh}`} stroke={mortar} strokeWidth={1} />
        </pattern>
      </defs>
      <rect x={x} y={y} width={w} height={h} fill={`url(#${id})`} stroke={pen.dark ? "#3f2a22" : "#8f4529"} strokeWidth={1} />
      <rect x={x - 1.5} y={y - 1} width={w + 3} height={cap} rx={1} fill={pen.dark ? "#64748b" : "#9ca3af"} />
    </g>
  );
}

export function drawWall(e: Wall, pen: Pen): ReactNode {
  if ((e.thick ?? 0) > 0) return drawThickWall(e, pen);
  const a = pen.P({ x: e.x, y: e.y });
  const b = pen.P({ x: e.x, y: e.y + e.height });
  const back = e.side === "left" ? -1 : 1;
  if (isExam(pen))
    return (
      <g>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#111" strokeWidth={1.6} />
        {hatch(b, a, back === -1 ? 1 : -1, "#333")}
      </g>
    );
  const w = Math.max(8, 0.025 * pen.s);
  const x = back === -1 ? a.x - w : a.x;
  const pts = [
    { x, y: b.y },
    { x: x + w, y: b.y },
    { x: x + w, y: a.y },
    { x, y: a.y },
  ];
  if (isHand(pen))
    return (
      <g>
        <path d={line(pts, true, false)} fill="url(#lab-hand-hatch)" />
        <path d={line(pts, true, isHand(pen), seedOf(e.id))} fill="none" stroke={ink(pen)} strokeWidth={2} />
      </g>
    );
  return <rect x={x} y={b.y} width={w} height={a.y - b.y} rx={2} fill={pen.dark ? "#5b6677" : "#a3adb9"} />;
}

/** Short slanted ticks along a curved line (screen points), on the side of `solid` (a unit direction given for each point). */
function hatchAlong(pts: Vec[], solid: (p: Vec) => Vec, color: string, step = 9, size = 8): ReactNode {
  let d = "";
  let next = step / 2;
  let walked = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (L < 1e-9) continue;
    const tx = (b.x - a.x) / L;
    const ty = (b.y - a.y) / L;
    while (next <= walked + L) {
      const f = next - walked;
      const x = a.x + tx * f;
      const y = a.y + ty * f;
      const n = solid({ x, y });
      d += `M${x.toFixed(1)},${y.toFixed(1)} l${(n.x * size - tx * size * 0.8).toFixed(1)},${(n.y * size - ty * size * 0.8).toFixed(1)} `;
      next += step;
    }
    walked += L;
  }
  return <path d={d} stroke={color} strokeWidth={0.9} fill="none" />;
}

/** A curved track (circle, semicircle, quarter circle). The solid is on the side away from the objects: around a loop or a
 *  bowl, inside a dome. Exam: the arc, hatched on the solid side, with its centre and its radius r dashed. Realistic: the solid
 *  drawn (a ring for a loop, a block hollowed by the arc for a bowl or a ramp, a disc or part of one for a dome). */
export function drawCurve(e: Curve, pen: Pen): ReactNode {
  const C = pen.P({ x: e.x, y: e.y });
  const arc = curvePoints(e, 96).map(pen.P);
  const d = (pts: Vec[], closed = false) => line(pts, closed, false);
  const hit = <path d={d(arc, e.shape === "circle")} stroke="transparent" strokeWidth={12} fill="none" />;
  const away = (q: Vec) => {
    const L = Math.hypot(q.x - C.x, q.y - C.y) || 1;
    const k = e.inside ? 1 : -1;
    return { x: (k * (q.x - C.x)) / L, y: (k * (q.y - C.y)) / L };
  };
  if (isExam(pen)) {
    // the radius drawn to the end of the arc away from the ground (a loop: to its right)
    const end = e.shape === "circle" ? pen.P({ x: e.x + e.r, y: e.y }) : !e.inside ? arc[Math.floor(arc.length / 2)] : arc[0].y <= arc[arc.length - 1].y ? arc[0] : arc[arc.length - 1];
    const mid = { x: (C.x + end.x) / 2, y: (C.y + end.y) / 2 };
    const L = Math.hypot(end.x - C.x, end.y - C.y) || 1;
    const nx = -(end.y - C.y) / L;
    const ny = (end.x - C.x) / L;
    return (
      <g>
        <path d={d(arc, e.shape === "circle")} fill="none" stroke="#111" strokeWidth={1.6} />
        {hatchAlong(arc, away, "#333")}
        {L > 24 && (
          <g>
            <line x1={C.x} y1={C.y} x2={end.x} y2={end.y} stroke="#111" strokeWidth={0.9} strokeDasharray="4 3" />
            <circle cx={C.x} cy={C.y} r={2} fill="#111" />
            <text x={mid.x + nx * 11} y={mid.y + ny * 11 + 5} fontSize={16} fontStyle="italic" fontFamily={SERIF} fill="#111" textAnchor="middle">
              r
            </text>
          </g>
        )}
        {hit}
      </g>
    );
  }
  // the solid, in the curve's own frame (turned as the curve is), in pixels
  const R = Math.max(1, e.r * pen.s);
  const w = Math.max(8, 0.025 * pen.s);
  const span = CURVE_SPAN[e.shape];
  const rot = ((span === 360 ? 0 : e.turn - 180) * Math.PI) / 180;
  // local: y up, the canonical place of a semicircle is the lower half, of a quarter the lower-left quarter
  const L = (x: number, y: number): Vec => ({ x: C.x + x * Math.cos(rot) - y * Math.sin(rot), y: C.y - (x * Math.sin(rot) + y * Math.cos(rot)) });
  const arcLocal = (from: number, to: number, r: number, n = 48) => Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return L(r * Math.cos(a), r * Math.sin(a));
  });
  let solid: string;
  let even = false;
  if (e.shape === "circle") {
    if (e.inside) {
      solid = d(arcLocal(0, 360, R + w, 72), true) + " " + d(arcLocal(0, 360, R, 72), true);
      even = true;
    } else solid = d(arcLocal(0, 360, R, 72), true);
  } else if (e.inside) {
    solid =
      e.shape === "semicircle"
        ? d([...arcLocal(180, 360, R), L(R + w, 0), L(R + w, -R), L(-R - w, -R), L(-R - w, 0)], true)
        : d([...arcLocal(180, 270, R), L(-R - w, -R), L(-R - w, 0)], true);
  } else solid = d([...arcLocal(180, e.shape === "semicircle" ? 360 : 270, R), L(0, 0)], true);
  if (isHand(pen))
    return (
      <g>
        <path d={solid} fillRule={even ? "evenodd" : undefined} fill={pen.dark ? "#253247" : "#e6eef8"} />
        <path d={solid} fillRule={even ? "evenodd" : undefined} fill="url(#lab-hand-hatch)" />
        <path d={line(arc, e.shape === "circle", isHand(pen), seedOf(e.id, 1))} fill="none" stroke={ink(pen)} strokeWidth={2} />
        {hit}
      </g>
    );
  return (
    <g>
      <path d={solid} fillRule={even ? "evenodd" : undefined} fill={pen.dark ? "#3c4c63" : "#9fb3c8"} />
      <path d={d(arc, e.shape === "circle")} fill="none" stroke={pen.dark ? "#4d5f7a" : "#b7c8d8"} strokeWidth={5} />
      <path d={d(arc, e.shape === "circle")} fill="none" stroke={pen.dark ? "#7d8fa8" : "#64748b"} strokeWidth={1} />
      {hit}
    </g>
  );
}

export function drawTankBack(e: Tank, pen: Pen): ReactNode {
  const p = (x: number, y: number) => pen.P({ x, y });
  const pts = [p(e.x, e.y + e.h), p(e.x, e.y), p(e.x + e.w, e.y), p(e.x + e.w, e.y + e.h)];
  const stroke = isExam(pen) ? "#111" : isHand(pen) ? ink(pen) : pen.dark ? "#93a4bd" : "#8796ab";
  return <path d={line(pts, false, isHand(pen), seedOf(e.id))} fill={isExam(pen) ? "none" : pen.dark ? "rgba(148,163,184,0.06)" : "rgba(255,255,255,0.35)"} stroke={stroke} strokeWidth={isExam(pen) ? 1.6 : 2.4} strokeLinejoin="round" />;
}

export function drawTankWater(e: Tank, pen: Pen): ReactNode {
  const lvl = e.level;
  const a = pen.P({ x: e.x, y: e.y + lvl });
  const b = pen.P({ x: e.x + e.w, y: e.y });
  if (isExam(pen))
    return (
      <g>
        <rect x={a.x} y={a.y} width={b.x - a.x} height={b.y - a.y} fill="#f1f3f6" opacity={0.6} />
        <line x1={a.x} y1={a.y} x2={b.x} y2={a.y} stroke="#111" strokeWidth={1} />
      </g>
    );
  const water = isHand(pen) ? (pen.dark ? "rgba(96,165,250,0.25)" : "rgba(147,197,253,0.45)") : pen.dark ? "rgba(59,130,246,0.32)" : "rgba(56,132,220,0.30)";
  return (
    <g>
      <rect x={a.x + 1.2} y={a.y} width={b.x - a.x - 2.4} height={b.y - a.y - 1.2} fill={water} />
      <path d={line([{ x: a.x + 1, y: a.y }, { x: b.x - 1, y: a.y }], false, isHand(pen), seedOf(e.id, 2), 0.6)} stroke={pen.dark ? "#60a5fa" : "#3b7fd0"} strokeWidth={1.4} fill="none" />
    </g>
  );
}

/** A pulley: its arm fixed to `mount` (a point on the screen: the edge of the table, the top of the incline…), or with none
 *  (null) fixed in the air, its axle hanging from a rod under a hatched ceiling plate. */
export function drawPulley(e: Pulley, pen: Pen, mount: Vec | null): ReactNode {
  const c = pen.P({ x: e.x, y: e.y });
  const r = Math.max(6, e.r * pen.s);
  // fixed in the air: a rod up to a short ceiling plate
  const top = c.y - r - Math.max(16, r * 1.6);
  const half = Math.max(14, r * 1.5);
  const air = (color: string, w: number) =>
    !mount && (
      <g>
        <line x1={c.x} y1={c.y} x2={c.x} y2={top} stroke={color} strokeWidth={w} strokeLinecap="round" />
        <line x1={c.x - half} y1={top} x2={c.x + half} y2={top} stroke={color} strokeWidth={1.6} />
        {hatch({ x: c.x - half, y: top }, { x: c.x + half, y: top }, -1, color, 7, 7)}
      </g>
    );
  if (isExam(pen))
    return (
      <g>
        {air("#111", 1.6)}
        <circle cx={c.x} cy={c.y} r={r} fill="#fff" stroke="#111" strokeWidth={1.6} />
        <circle cx={c.x} cy={c.y} r={2} fill="#111" />
      </g>
    );
  if (isHand(pen))
    return (
      <g>
        {air(ink(pen), 1.8)}
        <path d={line(circlePts(c, r), true, isHand(pen), seedOf(e.id))} fill={pen.dark ? "#2a2f3a" : "#fff"} stroke={ink(pen)} strokeWidth={2} />
        <path d={line(circlePts(c, r * 0.45), true, isHand(pen), seedOf(e.id, 1), 0.5)} fill="none" stroke={ink(pen)} strokeWidth={1.4} />
        <circle cx={c.x} cy={c.y} r={2.4} fill={ink(pen)} />
      </g>
    );
  return (
    <g>
      {mount ? <line x1={c.x} y1={c.y} x2={mount.x} y2={mount.y} stroke="#3f4855" strokeWidth={Math.max(3.5, r * 0.36)} strokeLinecap="round" /> : air(pen.dark ? "#cbd5e1" : "#3f4855", Math.max(3, r * 0.3))}
      <circle cx={c.x} cy={c.y} r={r} fill="#566173" />
      <circle cx={c.x} cy={c.y} r={r * 0.62} fill="#76839a" />
      <circle cx={c.x} cy={c.y} r={r * 0.2} fill="#e5e9ef" />
    </g>
  );
}

export function drawSupport(e: Support, pen: Pen): ReactNode {
  const c = pen.P({ x: e.x, y: e.y });
  const w = 46;
  if (isExam(pen))
    return (
      <g>
        <line x1={c.x - w / 2} y1={c.y} x2={c.x + w / 2} y2={c.y} stroke="#111" strokeWidth={1.6} />
        {hatch({ x: c.x - w / 2, y: c.y }, { x: c.x + w / 2, y: c.y }, 1, "#333", 7, 7)}
        <circle cx={c.x} cy={c.y} r={2.2} fill="#111" />
      </g>
    );
  if (isHand(pen))
    return (
      <g>
        <path d={line([{ x: c.x - w / 2, y: c.y - 8 }, { x: c.x + w / 2, y: c.y - 8 }, { x: c.x + w / 2, y: c.y }, { x: c.x - w / 2, y: c.y }], true, false)} fill="url(#lab-hand-hatch)" />
        <path d={line([{ x: c.x - w / 2, y: c.y }, { x: c.x + w / 2, y: c.y }], false, isHand(pen), seedOf(e.id))} stroke={ink(pen)} strokeWidth={2} fill="none" />
        <circle cx={c.x} cy={c.y} r={2.6} fill={ink(pen)} />
      </g>
    );
  return (
    <g>
      <rect x={c.x - w / 2} y={c.y - 9} width={w} height={9} rx={2} fill={pen.dark ? "#64748b" : "#6b7685"} />
      <circle cx={c.x} cy={c.y + 1} r={3.2} fill={pen.dark ? "#cbd5e1" : "#3f4855"} />
    </g>
  );
}

export function drawPlanet(e: Planet, pen: Pen): ReactNode {
  const c = pen.P({ x: e.x, y: e.y });
  const r = Math.max(8, e.r * pen.s);
  if (isExam(pen))
    return (
      <g>
        <circle cx={c.x} cy={c.y} r={r} fill="none" stroke="#111" strokeWidth={1.6} />
        <circle cx={c.x} cy={c.y} r={2.2} fill="#111" />
        <text x={c.x + 6} y={c.y - 6} fontFamily={SERIF} fontSize={16} fill="#111">
          ({e.label})
        </text>
      </g>
    );
  if (isHand(pen)) return <path d={line(circlePts(c, r, 48), true, isHand(pen), seedOf(e.id), 1.6)} fill={pen.dark ? "#1e3a5f" : "#cfe3fb"} stroke={ink(pen)} strokeWidth={2} />;
  // the Sun (planets turning round it) and Saturn (its moons): drawn as themselves, not as the Earth
  if (e.label === "Sun")
    return (
      <g>
        <circle cx={c.x} cy={c.y} r={r * 1.25} fill="#fde68a" opacity={0.35} />
        <circle cx={c.x} cy={c.y} r={r} fill="#f59e0b" />
        <circle cx={c.x - r * 0.25} cy={c.y - r * 0.25} r={r * 0.55} fill="#fbbf24" opacity={0.7} />
      </g>
    );
  if (e.label === "Saturn")
    return (
      <g>
        <ellipse cx={c.x} cy={c.y} rx={r * 2.2} ry={r * 0.5} fill="none" stroke="#d6c08f" strokeWidth={Math.max(2, r * 0.18)} opacity={0.8} />
        <circle cx={c.x} cy={c.y} r={r} fill="#e3c98d" />
        <path d={`M${c.x - r},${c.y} A${r},${r} 0 0 0 ${c.x + r},${c.y}`} fill="none" stroke="#c9a96b" strokeWidth={Math.max(1, r * 0.12)} opacity={0.6} />
      </g>
    );
  if (e.label === "Mars")
    return (
      <g>
        <circle cx={c.x} cy={c.y} r={r * 1.04} fill="#fca5a5" opacity={0.25} />
        <circle cx={c.x} cy={c.y} r={r} fill="#c2410c" />
        <circle cx={c.x + r * 0.2} cy={c.y - r * 0.15} r={r * 0.35} fill="#9a3412" opacity={0.5} />
      </g>
    );
  return (
    <g>
      <circle cx={c.x} cy={c.y} r={r * 1.04} fill="#93c5fd" opacity={0.25} />
      <circle cx={c.x} cy={c.y} r={r} fill="url(#lab-earth)" />
      <path d={`M${c.x - r * 0.5},${c.y - r * 0.3} q${r * 0.25},${-r * 0.3} ${r * 0.5},${-r * 0.05} t${r * 0.2},${r * 0.35} t${-r * 0.4},${r * 0.2} z`} fill="#4ade80" opacity={0.55} />
      <path d={`M${c.x + r * 0.1},${c.y + r * 0.35} q${r * 0.3},${-r * 0.1} ${r * 0.45},${r * 0.1} t${-r * 0.2},${r * 0.25} z`} fill="#4ade80" opacity={0.5} />
    </g>
  );
}

// ---------- links ----------

export function drawRope(id: string, A: Vec, B: Vec, pulley: Pulley | undefined, pen: Pen, worldToScreen: (p: Vec) => Vec, slack: boolean): ReactNode {
  const pts = ropePath(A, B, pulley).points.map(worldToScreen);
  const c = isExam(pen) ? "#111" : ink(pen);
  return <path d={line(pts, false, isHand(pen), seedOf(id), 0.7)} fill="none" stroke={c} strokeWidth={isExam(pen) ? 1.2 : isHand(pen) ? 1.6 : 2} strokeDasharray={slack ? "3 3" : undefined} strokeLinejoin="round" />;
}

export function drawSpring(e: Spring, A: Vec, B: Vec, pen: Pen): ReactNode {
  const L = Math.hypot(B.x - A.x, B.y - A.y);
  if (L < 1) return null;
  const tx = (B.x - A.x) / L;
  const ty = (B.y - A.y) / L;
  const nx = -ty;
  const ny = tx;
  const coils = 12;
  const lead = Math.min(14, L * 0.12);
  const amp = Math.max(5, Math.min(10, 0.012 * pen.s));
  const pts: Vec[] = [A, { x: A.x + tx * lead, y: A.y + ty * lead }];
  const body = L - 2 * lead;
  for (let i = 0; i < coils * 2; i++) {
    const s = lead + (body * (i + 0.5)) / (coils * 2);
    const o = i % 2 === 0 ? amp : -amp;
    pts.push({ x: A.x + tx * s + nx * o, y: A.y + ty * s + ny * o });
  }
  pts.push({ x: B.x - tx * lead, y: B.y - ty * lead }, B);
  const c = isExam(pen) ? "#111" : isHand(pen) ? ink(pen) : pen.dark ? "#cbd5e1" : "#4b5563";
  return <path d={line(pts, false, isHand(pen), seedOf(e.id), 0.5)} fill="none" stroke={c} strokeWidth={isExam(pen) ? 1.2 : 1.7} strokeLinejoin="round" />;
}

// ---------- bodies ----------

export function massText(m: number) {
  return m < 1 ? `${+(m * 1000).toFixed(0)} g` : `${+m.toFixed(2)} kg`;
}

/** A body centred at c (screen), turned by rot degrees (screen, clockwise). */
/** The curved surface a slider stands on (screen): the centre of the arc, its radius, which side the slider is on, and the
 *  angle of the slider round the centre (radians, counter-clockwise as on paper). */
export interface ArcContact {
  C: Vec;
  R: number;
  inside: boolean;
  phi: number;
}

/** A slider on a curved surface: the piece of ring between the arc and the arc one height further (towards the centre in a
 *  bowl, away from it on a dome), as wide as the block along the arc: its underside lies on the track. */
function sliderOnArc(b: Body, pen: Pen, arc: ArcContact): ReactNode {
  const w = Math.max(10, b.w * pen.s);
  const h = Math.max(6, b.h * pen.s);
  const R = Math.max(2, arc.R);
  const Ro = arc.inside ? Math.max(1, R - h) : R + h;
  const half = Math.min(Math.PI / 2, w / 2 / R);
  const at = (rho: number, a: number): Vec => ({ x: arc.C.x + rho * Math.cos(a), y: arc.C.y - rho * Math.sin(a) });
  const n = 14;
  const under = Array.from({ length: n + 1 }, (_, i) => at(R, arc.phi - half + (2 * half * i) / n));
  const top = Array.from({ length: n + 1 }, (_, i) => at(Ro, arc.phi + half - (2 * half * i) / n));
  const pts = [...under, ...top];
  if (isExam(pen)) return <path d={line(pts, true, false)} fill="none" stroke="#9a9a9a" strokeWidth={1.2} strokeDasharray="4 3" />;
  if (isHand(pen)) return <path d={line(pts, true, true, seedOf(b.id), 0.7)} fill={pen.dark ? "#7a5a20" : "#fdd889"} stroke={ink(pen)} strokeWidth={1.8} />;
  // flat: the block's colour, a lighter band along its top side
  const band = Array.from({ length: n + 1 }, (_, i) => at(Ro + (arc.inside ? 1 : -1) * Math.max(3, h * 0.22), arc.phi + half * 0.8 - (1.6 * half * i) / n));
  const bandIn = Array.from({ length: n + 1 }, (_, i) => at(Ro + (arc.inside ? 1 : -1) * Math.max(1.5, h * 0.1), arc.phi - half * 0.8 + (1.6 * half * i) / n));
  return (
    <g>
      <path d={line(pts, true, false)} fill="#f0a83a" />
      <path d={line([...bandIn, ...band], true, false)} fill="#f8cd7e" opacity={0.85} />
    </g>
  );
}

export function drawBody(b: Body, c: Vec, rot: number, pen: Pen, extra: { wheelTurn: number; shadow?: boolean; arc?: ArcContact }): ReactNode {
  if (b.shape === "slider" && extra.arc && !b.point && pen.scene !== "space") return sliderOnArc(b, pen, extra.arc);
  const space = pen.scene === "space";
  // a material point: a dot (and room around it to pick it)
  if (b.point) {
    const col = isExam(pen) ? "#111" : b.shape === "ball" ? "#e04e1b" : ink(pen);
    return (
      <g transform={`translate(${c.x.toFixed(1)},${c.y.toFixed(1)})`}>
        <circle r={10} fill="transparent" />
        {!isExam(pen) && <circle r={5.5} fill={col} stroke={pen.dark ? "#0f172a" : "#fff"} strokeWidth={1.5} />}
      </g>
    );
  }
  // never smaller than a readable mark (a ball far away in a big outdoor scene would be a pixel)
  const w = Math.max(space ? 12 : 10, b.w * pen.s);
  const h = Math.max(space ? 12 : 10, b.h * pen.s);
  const round = b.shape === "ball" || b.shape === "puck";
  const r = w / 2;
  const tf = `translate(${c.x.toFixed(1)},${c.y.toFixed(1)}) rotate(${rot.toFixed(2)})`;
  const hand = isHand(pen);
  const st = ink(pen);

  if (isExam(pen)) {
    const dash = { fill: "none", stroke: "#9a9a9a", strokeWidth: 1.2, strokeDasharray: "4 3" };
    return <g transform={tf}>{round ? <circle r={r} {...dash} /> : <rect x={-w / 2} y={-h / 2} width={w} height={h} {...dash} />}</g>;
  }

  if (space) {
    return (
      <g transform={tf}>
        <rect x={-14} y={-3} width={9} height={6} fill="#3b82f6" stroke={hand ? st : "none"} />
        <rect x={5} y={-3} width={9} height={6} fill="#3b82f6" stroke={hand ? st : "none"} />
        <rect x={-5} y={-5} width={10} height={10} rx={2} fill={hand ? "#e5e7eb" : "#cbd5e1"} stroke={hand ? st : "#64748b"} />
      </g>
    );
  }

  // a soft contact shadow for an object resting on a surface (flat illustration only)
  const shade = extra.shadow && !hand ? <ellipse cx={0} cy={(round ? r : h / 2) + 1.5} rx={(round ? r : w / 2) * 0.92} ry={3.2} fill="#0f172a" opacity={pen.dark ? 0.35 : 0.14} /> : null;
  const glow = (
    <>
      {shade}
    </>
  );

  if (hand) {
    const fill = b.shape === "mass" ? (pen.dark ? "#3a4252" : "#dde3ea") : b.shape === "ball" ? (pen.dark ? "#7f3b36" : "#f6a19a") : b.shape === "puck" ? (pen.dark ? "#3a4252" : "#cbd5e1") : pen.dark ? "#7a5a20" : "#fdd889";
    const seed = seedOf(b.id);
    if (round)
      return (
        <g transform={tf}>
          {glow}
          <path d={line(circlePts({ x: 0, y: 0 }, r, 22), true, true, seed, 0.8)} fill={fill} stroke={st} strokeWidth={1.8} />
        </g>
      );
    const rect = [
      { x: -w / 2, y: -h / 2 },
      { x: w / 2, y: -h / 2 },
      { x: w / 2, y: h / 2 },
      { x: -w / 2, y: h / 2 },
    ];
    return (
      <g transform={tf}>
        {glow}
        {b.shape === "cart" ? (
          <>
            <path d={line(rect.map((p) => ({ x: p.x, y: p.y * 0.7 - h * 0.1 })), true, true, seed)} fill={pen.dark ? "#294a73" : "#bcd4f2"} stroke={st} strokeWidth={1.8} />
            {[-w * 0.28, w * 0.28].map((x, i) => (
              <path key={i} d={line(circlePts({ x, y: h * 0.3 }, h * 0.2, 14), true, true, seed + i, 0.5)} fill={pen.dark ? "#222" : "#fff"} stroke={st} strokeWidth={1.6} />
            ))}
          </>
        ) : (
          <path d={line(rect, true, true, seed)} fill={fill} stroke={st} strokeWidth={1.8} />
        )}
        {b.shape === "mass" && (
          <>
            <path d={line(rect, true, false)} fill="url(#lab-hand-hatch)" />
            <text x={0} y={5} textAnchor="middle" fontFamily={HAND_FONT} fontSize={Math.min(14, w * 0.3)} fill={st}>
              {massText(b.mass)}
            </text>
          </>
        )}
      </g>
    );
  }

  // flat illustration
  if (b.shape === "ball")
    return (
      <g transform={tf}>
        {glow}
        <circle r={r} fill="#e2574c" />
        <circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.32} fill="#f39a92" opacity={0.8} />
      </g>
    );
  if (b.shape === "puck")
    return (
      <g transform={tf}>
        <circle r={r + 2} cy={2} fill="#0f172a" opacity={0.12} />
        <circle r={r} fill="#475569" />
        <circle r={r * 0.72} fill="none" stroke="#94a3b8" strokeWidth={2} />
        <circle r={r * 0.18} fill="#e2e8f0" />
      </g>
    );
  if (b.shape === "mass")
    return (
      <g transform={tf}>
        {glow}
        <path d={`M0,${-h / 2} v-5`} stroke="#3f4855" strokeWidth={2} />
        <circle cx={0} cy={-h / 2 - 7} r={2.6} fill="none" stroke="#3f4855" strokeWidth={1.6} />
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={3} fill="#636e7e" />
        <rect x={-w / 2} y={-h / 2} width={w} height={Math.min(8, h * 0.14)} rx={2} fill="#7d8899" />
        <text x={0} y={5} textAnchor="middle" fontSize={Math.min(14, w * 0.28)} fontWeight={600} fill="#fff" fontFamily="Segoe UI, sans-serif">
          {massText(b.mass)}
        </text>
      </g>
    );
  if (b.shape === "cart") {
    const wr = h * 0.22;
    return (
      <g transform={tf}>
        {glow}
        <rect x={-w / 2} y={-h / 2} width={w} height={h * 0.62} rx={4} fill="#4f86c6" />
        <rect x={-w / 2 + 4} y={-h / 2 + 3} width={w - 8} height={h * 0.14} rx={2} fill="#7aa7dc" />
        {[-w * 0.28, w * 0.28].map((x, i) => (
          <g key={i} transform={`translate(${x},${h / 2 - wr}) rotate(${extra.wheelTurn})`}>
            <circle r={wr} fill="#374151" />
            <line x1={-wr * 0.7} y1={0} x2={wr * 0.7} y2={0} stroke="#9ca3af" strokeWidth={1.5} />
          </g>
        ))}
      </g>
    );
  }
  return (
    <g transform={tf}>
      {glow}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={5} fill="#f0a83a" />
      <rect x={-w / 2 + w * 0.1} y={-h / 2 + h * 0.16} width={w * 0.78} height={Math.max(3, h * 0.13)} rx={3} fill="#f8cd7e" opacity={0.85} />
    </g>
  );
}

// ---------- instruments ----------

export function drawStopwatch(e: Stopwatch, pen: Pen, t: number, text: string): ReactNode {
  const c = pen.P({ x: e.x, y: e.y });
  const r = 26;
  const a = ((t % 60) / 60) * 2 * Math.PI - Math.PI / 2;
  const hand = { x: c.x + Math.cos(a) * r * 0.75, y: c.y + Math.sin(a) * r * 0.75 };
  const st = isExam(pen) ? "#111" : isHand(pen) ? ink(pen) : "#566173";
  return (
    <g>
      {!isExam(pen) && !isHand(pen) && <rect x={c.x - 15} y={c.y + r - 2} width={30} height={9} rx={2} fill="#566173" />}
      <rect x={c.x - 5} y={c.y - r - 7} width={10} height={7} rx={1.5} fill={isExam(pen) ? "#fff" : st} stroke={st} />
      {isHand(pen) ? (
        <path d={line(circlePts(c, r), true, isHand(pen), seedOf(e.id))} fill={pen.dark ? "#1f2430" : "#fff"} stroke={st} strokeWidth={2} />
      ) : (
        <circle cx={c.x} cy={c.y} r={r} fill="#fff" stroke={st} strokeWidth={isExam(pen) ? 1.4 : 4} />
      )}
      <line x1={c.x} y1={c.y} x2={hand.x} y2={hand.y} stroke={isExam(pen) ? "#111" : "#e04e1b"} strokeWidth={2.2} strokeLinecap="round" />
      <circle cx={c.x} cy={c.y} r={2.4} fill="#222" />
      <text x={c.x} y={c.y - r - 14} textAnchor="middle" fontSize={12} fontFamily={isHand(pen) ? HAND_FONT : "Segoe UI, sans-serif"} fill={isExam(pen) ? "#111" : ink(pen)}>
        {text}
      </text>
    </g>
  );
}

export function drawRuler(e: Ruler, pen: Pen, readout?: string): ReactNode {
  const a = pen.P({ x: e.x, y: e.y });
  const Lpx = e.length * pen.s;
  const big = pen.scene === "outdoors";
  const minor = big ? 1 : 0.01;
  const major = big ? 10 : 0.1;
  const H = 22;
  const st = isExam(pen) ? "#111" : isHand(pen) ? ink(pen) : "#7a6420";
  const ticks: ReactNode[] = [];
  const stepPx = minor * pen.s;
  if (stepPx > 2.5) {
    for (let i = 0, k = 0; i <= e.length + 1e-9; i += minor, k++) {
      const x = i * pen.s;
      const isMajor = Math.abs(i / major - Math.round(i / major)) < 1e-6;
      const half = !isMajor && Math.abs(i / (major / 2) - Math.round(i / (major / 2))) < 1e-6;
      ticks.push(<line key={k} x1={x} y1={0} x2={x} y2={isMajor ? 10 : half ? 7 : 4} stroke={st} strokeWidth={0.8} />);
      if (isMajor && i > 0) ticks.push(<text key={`t${k}`} x={x} y={18} fontSize={8} textAnchor="middle" fill={st}>{big ? `${Math.round(i)}` : `${Math.round(i * 100)}`}</text>);
    }
  }
  return (
    <g transform={`translate(${a.x},${a.y}) rotate(${-e.angle})`}>
      <path d={line([{ x: 0, y: 0 }, { x: Lpx, y: 0 }, { x: Lpx, y: H }, { x: 0, y: H }], true, isHand(pen), seedOf(e.id))} fill={isExam(pen) ? "#fff" : isHand(pen) ? (pen.dark ? "#4a4127" : "#fbeeb6") : "#f5d76e"} stroke={st} strokeWidth={1} opacity={0.95} />
      {ticks}
      <text x={Lpx - 3} y={H - 3} fontSize={7} textAnchor="end" fill={st}>{big ? "m" : "cm"}</text>
      {readout && (
        <text x={Lpx / 2} y={-6} fontSize={11} textAnchor="middle" fill={isExam(pen) ? "#111" : ink(pen)} fontFamily={isHand(pen) ? HAND_FONT : "Segoe UI, sans-serif"}>
          {readout}
        </text>
      )}
    </g>
  );
}

// ---------- vectors ----------

/** An arrow from p along d (screen px), with its textbook label (a letter with an arrow above). */
/** a rectangle on the screen (px) */
export type Box = { x0: number; y0: number; x1: number; y1: number };

/** Where an Arrow writes its letter and its value, and the box they take. The value is written by the letter on the side
 *  away from the arrow (above a label above the arrow, else under it; to the left of a label on its left…), so it never
 *  falls on its own line. */
export function arrowText(p: Vec, d: Vec, o: { labelSide?: number; tk?: number; label?: string; sub?: string; value?: string; dashed?: boolean }) {
  const L = Math.hypot(d.x, d.y);
  if (L < 2) return null;
  const { labelSide = 1, tk = 1, label, sub, value, dashed } = o;
  const ux = d.x / L;
  const uy = d.y / L;
  const nx = -uy;
  const ny = ux;
  const tip = { x: p.x + d.x, y: p.y + d.y };
  const lab = { x: tip.x + nx * 16 * tk * labelSide + ux * 6, y: tip.y + ny * 16 * tk * labelSide + uy * 6 };
  const fs = (dashed ? 15 : 20) * tk;
  const letterW = label ? label.length * fs * 0.5 + 2 + (sub ? sub.length * fs * 0.31 : 0) : 0;
  const ox = nx * Math.sign(labelSide);
  const above = ny * Math.sign(labelSide) < -0.5;
  // beside an upright arrow the value goes on the letter's line, further out (labels of arrows on one line stay short)
  const inline = !!label && Math.abs(ox) >= 0.85;
  const anchor: "start" | "middle" | "end" = ox < -0.45 ? "end" : ox > 0.45 ? "start" : "middle";
  const vx = inline ? lab.x + (ox < 0 ? -1 : 1) * (letterW / 2 + 4 * tk) : anchor === "end" ? lab.x + letterW / 2 : anchor === "start" ? lab.x - letterW / 2 : lab.x;
  const vy = !label ? lab.y + 4 : inline ? lab.y + fs * 0.3 : above ? lab.y - fs * 0.62 - 6 * tk : lab.y + fs * 0.35 + 12 * tk;
  const vfs = 11.5 * tk;
  const vw = value ? value.length * vfs * 0.55 : 0;
  const boxes: Box[] = [];
  // (with a small margin, so two labels never touch)
  if (label) boxes.push({ x0: lab.x - letterW / 2 - 4, y0: lab.y - fs * 0.78 - 3, x1: lab.x + letterW / 2 + 4, y1: lab.y + fs * (sub ? 0.55 : 0.4) + 3 });
  if (value) {
    const v0 = anchor === "end" ? vx - vw : anchor === "start" ? vx : vx - vw / 2;
    // (wider at its ends: a value right next to another letter would seem to be that one's)
    boxes.push({ x0: v0 - 10, y0: vy - vfs * 0.82 - 3, x1: v0 + vw + 10, y1: vy + vfs * 0.22 + 3 });
  }
  return { lab, fs, vx, vy, vfs, anchor, boxes };
}

/** `wk`: thickness factor of the line and the head; `tk`: size factor of the letter; `value`: written by the letter (e.g. "9.8 N") */
export function Arrow({ p, d, color, label, sub, dashed, hand, width: w0 = 2.4, labelSide = 1, halo, wk = 1, tk = 1, value }: { p: Vec; d: Vec; color: string; label?: string; sub?: string; dashed?: boolean; hand?: boolean; width?: number; labelSide?: number; halo?: string; wk?: number; tk?: number; value?: string }) {
  const L = Math.hypot(d.x, d.y);
  if (L < 2) return null;
  const width = w0 * wk;
  const ux = d.x / L;
  const uy = d.y / L;
  const head = Math.min(11 * Math.sqrt(wk), L * 0.45);
  const tip = { x: p.x + d.x, y: p.y + d.y };
  const base = { x: tip.x - ux * head, y: tip.y - uy * head };
  const nx = -uy;
  const ny = ux;
  const hw = head * 0.45;
  const tx = arrowText(p, d, { labelSide, tk, label, sub, value, dashed })!;
  const lab = tx.lab;
  return (
    <g>
      {hand ? (
        <>
          <path d={line([p, tip], false, hand, Math.round(p.x * 7 + p.y * 13), 0.9)} stroke={color} strokeWidth={width} fill="none" strokeDasharray={dashed ? "5 4" : undefined} strokeLinecap="round" />
          <path d={`M${base.x + nx * hw * 1.2},${base.y + ny * hw * 1.2} L${tip.x},${tip.y} L${base.x - nx * hw * 1.2},${base.y - ny * hw * 1.2}`} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <line x1={p.x} y1={p.y} x2={base.x} y2={base.y} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "5 4" : undefined} />
          <path d={`M${tip.x},${tip.y} L${base.x + nx * hw},${base.y + ny * hw} L${base.x - nx * hw},${base.y - ny * hw} Z`} fill={color} />
        </>
      )}
      {label && <VecLabel x={lab.x} y={lab.y} text={label} sub={sub} color={color} hand={hand} small={dashed} halo={halo} k={tk} />}
      {value && (
        <text x={tx.vx} y={tx.vy} textAnchor={tx.anchor} fontSize={tx.vfs} fontWeight={600} fontFamily="Segoe UI, Tahoma, sans-serif" fill={color} paintOrder="stroke" stroke={halo ?? "#fff"} strokeWidth={3} strokeLinejoin="round" pointerEvents="none">
          {value}
        </text>
      )}
    </g>
  );
}

export function VecLabel({ x: cx, y, text, sub, color, hand, small, halo, k = 1 }: { x: number; y: number; text: string; sub?: string; color: string; hand?: boolean; small?: boolean; halo?: string; k?: number }) {
  const fs = (small ? 15 : 20) * k;
  // the arrow goes over the letter only (as written by hand: v⃗ₓ, not over the index); the label stays centred on (x, y)
  const w = text.length * fs * 0.5 + 2;
  const subW = sub ? sub.length * fs * 0.62 * 0.5 : 0;
  const tx = cx - (w - 2 + subW) / 2;
  const x = tx + (w - 2) / 2;
  return (
    <g pointerEvents="none">
      <text x={tx} y={y + fs * 0.35} fontSize={fs} fontStyle="italic" fontWeight={hand ? 400 : 600} fontFamily={hand ? HAND_FONT : SERIF} fill={color} textAnchor="start" paintOrder="stroke" stroke={halo ?? "none"} strokeWidth={halo ? 3.5 : 0} strokeLinejoin="round">
        {text}
        {sub && (
          <tspan fontSize={fs * 0.62} dy={fs * 0.22}>
            {sub}
          </tspan>
        )}
      </text>
      {halo && <path d={`M${x - w / 2},${y - fs * 0.62} L${x + w / 2},${y - fs * 0.62}`} stroke={halo} strokeWidth={4.5} strokeLinecap="round" />}
      <path d={`M${x - w / 2},${y - fs * 0.62} L${x + w / 2},${y - fs * 0.62} M${x + w / 2 - 4},${y - fs * 0.62 - 3} L${x + w / 2},${y - fs * 0.62} L${x + w / 2 - 4},${y - fs * 0.62 + 3}`} stroke={color} strokeWidth={1.3} fill="none" strokeLinecap="round" />
    </g>
  );
}

/** A spring scale: its reading is the tension of the rope or spring it is hooked on. */
export function drawDynamometer(e: Dynamometer, pen: Pen, text: string, frac: number): ReactNode {
  const c = pen.P({ x: e.x, y: e.y });
  const st = isExam(pen) ? "#111" : isHand(pen) ? ink(pen) : "#475569";
  const w = 22;
  const h = 70;
  const pos = Math.max(0, Math.min(1, frac));
  const body = [
    { x: c.x - w / 2, y: c.y - h / 2 },
    { x: c.x + w / 2, y: c.y - h / 2 },
    { x: c.x + w / 2, y: c.y + h / 2 },
    { x: c.x - w / 2, y: c.y + h / 2 },
  ];
  const ticks: ReactNode[] = [];
  for (let i = 0; i <= 10; i++) ticks.push(<line key={i} x1={c.x - (i % 5 === 0 ? 7 : 4)} x2={c.x + (i % 5 === 0 ? 7 : 4)} y1={c.y - h / 2 + 8 + i * 5.4} y2={c.y - h / 2 + 8 + i * 5.4} stroke={st} strokeWidth={0.8} />);
  return (
    <g>
      <circle cx={c.x} cy={c.y - h / 2 - 6} r={4} fill="none" stroke={st} strokeWidth={1.6} />
      <path d={line(body, true, isHand(pen), seedOf(e.id))} fill={isExam(pen) ? "#fff" : isHand(pen) ? (pen.dark ? "#2a2f3a" : "#fff") : "#f8fafc"} stroke={st} strokeWidth={isExam(pen) ? 1.3 : 2} />
      {ticks}
      <line x1={c.x - 9} x2={c.x + 9} y1={c.y - h / 2 + 8 + pos * 54} y2={c.y - h / 2 + 8 + pos * 54} stroke={isExam(pen) ? "#111" : "#e04e1b"} strokeWidth={2.2} />
      <path d={`M${c.x},${c.y + h / 2} v6 a4,4 0 1 0 4,4`} fill="none" stroke={st} strokeWidth={1.6} />
      <text x={c.x + w / 2 + 6} y={c.y + 4} fontSize={12} fontFamily={isHand(pen) ? HAND_FONT : "Segoe UI, sans-serif"} fontWeight={600} fill={isExam(pen) ? "#111" : ink(pen)}>
        {text}
      </text>
    </g>
  );
}

/** A protractor: a half disc graduated every 10°, with a moving arm and its reading. */
export function drawProtractor(e: Protractor, pen: Pen): ReactNode {
  const c = pen.P({ x: e.x, y: e.y });
  const R = 70;
  const st = isExam(pen) ? "#111" : isHand(pen) ? ink(pen) : "#3b6ea5";
  const ticks: ReactNode[] = [];
  for (let a = 0; a <= 180; a += 10) {
    const r1 = a % 30 === 0 ? R - 11 : R - 6;
    const cs = Math.cos((a * Math.PI) / 180);
    const sn = Math.sin((a * Math.PI) / 180);
    ticks.push(<line key={a} x1={c.x + r1 * cs} y1={c.y - r1 * sn} x2={c.x + R * cs} y2={c.y - R * sn} stroke={st} strokeWidth={0.9} />);
    if (a % 30 === 0)
      ticks.push(
        <text key={`t${a}`} x={c.x + (R - 20) * cs} y={c.y - (R - 20) * sn + 3} fontSize={8} textAnchor="middle" fill={st}>
          {a}
        </text>,
      );
  }
  const ar = (e.angle * Math.PI) / 180;
  return (
    <g>
      <path d={`M${c.x - R},${c.y} A${R},${R} 0 0 1 ${c.x + R},${c.y} Z`} fill={isExam(pen) ? "rgba(255,255,255,0.6)" : isHand(pen) ? "rgba(191,219,254,0.35)" : "rgba(147,197,253,0.28)"} stroke={st} strokeWidth={1.3} />
      {ticks}
      <line x1={c.x} y1={c.y} x2={c.x + (R + 16) * Math.cos(ar)} y2={c.y - (R + 16) * Math.sin(ar)} stroke={isExam(pen) ? "#111" : "#e04e1b"} strokeWidth={1.8} />
      <circle cx={c.x} cy={c.y} r={2.6} fill={st} />
      <text x={c.x + (R + 28) * Math.cos(ar)} y={c.y - (R + 28) * Math.sin(ar) + 4} fontSize={12} fontWeight={600} textAnchor="middle" fill={isExam(pen) ? "#111" : ink(pen)} fontFamily="Segoe UI, sans-serif">
        {`${+(((e.angle % 360) + 360) % 360).toFixed(1)}°`}
      </text>
    </g>
  );
}
