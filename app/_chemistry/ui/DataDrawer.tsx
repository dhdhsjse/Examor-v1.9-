"use client";

import { BookmarkPlus, ChartLine, ChevronDown, Clock, ClipboardCopy, Download, Eraser, FileImage, MousePointerClick, Plus } from "lucide-react";
import { saveToExamLibrary } from "@/app/_labkit/examLibrary";
import { graphPicture, type GraphPicture } from "../core/graphPicture";
import { savePicture } from "../core/labFiles";
import { memo, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { at, compile, derivative, halfTime, parallelTangents, tangentAt, twoLines, type Line, type Pt } from "../core/graphTools";
import { specOf } from "../catalog/glass";
import type { Item } from "../core/bench";
import { formatReading, INTERVALS, QUANTITY, readSensor, sensorOnPort, type Channel as ChannelData, type Port } from "../core/instruments";
import type { LabSnapshot } from "../core/store";
import { actions } from "../core/useLab";
import { useI18n } from "../i18n";

export const CHANNELS = [1, 2, 3, 4] as const;
export type Channel = (typeof CHANNELS)[number];

/** the logger the drawer shows: the one selected, else the first on the bench */
export function drawerLogger(snap: LabSnapshot): Item | null {
  const items = snap.bench.items;
  const sel = items.find((i) => snap.selection.includes(i.id) && i.kind === "logger");
  return sel ?? items.find((i) => i.kind === "logger") ?? null;
}

/** The drawer under the bench: the chosen channel of the data logger, its graph and its table. Over time, readings are taken
 *  by themselves while the clock runs; point by point, each reading is taken with an x the user types (a concentration…). */
export const DataDrawer = memo(
  function DataDrawer({
    open,
    channel,
    onChannel,
    onClose,
    compact,
    snap,
  }: {
    open: boolean;
    channel: Channel;
    onChannel: (c: Channel) => void;
    onClose: () => void;
    compact?: boolean;
    snap: LabSnapshot;
  }) {
    const { t } = useI18n();
    const logger = drawerLogger(snap);
    const probe = logger ? sensorOnPort(snap.bench.cables, logger.id, channel as Port) : null;
    const sensor = probe ? specOf(snap.bench.items.find((i) => i.id === probe)!.kind).sensor : undefined;
    const data: ChannelData = logger?.logger?.channels[channel as Port] ?? {
      mode: "time",
      rows: [],
    };
    const now = probe ? readSensor(snap.bench.items, probe) : null;
    const q = sensor ? QUANTITY[sensor] : null;
    const yLabel = q ? `${q.symbol}${q.unit ? ` (${q.unit})` : ""}` : "";
    const xLabel = data.mode === "time" ? "t (s)" : data.xName || "x";
    const [x, setX] = useState("");
    // the graph tools (not saved) and the computed column (saved with the channel)
    const [tool, setTool] = useState<Tool>("none");
    const [cursor, setCursor] = useState<number | null>(null);
    const [tangentX, setTangentX] = useState<number | null>(null);
    const calc = data.calc;
    const f = calc?.expr ? compile(calc.expr) : null;
    const computed = f ? data.rows.map((r) => ({ x: r.x, y: f(r.x, r.y) })).filter((r) => Number.isFinite(r.y)) : null;
    // what the graph plots: the computed column when there is one; its derivative with that tool
    const base: Pt[] = computed ?? data.rows;
    const baseLabel = computed ? calc!.name || "f(x, y)" : yLabel;
    const series = tool === "derivative" ? derivative(base) : base;
    const seriesLabel = tool === "derivative" ? `d(${baseLabel.replace(/ \(.*\)$/, "")})/d${xLabel.replace(/ \(.*\)$/, "")}` : baseLabel;
    const { marks, result } = toolMarks(tool, series, tangentX, cursor, t);
    const csv = () => {
      const head = [xLabel, yLabel, ...(computed ? [calc!.name || "f(x, y)"] : [])].join(";");
      const lines = data.rows.map((r, k) => [r.x, r.y, ...(computed ? [computed[k]?.y ?? ""] : [])].join(";"));
      const blob = new Blob([[head, ...lines].join("\n")], { type: "text/csv" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `channel-${channel}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    };
    // the graph as a picture: copied, saved (PNG or SVG), or put in the exam editor's library
    const [msg, setMsg] = useState<string | null>(null);
    const msgTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const say = (key: string) => {
      setMsg(t(key as never));
      clearTimeout(msgTimer.current);
      msgTimer.current = setTimeout(() => setMsg(null), 2500);
    };
    const picture = (): GraphPicture =>
      graphPicture({
        rows: series,
        line: data.mode === "time" || tool === "derivative",
        xLabel,
        yLabel: seriesLabel,
        title: snap.bench.title || undefined,
        marks,
      });
    const baseName = `${(snap.bench.title || "graph").replace(/[\\/:*?"<>|]+/g, "-")} ${seriesLabel.replace(/[\\/:*?"<>|]+/g, "-")}`.slice(0, 90);
    const exportGraph = async (how: string) => {
      if (how === "csv") return data.rows.length ? csv() : say("export.empty");
      if (!series.length) return say("export.empty");
      const pic = picture();
      try {
        if (how === "svg") return void (await savePicture(pic.svg, `${baseName}.svg`, "svg"));
        const png = await pngOf(pic);
        if (how === "png") return void (await savePicture(png.blob, `${baseName}.png`, "png"));
        if (how === "copy") {
          try {
            await navigator.clipboard.write([new ClipboardItem({ "image/png": png.blob })]);
          } catch {
            await navigator.clipboard.writeText(pic.svg);
          }
          return say("export.copied");
        }
        if (how === "library") {
          const r = await saveToExamLibrary({
            id: `chem-${snap.bench.labId}-ch${channel}`,
            name: `${snap.bench.title || t("drawer.graph")} · ${seriesLabel}`,
            kind: "image",
            subjects: ["Physics"],
            cycles: ["lycee"],
            src: png.url,
            ratio: pic.w / pic.h,
          });
          return say(`export.${r}`);
        }
      } catch {
        say("export.failed");
      }
    };
    const doExport = useRef(exportGraph);
    useEffect(() => {
      doExport.current = exportGraph;
    });
    // the Export menu asks for it
    useEffect(() => {
      const on = (e: Event) => void doExport.current((e as CustomEvent<string>).detail);
      window.addEventListener(EXPORT_EVENT, on);
      return () => window.removeEventListener(EXPORT_EVENT, on);
    }, []);

    return (
      <section
        aria-label={t("drawer.title")}
        aria-hidden={!open}
        inert={!open}
        data-testid="drawer"
        className={`absolute inset-x-0 bottom-0 z-20 flex h-[360px] flex-col border-t border-(--c-edge) bg-(--c-panel) shadow-[0_-10px_30px_rgb(47_52_57/0.08)] transition-transform duration-300 ease-out ${open ? "" : "translate-y-full"}`}
      >
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-(--c-edge) px-5">
          <span className="grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-(--c-line) bg-(--c-orange)">
            <ChartLine size={16} />
          </span>
          {!compact && <h2 className="whitespace-nowrap text-[15px] font-extrabold">{t("drawer.title")}</h2>}
          <div className="flex rounded-full border border-(--c-edge) bg-(--c-paper) p-1" role="group" aria-label={t("drawer.channels")}>
            {CHANNELS.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={c === channel}
                aria-label={t("drawer.channel", { n: c })}
                title={t("drawer.channel", { n: c })}
                onClick={() => onChannel(c)}
                data-testid={`channel-${c}`}
                className={`h-7 whitespace-nowrap rounded-full px-3 text-xs ${c === channel ? "bg-(--c-orange) font-extrabold text-(--c-orange-ink)" : "font-bold text-(--c-soft) hover:text-(--c-ink)"}`}
              >
                {compact ? `CH ${c}` : t("drawer.channel", { n: c })}
              </button>
            ))}
          </div>
          {sensor && (
            <span
              className="whitespace-nowrap rounded-full bg-(--c-orange) px-3 py-1 text-sm font-extrabold text-(--c-orange-ink)"
              dir="ltr"
              data-testid="drawer-now"
            >
              {q!.symbol} = {formatReading(sensor, now)}
            </span>
          )}
          <div className="ms-auto flex items-center gap-2">
            <button
              type="button"
              disabled={!data.rows.length}
              onClick={csv}
              data-testid="csv"
              aria-label={t("drawer.csv")}
              title={t("drawer.csv")}
              className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-(--c-edge) px-3 text-xs font-bold disabled:opacity-40"
            >
              <Download size={16} />
              {!compact && t("drawer.csv")}
            </button>
            {msg && (
              <span
                className="whitespace-nowrap rounded-full bg-(--c-green) px-3 py-1 text-xs font-bold text-(--c-green-ink)"
                data-testid="export-msg"
              >
                {msg}
              </span>
            )}
            <button
              type="button"
              disabled={!series.length}
              onClick={() => void exportGraph("copy")}
              aria-label={t("export.copy")}
              title={t("export.copy")}
              data-testid="export-copy"
              className="grid h-9 w-9 place-items-center rounded-full border border-(--c-edge) disabled:opacity-40"
            >
              <ClipboardCopy size={16} />
            </button>
            <button
              type="button"
              disabled={!series.length}
              onClick={() => void exportGraph("png")}
              aria-label={t("export.png")}
              title={t("export.png")}
              data-testid="export-png"
              className="grid h-9 w-9 place-items-center rounded-full border border-(--c-edge) disabled:opacity-40"
            >
              <FileImage size={16} />
            </button>
            <button
              type="button"
              disabled={!series.length}
              onClick={() => void exportGraph("library")}
              aria-label={t("drawer.library")}
              title={t("drawer.library")}
              data-testid="export-library"
              className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-(--c-edge) px-3 text-xs font-bold disabled:opacity-40"
            >
              <BookmarkPlus size={16} />
              {!compact && t("drawer.library")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("drawer.close")}
              title={t("drawer.close")}
              data-testid="drawer-close"
              className="grid h-9 w-9 place-items-center rounded-full text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"
            >
              <ChevronDown size={16} />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 gap-4 bg-(--c-paper) p-4">
          <div className="flex min-w-0 flex-1 flex-col rounded-2xl border border-(--c-edge) bg-(--c-panel) p-3">
            <div className="mb-1 flex items-center gap-2 px-1">
              <span className="text-sm font-extrabold">{t("drawer.graph")}</span>
              {logger && probe && (
                <div className="ms-auto flex items-center gap-2">
                  <div
                    className="flex rounded-full border border-(--c-edge) bg-(--c-paper) p-0.5 text-xs font-bold"
                    role="group"
                    aria-label={t("drawer.mode")}
                  >
                    {(["time", "points"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={data.mode === m}
                        onClick={() =>
                          actions.setChannel(logger.id, channel as Port, {
                            mode: m,
                          })
                        }
                        data-testid={`mode-${m}`}
                        title={t(m === "time" ? "drawer.modeTime" : "drawer.modePoints")}
                        className={`flex h-7 items-center gap-1 rounded-full px-2.5 ${data.mode === m ? "bg-(--c-panel) text-(--c-ink) shadow-sm" : "text-(--c-soft)"}`}
                      >
                        {m === "time" ? <Clock size={13} /> : <MousePointerClick size={13} />}
                        {t(m === "time" ? "drawer.modeTime" : "drawer.modePoints")}
                      </button>
                    ))}
                  </div>
                  {data.mode === "time" && (
                    <select
                      value={logger.logger?.interval ?? 5}
                      onChange={(e) => actions.setLoggerInterval(logger.id, Number(e.target.value))}
                      aria-label={t("drawer.every")}
                      title={t("drawer.every")}
                      data-testid="interval"
                      dir="ltr"
                      className="h-7 rounded-full border border-(--c-edge) bg-(--c-panel) px-2 text-xs font-bold outline-none"
                    >
                      {INTERVALS.map((s) => (
                        <option key={s} value={s}>
                          {s} s
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    disabled={!data.rows.length}
                    onClick={() => actions.clearChannel(logger.id, channel as Port)}
                    aria-label={t("drawer.clear")}
                    title={t("drawer.clear")}
                    data-testid="clear"
                    className="grid h-7 w-7 place-items-center rounded-full text-(--c-soft) enabled:hover:bg-(--c-hover) enabled:hover:text-(--c-ink) disabled:opacity-40"
                  >
                    <Eraser size={14} />
                  </button>
                </div>
              )}
            </div>
            {logger && probe && (
              <div className="mb-1 flex flex-wrap items-center gap-1 px-1" role="group" aria-label={t("tools.read")}>
                {TOOLS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={tool === k}
                    disabled={data.rows.length < 3}
                    onClick={() => {
                      setTool(tool === k ? "none" : k);
                      setTangentX(null);
                    }}
                    data-testid={`tool-${k}`}
                    className={`h-6 rounded-full border px-2 text-[11px] font-bold disabled:opacity-40 ${tool === k ? "border-(--c-line) bg-(--c-orange) text-(--c-orange-ink)" : "border-(--c-edge) text-(--c-soft) enabled:hover:text-(--c-ink)"}`}
                  >
                    {t(`tools.${k}`)}
                  </button>
                ))}
                {result && (
                  <span className="ms-auto text-[12px] font-extrabold text-(--c-orange-ink)" dir="ltr" data-testid="tool-result">
                    {result}
                  </span>
                )}
              </div>
            )}
            <div className="relative min-h-0 flex-1">
              <Graph
                rows={series}
                line={data.mode === "time" || tool === "derivative"}
                xLabel={xLabel}
                yLabel={seriesLabel}
                marks={marks}
                onPointer={tool === "read" ? setCursor : undefined}
                onPick={tool === "tangent" ? setTangentX : undefined}
              />
              {!probe && (
                <div className="absolute inset-0 grid place-items-center">
                  <span className="rounded-full bg-(--c-paper) px-3 py-1 text-[13px] font-semibold text-(--c-soft)" data-testid="no-probe">
                    {t("drawer.noProbe", { n: channel })}
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="flex w-[300px] shrink-0 flex-col overflow-hidden rounded-2xl border border-(--c-edge) bg-(--c-panel)">
            <div className="flex h-11 shrink-0 items-center border-b border-(--c-edge) px-4 text-sm font-extrabold">{t("drawer.table")}</div>
            {logger && probe && (
              <div className="flex items-center gap-1.5 border-b border-(--c-edge) px-3 py-1.5" title={t("tools.calc")}>
                <input
                  value={calc?.name ?? ""}
                  onChange={(e) => actions.setChannel(logger.id, channel as Port, { calc: { name: e.target.value, expr: calc?.expr ?? "" } })}
                  placeholder={t("tools.calcName")}
                  aria-label={t("tools.calcName")}
                  title={t("tools.calc")}
                  data-testid="calc-name"
                  dir="ltr"
                  className="h-7 w-28 rounded-full border border-(--c-edge) bg-(--c-paper) px-2 text-[11px] font-bold outline-none select-text"
                />
                <input
                  value={calc?.expr ?? ""}
                  onChange={(e) => actions.setChannel(logger.id, channel as Port, { calc: { name: calc?.name ?? "", expr: e.target.value } })}
                  placeholder={t("tools.calcExpr")}
                  aria-label={t("tools.calcExpr")}
                  title={t("tools.calc")}
                  data-testid="calc-expr"
                  dir="ltr"
                  aria-invalid={!!calc?.expr && !f}
                  className={`h-7 min-w-0 flex-1 rounded-full border bg-(--c-paper) px-2 text-[11px] font-bold outline-none select-text ${calc?.expr && !f ? "border-(--c-red-ink)" : "border-(--c-edge)"}`}
                />
              </div>
            )}
            {logger && probe && data.mode === "points" && (
              <div className="flex items-center gap-1.5 border-b border-(--c-edge) px-3 py-2" dir="ltr">
                <input
                  value={data.xName ?? ""}
                  placeholder="x"
                  onChange={(e) =>
                    actions.setChannel(logger.id, channel as Port, {
                      xName: e.target.value,
                    })
                  }
                  aria-label={t("drawer.xName")}
                  title={t("drawer.xName")}
                  data-testid="x-name"
                  className="h-8 w-24 rounded-full border border-(--c-edge) bg-(--c-paper) px-2.5 text-xs font-bold outline-none select-text"
                />
                <input
                  type="number"
                  value={x}
                  onChange={(e) => setX(e.target.value)}
                  placeholder="0"
                  aria-label={t("drawer.xValue")}
                  title={t("drawer.xValue")}
                  data-testid="x-value"
                  className="h-8 min-w-0 flex-1 rounded-full border border-(--c-edge) bg-(--c-paper) px-2.5 text-end text-xs font-bold outline-none select-text"
                />
                <button
                  type="button"
                  disabled={x.trim() === "" || !Number.isFinite(Number(x)) || now === null}
                  onClick={() => actions.recordPoint(logger.id, channel as Port, Number(x))}
                  aria-label={t("drawer.record")}
                  title={t("drawer.record")}
                  data-testid="record"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-(--c-orange) text-(--c-orange-ink) disabled:opacity-40"
                >
                  <Plus size={16} />
                </button>
              </div>
            )}
            <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
              <table className="w-full text-[13px]" dir="ltr">
                <thead className="sticky top-0 bg-(--c-paper) text-[11px] text-(--c-soft)">
                  <tr>
                    <th className="px-4 py-2 text-start font-bold">{xLabel}</th>
                    <th className="px-4 py-2 text-end font-bold">{yLabel}</th>
                    {computed && <th className="px-4 py-2 text-end font-bold">{calc!.name || "f(x, y)"}</th>}
                  </tr>
                </thead>
                <tbody className="font-semibold" data-testid="rows">
                  {data.rows.map((r, k) => (
                    <tr key={k} className={`border-t border-(--c-edge) ${k === data.rows.length - 1 ? "bg-(--c-orange)/40" : ""}`}>
                      <td className="px-4 py-1.5">{fmt(r.x)}</td>
                      <td className="px-4 py-1.5 text-end">{sensor ? r.y.toFixed(QUANTITY[sensor].decimals(Math.abs(r.y))) : fmt(r.y)}</td>
                      {computed && <td className="px-4 py-1.5 text-end">{computed[k] ? sig4(computed[k].y) : "—"}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.rows.length && <div className="py-8 text-center text-[13px] text-(--c-soft)">{t("drawer.noData")}</div>}
            </div>
          </div>
        </div>
      </section>
    );
  },
  // (closed, it stays as it is: nothing in it is seen, it is not drawn again at every tick of the clock)
  (a, b) => !a.open && !b.open && a.compact === b.compact,
);

const fmt = (v: number) => String(Math.round(v * 10000) / 10000);

/** the Export menu's requests to the drawer: "png", "svg", "copy", "csv", "library" */
export const EXPORT_EVENT = "chem-export";

/** a picture drawn at twice its size (sharp when printed), as PNG: its file and its data URL */
async function pngOf(p: GraphPicture): Promise<{ blob: Blob; url: string }> {
  const img = new Image();
  const loaded = new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error("picture"));
  });
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(p.svg)}`;
  await loaded;
  const canvas = document.createElement("canvas");
  canvas.width = p.w * 2;
  canvas.height = p.h * 2;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("png"))), "image/png"));
  return { blob, url: canvas.toDataURL("image/png") };
}
const sig4 = (v: number) => (v === 0 ? "0" : Math.abs(v) >= 1e4 || Math.abs(v) < 1e-3 ? v.toExponential(3) : String(Number(v.toPrecision(4))));

const TOOLS = ["read", "tangent", "derivative", "lines", "parallel", "half"] as const;
type Tool = (typeof TOOLS)[number] | "none";

/** what a graph tool draws over the curve, and what it gives */
interface Marks {
  lines?: Line[];
  points?: Pt[];
  /** dashed guides: horizontal at these y, vertical at these x */
  hy?: number[];
  vx?: number[];
}

function toolMarks(
  tool: Tool,
  rows: Pt[],
  tangentX: number | null,
  cursor: number | null,
  t: (k: never) => string,
): { marks: Marks; result: string } {
  const T = t as unknown as (k: string) => string;
  switch (tool) {
    case "read": {
      if (cursor === null || !rows.length) return { marks: {}, result: "" };
      const y = at(rows, cursor);
      if (y === null) return { marks: {}, result: "" };
      return { marks: { points: [{ x: cursor, y }], hy: [y], vx: [cursor] }, result: `x = ${sig4(cursor)} ; y = ${sig4(y)}` };
    }
    case "tangent": {
      if (tangentX === null) return { marks: {}, result: "" };
      const l = tangentAt(rows, tangentX);
      if (!l) return { marks: {}, result: "" };
      return { marks: { lines: [l], points: [{ x: tangentX, y: l.a * tangentX + l.b }] }, result: `${T("tools.slope")} = ${sig4(l.a)}` };
    }
    case "lines": {
      const r = twoLines(rows);
      return r ? { marks: { lines: [r.l1, r.l2], points: [{ x: r.x, y: r.y }], vx: [r.x] }, result: `x = ${sig4(r.x)}` } : { marks: {}, result: "" };
    }
    case "parallel": {
      const r = parallelTangents(rows);
      return r
        ? { marks: { lines: [r.t1, r.t2, r.mid], points: [{ x: r.x, y: r.y }], vx: [r.x] }, result: `x_E = ${sig4(r.x)} ; y_E = ${sig4(r.y)}` }
        : { marks: {}, result: "" };
    }
    case "half": {
      const r = halfTime(rows);
      return r ? { marks: { points: [r], hy: [r.y], vx: [r.x] }, result: `t½ = ${sig4(r.x)}` } : { marks: {}, result: "" };
    }
    case "derivative": {
      if (!rows.length) return { marks: {}, result: "" };
      const top = rows.reduce((a, p) => (Math.abs(p.y) > Math.abs(a.y) ? p : a));
      return { marks: { points: [top], vx: [top.x] }, result: `x = ${sig4(top.x)}` };
    }
    default:
      return { marks: {}, result: "" };
  }
}

/** round numbers for the axes' ticks: about `n` of them over [lo, hi] */
function niceTicks(lo: number, hi: number, n = 5): number[] {
  const span = hi - lo || 1;
  const raw = span / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.round(v / step) * step);
  return out;
}

/** the graph: points (and the line through them, over time), with axes that fit them */
function Graph({
  rows,
  line,
  xLabel,
  yLabel,
  marks,
  onPointer,
  onPick,
}: {
  rows: { x: number; y: number }[];
  line: boolean;
  xLabel: string;
  yLabel: string;
  marks?: Marks;
  onPointer?: (x: number | null) => void;
  onPick?: (x: number) => void;
}) {
  // drawn at its box's real size, so its text is never stretched
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 720, h: 230 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setSize({
        w: Math.max(200, e.contentRect.width),
        h: Math.max(120, e.contentRect.height),
      }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const W = size.w;
  const H = size.h;
  const x0 = 60;
  const x1 = W - 16;
  const y0 = 14;
  const y1 = H - 36;
  const xs = rows.map((r) => r.x);
  const ys = rows.map((r) => r.y);
  const xmin = Math.min(0, ...xs);
  const xmax = Math.max(...(xs.length ? xs : [1]), xmin + 1e-9) * (rows.length ? 1.05 : 1);
  // from 0, unless every value is far from it (a pressure near 1013 hPa): then the axis fits the values
  const lo = ys.length ? Math.min(...ys) : 0;
  const hi = ys.length ? Math.max(...ys) : 1;
  const fit = lo > 0 && lo > hi / 2;
  const pad = fit ? Math.max((hi - lo) * 0.15, hi * 0.005) : 0;
  const ymin = fit ? lo - pad : Math.min(0, ...ys);
  const ymax = fit ? hi + pad : Math.max(...(ys.length ? ys : [1]), 1e-9) * 1.15;
  const X = (v: number) => x0 + ((v - xmin) / (xmax - xmin || 1)) * (x1 - x0);
  const Y = (v: number) => y1 - ((v - ymin) / (ymax - ymin || 1)) * (y1 - y0);
  const tx = niceTicks(xmin, xmax);
  const ty = niceTicks(ymin, ymax);
  const F = {
    fontFamily: "var(--font-nunito, Segoe UI), sans-serif",
    fontWeight: 700,
    fontSize: 11.5,
  } as const;
  /** the x of the data under the pointer */
  const dataX = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    return xmin + ((px - x0) / (x1 - x0)) * (xmax - xmin);
  };
  const lineD = (l: Line) => `M${X(xmin)} ${Y(l.a * xmin + l.b)}L${X(xmax)} ${Y(l.a * xmax + l.b)}`;
  return (
    <div ref={box} className="absolute inset-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={`h-full w-full ${onPointer || onPick ? "cursor-crosshair" : ""}`}
        role="img"
        aria-label={`${yLabel} = f(${xLabel})`}
        data-testid="graph"
        onPointerMove={onPointer ? (e) => onPointer(dataX(e)) : undefined}
        onPointerLeave={onPointer ? () => onPointer(null) : undefined}
        onPointerDown={onPick ? (e) => onPick(dataX(e)) : undefined}
      >
        <defs>
          <clipPath id="chem-plot">
            <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} />
          </clipPath>
        </defs>
        {tx.map((v) => (
          <g key={`x${v}`}>
            <line x1={X(v)} x2={X(v)} y1={y0} y2={y1} stroke="var(--c-edge)" />
            <text x={X(v)} y={y1 + 15} textAnchor="middle" fill="var(--c-soft)" style={F}>
              {fmt(v)}
            </text>
          </g>
        ))}
        {ty.map((v) => (
          <g key={`y${v}`}>
            <line x1={x0} x2={x1} y1={Y(v)} y2={Y(v)} stroke="var(--c-edge)" />
            <text x={x0 - 8} y={Y(v) + 3.5} textAnchor="end" fill="var(--c-soft)" style={F}>
              {fmt(v)}
            </text>
          </g>
        ))}
        <line x1={x0} x2={x1} y1={Y(fit ? ymin : 0)} y2={Y(fit ? ymin : 0)} stroke="var(--c-soft)" strokeWidth={1.3} />
        <line x1={X(0)} x2={X(0)} y1={y0} y2={y1} stroke="var(--c-soft)" strokeWidth={1.3} />
        <text x={x1} y={H - 4} textAnchor="end" fill="var(--c-ink)" style={F}>
          {xLabel}
        </text>
        <text x={12} y={(y0 + y1) / 2} transform={`rotate(-90 12 ${(y0 + y1) / 2})`} textAnchor="middle" fill="var(--c-ink)" style={F}>
          {yLabel}
        </text>
        {line && rows.length > 1 && (
          <polyline points={rows.map((r) => `${X(r.x)},${Y(r.y)}`).join(" ")} fill="none" stroke="#e08a3c" strokeWidth={2.5} strokeLinejoin="round" />
        )}
        {rows.map((r, k) => (
          <circle
            key={k}
            cx={X(r.x)}
            cy={Y(r.y)}
            r={line ? (k === rows.length - 1 ? 4.5 : 0) : 4.5}
            fill="#f6b980"
            stroke="var(--c-ink)"
            strokeWidth={1.4}
          />
        ))}
        {marks && (
          <g clipPath="url(#chem-plot)" data-testid="marks" pointerEvents="none">
            {marks.lines?.map((l, k) => (
              <path key={`l${k}`} d={lineD(l)} stroke="var(--c-accent-ink)" strokeWidth={1.6} fill="none" />
            ))}
            {marks.hy?.map((v, k) => (
              <line key={`h${k}`} x1={x0} x2={x1} y1={Y(v)} y2={Y(v)} stroke="var(--c-accent-ink)" strokeDasharray="4 4" />
            ))}
            {marks.vx?.map((v, k) => (
              <line key={`v${k}`} x1={X(v)} x2={X(v)} y1={y0} y2={y1} stroke="var(--c-accent-ink)" strokeDasharray="4 4" />
            ))}
            {marks.points?.map((p, k) => (
              <circle key={`p${k}`} cx={X(p.x)} cy={Y(p.y)} r={5} fill="var(--c-accent)" stroke="var(--c-ink)" strokeWidth={1.2} />
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
