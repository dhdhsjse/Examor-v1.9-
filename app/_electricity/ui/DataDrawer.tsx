"use client";
// Electricity Lab: the data drawer — Record takes every instrument's reading into a table row; the graph plots one column
// against another with the straight line that fits best (U = f(I) gives R as its slope).

import { Circle, Trash2, X } from "lucide-react";
import { useRef } from "react";
import { defOf } from "../catalog/parts";
import { type BenchDoc, type DataRow, type FitModel, newId } from "../core/doc";
import type { V3 } from "../core/field";
import { type Solution, reader } from "../core/solver";
import { clockStore } from "../core/clock";
import { benchStore, edit } from "../core/store";
import { S } from "../strings";
import { elementSvg, svgToPng, tablePng, toExam } from "./exports";

/** a value in its best unit (mA under 1 A, kΩ from 1000 Ω) */
export function fmtValue(v: number | null | undefined, unit: string): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (unit === "A" && a < 1) return `${+(v * 1000).toPrecision(3)} mA`;
  if (unit === "Ω" && a >= 1000) return `${+(v / 1000).toPrecision(3)} kΩ`;
  return `${+v.toPrecision(3)} ${unit}`;
}

/** one row: every instrument's reading now, and the bench time */
export function makeRow(doc: BenchDoc, sol: Solution, rms: Solution | undefined, field: ((at: V3) => V3) | undefined, t: number): DataRow {
  const v: DataRow["v"] = {};
  for (const m of doc.parts) {
    const def = defOf(m.kind);
    if (!def?.reading) continue;
    const r = def.reading(m, reader(sol, m.id), field, rms && reader(rms, m.id));
    v[m.id] = { value: r.value, unit: r.unit };
  }
  return { id: newId("row"), t, v };
}

/** least squares line y = a·x + b (null with fewer than two different x) */
export function fitLine(pts: { x: number; y: number }[]): { a: number; b: number } | null {
  if (pts.length < 2) return null;
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  const sxx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (sxx < 1e-30) return null;
  const a = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx;
  return { a, b: my - a * mx };
}

/** an exponential through the points, from the first one's time t0:
 *    rise — y = A·(1 − e^(−(t − t0)/τ))   (a capacitor charging, a coil's current growing)
 *    fall — y = A·e^(−(t − t0)/τ)         (a capacitor discharging, a coil's current dying)
 *  τ is searched (A follows from it by least squares); null with fewer than three points */
export function fitExp(pts: { x: number; y: number }[], kind: "rise" | "fall"): { a: number; tau: number; t0: number } | null {
  if (pts.length < 3) return null;
  const t0 = Math.min(...pts.map((p) => p.x));
  const span = Math.max(...pts.map((p) => p.x)) - t0;
  if (span <= 0) return null;
  const g = (t: number, tau: number) => (kind === "rise" ? 1 - Math.exp(-(t - t0) / tau) : Math.exp(-(t - t0) / tau));
  const best = (tau: number) => {
    let sgy = 0;
    let sgg = 0;
    for (const p of pts) {
      const k = g(p.x, tau);
      sgy += k * p.y;
      sgg += k * k;
    }
    const a = sgg > 0 ? sgy / sgg : 0;
    const err = pts.reduce((e, p) => e + (p.y - a * g(p.x, tau)) ** 2, 0);
    return { a, err };
  };
  // a coarse search over τ (log steps), then a golden-section search around the best
  let lo = Math.log(span / 2000);
  let hi = Math.log(span * 20);
  let bestK = lo;
  let bestErr = Infinity;
  for (let k = 0; k <= 200; k++) {
    const l = lo + ((hi - lo) * k) / 200;
    const e = best(Math.exp(l)).err;
    if (e < bestErr) {
      bestErr = e;
      bestK = l;
    }
  }
  const step = (hi - lo) / 200;
  lo = bestK - step;
  hi = bestK + step;
  const r = (Math.sqrt(5) - 1) / 2;
  for (let k = 0; k < 60; k++) {
    const m1 = hi - r * (hi - lo);
    const m2 = lo + r * (hi - lo);
    if (best(Math.exp(m1)).err < best(Math.exp(m2)).err) hi = m2;
    else lo = m1;
  }
  const tau = Math.exp((lo + hi) / 2);
  return { a: best(tau).a, tau, t0 };
}

const fmtTau = (s: number) => (s < 1 ? `${+(s * 1000).toPrecision(3)} ms` : `${+s.toPrecision(3)} s`);

/** the unit of a slope: V per A is Ω, A per V is S */
const slopeUnit = (yu: string, xu: string) => (yu === "V" && xu === "A" ? "Ω" : yu === "A" && xu === "V" ? "S" : `${yu}/${xu}`);

export function DataDrawer({
  doc,
  sol,
  rms,
  field,
  onClose,
  autoEvery,
  setAutoEvery,
  onNotice,
}: {
  doc: BenchDoc;
  sol: Solution;
  rms?: Solution;
  field?: (at: V3) => V3;
  onClose: () => void;
  /** record by itself every this many bench seconds (0: off) */
  autoEvery: number;
  setAutoEvery: (s: number) => void;
  onNotice: (n: string) => void;
}) {
  const timedBench = doc.parts.some((p) => defOf(p.kind)?.timed);
  const meters = doc.parts.filter((p) => defOf(p.kind)?.reading);
  const { rows, x, y } = doc.data;
  // columns: meters on the bench now, and any recorded before that are gone
  const cols = (() => {
    const ids = new Set<string>(meters.map((m) => m.id));
    const timed = rows.some((r) => r.t !== undefined && r.t > 0);
    for (const r of rows) for (const id of Object.keys(r.v)) ids.add(id);
    const list = [...ids].map((id) => {
      const p = doc.parts.find((q) => q.id === id);
      const unit = rows.find((r) => r.v[id])?.v[id]?.unit ?? (p ? (defOf(p.kind)?.reading?.(p, reader(sol, p.id), field, rms && reader(rms, p.id)).unit ?? "") : "");
      return { id, label: p?.label ?? "?", unit };
    });
    return timed ? [{ id: "t", label: "t", unit: "s" }, ...list] : list;
  })();

  const record = () => {
    const row = makeRow(doc, sol, rms, field, clockStore.get().t);
    benchStore.change((d) => edit.setData(d, (dd) => ({ ...dd, rows: [...dd.rows, row] })));
  };

  // the table as text (for a spreadsheet or a table) and as a picture
  const cellText = (r: DataRow, c: { id: string; unit: string }) =>
    c.id === "t" ? `${(r.t ?? 0).toFixed(2)}` : r.v[c.id]?.value === null || r.v[c.id] === undefined ? "" : String(+r.v[c.id].value!.toPrecision(4));
  const copyTable = async () => {
    const text = [cols.map((c) => `${c.label} (${c.unit})`).join("\t"), ...rows.map((r) => cols.map((c) => cellText(r, c)).join("\t"))].join("\n");
    await navigator.clipboard?.writeText(text).catch(() => {});
    onNotice(S.data.copied);
  };
  const tableToExam = async () => {
    const pic = tablePng(
      cols.map((c) => `${c.label} (${c.unit})`),
      rows.map((r) => cols.map((c) => (c.id === "t" ? `${(r.t ?? 0).toFixed(1)}` : fmtValue(r.v[c.id]?.value, r.v[c.id]?.unit ?? c.unit)))),
    );
    onNotice((await toExam(doc, "table", pic.url, pic.w / pic.h)) ? S.file.added : S.file.failed);
  };
  const plotRef = useRef<HTMLDivElement>(null);
  const graphToExam = async () => {
    const el = plotRef.current?.querySelector("svg");
    if (!el) return;
    const s = elementSvg(el);
    onNotice((await toExam(doc, "graph", await svgToPng(s.svg, s.w, s.h, 3), s.w / s.h)) ? S.file.added : S.file.failed);
  };

  const xc = cols.find((c) => c.id === x) ?? cols[0];
  const yc = cols.find((c) => c.id === y) ?? cols[1];
  const pts =
    xc && yc
      ? rows.flatMap((r) => {
          const a = xc.id === "t" ? (r.t ?? null) : r.v[xc.id]?.value;
          const b = yc.id === "t" ? (r.t ?? null) : r.v[yc.id]?.value;
          return a === null || a === undefined || b === null || b === undefined ? [] : [{ x: a, y: b }];
        })
      : [];
  const model: FitModel = (xc?.id === "t" && doc.data.model) || "line";
  const fit = model === "line" ? fitLine(pts) : null;
  const exp = model === "line" ? null : fitExp(pts, model);
  const setModel = (m: FitModel) => benchStore.change((d) => edit.setData(d, (dd) => ({ ...dd, model: m })));

  return (
    <div className="flex h-64 shrink-0 border-t border-(--e-sep) bg-(--e-panel)" data-testid="data-drawer">
      <div className="flex w-[46%] min-w-0 flex-col">
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="text-[13px] font-semibold">{S.data.title}</div>
          <button
            onClick={record}
            disabled={!meters.length}
            className="ml-2 flex items-center gap-1.5 rounded-full bg-(--e-accent) px-3 py-1 text-[12px] font-medium text-(--e-on-accent) hover:bg-(--e-accent-hover) disabled:opacity-40"
          >
            <Circle size={10} fill="currentColor" />
            {S.data.record}
          </button>
          {timedBench && (
            <label className="flex items-center gap-1 text-[12px] font-medium text-(--e-ink-2)">
              {S.data.every}
              <select
                className="rounded-[7px] bg-(--e-field) px-2 py-0.5 hover:bg-(--e-field-hover) text-[12px] font-medium text-(--e-ink) outline-none"
                value={autoEvery}
                onChange={(e) => setAutoEvery(Number(e.target.value))}
              >
                {[0, 0.01, 0.05, 0.1, 0.5, 1, 10, 30, 60].map((s) => (
                  <option key={s} value={s}>
                    {s ? `${s} s` : S.data.off}
                  </option>
                ))}
              </select>
            </label>
          )}
          {rows.length > 0 && (
            <button onClick={() => benchStore.change((d) => edit.setData(d, (dd) => ({ ...dd, rows: [] })))} className="rounded-full px-2 py-1 text-[12px] font-medium text-(--e-red-ink) hover:bg-(--e-red-soft)">
              {S.data.clear}
            </button>
          )}
          {rows.length > 0 && (
            <>
              <button onClick={() => void copyTable()} className="ml-auto rounded-full px-2 py-1 text-[12px] font-medium text-(--e-accent-ink) hover:bg-(--e-hover)">
                {S.data.copyTable}
              </button>
              <button onClick={() => void tableToExam()} className="rounded-full px-2 py-1 text-[12px] font-medium text-(--e-accent-ink) hover:bg-(--e-hover)">
                {S.data.tableToExam}
              </button>
            </>
          )}
          <button onClick={onClose} title={S.close} className={`${rows.length ? "" : "ml-auto"} grid h-7 w-7 place-items-center rounded-full bg-(--e-field) text-(--e-soft) hover:bg-(--e-field-hover)`}>
            <X size={14} strokeWidth={2.4} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-3 pb-2">
          {cols.length === 0 ? (
            <div className="py-6 text-center text-[12px] text-(--e-soft)">{S.data.noMeters}</div>
          ) : (
            <table className="w-full border-collapse text-[12px] tabular-nums" data-testid="data-table">
              <thead>
                <tr className="text-left text-(--e-soft)">
                  <th className="w-8 py-1 font-medium">#</th>
                  {cols.map((c) => (
                    <th key={c.id} className="py-1 font-medium">
                      {c.label} ({c.unit})
                    </th>
                  ))}
                  <th className="w-6" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.id} className="border-t border-(--e-sep)">
                    <td className="py-1 text-(--e-soft)">{i + 1}</td>
                    {cols.map((c) => (
                      <td key={c.id} className="py-1 font-medium">
                        {c.id === "t" ? `${(r.t ?? 0).toFixed(1)} s` : fmtValue(r.v[c.id]?.value, r.v[c.id]?.unit ?? c.unit)}
                      </td>
                    ))}
                    <td>
                      <button
                        title={S.data.deleteRow}
                        onClick={() => benchStore.change((d) => edit.setData(d, (dd) => ({ ...dd, rows: dd.rows.filter((q) => q.id !== r.id) })))}
                        className="rounded p-0.5 text-(--e-faint) hover:bg-(--e-red-soft) hover:text-(--e-red-ink)"
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col border-l border-(--e-sep)">
        <div className="flex items-center gap-2 px-3 py-2 text-[12px] font-medium">
          {cols.length >= 2 && (
            <>
              <AxisPick label={S.data.y} value={yc?.id} cols={cols} onChange={(id) => benchStore.change((d) => edit.setData(d, (dd) => ({ ...dd, y: id })))} />
              <AxisPick label={S.data.x} value={xc?.id} cols={cols} onChange={(id) => benchStore.change((d) => edit.setData(d, (dd) => ({ ...dd, x: id })))} />
            </>
          )}
          {pts.length > 0 && (
            <button onClick={() => void graphToExam()} className="rounded-full px-2 py-0.5 text-[12px] font-medium text-(--e-accent-ink) hover:bg-(--e-hover)">
              {S.data.graphToExam}
            </button>
          )}
          {xc?.id === "t" && pts.length > 0 && (
            <select
              aria-label={S.data.model}
              title={S.data.model}
              className="rounded-[7px] bg-(--e-field) px-2 py-0.5 hover:bg-(--e-field-hover) text-[12px] font-medium text-(--e-ink) outline-none"
              value={model}
              onChange={(e) => setModel(e.target.value as FitModel)}
              data-testid="fit-model"
            >
              <option value="line">{S.data.fitLine}</option>
              <option value="rise">{S.data.fitRise}</option>
              <option value="fall">{S.data.fitFall}</option>
            </select>
          )}
          {fit && xc && yc && (
            <span className="ml-auto tabular-nums text-(--e-ink)" data-testid="fit">
              {S.data.slope} = {+fit.a.toPrecision(3)} {slopeUnit(yc.unit, xc.unit)}
            </span>
          )}
          {exp && yc && (
            <span className="ml-auto whitespace-nowrap tabular-nums text-(--e-ink)" data-testid="fit">
              τ = {fmtTau(exp.tau)} · A = {fmtValue(exp.a, yc.unit)}
            </span>
          )}
        </div>
        <div ref={plotRef} className={`mx-3 mb-3 min-h-0 flex-1 rounded-xl p-1 ${rows.length && xc && yc ? "bg-(--e-sheet)" : ""}`}>{rows.length > 0 && xc && yc && <Plot pts={pts} fit={fit} exp={exp && { ...exp, kind: model === "fall" ? "fall" : "rise" }} xu={xc.unit} yu={yc.unit} />}</div>
      </div>
    </div>
  );
}

function AxisPick({ label, value, cols, onChange }: { label: string; value?: string; cols: { id: string; label: string; unit: string }[]; onChange: (id: string) => void }) {
  return (
    <label className="flex items-center gap-1 text-(--e-ink-2)">
      {label}
      <select className="rounded-[7px] bg-(--e-field) px-2 py-0.5 hover:bg-(--e-field-hover) text-[12px] font-medium text-(--e-ink) outline-none" value={value} onChange={(e) => onChange(e.target.value)}>
        {cols.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label} ({c.unit})
          </option>
        ))}
      </select>
    </label>
  );
}

/** a round value at or below `v`, on the grid of the axis steps for `span` */
function niceFloor(v: number, span: number) {
  if (v <= 0) return 0;
  const step = ticks(span)[1] ?? 1;
  return Math.floor(v / step) * step;
}

/** nice round steps for the axes */
function ticks(max: number): number[] {
  if (max <= 0) return [0];
  const raw = max / 5;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw) ?? raw;
  // the last tick reaches past the largest value, so every point is inside the plot
  return Array.from({ length: Math.ceil(max / step - 1e-9) + 1 }, (_, i) => +(i * step).toPrecision(6));
}

function Plot({
  pts,
  fit,
  exp,
  xu,
  yu,
}: {
  pts: { x: number; y: number }[];
  fit: { a: number; b: number } | null;
  exp: { a: number; tau: number; t0: number; kind: "rise" | "fall" } | null;
  xu: string;
  yu: string;
}) {
  const W = 420;
  const H = 180;
  const L = 46;
  const B = 26;
  // values in display units (mA for small currents)
  const kx = xu === "A" && pts.every((p) => Math.abs(p.x) < 1) ? 1000 : 1;
  const ky = yu === "A" && pts.every((p) => Math.abs(p.y) < 1) ? 1000 : 1;
  const xmax = Math.max(1e-12, ...pts.map((p) => p.x * kx)) * 1.1;
  const ys = pts.map((p) => p.y * ky);
  const ymax = Math.max(1e-12, ...ys) * 1.1;
  const tx = ticks(xmax);
  // values far above zero (a temperature): the axis starts just below the smallest one
  const ymin0 = ys.length ? Math.min(...ys) : 0;
  const spread = Math.max(...ys, 0) - ymin0;
  const lift = ymin0 > 0 && ymin0 > 3 * spread ? ymin0 - spread * 0.3 : 0;
  const ty = ticks(ymax - lift).map((t) => +(t + niceFloor(lift, ymax - lift)).toPrecision(6));
  const y0 = ty[0];
  const X = (v: number) => L + (v / (tx[tx.length - 1] || xmax)) * (W - L - 10);
  const Y = (v: number) => H - B - ((v - y0) / (ty[ty.length - 1] - y0 || ymax)) * (H - B - 10);
  const xLabel = `${kx === 1000 ? "m" : ""}${xu}`;
  const yLabel = `${ky === 1000 ? "m" : ""}${yu}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" data-testid="plot">
      <defs>
        <clipPath id="elec-plot-area">
          <rect x={L} y={10} width={W - L - 10} height={H - B - 10} />
        </clipPath>
      </defs>
      {tx.map((t) => (
        <g key={`x${t}`}>
          <line x1={X(t)} x2={X(t)} y1={10} y2={H - B} stroke="#eef1f5" />
          <text x={X(t)} y={H - B + 14} fontSize={10} textAnchor="middle" fill="#8a93a6">
            {t}
          </text>
        </g>
      ))}
      {ty.map((t) => (
        <g key={`y${t}`}>
          <line x1={L} x2={W - 10} y1={Y(t)} y2={Y(t)} stroke="#eef1f5" />
          <text x={L - 6} y={Y(t) + 3} fontSize={10} textAnchor="end" fill="#8a93a6">
            {t}
          </text>
        </g>
      ))}
      <line x1={L} x2={W - 10} y1={H - B} y2={H - B} stroke="#2b2d31" />
      <line x1={L} x2={L} y1={10} y2={H - B} stroke="#2b2d31" />
      <text x={W - 10} y={H - 4} fontSize={10} textAnchor="end" fontWeight={700} fill="#55607a">
        {xLabel}
      </text>
      <text x={4} y={12} fontSize={10} fontWeight={700} fill="#55607a">
        {yLabel}
      </text>
      {fit && (
        <line
          x1={X(0)}
          y1={Y(fit.b * ky)}
          x2={X(tx[tx.length - 1])}
          y2={Y((fit.a * (tx[tx.length - 1] / kx) + fit.b) * ky)}
          stroke="#5b8def"
          strokeWidth={1.5}
          strokeDasharray="5 3"
          clipPath="url(#elec-plot-area)"
        />
      )}
      {exp && <ExpCurve exp={exp} X={X} Y={Y} kx={kx} ky={ky} xEnd={tx[tx.length - 1] / kx} />}
      {pts.map((p, i) => (
        <circle key={i} cx={X(p.x * kx)} cy={Y(p.y * ky)} r={3.5} fill="#e5484d" />
      ))}
    </svg>
  );
}

/** the fitted exponential, the level reached at t0 + τ (63 % rising, 37 % falling), and the tangent at the start that
 *  meets the asymptote at t0 + τ */
function ExpCurve({
  exp,
  X,
  Y,
  kx,
  ky,
  xEnd,
}: {
  exp: { a: number; tau: number; t0: number; kind: "rise" | "fall" };
  X: (v: number) => number;
  Y: (v: number) => number;
  kx: number;
  ky: number;
  xEnd: number;
}) {
  const { a, tau, t0, kind } = exp;
  const f = (t: number) => (kind === "rise" ? a * (1 - Math.exp(-(t - t0) / tau)) : a * Math.exp(-(t - t0) / tau));
  const n = 120;
  const curve = Array.from({ length: n + 1 }, (_, k) => {
    const t = t0 + ((xEnd - t0) * k) / n;
    return `${X(t * kx)},${Y(f(t) * ky)}`;
  }).join(" ");
  const level = kind === "rise" ? a * (1 - Math.exp(-1)) : a * Math.exp(-1);
  const tt = t0 + tau;
  const guide = "#f08a24";
  const top = (kind === "rise" ? a : 0) * ky;
  return (
    <g clipPath="url(#elec-plot-area)" data-testid="exp-curve">
      <polyline points={curve} fill="none" stroke="#5b8def" strokeWidth={1.6} />
      {/* asymptote */}
      <line x1={X(t0 * kx)} x2={X(xEnd * kx)} y1={Y(top)} y2={Y(top)} stroke="#5b8def" strokeWidth={1} strokeDasharray="2 3" />
      {/* tangent at the start */}
      <line x1={X(t0 * kx)} y1={Y((kind === "rise" ? 0 : a) * ky)} x2={X(tt * kx)} y2={Y(top)} stroke={guide} strokeWidth={1.2} />
      {/* 63 % / 37 % and t0 + τ */}
      <line x1={X(t0 * kx)} x2={X(tt * kx)} y1={Y(level * ky)} y2={Y(level * ky)} stroke={guide} strokeWidth={1} strokeDasharray="4 3" />
      <line x1={X(tt * kx)} x2={X(tt * kx)} y1={Y(level * ky)} y2={Y(0)} stroke={guide} strokeWidth={1} strokeDasharray="4 3" />
      <text x={X(tt * kx) + 3} y={Y(0) - 4} fontSize={10} fontWeight={700} fill={guide}>
        τ
      </text>
      <text x={X(t0 * kx) + 3} y={Y(level * ky) - 3} fontSize={9} fontWeight={700} fill={guide}>
        {kind === "rise" ? "63 %" : "37 %"}
      </text>
    </g>
  );
}
