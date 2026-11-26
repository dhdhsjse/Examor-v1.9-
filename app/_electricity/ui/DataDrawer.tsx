"use client";
// Electricity Lab: the data drawer — Record takes every instrument's reading into a table row; the graph plots one column
// against another with the straight line that fits best (U = f(I) gives R as its slope).

import { Circle, Trash2, X } from "lucide-react";
import { useRef } from "react";
import { defOf } from "../catalog/parts";
import { type BenchDoc, type DataRow, newId } from "../core/doc";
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
  const fit = fitLine(pts);

  return (
    <div className="flex h-64 shrink-0 border-t border-(--e-edge) bg-(--e-panel)" data-testid="data-drawer">
      <div className="flex w-[46%] min-w-0 flex-col">
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="text-[13px] font-extrabold">{S.data.title}</div>
          <button
            onClick={record}
            disabled={!meters.length}
            className="ml-2 flex items-center gap-1.5 rounded-full bg-(--e-accent) px-3 py-1 text-[12px] font-bold text-(--e-on-accent) hover:bg-(--e-accent-hover) disabled:opacity-40"
          >
            <Circle size={10} fill="currentColor" />
            {S.data.record}
          </button>
          {timedBench && (
            <label className="flex items-center gap-1 text-[12px] font-bold text-(--e-ink-2)">
              {S.data.every}
              <select
                className="rounded-lg bg-(--e-field) px-1.5 py-0.5 text-[12px] font-bold text-(--e-ink) outline-none"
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
            <button onClick={() => benchStore.change((d) => edit.setData(d, (dd) => ({ ...dd, rows: [] })))} className="rounded-full px-2 py-1 text-[12px] font-bold text-(--e-red-ink) hover:bg-(--e-red-soft)">
              {S.data.clear}
            </button>
          )}
          {rows.length > 0 && (
            <>
              <button onClick={() => void copyTable()} className="ml-auto rounded-full px-2 py-1 text-[12px] font-bold text-(--e-ink) hover:bg-(--e-hover)">
                {S.data.copyTable}
              </button>
              <button onClick={() => void tableToExam()} className="rounded-full px-2 py-1 text-[12px] font-bold text-(--e-ink) hover:bg-(--e-hover)">
                {S.data.tableToExam}
              </button>
            </>
          )}
          <button onClick={onClose} title={S.close} className={`${rows.length ? "" : "ml-auto"} rounded-lg p-1 hover:bg-(--e-hover)`}>
            <X size={15} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-3 pb-2">
          {cols.length === 0 ? (
            <div className="py-6 text-center text-[12px] text-(--e-soft)">{S.data.noMeters}</div>
          ) : (
            <table className="w-full border-collapse text-[12px] tabular-nums" data-testid="data-table">
              <thead>
                <tr className="text-left text-(--e-soft)">
                  <th className="w-8 py-1 font-bold">#</th>
                  {cols.map((c) => (
                    <th key={c.id} className="py-1 font-bold">
                      {c.label} ({c.unit})
                    </th>
                  ))}
                  <th className="w-6" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.id} className="border-t border-(--e-edge-soft)">
                    <td className="py-1 text-(--e-soft)">{i + 1}</td>
                    {cols.map((c) => (
                      <td key={c.id} className="py-1 font-bold">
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

      <div className="flex min-w-0 flex-1 flex-col border-l border-(--e-edge-soft)">
        <div className="flex items-center gap-2 px-3 py-2 text-[12px] font-bold">
          {cols.length >= 2 && (
            <>
              <AxisPick label={S.data.y} value={yc?.id} cols={cols} onChange={(id) => benchStore.change((d) => edit.setData(d, (dd) => ({ ...dd, y: id })))} />
              <AxisPick label={S.data.x} value={xc?.id} cols={cols} onChange={(id) => benchStore.change((d) => edit.setData(d, (dd) => ({ ...dd, x: id })))} />
            </>
          )}
          {pts.length > 0 && (
            <button onClick={() => void graphToExam()} className="rounded-full px-2 py-0.5 text-[12px] font-bold text-(--e-ink) hover:bg-(--e-hover)">
              {S.data.graphToExam}
            </button>
          )}
          {fit && xc && yc && (
            <span className="ml-auto tabular-nums text-(--e-ink)" data-testid="fit">
              {S.data.slope} = {+fit.a.toPrecision(3)} {slopeUnit(yc.unit, xc.unit)}
            </span>
          )}
        </div>
        <div ref={plotRef} className={`mx-3 mb-3 min-h-0 flex-1 rounded-xl p-1 ${rows.length && xc && yc ? "bg-(--e-sheet)" : ""}`}>{rows.length > 0 && xc && yc && <Plot pts={pts} fit={fit} xu={xc.unit} yu={yc.unit} />}</div>
      </div>
    </div>
  );
}

function AxisPick({ label, value, cols, onChange }: { label: string; value?: string; cols: { id: string; label: string; unit: string }[]; onChange: (id: string) => void }) {
  return (
    <label className="flex items-center gap-1 text-(--e-ink-2)">
      {label}
      <select className="rounded-lg bg-(--e-field) px-2 py-0.5 text-[12px] font-bold text-(--e-ink) outline-none" value={value} onChange={(e) => onChange(e.target.value)}>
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

function Plot({ pts, fit, xu, yu }: { pts: { x: number; y: number }[]; fit: { a: number; b: number } | null; xu: string; yu: string }) {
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
      {pts.map((p, i) => (
        <circle key={i} cx={X(p.x * kx)} cy={Y(p.y * ky)} r={3.5} fill="#e5484d" />
      ))}
    </svg>
  );
}
