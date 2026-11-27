"use client";

import { BookmarkPlus, ClipboardCopy, Download, Eye, EyeOff, Sigma, Spline, TrendingUp, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BF, QTY_LABEL, QTY_UNIT, QUANTITIES, axesFrame, axesOf, energy, qtyTitle, type Quantity, type Sim } from "./engine";
import { QTY_NAME, TABLE_DEFAULT, finite, limitSpeed, motionCols, motionEquations, series, speedTangent, tableCells } from "./exporter";
import { endPoint } from "./geom";
import { useLab } from "./i18n";
import { changeText } from "./Properties";
import { readDynamometer } from "./SceneSvg";
import { Select } from "./ui";
import type { Body, Element, Experiment, LabWindow } from "./types";

// Floating windows over the scene: the data table and graphs, filled in live; the instruments and the energy readouts.

const SERIES = ["#4f46e5", "#e04e1b"];

export interface WindowActions {
  library: (w: LabWindow) => void;
  file: (w: LabWindow) => void;
  copy: (w: LabWindow) => void;
}

export function FloatingWindow({ win, title, z, onChange, onClose, onFocus, children, tools }: { win: LabWindow; title: string; z: number; onChange: (w: LabWindow) => void; onClose: () => void; onFocus: () => void; children: ReactNode; tools?: ReactNode }) {
  const drag = useRef<{ mode: "move" | "size"; sx: number; sy: number; w: LabWindow } | null>(null);
  const start = (mode: "move" | "size", e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button,select,input")) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, w: win };
    onFocus();
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (d.mode === "move") onChange({ ...d.w, x: Math.max(0, d.w.x + dx), y: Math.max(0, d.w.y + dy) });
    else onChange({ ...d.w, w: Math.max(300, d.w.w + dx), h: Math.max(190, d.w.h + dy) });
  };
  const up = () => (drag.current = null);
  return (
    <div dir="ltr" onPointerDown={onFocus} className="lab-sheet absolute flex flex-col overflow-hidden rounded-[14px]" style={{ left: win.x, top: win.y, width: win.w, height: win.h, zIndex: 20 + z }}>
      <div onPointerDown={(e) => start("move", e)} onPointerMove={move} onPointerUp={up} className="lab-toolbar flex h-10 shrink-0 cursor-grab items-center gap-1 ps-3.5 pe-1.5 active:cursor-grabbing">
        <span className="flex-1 truncate text-[13px] font-semibold tracking-[-0.01em] text-ink">{title}</span>
        {tools}
        <button type="button" onClick={onClose} aria-label="×" className="ms-1 grid h-6 w-6 place-items-center rounded-full bg-(--lab-track) text-muted transition-colors hover:bg-(--lab-track-hover) hover:text-ink">
          <X size={12} strokeWidth={2.6} />
        </button>
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
      <div onPointerDown={(e) => start("size", e)} onPointerMove={move} onPointerUp={up} className="absolute right-0 bottom-0 h-4 w-4 cursor-nwse-resize" style={{ background: "linear-gradient(135deg, transparent 60%, rgba(120,120,128,0.35) 60%)", borderBottomRightRadius: 14 }} />
    </div>
  );
}

export function WinTool({ title, onClick, children, active }: { title: string; onClick: () => void; children: ReactNode; active?: boolean }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} className={`grid h-7 w-7 place-items-center rounded-lg transition-colors hover:bg-hover ${active ? "bg-accent-soft text-accent-strong" : "text-muted hover:text-ink"}`}>
      {children}
    </button>
  );
}

/** The buttons every data window has: keep it in the library, save it as a file, copy it. */
export function ExportTools({ win, actions, copy, copyTitle }: { win: LabWindow; actions: WindowActions; copy?: boolean; copyTitle?: string }) {
  const { t } = useLab();
  return (
    <>
      {copy && (
        <WinTool title={copyTitle ?? t("Copy the table")} onClick={() => actions.copy(win)}>
          <ClipboardCopy size={14} />
        </WinTool>
      )}
      <WinTool title={t("Save as a file")} onClick={() => actions.file(win)}>
        <Download size={14} />
      </WinTool>
      <WinTool title={t("Save to the library")} onClick={() => actions.library(win)}>
        <BookmarkPlus size={14} />
      </WinTool>
    </>
  );
}

function bodyOptions(exp: Experiment) {
  return exp.elements.filter((e): e is Body => e.kind === "body").map((b) => ({ value: b.id, label: `(${b.label})` }));
}

function niceTicks(min: number, max: number, n = 5) {
  const span = max - min || 1;
  const raw = span / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  const step = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) out.push(+v.toPrecision(12));
  return { ticks: out, step };
}

const tickText = (v: number, step: number) => {
  // (no −0.0 for a tick that is zero but for the last digits)
  if (Math.abs(v) < step * 1e-6) v = 0;
  const d = Math.max(0, Math.min(6, -Math.floor(Math.log10(step) + 1e-9)));
  return Math.abs(v) >= 1e5 ? v.toExponential(1) : v.toFixed(d);
};

const sig = (v: number, n = 4) => (Math.abs(v) < 1e-12 ? "0" : `${+v.toPrecision(n)}`);

export function GraphView({ exp, sim, frame, win, onChange }: { exp: Experiment; sim: Sim; frame: number; win: LabWindow; onChange: (w: LabWindow) => void }) {
  const { t } = useLab();
  const opts = bodyOptions(exp);
  const b1 = win.body && opts.some((o) => o.value === win.body) ? win.body : opts[0]?.value;
  const b2 = win.body2 && opts.some((o) => o.value === win.body2) ? win.body2 : "";
  const isQ = (q?: string): q is Quantity => (QUANTITIES as readonly string[]).includes(q ?? "");
  const yq: Quantity = isQ(win.qty) ? win.qty : "v";
  const xq: Quantity = isQ(win.xqty) ? win.xqty : "t";
  const W = win.w;
  const H = win.h - 36 - 40;
  const pad = { l: 54, r: 14, t: 14, b: 32 };
  const idsKey = [b1, b2].filter(Boolean).join(",");
  const n = sim.n;
  const axesKey = JSON.stringify(axesOf(exp));
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  // the whole run (for the scale of the axes, so they do not jump) …
  const full = useMemo(
    () =>
      idsKey
        .split(",")
        .filter(Boolean)
        .map((id) => series(exp, sim, n - 1, id, xq, yq)),
    // (axesKey stands for exp.display.axes; the run and the choices are what change the points)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, n, xq, yq, idsKey, axesKey],
  );
  // … and what is drawn: up to the moment shown
  const step = Math.max(1, Math.floor(n / 900));
  const shown = full.map((s) => s.slice(0, Math.floor(frame / step) + 1).filter(finite));
  let xlo = Infinity;
  let xhi = -Infinity;
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of full)
    for (const [x, y] of s) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      xlo = Math.min(xlo, x);
      xhi = Math.max(xhi, x);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  if (xq === "t") {
    xlo = 0;
    xhi = sim.maxT;
  }
  if (!Number.isFinite(lo)) {
    lo = 0;
    hi = 1;
    xlo = 0;
    xhi = 1;
  }
  if (hi - lo < 1e-12) {
    lo -= 1;
    hi += 1;
  }
  if (xhi - xlo < 1e-12) {
    xlo -= 1;
    xhi += 1;
  }
  const padY = (hi - lo) * 0.07;
  lo -= padY;
  hi += padY;
  if (xq !== "t") {
    const padX = (xhi - xlo) * 0.05;
    xlo -= padX;
    xhi += padX;
  }
  const X = (x: number) => pad.l + ((x - xlo) / (xhi - xlo)) * (W - pad.l - pad.r);
  const Y = (y: number) => pad.t + ((hi - y) / (hi - lo)) * (H - pad.t - pad.b);
  const xt = niceTicks(xlo, xhi, Math.max(3, Math.floor(W / 80)));
  const yt = niceTicks(lo, hi, Math.max(3, Math.floor(H / 45)));
  const zeroY = Y(0) >= pad.t && Y(0) <= H - pad.b ? Y(0) : H - pad.b;
  const zeroX = X(0) >= pad.l && X(0) <= W - pad.r ? X(0) : pad.l;

  // the point under the pointer: its values and the slope of the curve there
  let probe: { px: number; py: number; x: number; y: number; slope: number | null } | null = null;
  if (hover && shown[0]?.length) {
    const s = shown[0];
    let bi = 0;
    let bd = Infinity;
    s.forEach(([x, y], i) => {
      const d = xq === "t" ? Math.abs(X(x) - hover.x) : Math.hypot(X(x) - hover.x, Y(y) - hover.y);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    const a = s[Math.max(0, bi - 1)];
    const c = s[Math.min(s.length - 1, bi + 1)];
    probe = { px: X(s[bi][0]), py: Y(s[bi][1]), x: s[bi][0], y: s[bi][1], slope: Math.abs(c[0] - a[0]) > 1e-12 ? (c[1] - a[1]) / (c[0] - a[0]) : null };
  }

  // straight line through the points shown (least squares)
  let fit: { a: number; b: number } | null = null;
  if (win.fit && shown[0] && shown[0].length > 2) {
    const s = shown[0];
    const mx = s.reduce((acc, p) => acc + p[0], 0) / s.length;
    const my = s.reduce((acc, p) => acc + p[1], 0) / s.length;
    const sxx = s.reduce((acc, p) => acc + (p[0] - mx) ** 2, 0);
    if (sxx > 1e-18) {
      const a = s.reduce((acc, p) => acc + (p[0] - mx) * (p[1] - my), 0) / sxx;
      fit = { a, b: my - a * mx };
    }
  }
  const slopeUnit = `${QTY_UNIT[yq]}/${QTY_UNIT[xq]}`;
  const qOpts = QUANTITIES.map((x) => ({ value: x, label: QTY_LABEL[x] }));

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[40px] shrink-0 items-center gap-1.5 px-2">
        <div className="w-[62px]">
          <Select value={b1 ?? ""} options={opts} onChange={(v) => onChange({ ...win, body: v })} />
        </div>
        <div className="w-[56px]">
          <Select value={yq} options={qOpts.filter((o) => o.value !== "t")} onChange={(v) => onChange({ ...win, qty: v })} />
        </div>
        <span className="text-[11px] text-faint">{t("against")}</span>
        <div className="w-[56px]">
          <Select value={xq} options={qOpts} onChange={(v) => onChange({ ...win, xqty: v === "t" ? undefined : v })} />
        </div>
        <span className="ms-1 text-[11px] text-faint">{t("compare")}</span>
        <div className="w-[66px]">
          <Select value={b2} options={[{ value: "", label: t("none") }, ...opts.filter((o) => o.value !== b1)]} onChange={(v) => onChange({ ...win, body2: v || undefined })} />
        </div>
        <span className="flex-1" />
        <WinTool title={t("Straight line through the points")} active={!!win.fit} onClick={() => onChange({ ...win, fit: !win.fit })}>
          <Spline size={14} />
        </WinTool>
      </div>
      <svg
        width={W}
        height={H}
        className="block bg-white"
        data-paper
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setHover({ x: e.clientX - r.left, y: e.clientY - r.top });
        }}
        onPointerLeave={() => setHover(null)}
      >
        {yt.ticks.map((v) => (
          <g key={`y${v}`}>
            <line x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} stroke="#eef0f4" />
            <text x={pad.l - 6} y={Y(v) + 3.5} fontSize={10} textAnchor="end" fill="#555">
              {tickText(v, yt.step)}
            </text>
          </g>
        ))}
        {xt.ticks.map((v) => (
          <g key={`x${v}`}>
            <line x1={X(v)} x2={X(v)} y1={pad.t} y2={H - pad.b} stroke="#eef0f4" />
            <text x={X(v)} y={H - pad.b + 14} fontSize={10} textAnchor="middle" fill="#555">
              {tickText(v, xt.step)}
            </text>
          </g>
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={zeroY} y2={zeroY} stroke="#333" />
        <line x1={zeroX} x2={zeroX} y1={pad.t} y2={H - pad.b} stroke="#333" />
        <text x={W - pad.r} y={H - 5} fontSize={10.5} textAnchor="end" fill="#333" fontStyle="italic">
          {qtyTitle(xq)}
        </text>
        <text x={5} y={pad.t - 2} fontSize={10.5} fill="#333" fontStyle="italic" dominantBaseline="hanging">
          {qtyTitle(yq)}
        </text>
        {xq === "t" &&
          sim.marks.map((m, k) => (
            <g key={k}>
              <line x1={X(m.t)} x2={X(m.t)} y1={pad.t} y2={H - pad.b} stroke="#d97706" strokeDasharray="4 3" />
              <text x={X(m.t) + 3} y={pad.t + 22 + (k % 3) * 11} fontSize={9} fill="#b45309">
                {changeText(m.change, exp, t)}
              </text>
            </g>
          ))}
        {shown.map((s, k) => (
          <path key={k} d={s.map(([x, y], i) => `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join("")} fill="none" stroke={SERIES[k]} strokeWidth={1.9} strokeLinejoin="round" />
        ))}
        {shown.map((s, k) => (s.length ? <circle key={`now${k}`} cx={X(s[s.length - 1][0])} cy={Y(s[s.length - 1][1])} r={3.2} fill={SERIES[k]} /> : null))}
        {fit && (
          <g>
            <line x1={X(xlo)} y1={Y(fit.a * xlo + fit.b)} x2={X(xhi)} y2={Y(fit.a * xhi + fit.b)} stroke="#059669" strokeWidth={1.3} strokeDasharray="6 3" clipPath={`inset(${pad.t}px ${pad.r}px ${pad.b}px ${pad.l}px)`} />
            <text x={W - pad.r - 4} y={pad.t + 10} fontSize={10.5} textAnchor="end" fill="#047857" fontWeight={600}>
              {QTY_LABEL[yq]} = {sig(fit.a)}·{QTY_LABEL[xq]} {fit.b >= 0 ? "+" : "−"} {sig(Math.abs(fit.b))}
            </text>
          </g>
        )}
        {shown.length > 1 &&
          shown.map((_, k) => (
            <text key={k} x={pad.l + 8 + k * 46} y={H - pad.b - 8} fontSize={10} fill={SERIES[k]}>
              ● {opts.find((o) => o.value === idsKey.split(",")[k])?.label}
            </text>
          ))}
        {probe && (
          <g pointerEvents="none">
            <line x1={probe.px} x2={probe.px} y1={pad.t} y2={H - pad.b} stroke="#94a3b8" strokeDasharray="2 2" />
            <line x1={pad.l} x2={W - pad.r} y1={probe.py} y2={probe.py} stroke="#94a3b8" strokeDasharray="2 2" />
            <circle cx={probe.px} cy={probe.py} r={4} fill="#fff" stroke={SERIES[0]} strokeWidth={2} />
            <g transform={`translate(${Math.min(W - 158, probe.px + 10)},${Math.max(pad.t + 2, probe.py - 48)})`}>
              <rect width={148} height={probe.slope === null ? 30 : 43} rx={5} fill="#1f2937" opacity={0.93} />
              <text x={7} y={13} fontSize={10} fill="#fff">
                {QTY_LABEL[xq]} = {sig(probe.x)} {QTY_UNIT[xq]}
              </text>
              <text x={7} y={25} fontSize={10} fill="#fff">
                {QTY_LABEL[yq]} = {sig(probe.y)} {QTY_UNIT[yq]}
              </text>
              {probe.slope !== null && (
                <text x={7} y={37} fontSize={10} fill="#a7f3d0">
                  {t("slope")} = {sig(probe.slope, 3)} {slopeUnit}
                </text>
              )}
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}

// ---------- the four graphs of a motion: x, y, vx, vy against t ----------

/** the colour of each cell of the graphs window */
const MOTION_COLORS = ["#2563eb", "#16a34a", "#db2777", "#ea580c"];

/** x(t), y(t), vx(t), vy(t) of one object, side by side on the same time axis, drawn as the run goes. The pointer reads the
 *  four values at one moment. When the acceleration stays the same all along (a projectile without air), the equation of
 *  each graph is written on it, with the numbers of this throw. */
export function MotionView({ exp, sim, frame, win, onChange }: { exp: Experiment; sim: Sim; frame: number; win: LabWindow; onChange: (w: LabWindow) => void }) {
  const { t } = useLab();
  const opts = bodyOptions(exp).filter((o) => !exp.elements.some((e) => e.id === o.value && e.kind === "body" && e.fixed));
  const b1 = win.body && opts.some((o) => o.value === win.body) ? win.body : opts[0]?.value;
  const showEq = win.fit !== false;
  const n = sim.n;
  const axesKey = JSON.stringify(axesOf(exp));
  const [hoverT, setHoverT] = useState<number | null>(null);
  const cols = motionCols(exp, win);
  const colsKey = cols.join(",");
  const full = useMemo(
    () => cols.map((q) => (b1 ? series(exp, sim, n - 1, b1, "t", q) : [])),
    // (axesKey stands for exp.display.axes, colsKey for the quantities; the run and the object are what change the points)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, n, b1, axesKey, colsKey],
  );
  // the limit speed of a fall in the air, drawn on a graph of the speed
  const body = exp.elements.find((e): e is Body => e.id === b1 && e.kind === "body");
  const vlim = body ? limitSpeed(exp, body) : null;
  // the tangent at the origin on a graph of the speed (v or vᵧ)
  const showTan = win.tangent !== false;
  const hasSpeed = cols.some((q) => q === "v" || q === "vy");
  // the equations: only when the acceleration is the same from start to end (checked on the run itself)
  // (axesKey stands for exp.display.axes)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const eqs = useMemo(() => (b1 ? motionEquations(exp, sim, b1) : null), [sim, n, b1, axesKey]);
  const step = Math.max(1, Math.floor(n / 900));
  const upTo = Math.floor(frame / step) + 1;
  const W = win.w;
  const H = win.h - 36 - 36;
  const cw = Math.floor(W / 2);
  const ch = Math.floor(H / 2);
  const pad = { l: 46, r: 12, t: 24, b: 24 };
  const tMax = sim.maxT || 1;
  const X = (x: number) => pad.l + (x / tMax) * (cw - pad.l - pad.r);
  const cell = (k: number) => {
    const q = cols[k];
    const m = { q, name: QTY_NAME[q], unit: QTY_UNIT[q], color: MOTION_COLORS[k] };
    const s = full[k];
    // the line of v_lim (−v_lim for vᵧ, the ball going down) on a speed graph
    const lim = vlim !== null && (q === "v" || q === "vy") ? (q === "v" ? vlim : -vlim) : null;
    let lo = Infinity;
    let hi = -Infinity;
    for (const [, y] of s) {
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    if (!Number.isFinite(lo)) {
      lo = 0;
      hi = 1;
    }
    // zero always in sight (and v_lim); a flat line gets some room
    lo = Math.min(lo, 0, lim ?? 0);
    hi = Math.max(hi, 0, lim ?? 0);
    if (hi - lo < 1e-9) {
      lo -= 1;
      hi += 1;
    }
    const py = (hi - lo) * 0.08;
    lo -= py;
    hi += py;
    const Y = (y: number) => pad.t + ((hi - y) / (hi - lo)) * (ch - pad.t - pad.b);
    const xt = niceTicks(0, tMax, Math.max(2, Math.floor(cw / 70)));
    const yt = niceTicks(lo, hi, Math.max(2, Math.floor(ch / 34)));
    const shown = s.slice(0, upTo);
    const now = shown[shown.length - 1];
    // the value at the moment pointed at
    let probe: [number, number] | null = null;
    if (hoverT !== null && shown.length) {
      let best = shown[0];
      for (const p of shown) if (Math.abs(p[0] - hoverT) < Math.abs(best[0] - hoverT)) best = p;
      probe = best;
    }
    const zeroY = Y(0);
    // the tangent at t = 0: from v(0) with the slope of the start, up to v_lim (at τ) or to the edge of the graph
    const tg = showTan && b1 ? speedTangent(exp, sim, b1, q) : null;
    let tan: { v0: number; slope: number; tau: number | null; tEnd: number } | null = null;
    if (tg && Math.abs(tg.slope) > 1e-12) {
      const edge = tg.slope > 0 ? hi : lo;
      const tau = tg.tau !== null && tg.tau <= tMax ? tg.tau : null;
      tan = { v0: tg.v0, slope: tg.slope, tau, tEnd: Math.min(tMax, tau ?? Infinity, (edge - tg.v0) / tg.slope) };
    }
    return (
      <svg key={m.q} width={cw} height={ch} className="block" style={{ position: "absolute", left: (k % 2) * cw, top: Math.floor(k / 2) * ch }}>
        {yt.ticks.map((v) => (
          <g key={`y${v}`}>
            <line x1={pad.l} x2={cw - pad.r} y1={Y(v)} y2={Y(v)} stroke="#eef0f4" />
            <text x={pad.l - 5} y={Y(v) + 3.5} fontSize={9.5} textAnchor="end" fill="#555">
              {tickText(v, yt.step)}
            </text>
          </g>
        ))}
        {xt.ticks.map((v) => (
          <g key={`x${v}`}>
            <line x1={X(v)} x2={X(v)} y1={pad.t} y2={ch - pad.b} stroke="#eef0f4" />
            {/* (the last number would run into "t (s)") */}
            {X(v) < cw - pad.r - 24 && (
              <text x={X(v)} y={ch - pad.b + 13} fontSize={9.5} textAnchor="middle" fill="#555">
                {tickText(v, xt.step)}
              </text>
            )}
          </g>
        ))}
        <line x1={pad.l} x2={cw - pad.r} y1={zeroY} y2={zeroY} stroke="#333" />
        <line x1={pad.l} x2={pad.l} y1={pad.t} y2={ch - pad.b} stroke="#333" />
        <text x={cw - pad.r} y={ch - 4} fontSize={10} textAnchor="end" fill="#333" fontStyle="italic">
          t (s)
        </text>
        {showEq && eqs?.[q] && (
          <text x={cw - pad.r} y={15} fontSize={11} textAnchor="end" fill="#111" fontStyle="italic">
            {eqs[q]}
          </text>
        )}
        {tan && (
          <g pointerEvents="none">
            <line x1={X(0)} y1={Y(tan.v0)} x2={X(tan.tEnd)} y2={Y(tan.v0 + tan.slope * tan.tEnd)} stroke="#334155" strokeWidth={1.4} strokeDasharray="5 3" />
            {/* its text in the header line of the graph, where the equation goes (none then: the tangent is the line itself) */}
            {!(showEq && eqs?.[q]) && (
              <text x={cw - pad.r} y={15} fontSize={10.5} textAnchor="end" fill="#334155" fontStyle="italic">
                {t("tangent at t = 0")}: {t("slope")} {sig(tan.slope, 3)} m/s²
              </text>
            )}
            {tan.tau !== null && (
              <g>
                <line x1={X(tan.tau)} y1={Y(lim!)} x2={X(tan.tau)} y2={zeroY} stroke="#334155" strokeWidth={1} strokeDasharray="2 3" />
                <circle cx={X(tan.tau)} cy={Y(lim!)} r={2.6} fill="#334155" />
                <text x={X(tan.tau) + 4} y={zeroY + (lim! > 0 ? -5 : 12)} fontSize={10.5} fill="#111" fontStyle="italic" fontWeight={600}>
                  τ = {sig(tan.tau, 3)} s
                </text>
              </g>
            )}
          </g>
        )}
        {lim !== null && (
          <g>
            <line x1={pad.l} x2={cw - pad.r} y1={Y(lim)} y2={Y(lim)} stroke="#7c3aed" strokeWidth={1.3} strokeDasharray="6 4" />
            <text x={cw - pad.r - 2} y={Y(lim) + (lim > 0 ? -4 : 12)} fontSize={10} textAnchor="end" fill="#6d28d9" fontStyle="italic">
              {lim > 0 ? "v_lim" : "−v_lim"} = {sig(Math.abs(lim))} m/s
            </text>
          </g>
        )}
        <path d={shown.map(([x, y], i) => `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join("")} fill="none" stroke={m.color} strokeWidth={2} strokeLinejoin="round" />
        {now && <circle cx={X(now[0])} cy={Y(now[1])} r={3.2} fill={m.color} />}
        {probe && (
          <g pointerEvents="none">
            <line x1={X(probe[0])} x2={X(probe[0])} y1={pad.t} y2={ch - pad.b} stroke="#94a3b8" strokeDasharray="2 2" />
            <circle cx={X(probe[0])} cy={Y(probe[1])} r={3.8} fill="#fff" stroke={m.color} strokeWidth={2} />
            <g transform={`translate(${Math.min(cw - pad.r - 92, X(probe[0]) + 7)},${Math.max(pad.t, Math.min(ch - pad.b - 18, Y(probe[1]) - 22))})`}>
              <rect width={88} height={17} rx={4} fill="#1f2937" opacity={0.92} />
              <text x={6} y={12} fontSize={10} fill="#fff">
                {m.name} = {sig(probe[1])} {m.unit}
              </text>
            </g>
          </g>
        )}
        {/* the cells are separated by a hairline */}
        {k % 2 === 0 && <line x1={cw - 0.5} x2={cw - 0.5} y1={0} y2={ch} stroke="#e5e7eb" />}
        {k < 2 && <line x1={0} x2={cw} y1={ch - 0.5} y2={ch - 0.5} stroke="#e5e7eb" />}
      </svg>
    );
  };
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[36px] shrink-0 items-center gap-1.5 px-2">
        {opts.length > 1 && (
          <div className="w-[70px]">
            <Select value={b1 ?? ""} options={opts} onChange={(v) => onChange({ ...win, body: v })} />
          </div>
        )}
        <span className="truncate text-[11px] text-faint">{hoverT !== null ? `t = ${sig(hoverT)} s` : ""}</span>
        <span className="flex-1" />
        {hasSpeed && (
          <WinTool title={t("Tangent at the origin")} active={showTan} onClick={() => onChange({ ...win, tangent: showTan ? false : undefined })}>
            <TrendingUp size={14} />
          </WinTool>
        )}
        <WinTool title={eqs ? t("Equations of the graphs") : t("No equations: the acceleration changes during the run")} active={showEq && !!eqs} onClick={() => onChange({ ...win, fit: !showEq })}>
          <Sigma size={14} />
        </WinTool>
      </div>
      <div
        className="relative min-h-0 flex-1 bg-white"
        data-paper
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const lx = (e.clientX - r.left) % cw;
          const tt = ((lx - pad.l) / (cw - pad.l - pad.r)) * tMax;
          setHoverT(tt >= 0 && tt <= tMax ? tt : null);
        }}
        onPointerLeave={() => setHoverT(null)}
      >
        {[0, 1, 2, 3].map(cell)}
        {/* the name of each graph: a choice of the quantity it shows */}
        {cols.map((q, k) => (
          <select
            key={k}
            aria-label={`${t("Graph")} ${k + 1}`}
            value={q}
            onChange={(e) => onChange({ ...win, cols: cols.map((c, j) => (j === k ? e.target.value : c)) })}
            onPointerMove={(e) => e.stopPropagation()}
            className="absolute h-[20px] cursor-pointer rounded border-0 bg-transparent ps-0.5 text-[11.5px] font-bold italic outline-none hover:bg-black/5"
            style={{ left: (k % 2) * cw + 4, top: Math.floor(k / 2) * ch + 2, color: MOTION_COLORS[k] }}
          >
            {QUANTITIES.filter((x) => x !== "t").map((x) => (
              <option key={x} value={x}>
                {QTY_NAME[x]} ({QTY_UNIT[x]})
              </option>
            ))}
          </select>
        ))}
      </div>
    </div>
  );
}

export function TableView({ exp, sim, frame, win, onChange, playing }: { exp: Experiment; sim: Sim; frame: number; win: LabWindow; onChange: (w: LabWindow) => void; playing: boolean }) {
  const { t } = useLab();
  const opts = bodyOptions(exp);
  const b = win.body && opts.some((o) => o.value === win.body) ? win.body : opts[0]?.value;
  const cols = (win.cols?.length ? win.cols : TABLE_DEFAULT) as Quantity[];
  const [menu, setMenu] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const cells = tableCells(exp, sim, frame, { ...win, body: b });
  const dec = exp.display.decimals;
  const every = Math.max(1, Math.round(exp.display.tau / sim.dt));
  const marks = [...sim.marks];
  const rows: ReactNode[] = [];
  cells.slice(1).forEach((r, k) => {
    while (marks.length && marks[0].index <= k * every) {
      const m = marks.shift()!;
      rows.push(
        <tr key={`m${m.index}`} className="bg-(--lab-orange-soft) text-(--lab-orange)">
          <td colSpan={cols.length + 2} className="px-2 py-1 text-left text-[11px]">
            t = {m.t.toFixed(dec)} s · {changeText(m.change, exp, t)}
          </td>
        </tr>,
      );
    }
    rows.push(
      <tr key={k} className="odd:bg-subtle/60">
        <td className="px-2 py-0.5 text-left text-faint">
          {r[0].replace(/\d+$/, "")}
          <sub>{k}</sub>
        </td>
        {r.slice(1).map((c, j) => (
          <td key={j} className="px-2 py-0.5">
            {c}
          </td>
        ))}
      </tr>,
    );
  });
  useEffect(() => {
    if (playing && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [frame, playing]);
  const toggle = (q: Quantity) => {
    const next = cols.includes(q) ? cols.filter((c) => c !== q) : QUANTITIES.filter((c) => c !== "t" && (cols.includes(c) || c === q));
    onChange({ ...win, cols: next.length ? next : cols });
  };
  return (
    <div className="flex h-full flex-col">
      <div className="relative flex h-[40px] shrink-0 items-center gap-2 px-2 text-[11px] text-faint">
        <div className="w-[70px]">
          <Select value={b ?? ""} options={opts} onChange={(v) => onChange({ ...win, body: v })} />
        </div>
        <button type="button" onClick={() => setMenu(!menu)} className="h-7 rounded-md bg-(--lab-track) px-2.5 text-[12px] font-medium text-ink transition-colors hover:bg-(--lab-track-hover)">
          {t("Columns")} ▾
        </button>
        <span className="truncate">{t("one row every τ = {tau} s", { tau: +exp.display.tau.toPrecision(4) })}</span>
        {menu && (
          <div className="lab-menu absolute top-9 left-[84px] z-10 grid grid-cols-3 gap-x-3 gap-y-1 rounded-xl p-3" onMouseLeave={() => setMenu(false)}>
            {QUANTITIES.filter((q) => q !== "t").map((q) => (
              <label key={q} className="flex items-center gap-1.5 text-xs text-ink">
                <input type="checkbox" checked={cols.includes(q)} onChange={() => toggle(q)} className="accent-[var(--color-accent)]" />
                {QTY_LABEL[q]}
              </label>
            ))}
          </div>
        )}
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-right text-[11px] tabular-nums text-ink">
          <thead className="sticky top-0 bg-surface text-muted shadow-[0_1px_0_var(--color-line)]">
            <tr>
              {(cells[0] ?? []).map((h, i) => (
                <th key={i} className="px-2 py-1 font-medium whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
    </div>
  );
}

const INSTRUMENT_NAME: Record<string, string> = { stopwatch: "Stopwatch", ruler: "Ruler", dynamometer: "Dynamometer", protractor: "Protractor" };

export function InstrumentsView({ exp, sim, frame, onToggle }: { exp: Experiment; sim: Sim; frame: number; onToggle: (id: string, key: "hidden" | "noReadout") => void }) {
  const { t } = useLab();
  const dec = exp.display.decimals;
  const time = frame * sim.dt;
  const byId = new Map(exp.elements.map((e) => [e.id, e] as const));
  const pos = (id: string) => {
    const bi = sim.bodyIndex(id);
    return bi >= 0 ? { x: sim.get(frame, bi, BF.x), y: sim.get(frame, bi, BF.y) } : null;
  };
  const rows: { key: string; name: string; value: string; el?: Element }[] = [];
  const isInstrument = (e: Element): e is Extract<Element, { kind: "stopwatch" | "ruler" | "dynamometer" | "protractor" }> => e.kind in INSTRUMENT_NAME;
  if (!exp.elements.some((e) => e.kind === "stopwatch")) rows.push({ key: "time", name: t("Time"), value: `${time.toFixed(dec)} s` });
  exp.elements.forEach((e) => {
    if (isInstrument(e)) {
      const value = e.kind === "stopwatch" ? `${time.toFixed(dec)} s` : e.kind === "ruler" ? `${e.length.toFixed(dec)} m` : e.kind === "protractor" ? `${+e.angle.toFixed(1)}°` : `${readDynamometer(e.target, exp, sim, frame).toFixed(dec)} N`;
      rows.push({ key: e.id, name: t(INSTRUMENT_NAME[e.kind]), value, el: e });
    }
  });
  exp.elements.forEach((e) => {
    if (e.kind === "body") {
      const bi = sim.bodyIndex(e.id);
      rows.push({ key: e.id, name: `${t("Speed")} (${e.label})`, value: `${Math.hypot(sim.get(frame, bi, BF.vx), sim.get(frame, bi, BF.vy)).toFixed(dec)} m/s` });
    }
    if (e.kind === "rope") {
      const ri = sim.ropeIndex(e.id);
      if (ri >= 0) rows.push({ key: e.id, name: t("Tension of the rope"), value: `${sim.tension(frame, ri).toFixed(dec)} N` });
    }
    if (e.kind === "spring") {
      const A = endPoint(e.a, byId, pos);
      const B = endPoint(e.b, byId, pos);
      if (A && B) {
        const L = Math.hypot(B.x - A.x, B.y - A.y);
        rows.push({ key: e.id, name: t("Spring length"), value: `${L.toFixed(dec)} m (Δl = ${(L - e.l0).toFixed(dec)} m)` });
      }
    }
  });
  return (
    <div className="h-full overflow-auto p-2">
      <table className="w-full text-xs text-ink">
        <tbody>
          {rows.map((r) => {
            const inst = r.el && isInstrument(r.el) ? r.el : null;
            if (inst?.noReadout)
              return (
                <tr key={r.key} className="border-b border-line text-faint last:border-0">
                  <td className="py-1.5 pe-2">{r.name}</td>
                  <td className="py-1.5 text-end">
                    <button type="button" className="underline" onClick={() => onToggle(inst.id, "noReadout")}>
                      {t("show reading")}
                    </button>
                  </td>
                </tr>
              );
            return (
              <tr key={r.key} className="border-b border-line last:border-0">
                <td className="py-1.5 pe-2 text-muted">{r.name}</td>
                <td className="py-1.5 text-end font-medium tabular-nums">{r.value}</td>
                <td className="w-[52px] py-1 ps-1 text-end">
                  {inst && (
                    <span className="inline-flex">
                      <button type="button" title={inst.hidden ? t("Show it in the scene") : t("Hide it in the scene")} onClick={() => onToggle(inst.id, "hidden")} className="grid h-6 w-6 place-items-center rounded text-muted hover:bg-hover">
                        {inst.hidden ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      <button type="button" title={t("Hide this reading")} onClick={() => onToggle(inst.id, "noReadout")} className="grid h-6 w-6 place-items-center rounded text-muted hover:bg-hover">
                        <X size={12} />
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function EnergyView({ exp, sim, frame, win, onChange }: { exp: Experiment; sim: Sim; frame: number; win: LabWindow; onChange: (w: LabWindow) => void }) {
  const { t } = useLab();
  const opts = bodyOptions(exp);
  const b = win.body && opts.some((o) => o.value === win.body) ? win.body : opts[0]?.value;
  const bi = b ? sim.bodyIndex(b) : -1;
  const fr = axesFrame(exp);
  const dec = exp.display.decimals;
  const n = sim.n;
  const axesKey = JSON.stringify(axesOf(exp));
  const max = useMemo(() => {
    let m = 1e-12;
    if (bi < 0) return m;
    const f = axesFrame(exp);
    for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 400))) {
      const e = energy(sim, exp, f, i, bi);
      m = Math.max(m, Math.abs(e.ec), Math.abs(e.ep), Math.abs(e.em));
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim, n, bi, axesKey]);
  if (bi < 0) return null;
  const e = energy(sim, exp, fr, frame, bi);
  const bars: [string, number, string][] = [
    [t("Kinetic Ec"), e.ec, "#2563eb"],
    [t("Potential Ep"), e.ep, "#16a34a"],
    [t("Mechanical Em"), e.em, "#6b7280"],
  ];
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <div className="w-[76px]">
        <Select value={b ?? ""} options={opts} onChange={(v) => onChange({ ...win, body: v })} />
      </div>
      {bars.map(([name, val, col]) => (
        <div key={name} className="text-xs text-ink">
          <div className="flex justify-between">
            <span className="text-muted">{name}</span>
            <span className="tabular-nums">{val.toFixed(dec)} J</span>
          </div>
          <div className="mt-1 h-3 rounded bg-subtle">
            <div className="h-3 rounded" style={{ width: `${Math.min(100, (Math.abs(val) / max) * 100)}%`, background: col, opacity: val < 0 ? 0.5 : 1 }} />
          </div>
        </div>
      ))}
      <p className="text-[11px] text-faint">{t("Ep = 0 at the origin of the axes.")}</p>
    </div>
  );
}
