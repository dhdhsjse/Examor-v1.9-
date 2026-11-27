"use client";
// Electricity Lab: the schematic panel. "Auto": the bench's circuit drawn by itself, always in sync (symbols can be dragged
// and turned to tidy it). "Draw": the student draws a schematic by hand; Check says whether it is the bench's circuit.

import { Check, Maximize2, RotateCw, Trash2, Undo2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type BenchDoc, type DrawnEnd, type Rot, newId } from "../core/doc";
import { benchComponents, drawnComponents, sameCircuit } from "../core/netlist";
import { benchStore, edit } from "../core/store";
import { L } from "../i18n/lang";
import { S } from "../strings";
import { GRID, type Pt, elbow, placeSymbols, routeNets } from "./layout";
import { SYMBOLS, type SymbolKind, symbolTerminal } from "./symbolDefs";
import { PlacedSymbol, SYMBOL_KINDS, SymbolBody } from "./symbols";

const ACCENT = "#5b8def";
const INK = "#2b2d31";
const snap = (v: number) => Math.round(v / GRID) * GRID;
const toPoints = (pts: Pt[]) => pts.map((p) => `${p.x},${p.y}`).join(" ");

interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

type PanelSel = { kind: "sym" | "line"; id: string } | null;

export function SchematicPanel({
  doc,
  mode,
  setMode,
  selectedPart,
  onSelectPart,
  onClose,
}: {
  doc: BenchDoc;
  mode: "auto" | "draw";
  setMode: (m: "auto" | "draw") => void;
  selectedPart: string | null;
  onSelectPart: (id: string | null) => void;
  onClose: () => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>({ x: -400, y: -300, w: 800, h: 600 });
  const [sel, setSel] = useState<PanelSel>(null);
  const [pending, setPending] = useState<DrawnEnd | null>(null);
  const [hoverPt, setHoverPt] = useState<Pt | null>(null);
  /** the last Check's answer, for the circuit as it was then (any change hides it) */
  const [checked, setChecked] = useState<{ v: "match" | "differ"; parts: unknown; wires: unknown; drawing: unknown } | null>(null);

  const placed = useMemo(() => placeSymbols(doc), [doc]);
  const nets = useMemo(() => routeNets(doc, placed), [doc, placed]);
  const drawing = doc.drawing;

  const verdict = checked && checked.parts === doc.parts && checked.wires === doc.wires && checked.drawing === drawing ? checked.v : null;
  const switchMode = (m: "auto" | "draw") => {
    setSel(null);
    setPending(null);
    setMode(m);
  };

  // ---- view: fit, pan, zoom ----
  const fit = useCallback(() => {
    const pts = mode === "auto" ? placed.map((s) => ({ x: s.x, y: s.y })) : drawing.symbols.map((s) => ({ x: s.x, y: s.y }));
    const el = svg.current;
    const aspect = el ? el.clientHeight / Math.max(1, el.clientWidth) : 0.75;
    if (!pts.length) return setView({ x: -300, y: -300 * aspect, w: 600, h: 600 * aspect });
    const minX = Math.min(...pts.map((p) => p.x)) - 70;
    const maxX = Math.max(...pts.map((p) => p.x)) + 70;
    const minY = Math.min(...pts.map((p) => p.y)) - 70;
    const maxY = Math.max(...pts.map((p) => p.y)) + 70;
    let w = Math.max(300, maxX - minX);
    let h = Math.max(200, maxY - minY);
    if (h / w > aspect) w = h / aspect;
    else h = w * aspect;
    setView({ x: (minX + maxX) / 2 - w / 2, y: (minY + maxY) / 2 - h / 2, w, h });
  }, [mode, placed, drawing.symbols]);
  // fit when the panel opens or the mode changes (after the layout, with the latest content)
  const fitRef = useRef(fit);
  useEffect(() => {
    fitRef.current = fit;
  });
  useEffect(() => {
    const id = requestAnimationFrame(() => fitRef.current());
    return () => cancelAnimationFrame(id);
  }, [mode]);

  const toSvg = useCallback((clientX: number, clientY: number): Pt => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return { x: 0, y: 0 };
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }, []);

  const onWheel = (e: React.WheelEvent) => {
    const p = toSvg(e.clientX, e.clientY);
    const f = Math.exp(e.deltaY * 0.0012);
    setView((v) => {
      const w = Math.min(6000, Math.max(120, v.w * f));
      const k = w / v.w;
      return { x: p.x - (p.x - v.x) * k, y: p.y - (p.y - v.y) * k, w, h: v.h * k };
    });
  };

  /** drag on the empty background pans; a click there clears the selection */
  const onBackgroundDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const start = { x: e.clientX, y: e.clientY, view };
    let moved = false;
    const el = svg.current!;
    const scale = view.w / el.clientWidth;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 4) return;
      moved = true;
      setView({ ...start.view, x: start.view.x - (ev.clientX - start.x) * scale, y: start.view.y - (ev.clientY - start.y) * scale });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      if (!moved) {
        setSel(null);
        setPending(null);
        if (mode === "auto") onSelectPart(null);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  /** drag a symbol (one undo step); a click selects it */
  const dragSymbol = (e: React.PointerEvent, from: Pt, apply: (at: Pt) => void, onClick: () => void) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const p0 = toSvg(e.clientX, e.clientY);
    const sx = e.clientX;
    const sy = e.clientY;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      if (!moved) benchStore.begin();
      moved = true;
      const p = toSvg(ev.clientX, ev.clientY);
      apply({ x: snap(from.x + p.x - p0.x), y: snap(from.y + p.y - p0.y) });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      if (moved) benchStore.end();
      else onClick();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // ---- actions ----
  const rotateSelected = () => {
    if (mode === "auto") {
      const s = placed.find((q) => q.id === selectedPart);
      if (s) benchStore.change((d) => edit.placeSymbol(d, s.id, { x: s.x, y: s.y, rot: ((s.rot + 1) % 4) as Rot }));
    } else if (sel?.kind === "sym") {
      benchStore.change((d) =>
        edit.setDrawing(d, (dr) => ({ ...dr, symbols: dr.symbols.map((s) => (s.id === sel.id ? { ...s, rot: ((s.rot + 1) % 4) as Rot } : s)) })),
      );
    }
  };
  const deleteSelected = () => {
    if (mode !== "draw" || !sel) return;
    benchStore.change((d) =>
      edit.setDrawing(d, (dr) =>
        sel.kind === "line"
          ? { ...dr, lines: dr.lines.filter((l) => l.id !== sel.id) }
          : { symbols: dr.symbols.filter((s) => s.id !== sel.id), lines: dr.lines.filter((l) => l.a.sym !== sel.id && l.b.sym !== sel.id) },
      ),
    );
    setSel(null);
  };
  const addSymbol = (kind: SymbolKind) => {
    const id = newId("sym");
    const n = drawing.symbols.length;
    const x = snap(view.x + view.w / 2 + ((n % 4) - 1.5) * 120);
    const y = snap(view.y + view.h / 2 + (Math.floor(n / 4) % 3) * 90 - 90);
    benchStore.change((d) => edit.setDrawing(d, (dr) => ({ ...dr, symbols: [...dr.symbols, { id, kind, x, y, rot: 0 }] })));
    setSel({ kind: "sym", id });
  };
  const onTerminalClick = (end: DrawnEnd) => {
    setSel(null);
    if (!pending) return setPending(end);
    if (pending.sym === end.sym && pending.term === end.term) return setPending(null);
    const p = pending;
    benchStore.change((d) => edit.setDrawing(d, (dr) => ({ ...dr, lines: [...dr.lines, { id: newId("ln"), a: p, b: end }] })));
    setPending(null);
  };
  const check = () =>
    setChecked({ v: sameCircuit(benchComponents(doc), drawnComponents(drawing)) ? "match" : "differ", parts: doc.parts, wires: doc.wires, drawing });

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.stopPropagation();
      deleteSelected();
    } else if (e.key === "r" || e.key === "R") {
      e.stopPropagation();
      rotateSelected();
    } else if (e.key === "Escape") {
      e.stopPropagation();
      setPending(null);
      setSel(null);
    }
  };

  // ---- drawing helpers ----
  const symById = new Map(drawing.symbols.map((s) => [s.id, s]));
  const endPt = (end: DrawnEnd) => {
    const s = symById.get(end.sym);
    return s ? symbolTerminal(s.kind as SymbolKind, s.x, s.y, s.rot, end.term) : null;
  };
  const pendingPt = pending ? endPt(pending) : null;

  return (
    <div className="flex h-full flex-col bg-(--e-panel)" tabIndex={0} onKeyDown={onKeyDown} data-testid="schematic-panel">
      <div className="flex items-center gap-2 border-b border-(--e-sep) px-3 py-2">
        <div className="flex rounded-[9px] bg-(--e-field) p-0.5 text-[12px] font-medium">
          {(["auto", "draw"] as const).map((m) => (
            <button
              key={m}
              onClick={() => switchMode(m)}
              className={`rounded-[7px] px-3 py-1 ${mode === m ? "bg-(--e-knob) font-semibold text-(--e-ink) shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : "text-(--e-soft) hover:text-(--e-ink)"}`}
            >
              {m === "auto" ? S.schematic.auto : S.schematic.draw}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <IconBtn title={S.schematic.rotate} onClick={rotateSelected} icon={<RotateCw size={15} />} />
          {mode === "auto" && <IconBtn title={S.schematic.resetLayout} onClick={() => benchStore.change(edit.resetSchematic)} icon={<Undo2 size={15} />} />}
          {mode === "draw" && <IconBtn title={S.schematic.delete} onClick={deleteSelected} icon={<Trash2 size={15} />} />}
          <IconBtn title={S.schematic.fit} onClick={fit} icon={<Maximize2 size={15} />} />
          <IconBtn title={S.close} onClick={onClose} icon={<X size={15} />} />
        </div>
      </div>

      {mode === "draw" && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-(--e-sep) px-3 py-2">
          {SYMBOL_KINDS.map((k) => (
            <button
              key={k.kind}
              title={L(k.label)}
              onClick={() => addSymbol(k.kind)}
              className="flex h-9 w-12 items-center justify-center rounded-[10px] bg-(--e-field) text-(--e-ink) hover:bg-(--e-field-hover)"
            >
              <svg viewBox="-34 -22 68 44" width={44} height={28}>
                <SymbolBody kind={k.kind} />
              </svg>
            </button>
          ))}
          <button
            onClick={check}
            className="ml-auto flex items-center gap-1.5 rounded-full bg-(--e-accent) px-3 py-1.5 text-[12px] font-medium text-(--e-on-accent) hover:bg-(--e-accent-hover)"
          >
            <Check size={14} />
            {S.schematic.check}
          </button>
        </div>
      )}
      {mode === "draw" && verdict && (
        <div
          className={`px-3 py-1.5 text-[12px] font-medium ${verdict === "match" ? "bg-(--e-green-soft) text-(--e-green-ink)" : "bg-(--e-red-soft) text-(--e-red-ink)"}`}
          data-testid="verdict"
        >
          {verdict === "match" ? S.schematic.match : S.schematic.differ}
        </div>
      )}

      <svg
        ref={svg}
        className="min-h-0 flex-1 touch-none select-none bg-(--e-sheet)"
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        onWheel={onWheel}
        onPointerMove={(e) => pending && setHoverPt(toSvg(e.clientX, e.clientY))}
      >
        <defs>
          <pattern id="elec-grid" width={GRID} height={GRID} patternUnits="userSpaceOnUse">
            <circle cx={0} cy={0} r={0.8} fill="#d5dbe5" />
          </pattern>
        </defs>
        <rect x={view.x} y={view.y} width={view.w} height={view.h} fill="url(#elec-grid)" onPointerDown={onBackgroundDown} />

        {mode === "auto" && (
          <g>
            {nets.map((n) => (
              <g key={n.id}>
                {n.paths.map((p, i) => (
                  <polyline key={i} points={toPoints(p)} fill="none" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
                ))}
                {n.dots.map((d, i) => (
                  <circle key={i} cx={d.x} cy={d.y} r={3.5} fill={INK} />
                ))}
              </g>
            ))}
            {placed.map((s) => (
              <g
                key={s.id}
                data-sym={s.id}
                onPointerDown={(e) =>
                  dragSymbol(
                    e,
                    { x: s.x, y: s.y },
                    (at) => benchStore.live((d) => edit.placeSymbol(d, s.id, { x: at.x, y: at.y, rot: s.rot })),
                    () => onSelectPart(s.id),
                  )
                }
                style={{ cursor: "grab" }}
              >
                <rect x={s.x - 34} y={s.y - 22} width={68} height={44} fill="transparent" transform={`rotate(${-90 * s.rot} ${s.x} ${s.y})`} />
                <PlacedSymbol kind={s.kind} x={s.x} y={s.y} rot={s.rot} label={s.label} closed={s.closed} color={selectedPart === s.id ? ACCENT : INK} />
              </g>
            ))}
          </g>
        )}

        {mode === "draw" && (
          <g>
            {drawing.lines.map((l) => {
              const a = endPt(l.a);
              const b = endPt(l.b);
              if (!a || !b) return null;
              const on = sel?.kind === "line" && sel.id === l.id;
              const pts = toPoints(elbow(a, b));
              return (
                <g key={l.id} onPointerDown={(e) => (e.stopPropagation(), setSel({ kind: "line", id: l.id }), setPending(null))} style={{ cursor: "pointer" }}>
                  <polyline points={pts} fill="none" stroke="transparent" strokeWidth={10} />
                  <polyline points={pts} fill="none" stroke={on ? ACCENT : INK} strokeWidth={2} strokeLinejoin="round" />
                </g>
              );
            })}
            {pendingPt && hoverPt && (
              <polyline points={toPoints(elbow(pendingPt, { ...hoverPt, dx: 0, dy: 0 }))} fill="none" stroke={ACCENT} strokeWidth={2} strokeDasharray="5 4" pointerEvents="none" />
            )}
            {drawing.symbols.map((s) => {
              const on = sel?.kind === "sym" && sel.id === s.id;
              return (
                <g key={s.id} data-drawn={s.id}>
                  <g
                    onPointerDown={(e) =>
                      dragSymbol(
                        e,
                        { x: s.x, y: s.y },
                        (at) =>
                          benchStore.live((d) =>
                            edit.setDrawing(d, (dr) => ({ ...dr, symbols: dr.symbols.map((q) => (q.id === s.id ? { ...q, x: at.x, y: at.y } : q)) })),
                          ),
                        () => {
                          setSel({ kind: "sym", id: s.id });
                          setPending(null);
                        },
                      )
                    }
                    style={{ cursor: "grab" }}
                  >
                    <rect x={s.x - 24} y={s.y - 22} width={48} height={44} fill="transparent" transform={`rotate(${-90 * s.rot} ${s.x} ${s.y})`} />
                    <PlacedSymbol kind={s.kind as SymbolKind} x={s.x} y={s.y} rot={s.rot} color={on ? ACCENT : INK} />
                  </g>
                  {(SYMBOLS[s.kind as SymbolKind]?.terms ?? []).map((_, term) => {
                    const t = symbolTerminal(s.kind as SymbolKind, s.x, s.y, s.rot, term);
                    const isPending = pending?.sym === s.id && pending.term === term;
                    return (
                      <circle
                        key={term}
                        data-term={`${s.id}#${term}`}
                        cx={t.x}
                        cy={t.y}
                        r={6}
                        className="cursor-crosshair"
                        fill={isPending ? ACCENT : "#ffffff"}
                        stroke={isPending ? ACCENT : "#9aa3b5"}
                        strokeWidth={1.5}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onTerminalClick({ sym: s.id, term });
                        }}
                      />
                    );
                  })}
                </g>
              );
            })}
          </g>
        )}
      </svg>
    </div>
  );
}

function IconBtn({ title, onClick, icon }: { title: string; onClick: () => void; icon: React.ReactNode }) {
  return (
    <button title={title} onClick={onClick} className="flex h-7 w-7 items-center justify-center rounded-full text-(--e-ink-2) hover:bg-(--e-hover)">
      {icon}
    </button>
  );
}
