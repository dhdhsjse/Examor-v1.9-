"use client";

import { Atom as AtomIcon, RotateCcw, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { specOf } from "../catalog/glass";
import { tablesOf } from "../core/analysis";
import { layout } from "../core/bench";
import { dippedIn } from "../core/instruments";
import { atomColor, countsAt, glyphOf, hasWater, scaleFor, type Glyph } from "../core/particles";
import { SOLIDS } from "../core/solids";
import { SPECIES } from "../core/species";
import type { LabSnapshot } from "../core/store";
import { holdsLiquid } from "../core/vessel";
import { useI18n } from "../i18n";
import { Formula } from "./format";
import { labelOf } from "./Scene";

// The particle view (step 9): a floating window over the bench that shows the container selected (or the last one shown)
// as particles, at a fixed scale (kept while one watches; ↻ fits it again). Particles move about (faster when hot); when the
// engine's amounts change, what is used disappears and what is made appears where it was (a flash): a reaction is seen as it
// happens, at the surface of a solid for a solid, a precipitate piles up at the bottom, a gas rises out, ions drift between
// the plates of a conductivity cell (alternating), and an equilibrium keeps exchanging both ways. A particle's name on hover.

interface P {
  key: number;
  sp: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** fading out since (s), or fading in since */
  dying?: number;
  born: number;
}
interface Flash {
  x: number;
  y: number;
  t: number;
}
interface Bubble {
  key: number;
  sp: string;
  x: number;
  y: number;
}

const LEGEND_H = 0;
const CELL = 10;
/** molecules are drawn this much larger than their glyphs */
const Z = 1.7;

export function ParticleView({ snap, onClose }: { snap: LabSnapshot; onClose: () => void }) {
  const { t, lang } = useI18n();
  const items = snap.bench.items;
  // the container shown: the one selected, else the last one shown
  const [target, setTarget] = useState<string | null>(null);
  const selected = items.find((i) => snap.selection.includes(i.id) && holdsLiquid(i.kind) && specOf(i.kind).family !== "bottle");
  const shownId = selected?.id ?? (target && items.some((i) => i.id === target) ? target : null);
  if (selected && selected.id !== target) setTarget(selected.id);
  const item = shownId ? items.find((i) => i.id === shownId) : undefined;
  const content = item?.content;

  // the scale: fixed while one watches the same container
  const [scale, setScale] = useState<{ id: string | null; mol: number }>({ id: null, mol: 1e-4 });
  if (scale.id !== shownId) setScale({ id: shownId, mol: scaleFor(content) });
  const counts = useMemo(() => countsAt(content, scale.mol), [content, scale.mol]);

  // the window: where it is and its size
  const [win, setWin] = useState({ x: 0, y: 0, w: 400, h: 330, placed: false });
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (win.placed) return;
    const host = frame.current?.parentElement;
    if (!host) return;
    const r = host.getBoundingClientRect();
    setWin((w) => ({ ...w, x: Math.max(16, r.width - w.w - 24), y: Math.min(250, Math.max(80, r.height - w.h - 120)), placed: true }));
  }, [win.placed]);
  const move = (e: ReactPointerEvent, kind: "move" | "size") => {
    e.preventDefault();
    const sx = e.clientX;
    const sy = e.clientY;
    const start = { ...win };
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      setWin(
        kind === "move"
          ? { ...start, x: start.x + dx, y: Math.max(0, start.y + dy) }
          : { ...start, w: Math.max(260, start.w + dx), h: Math.max(220, start.h + dy) },
      );
    };
    const up = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", up);
  };

  // the box the particles move in
  const W = win.w - 2;
  const H = win.h - 92 - LEGEND_H;
  const floor = H - 6;

  // the solid's pile (from the bottom up; what goes, goes from the top: the surface)
  const cells = useMemo(() => {
    const out: { id: string; x: number; y: number }[] = [];
    const perRow = Math.max(4, Math.floor((W * 0.6) / CELL));
    let k = 0;
    for (const [id, n] of Object.entries(counts.solids)) {
      for (let i = 0; i < n; i++, k++) {
        const row = Math.floor(k / perRow);
        const col = k % perRow;
        const width = perRow * CELL;
        out.push({ id, x: W / 2 - width / 2 + col * CELL + (row % 2 ? CELL / 2 : 0) + CELL / 2, y: floor - row * (CELL - 1) - CELL / 2 });
      }
    }
    return out;
  }, [counts.solids, W, floor]);
  const pileTop = cells.length ? Math.min(...cells.map((c) => c.y)) - CELL : floor;

  // the simulation
  const ps = useRef<P[]>([]);
  const water = useRef<{ x: number; y: number; vx: number; vy: number }[]>([]);
  const flashes = useRef<Flash[]>([]);
  const bubbles = useRef<Bubble[]>([]);
  const lastCells = useRef<typeof cells>([]);
  const lastId = useRef<string | null>(null);
  const keyN = useRef(1);
  const [, setFrame] = useState(0);
  const clockT = useRef(0);

  // the plates of a conductivity cell or probe dipped in it: ions drift between them
  const plates = useMemo(() => {
    if (!item) return false;
    const poses = layout(items);
    return items.some(
      (i) =>
        ["cell", "probe"].includes(specOf(i.kind).family) && specOf(i.kind).sensor !== "pH" && dippedIn(items, poses, i.id)?.container.id === item.id,
    );
  }, [items, item]);
  const atEquilibrium = useMemo(() => {
    const p = tablesOf(content).find((x) => x.K !== undefined && x.Qr !== undefined);
    return p && Math.abs(p.Qr! / p.K! - 1) < 0.05 ? p : null;
  }, [content]);
  const playing = snap.clock.playing;
  const fizz = (playing && item?.fizz) || 0;
  const gas = item?.fizzGas ?? "H2";

  // the particles follow the engine's counts
  useEffect(() => {
    const now = clockT.current;
    const fresh = lastId.current !== shownId;
    lastId.current = shownId;
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const place = () => ({ x: rand(14, W - 14), y: rand(14, Math.max(20, pileTop - 8)) });
    if (fresh) {
      ps.current = [];
      flashes.current = [];
      water.current = hasWater(content) ? Array.from({ length: 22 }, () => ({ ...place(), vx: 0, vy: 0 })) : [];
      lastCells.current = cells;
    }
    const hot: { x: number; y: number }[] = [];
    // a solid that shrank: from its top (its surface)
    if (!fresh && cells.length < lastCells.current.length) for (const c of lastCells.current.slice(cells.length)) hot.push({ x: c.x, y: c.y - CELL });
    lastCells.current = cells;
    const alive = (sp: string) => ps.current.filter((p) => p.sp === sp && p.dying === undefined);
    const nearest = (list: P[], to: { x: number; y: number }) =>
      list.reduce((a, p) => (Math.hypot(p.x - to.x, p.y - to.y) < Math.hypot(a.x - to.x, a.y - to.y) ? p : a));
    // what is used: near where something else was used (the particles meet)
    const removals = Object.keys({ ...counts.species, ...Object.fromEntries(ps.current.map((p) => [p.sp, 0])) })
      .map((sp) => ({ sp, n: alive(sp).length - (counts.species[sp] ?? 0) }))
      .filter((d) => d.n > 0)
      .sort((a, z) => z.n - a.n);
    for (const { sp, n } of removals) {
      for (let k = 0; k < n; k++) {
        const list = alive(sp);
        if (!list.length) break;
        const p = hot.length ? nearest(list, hot[Math.floor(Math.random() * hot.length)]) : list[Math.floor(Math.random() * list.length)];
        p.dying = now;
        if (!fresh) hot.push({ x: p.x, y: p.y });
      }
    }
    // what is made: where it was used (a flash)
    for (const [sp, n] of Object.entries(counts.species)) {
      const missing = n - alive(sp).length;
      for (let k = 0; k < missing; k++) {
        const at = !fresh && hot.length ? hot[k % hot.length] : place();
        if (!fresh && hot.length) flashes.current.push({ x: at.x, y: at.y, t: now });
        ps.current.push({ key: keyN.current++, sp, x: at.x + rand(-4, 4), y: at.y + rand(-4, 4), vx: 0, vy: 0, born: fresh ? -1 : now });
      }
    }
    // a solid that grew (a precipitate, a deposit): where the ions were used
    if (!fresh && hot.length && Object.keys(counts.species).length === 0) for (const h of hot) flashes.current.push({ ...h, t: now });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts, shownId]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let swapAt = 0;
    let gasAt = 0;
    const step = (time: number) => {
      const dt = Math.min(0.05, (time - last) / 1000);
      last = time;
      clockT.current += dt;
      const T = clockT.current;
      const speed = 40 * Math.sqrt(((content?.T ?? 25) + 273) / 298);
      const ac = Math.sin(T * Math.PI) >= 0 ? 1 : -1; // the cell's alternating voltage, a period of 2 s
      const move = (p: { x: number; y: number; vx: number; vy: number }, k: number, charge = 0, top = pileTop) => {
        p.vx += (Math.random() - 0.5) * speed * k * dt * 18;
        p.vy += (Math.random() - 0.5) * speed * k * dt * 18;
        if (plates && charge) p.vx += charge * ac * 60 * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < 10 || p.x > W - 10) p.vx *= -1;
        if (p.y < 10 || p.y > top - 6) p.vy *= -1;
        p.x = Math.min(W - 10, Math.max(10, p.x));
        p.y = Math.min(top - 6, Math.max(10, p.y));
      };
      for (const p of ps.current) move(p, 1, SPECIES[p.sp]?.charge ?? 0);
      for (const w of water.current) move(w, 0.6, 0, floor);
      ps.current = ps.current.filter((p) => p.dying === undefined || T - p.dying < 0.5);
      flashes.current = flashes.current.filter((f) => T - f.t < 0.7);
      // an equilibrium: a reaction one way and the other, all the time (the counts stay)
      if (atEquilibrium && T > swapAt) {
        swapAt = T + 0.9;
        const r = atEquilibrium.columns.filter((c) => c.side === "r" && !c.solvent).map((c) => c.id);
        const pr = atEquilibrium.columns.filter((c) => c.side === "p" && !c.solvent).map((c) => c.id);
        const a = ps.current.find((p) => r.includes(p.sp) && p.dying === undefined);
        const b = ps.current.find((p) => pr.includes(p.sp) && p.dying === undefined);
        if (a && b) {
          [a.sp, b.sp] = [b.sp, a.sp];
          flashes.current.push({ x: a.x, y: a.y, t: T }, { x: b.x, y: b.y, t: T });
        }
      }
      // a gas: it rises and leaves
      if (fizz > 0 && T > gasAt) {
        gasAt = T + Math.max(0.15, 0.8 - Math.log10(fizz * 1e6) * 0.15);
        bubbles.current.push({ key: keyN.current++, sp: gas, x: 14 + Math.random() * (W - 28), y: pileTop - 4 });
      }
      for (const b of bubbles.current) b.y -= 55 * dt;
      bubbles.current = bubbles.current.filter((b) => b.y > -10);
      setFrame((f) => (f + 1) % 1e6);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [W, floor, pileTop, plates, atEquilibrium, fizz, gas, content?.T]);

  const name = (id: string) => SPECIES[id]?.name[lang] ?? SOLIDS[id]?.formula ?? id;
  const mmolText = (scale.mol * 1000).toPrecision(1).replace(/e\+?(-?\d+)/, "e$1");
  const legend = [...Object.entries(counts.species), ...Object.entries(counts.solids)];

  return (
    <div
      ref={frame}
      className="absolute z-30 flex flex-col overflow-hidden rounded-2xl border border-(--c-edge) bg-(--c-panel) shadow-(--c-shadow-lg)"
      style={{ left: win.x, top: win.y, width: win.w, height: win.h }}
      role="dialog"
      aria-label={t("particles.title")}
      data-testid="particles"
    >
      <div className="flex h-11 shrink-0 cursor-move items-center gap-2 border-b border-(--c-edge) px-3" onPointerDown={(e) => move(e, "move")}>
        <span className="grid h-7 w-7 place-items-center rounded-full border-[1.5px] border-(--c-line) bg-(--c-purple)">
          <AtomIcon size={14} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-extrabold">{item ? labelOf(item.kind, lang, t) : t("particles.title")}</span>
        {item && (
          <span className="whitespace-nowrap rounded-full bg-(--c-paper) px-2 py-0.5 text-[11.5px] font-bold" dir="ltr" data-testid="particles-scale">
            1 ● = {mmolText} mmol
          </span>
        )}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setScale({ id: shownId, mol: scaleFor(content) })}
          aria-label={t("particles.rescale")}
          title={t("particles.rescale")}
          data-testid="particles-rescale"
          className="grid h-7 w-7 place-items-center rounded-full text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"
        >
          <RotateCcw size={14} />
        </button>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          aria-label={t("particles.close")}
          title={t("particles.close")}
          data-testid="particles-close"
          className="grid h-7 w-7 place-items-center rounded-full text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"
        >
          <X size={14} />
        </button>
      </div>
      <div className="relative min-h-0 flex-1 bg-(--c-paper)">
        {!item ? (
          <div className="grid h-full place-items-center text-[13px] font-semibold text-(--c-soft)">{t("particles.none")}</div>
        ) : (
          <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" data-testid="particles-box">
            <rect x={1} y={1} width={W - 2} height={H - 2} rx={10} fill="var(--c-panel)" stroke="var(--c-edge)" />
            {plates && (
              <>
                <rect x={3} y={8} width={4} height={H - 16} rx={1.5} fill="#9aa1a8" />
                <rect x={W - 7} y={8} width={4} height={H - 16} rx={1.5} fill="#9aa1a8" />
              </>
            )}
            {water.current.map((w, k) => (
              <g key={`w${k}`} transform={`translate(${w.x} ${w.y}) scale(${Z})`} opacity={0.16} pointerEvents="none">
                <Molecule g={glyphOf("H2O")} />
              </g>
            ))}
            {cells.map((c, k) => (
              <g key={`c${k}`}>
                <rect
                  x={c.x - CELL / 2}
                  y={c.y - CELL / 2}
                  width={CELL - 0.6}
                  height={CELL - 0.6}
                  rx={1.6}
                  fill={SOLIDS[c.id]?.color ?? "#ccc"}
                  stroke="rgb(47 52 57 / 0.5)"
                  strokeWidth={0.6}
                >
                  <title>{SOLIDS[c.id]?.formula ?? c.id}</title>
                </rect>
              </g>
            ))}
            {ps.current.map((p) => {
              const age = p.born < 0 ? 1 : Math.min(1, (clockT.current - p.born) / 0.4);
              const fade = p.dying === undefined ? age : Math.max(0, 1 - (clockT.current - p.dying) / 0.5);
              return (
                <g key={p.key} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${Z})`} opacity={fade} data-sp={p.sp}>
                  <title>{name(p.sp)}</title>
                  <Molecule g={glyphOf(p.sp)} />
                </g>
              );
            })}
            {bubbles.current.map((b) => (
              <g key={b.key} transform={`translate(${b.x} ${b.y}) scale(${Z})`} opacity={0.85}>
                <title>{name(b.sp)}</title>
                <Molecule g={glyphOf(b.sp)} />
              </g>
            ))}
            {flashes.current.map((f, k) => {
              const a = (clockT.current - f.t) / 0.7;
              return (
                <circle
                  key={`f${k}`}
                  cx={f.x}
                  cy={f.y}
                  r={4 + a * 12}
                  fill="none"
                  stroke="#f0a023"
                  strokeWidth={2}
                  opacity={1 - a}
                  pointerEvents="none"
                />
              );
            })}
          </svg>
        )}
      </div>
      {item && (
        <div
          className="thin-scroll flex h-12 shrink-0 items-center gap-1.5 overflow-x-auto border-t border-(--c-edge) px-2"
          data-testid="particles-legend"
        >
          {legend.map(([id, n]) => (
            <span
              key={id}
              className="flex shrink-0 items-center gap-1 rounded-full bg-(--c-paper) py-0.5 ps-1 pe-2 text-[11.5px] font-bold"
              dir="ltr"
              title={name(id)}
            >
              <svg viewBox="-9 -9 18 18" className="h-5 w-5">
                {SOLIDS[id] && !SPECIES[id] ? (
                  <rect x={-5} y={-5} width={10} height={10} rx={2} fill={SOLIDS[id].color} stroke="rgb(47 52 57 / 0.5)" />
                ) : (
                  <Molecule g={glyphOf(id)} fit />
                )}
              </svg>
              <Formula f={SPECIES[id]?.formula || SOLIDS[id]?.formula || name(id)} />
              <span className="text-(--c-soft)">× {n}</span>
            </span>
          ))}
        </div>
      )}
      <div className="absolute end-0 bottom-0 h-4 w-4 cursor-nwse-resize" onPointerDown={(e) => move(e, "size")} data-testid="particles-resize" />
    </div>
  );
}

/** a molecule: its atoms in the CPK colours (front ones last), an ion's sign */
function Molecule({ g, fit }: { g: Glyph; fit?: boolean }) {
  const k = fit ? Math.min(1, 8 / g.size) : 1;
  const atoms = [...g.atoms].sort((a, z) => a.y - z.y);
  return (
    <g transform={k !== 1 ? `scale(${k})` : undefined}>
      {atoms.map((a, i) => (
        <circle key={i} cx={a.x} cy={a.y} r={a.r} fill={a.el === "?" ? "#d8c7ef" : atomColor(a.el)} stroke="rgb(47 52 57 / 0.55)" strokeWidth={0.7} />
      ))}
      {g.charge !== 0 && (
        <text x={g.size - 1} y={-g.size + 3} fontSize={6.5} fontWeight={900} fill="var(--c-ink)" textAnchor="middle">
          {g.charge > 0 ? "+" : "−"}
        </text>
      )}
    </g>
  );
}
