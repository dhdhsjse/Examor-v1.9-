"use client";

import {
  Atom,
  PanelLeftOpen,
  PanelRightOpen,
  Cable,
  ChartLine,
  ChevronUp,
  Droplets,
  Eye,
  EyeOff,
  Hand,
  ListChecks,
  Maximize,
  Minus,
  MousePointer2,
  PenLine,
  Plus,
  Redo2,
  Ruler,
  Tag,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { InkBar, InkLayer } from "@/app/_components/ink/LabInk";
import { useEraserTool } from "@/app/_lib/ink/useEraserTool";
import { useInkTools } from "@/app/_lib/ink/useInkTools";
import { hasStopcock, isPlaceable, specOf } from "../catalog/glass";
import { boxOf, layout, isInverted } from "../core/bench";
import { canPourFrom, canPourInto, type LabEvent } from "../core/pour";
import { isGasTarget, isStopper, stopperIn } from "../core/gas";
import { terminalsOf } from "../core/circuit";
import { terminalLocal } from "./draw";
import { PORTS, type Port } from "../core/instruments";
import { formatClock } from "../core/time";
import { labStore, LOOKS, type LabSnapshot, type Look } from "../core/store";
import { actions } from "../core/useLab";
import { useI18n, type T } from "../i18n";
import type { StringKey } from "../strings";
import { CHANNELS, DataDrawer, type Channel } from "./DataDrawer";
import { Dock } from "./Dock";
import { PourPanel } from "./PourPanel";
import { ParticleView } from "./ParticleView";
import { StopcockBar } from "./StopcockBar";
import { isActionTool, runActionTool } from "./actionTools";
import { panels, toggleFullscreen, usePanels } from "./layout";
import { newLab, openLab, saveLab } from "./fileActions";
import { BASE_SCALE, MAX_ZOOM, MIN_ZOOM, Scene, labelOf, type Tool, type View } from "./Scene";
import { ui, useUi } from "./uiState";
import { useMode } from "./mode";
import { useQuality } from "./quality";
import { savePicture } from "../core/labFiles";
import { saveToExamLibrary } from "@/app/_labkit/examLibrary";
import type { Bench3DApi } from "../view3d/Bench3D";
import { defaultView, FOCUS_VIEWS, type Focus, type FocusView } from "../view3d/focus";

// the 3D bench (three.js) is loaded only when it is shown
const Bench3D = lazy(() => import("../view3d/Bench3D"));

/** the drag-and-drop type a shelf card carries */
export const DRAG_TYPE = "application/x-chem-kind";
/** the Export menu asks for the bench's photo (3D): detail "png" (a file) or "library" (the exam library) */
export const PHOTO_EVENT = "chem-photo";
/** a shelf card double-clicked: this event (detail: the kind) puts it in the middle of the bench */
export const ADD_EVENT = "chem:add";
const TOOLS: { id: Tool; icon: LucideIcon; key: StringKey }[] = [
  { id: "select", icon: MousePointer2, key: "tool.select" },
  { id: "hand", icon: Hand, key: "tool.hand" },
  { id: "connect", icon: Cable, key: "tool.connect" },
  { id: "pour", icon: Droplets, key: "tool.pour" },
  { id: "measure", icon: Ruler, key: "tool.measure" },
];

export const ZOOMS: readonly number[] = [0.25, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2, 3];
const BENCH_CLASS: Record<Look, string> = {
  flat: "bench-flat",
  hand: "bench-hand",
  exam: "bench-exam",
};
/** the background's squares (flat) or dots (hand-drawn), mm */
const GRID: Record<Look, number> = { flat: 25, hand: 20, exam: 25 };
/** where the table's top sits from the bench's bottom when the view is reset, px */
const TABLE_FROM_BOTTOM = 160;
/** below this bench width, the status and the Labels button get shorter so they never meet the look switcher */
const NARROW_TOP = 1000;
/** below this bench width, the zoom box and the drawer button shrink so they never meet the time bar */
const NARROW_BOTTOM = 960;
const DRAWER_H = 360;

/** The bench: the scene with its components, the tools, the look and labels, the status and its events, the zoom, the time
 *  bar and the Data Drawer. `fitTick`: Zoom to fit was asked for (from the View menu). */
export function Bench({ snap, fitTick, dark }: { snap: LabSnapshot; fitTick: number; dark?: boolean }) {
  const { t, lang } = useI18n();
  const { bench, clock } = snap;
  const uiNow = useUi();
  const tool = uiNow.tool;
  const setTool = (x: Tool) => ui.setTool(x);
  // the Draw tool (the exam's brush, pencil, highlighter and eraser): how each draws, kept between sessions
  const inkTools = useInkTools();
  const eraserTool = useEraserTool();
  // the 3D lab's bench, or the 2D lab's diagram (the Draw tool draws over the diagram only)
  const three = useMode() === "3d";
  const api3d = useRef<Bench3DApi | null>(null);
  const q = useQuality();
  // a short message over the bench (the photo saved, added to the exam library…)
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(null), 2500);
    return () => clearTimeout(id);
  }, [msg]);
  // the bench's photo, asked for from the Export menu (3D)
  useEffect(() => {
    const on = async (e: Event) => {
      const how = (e as CustomEvent<string>).detail;
      const shot = await api3d.current?.photo();
      if (!shot) return setMsg(t("export.failed"));
      const s = labStore.getSnapshot();
      const title = (s.bench.title || t("title.untitled")).replace(/[\\/:*?"<>|]+/g, "-").slice(0, 90);
      try {
        if (how === "png") return void (await savePicture(shot.blob, `${title}.png`, "png"));
        const r = await saveToExamLibrary({
          id: `chem-${s.bench.labId}-bench`,
          name: title,
          kind: "image",
          subjects: ["Physics"],
          cycles: ["lycee"],
          src: shot.url,
          ratio: shot.w / shot.h,
        });
        setMsg(t(`export.${r}` as StringKey));
      } catch {
        setMsg(t("export.failed"));
      }
    };
    window.addEventListener(PHOTO_EVENT, on);
    return () => window.removeEventListener(PHOTO_EVENT, on);
  }, [t]);
  // the piece looked at closely (3D), and from which side; gone with the piece
  const [focusRaw, setFocus] = useState<Focus | null>(null);
  const focus = focusRaw && bench.items.some((i) => i.id === focusRaw.id) ? focusRaw : null;
  const focusOn = (id: string | null, view?: FocusView) => {
    if (!id) return setFocus(null);
    if (!snap.selection.includes(id)) actions.select([id]);
    setFocus((f) => ({ id, view: view ?? defaultView(bench.items, id), n: (f?.n ?? 0) + 1 }));
  };
  const inkMode = !three && tool === "draw" ? "draw" : !three && tool === "eraser" ? "eraser" : null;
  const [drawer, setDrawer] = useState(false);
  // a burette or a separating funnel selected: its stopcock bar opens (and stays open while other things are selected)
  const pickedBurette = snap.selection.length === 1 ? bench.items.find((i) => i.id === snap.selection[0] && hasStopcock(i.kind))?.id : undefined;
  useEffect(() => {
    if (pickedBurette && ui.get().stopcock !== pickedBurette) ui.set({ stopcock: pickedBurette });
  }, [pickedBurette]);
  const side = usePanels();
  const [channel, setChannel] = useState<Channel>(CHANNELS[0]);
  const [eventsOpen, setEventsOpen] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View | null>(null);
  const [space, setSpace] = useState(false);
  const [dropping, setDropping] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /** where the table's top sits from the bench's bottom: above the Data Drawer when it is open */
  const tableAt = TABLE_FROM_BOTTOM + (drawer ? DRAWER_H : 0);
  /** the view with the table near the bottom, at 100 % */
  const homeView = useCallback(
    (h: number): View => ({
      zoom: 1,
      cx: 180,
      cy: -(h / 2 - tableAt) / BASE_SCALE,
    }),
    [tableAt],
  );
  /** the view that shows every component (or the home view when there are none) */
  const fitView = useCallback((): View => {
    const items = snap.bench.items;
    if (!items.length || !size.w) return homeView(size.h);
    const poses = layout(items);
    const bs = items.map((i) => boxOf(i, poses.get(i.id)!));
    const x0 = Math.min(...bs.map((b) => b.x0)) - 40;
    const x1 = Math.max(...bs.map((b) => b.x1)) + 140;
    const y1 = Math.max(...bs.map((b) => b.y1)) + 40;
    const zoom = Math.min(2, Math.max(MIN_ZOOM, Math.min((size.w - 180) / ((x1 - x0) * BASE_SCALE), (size.h - tableAt - 90) / (y1 * BASE_SCALE))));
    const S = BASE_SCALE * zoom;
    return {
      zoom,
      cx: (x0 + x1) / 2,
      cy: -(size.h / 2 - tableAt) / S,
    };
  }, [snap.bench.items, size, homeView, tableAt]);
  /** the Data Drawer opened or closed: what was on the bench moves up above it (or back down) */
  const showDrawer = (open: boolean) => {
    if (open === drawer) return;
    setDrawer(open);
    if (view) setView({ ...view, cy: view.cy + ((open ? 1 : -1) * DRAWER_H) / (BASE_SCALE * view.zoom) });
  };

  // The view: the one that shows everything, taken once the bench has a size, and again when Zoom to fit is asked for (from
  // the View menu, or when a kept bench was opened). It then stays put until the user moves or zooms it.
  const [seenFit, setSeenFit] = useState(fitTick);
  if (size.h && (!view || fitTick !== seenFit)) {
    setSeenFit(fitTick);
    setView(fitView());
  }
  const shown: View | null = view;

  // a shelf card double-clicked: in the middle of the bench, let go from above
  useEffect(() => {
    const add = (e: Event) => {
      const kind = (e as CustomEvent<string>).detail;
      // (in 3D: the middle of what the camera looks at)
      const mid = three && api3d.current ? api3d.current.center() : shown ? { x: shown.cx, y: -shown.cy } : null;
      if (!mid) return;
      // (a tool that is an action: done at the middle of the bench)
      if (isActionTool(kind)) return runActionTool(kind, { x: mid.x, y: Math.max(0, mid.y) });
      if (!isPlaceable(kind)) return;
      actions.addItem(kind, mid.x, Math.max(0, mid.y));
    };
    window.addEventListener(ADD_EVENT, add);
    return () => window.removeEventListener(ADD_EVENT, add);
  }, [shown, three]);

  // the keyboard: edit, undo, nudge, Space to move the view
  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
    };
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      const s = snap;
      if (e.key === " ") {
        e.preventDefault();
        setSpace(true);
        return;
      }
      if (e.key === "F11") void toggleFullscreen();
      else if (three && !mod && !e.altKey && k === "f" && (focus || s.selection.length === 1)) focusOn(focus ? null : s.selection[0]);
      else if (three && focus && !mod && /^[1-7]$/.test(e.key)) focusOn(focus.id, FOCUS_VIEWS[Number(e.key) - 1]);
      else if (three && focus && e.key === "Escape") setFocus(null);
      else if (!mod && !e.altKey && k === "s" && s.bench.mixing === "realistic" && s.selection.length) actions.swirl(s.selection);
      else if (!mod && !e.altKey && (k === "p" || k === "e") && !three) {
        const want: Tool = k === "p" ? "draw" : "eraser";
        ui.setTool(ui.get().tool === want ? "select" : want);
      } else if (e.key === "Escape" && (ui.get().tool === "draw" || ui.get().tool === "eraser")) ui.setTool("select");
      else if (mod && k === "z" && !e.shiftKey) actions.undo();
      else if (mod && (k === "y" || (k === "z" && e.shiftKey))) actions.redo();
      else if (mod && k === "d") actions.duplicateSelected();
      else if (mod && k === "c") actions.copySelected();
      else if (mod && k === "v") actions.paste();
      else if (mod && k === "a") actions.select(s.bench.items.map((i) => i.id));
      else if (mod && k === "n") void newLab();
      else if (mod && k === "s") void saveLab(e.shiftKey);
      else if (mod && k === "o") void openLab();
      else if ((e.key === "Delete" || e.key === "Backspace") && ui.get().cable) {
        actions.disconnect(ui.get().cable!);
        ui.set({ cable: null });
      } else if ((e.key === "Delete" || e.key === "Backspace") && ui.get().wire !== null) {
        actions.unwire(ui.get().wire!);
        ui.set({ wire: null });
      } else if ((e.key === "Delete" || e.key === "Backspace") && ui.get().tube) {
        const [st, to] = ui.get().tube!.split("|");
        actions.unpipe(st, to);
        ui.set({ tube: null });
      } else if (e.key === "Delete" || e.key === "Backspace") actions.deleteSelected();
      else if (e.key === "Escape") {
        actions.select([]);
        ui.set({ cable: null, tube: null, wire: null, connectFrom: null });
        if (ui.get().tool === "pour") ui.setTool("select");
      } else if (e.key.startsWith("Arrow") && s.selection.length) {
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const db = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
        const poses = layout(s.bench.items);
        const drops = s.selection.flatMap((id) => {
          const it = s.bench.items.find((i) => i.id === id);
          const p = poses.get(id);
          if (!it || !p || it.locked) return [];
          if (it.rel.t === "mounted") return dx ? [] : [{ id, x: p.x, b: p.b + db, slideOn: it.rel.stand }];
          return [{ id, x: p.x + dx, b: p.b + db }];
        });
        if (drops.length) actions.drop(drops);
      } else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => e.key === " " && setSpace(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focusOn reads the same snap
  }, [snap, three, focus]);

  const onPick = (id: string | null) => {
    const items = snap.bench.items;
    const p = ui.get().pour ?? { source: null, target: null, flowing: false };
    const it = id ? items.find((i) => i.id === id) : null;
    if (!it) {
      ui.set({
        pour: p.target ? { ...p, target: null } : { source: null, target: null, flowing: false },
      });
      return;
    }
    if (!p.source || (!p.target && it.id === p.source)) {
      ui.set({
        pour: {
          source: canPourFrom(it, items) && it.id !== p.source ? it.id : null,
          target: null,
          flowing: false,
        },
      });
      return;
    }
    if (it.id !== p.source && canPourInto(items, it.id)) ui.set({ pour: { ...p, target: it.id } });
    else if (canPourFrom(it, items)) ui.set({ pour: { source: it.id, target: null, flowing: false } });
  };

  /** the Connect tool: a sensor, then a data logger (the port nearest to where it is clicked, else the first free one); or a
   *  stopper (or a stoppered container), then what its delivery tube leads to (a pressure sensor, the gas syringe, a tube
   *  upside down in a water trough, a liquid) */
  const onConnect = (id: string | null, at: { x: number; b: number }) => {
    const items = snap.bench.items;
    let it = id ? items.find((i) => i.id === id) : null;
    const from = ui.get().connectFrom;
    if (!it) return ui.set({ connectFrom: null });
    // a terminal: the one nearest to the click; a wire from the terminal chosen before
    const terms = terminalsOf(it.kind);
    const tp = layout(items).get(it.id)!;
    const nearest = terms.length
      ? terms.reduce(
          (best, k) => {
            const o = terminalLocal(it!.kind, k);
            const d = Math.hypot(tp.x + o.x - at.x, tp.b - o.y - at.b);
            return d < best.d ? { k, d } : best;
          },
          { k: terms[0], d: Infinity },
        )
      : null;
    // (a conductance cell: its plug at its middle is for the logger's cable, its two terminals for wires)
    const onTerm = nearest && (specOf(it.kind).family !== "cell" || Math.abs(at.x - tp.x) > 4 || from?.includes("#"));
    if (onTerm && nearest) {
      if (from?.includes("#")) {
        const [id, term] = from.split("#");
        actions.wire({ id, term }, { id: it.id, term: nearest.k });
        return ui.set({ connectFrom: null });
      }
      return ui.set({ connectFrom: `${it.id}#${nearest.k}` });
    }
    if (from?.includes("#")) return ui.set({ connectFrom: null });
    const fromIt = from ? items.find((i) => i.id === from) : undefined;
    if (fromIt && isStopper(fromIt.kind)) {
      // the trough: the tube upside down in it
      if (it.kind === "water-trough") it = items.find((i) => i.rel.t === "on" && i.rel.target === it!.id && isInverted(items, i)) ?? it;
      if (it.id !== fromIt.id && isGasTarget(items, it) && !(fromIt.rel.t === "in" && fromIt.rel.target === it.id)) {
        actions.pipe(fromIt.id, it.id);
        return ui.set({ connectFrom: null });
      }
    }
    const st = isStopper(it.kind) ? it : stopperIn(items, it.id);
    if (st && !specOf(it.kind).sensor) return ui.set({ connectFrom: st.id });
    const sensor = specOf(it.kind).sensor;
    if (sensor) return ui.set({ connectFrom: it.id });
    if (it.kind !== "logger" || !from) return;
    const p = layout(items).get(it.id)!;
    const up = at.b - p.b;
    const byHeight = [...PORTS].sort((a, z) => Math.abs(80 - (a - 1) * 16 - up) - Math.abs(80 - (z - 1) * 16 - up));
    const nearPorts = at.x < p.x - 50;
    const free = PORTS.find((q) => !snap.bench.cables.some((c) => c.logger === it.id && c.port === q && c.probe !== from));
    const port: Port = nearPorts ? byHeight[0] : (free ?? byHeight[0]);
    actions.connect(from, it.id, port);
    ui.set({ connectFrom: null });
  };

  // a card dragged from the shelf and let go on the bench: it lands under the pointer (the pointer at its middle)
  const onDragOver = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setDropping(true);
  };
  const onDrop = (e: DragEvent) => {
    setDropping(false);
    const kind = e.dataTransfer.getData(DRAG_TYPE);
    if (!kind || !(isPlaceable(kind) || isActionTool(kind)) || !shown) return;
    e.preventDefault();
    const r = box.current!.getBoundingClientRect();
    const S = BASE_SCALE * shown.zoom;
    // (in 3D: where the pointer meets the bench's row)
    const on3d = three ? api3d.current?.toBench(e.clientX, e.clientY) : null;
    if (three && !on3d) return;
    const x = on3d ? on3d.x : shown.cx + (e.clientX - r.left - size.w / 2) / S;
    const y = on3d ? -on3d.y : shown.cy + (e.clientY - r.top - size.h / 2) / S;
    // a tool that is an action here: it starts it, on what it is let go on
    if (isActionTool(kind)) return runActionTool(kind, { x, y: -y });
    const spec = specOf(kind);
    const half = spec.family === "clamp" ? 0 : spec.h / 2;
    actions.addItem(kind, Math.round(x), Math.round(-y - half));
  };

  const compact = size.w > 0 && size.w < NARROW_TOP;
  const base = drawer ? DRAWER_H + 24 : 24;
  const narrow = size.w > 0 && size.w < NARROW_BOTTOM;
  const zoom = shown?.zoom ?? 1;
  const S = BASE_SCALE * zoom;
  const grid = GRID[bench.look] * S;
  const gx = shown ? (size.w / 2 - shown.cx * S) % grid : 0;
  const gy = shown ? (size.h / 2 - shown.cy * S) % grid : 0;
  const setZoom = (z: number) => shown && setView({ ...shown, zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)) });

  let status = t("status.ready");
  if (clock.playing) status = clock.slow ? t("status.slow", { s: clock.timeScale }) : t("status.running", { s: clock.timeScale });
  else if (clock.ticks > 0) status = t("status.paused");

  return (
    <div
      ref={box}
      className={`relative min-w-0 flex-1 overflow-hidden ${BENCH_CLASS[bench.look]} ${dropping ? "shadow-[inset_0_0_0_3px_color-mix(in_srgb,var(--c-accent)_45%,transparent)]" : ""}`}
      style={{
        backgroundSize: `${grid}px ${grid}px`,
        backgroundPosition: `${gx}px ${gy}px`,
      }}
      data-testid="bench"
      data-look={bench.look}
      onDragOver={onDragOver}
      onDragLeave={(e) => !box.current?.contains(e.relatedTarget as Node) && setDropping(false)}
      onDrop={onDrop}
    >
      {three && size.w > 0 && (
        <div className="absolute inset-0">
          <Suspense fallback={null}>
            <Bench3D
              snap={snap}
              tool={tool}
              pour={uiNow.pour}
              flowFrom={uiNow.flowFrom}
              dark={dark}
              fitTick={fitTick}
              apiRef={api3d}
              onPick={onPick}
              onConnect={onConnect}
              focus={focus}
              onFocus={(id) => focusOn(id)}
              quality={q}
            />
          </Suspense>
        </div>
      )}
      {!three && shown && size.w > 0 && (
        <Scene
          snap={snap}
          tool={tool}
          view={shown}
          setView={setView}
          size={size}
          space={space}
          pour={uiNow.pour}
          flowFrom={uiNow.flowFrom}
          onPick={onPick}
          onConnect={onConnect}
        />
      )}
      {/* what was drawn over the bench (the Draw tool); in hand, it takes the pointer */}
      {!three && shown && size.w > 0 && (
        <InkLayer
          marks={bench.ink}
          view={{ a: S, d: S, e: size.w / 2 - shown.cx * S, f: size.h / 2 - shown.cy * S }}
          mode={inkMode}
          ink={inkTools}
          eraser={eraserTool}
          dark={dark}
          onAdd={actions.addInk}
          onErase={actions.eraseInk}
        />
      )}
      {/* the pour's options: once what it pours from and what it pours into are both chosen */}
      {tool === "pour" && uiNow.pour?.source && uiNow.pour.target && (
        <div className="absolute top-[72px] left-1/2 z-30 -translate-x-1/2">
          <PourPanel snap={snap} source={uiNow.pour.source} target={uiNow.pour.target} />
        </div>
      )}

      {/* tools, then undo / redo */}
      <div
        className="absolute start-5 top-5 z-20 flex flex-col gap-1 rounded-2xl border border-(--c-edge) bg-(--c-panel) p-1.5 shadow-(--c-shadow)"
        role="toolbar"
        aria-label={t("tools.label")}
        aria-orientation="vertical"
      >
        {TOOLS.map(({ id, icon: Icon, key }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTool(id)}
            aria-pressed={tool === id}
            aria-label={t(key)}
            title={t(key)}
            data-testid={`tool-${id}`}
            className={`grid h-10 w-10 place-items-center rounded-xl ${tool === id ? "bg-(--c-blue) text-(--c-ink)" : "text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"}`}
          >
            <Icon size={18} />
          </button>
        ))}
        {!three && (
          <button
            type="button"
            onClick={() => setTool(inkMode ? "select" : "draw")}
            aria-pressed={!!inkMode}
            aria-label={`${t("tool.draw")} (P)`}
            title={`${t("tool.draw")} (P)`}
            data-testid="tool-draw"
            className={`grid h-10 w-10 place-items-center rounded-xl ${inkMode ? "bg-(--c-blue) text-(--c-ink)" : "text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"}`}
          >
            <PenLine size={18} />
          </button>
        )}
        <span className="mx-1.5 my-0.5 h-px bg-(--c-edge)" />
        <SmallButton label={t("action.undo")} disabled={!snap.canUndo} onClick={actions.undo} testid="undo">
          <Undo2 size={18} className="rtl:-scale-x-100" />
        </SmallButton>
        <SmallButton label={t("action.redo")} disabled={!snap.canRedo} onClick={actions.redo} testid="redo">
          <Redo2 size={18} className="rtl:-scale-x-100" />
        </SmallButton>
      </div>

      {/* the Draw tool's bar, beside its button in the tools: brush, pencil, highlighter (color, size, smoothing), eraser */}
      {inkMode && (
        <InkBar
          mode={inkMode}
          onMode={(m) => setTool(m ?? "select")}
          ink={inkTools}
          eraser={eraserTool}
          lang={lang}
          dark={dark}
          alignEnd={lang === "ar"}
          className="absolute top-[245px] left-[82px] z-20 rtl:right-[82px] rtl:left-auto rounded-2xl border border-(--c-edge) bg-(--c-panel) p-1 shadow-(--c-shadow)"
          button={(on) =>
            `grid size-8 place-items-center rounded-xl ${on ? "bg-(--c-blue) text-(--c-ink)" : "text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"}`
          }
        />
      )}

      {/* drawing look + labels */}
      <div className="absolute top-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
        {!three && (
          <div
            className="flex rounded-full border border-(--c-edge) bg-(--c-panel) p-1 text-xs font-bold shadow-(--c-shadow)"
            role="group"
            aria-label={t("look.label")}
          >
            {LOOKS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => actions.setLook(l)}
                aria-pressed={bench.look === l}
                data-testid={`look-${l}`}
                className={`h-8 whitespace-nowrap rounded-full px-3.5 ${bench.look === l ? "bg-(--c-blue) text-(--c-ink)" : "text-(--c-soft) hover:text-(--c-ink)"}`}
              >
                {t(`look.${l}` as StringKey)}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => actions.setLabels(!bench.labels)}
          aria-pressed={bench.labels}
          aria-label={t("view.labels")}
          title={t("view.labels")}
          data-testid="labels"
          className={`flex h-10 items-center gap-1.5 rounded-full border border-(--c-edge) bg-(--c-panel) px-3.5 text-xs font-bold shadow-(--c-shadow) ${bench.labels ? "text-(--c-accent-ink)" : "text-(--c-soft)"}`}
        >
          <Tag size={16} />
          {!compact && t("labels.toggle")}
        </button>
        <button
          type="button"
          onClick={() => actions.setInside(!bench.inside)}
          aria-pressed={bench.inside}
          aria-label={t("view.inside")}
          title={t("view.inside")}
          data-testid="inside"
          className={`flex h-10 items-center gap-1.5 rounded-full border border-(--c-edge) bg-(--c-panel) px-3.5 text-xs font-bold shadow-(--c-shadow) ${bench.inside ? "text-(--c-accent-ink)" : "text-(--c-soft)"}`}
        >
          {bench.inside ? <Eye size={16} /> : <EyeOff size={16} />}
          {!compact && t("inside.toggle")}
        </button>
        <button
          type="button"
          disabled={!bench.inside}
          onClick={() => ui.set({ particles: !uiNow.particles })}
          aria-pressed={uiNow.particles && bench.inside}
          aria-label={t("particles.title")}
          title={t("particles.title")}
          data-testid="particles-toggle"
          className={`flex h-10 items-center gap-1.5 rounded-full border border-(--c-edge) bg-(--c-panel) px-3.5 text-xs font-bold shadow-(--c-shadow) disabled:opacity-40 ${uiNow.particles && bench.inside ? "text-(--c-accent-ink)" : "text-(--c-soft)"}`}
        >
          <Atom size={16} />
          {!compact && t("particles.toggle")}
        </button>
      </div>
      {three && focus && (
        <FocusBar
          label={labelOf(bench.items.find((i) => i.id === focus.id)!.kind, lang, t)}
          view={focus.view}
          onView={(v) => focusOn(focus.id, v)}
          onZoom={(k) => api3d.current?.zoom(k)}
          onClose={() => setFocus(null)}
          bottom={base}
        />
      )}
      {msg && (
        <div
          className="absolute top-[72px] left-1/2 z-40 -translate-x-1/2 rounded-full bg-(--c-ink) px-4 py-1.5 text-xs font-bold text-(--c-panel) shadow-(--c-shadow)"
          data-testid="bench-msg"
        >
          {msg}
        </div>
      )}
      {uiNow.particles && bench.inside && <ParticleView snap={snap} onClose={() => ui.set({ particles: false })} />}
      <StopcockBar snap={snap} />

      {/* status, and the event log under it */}
      <div className="absolute end-5 top-5 z-30 flex flex-col items-end gap-2">
        <div
          className="flex h-10 items-center gap-2 rounded-full border border-(--c-edge) bg-(--c-panel) px-4 text-xs font-semibold text-(--c-soft) shadow-(--c-shadow)"
          data-testid="status"
        >
          {!compact && (
            <>
              <span>{t("status.items", { n: bench.items.length })}</span>
              <span className="h-4 w-px bg-(--c-edge)" />
              <span>{t("status.cables", { n: bench.cables.length })}</span>
              <span className="h-4 w-px bg-(--c-edge)" />
            </>
          )}
          <span className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${clock.playing ? "pulse-dot bg-(--c-run)" : "bg-(--c-idle)"}`} />
            <span data-testid="sim-state">{status}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => setEventsOpen((o) => !o)}
          aria-expanded={eventsOpen}
          data-testid="events-toggle"
          className="flex h-8 items-center gap-1.5 rounded-full border border-(--c-edge) bg-(--c-panel) px-3 text-xs font-bold text-(--c-soft) shadow-(--c-shadow) hover:text-(--c-ink)"
        >
          <ListChecks size={15} />
          {t("events.title")}
          <span className="rounded-full bg-(--c-paper) px-1.5 text-[11px]" data-testid="events-count">
            {bench.events.length}
          </span>
          <ChevronUp size={14} className={`transition-transform ${eventsOpen ? "" : "rotate-180"}`} />
        </button>
        {eventsOpen && (
          <div
            className="thin-scroll max-h-60 w-64 overflow-y-auto rounded-2xl border border-(--c-edge) bg-(--c-panel) p-3 text-[13px] shadow-(--c-shadow-lg)"
            data-testid="events"
          >
            {bench.events.length === 0 && <div className="py-3 text-center text-(--c-soft)">{t("events.none")}</div>}
            {[...bench.events].reverse().map((e, k) => (
              <div key={k} className="flex gap-2 border-b border-(--c-edge) py-1.5 last:border-0" data-testid="event">
                <span className="shrink-0 font-bold text-(--c-soft)" dir="ltr">
                  {formatClock(e.t)}
                </span>
                <span className="font-semibold">{eventText(e, t, (kind) => labelOf(kind, lang, t))}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* the bottom row: zoom (start), the time bar (centre), the Data Drawer's button (end); on a narrow bench the side ones
          shrink (zoom in a small menu, the button to its icon) so the time bar stays centred and nothing overlaps */}
      <div
        className="pointer-events-none absolute inset-x-6 z-30 grid grid-cols-[1fr_auto_1fr] items-center gap-3 transition-[bottom] duration-300"
        style={{ bottom: base }}
      >
        <div className="pointer-events-auto justify-self-start">
          {three ? <Zoom3D api={api3d} /> : <ZoomBox zoom={zoom} onZoom={setZoom} onFit={() => setView(fitView())} compact={narrow} />}
        </div>
        <div className="pointer-events-auto">
          <Dock clock={clock} />
        </div>
        <button
          type="button"
          onClick={() => showDrawer(!drawer)}
          aria-expanded={drawer}
          aria-label={drawer ? t("drawer.close") : t("drawer.open")}
          title={t("drawer.title")}
          data-testid="drawer-button"
          className={`pointer-events-auto flex h-12 items-center justify-self-end rounded-full border border-(--c-edge) bg-(--c-panel) shadow-(--c-shadow) hover:bg-(--c-hover) ${narrow ? "px-2" : "gap-2.5 ps-2 pe-4"}`}
        >
          <span className="grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-(--c-line) bg-(--c-orange)">
            <ChartLine size={16} />
          </span>
          {!narrow && <span className="whitespace-nowrap text-sm font-extrabold">{t("drawer.title")}</span>}
          {!narrow && <ChevronUp size={16} className={`text-(--c-soft) transition-transform duration-300 ${drawer ? "rotate-180" : ""}`} />}
        </button>
      </div>

      {!side.props && (
        <button
          type="button"
          onClick={() => panels.set({ props: true })}
          aria-label={t("panel.showProps")}
          title={t("panel.showProps")}
          data-testid="show-props"
          className="absolute start-0 top-1/2 z-30 grid h-12 w-7 -translate-y-1/2 place-items-center rounded-e-xl border border-s-0 border-(--c-edge) bg-(--c-panel) text-(--c-soft) shadow-(--c-shadow) hover:text-(--c-ink)"
        >
          <PanelLeftOpen size={15} className="rtl:-scale-x-100" />
        </button>
      )}
      {!side.shelf && (
        <button
          type="button"
          onClick={() => panels.set({ shelf: true })}
          aria-label={t("panel.showShelf")}
          title={t("panel.showShelf")}
          data-testid="show-shelf"
          className="absolute end-0 top-1/2 z-30 grid h-12 w-7 -translate-y-1/2 place-items-center rounded-s-xl border border-e-0 border-(--c-edge) bg-(--c-panel) text-(--c-soft) shadow-(--c-shadow) hover:text-(--c-ink)"
        >
          <PanelRightOpen size={15} className="rtl:-scale-x-100" />
        </button>
      )}

      <DataDrawer open={drawer} channel={channel} onChannel={setChannel} onClose={() => showDrawer(false)} compact={narrow} snap={snap} />
    </div>
  );
}

/** − 100% + ⤢, or, on a narrow bench, "100%" opening the same buttons above it. */
function ZoomBox({ zoom, onZoom, onFit, compact }: { zoom: number; onZoom: (z: number) => void; onFit: () => void; compact: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const up = ZOOMS.find((z) => z > zoom + 1e-3);
  const down = [...ZOOMS].reverse().find((z) => z < zoom - 1e-3);
  const value = `${Math.round(zoom * 100)}%`;
  const buttons = (
    <>
      <SmallButton label={t("zoom.out")} disabled={down === undefined} onClick={() => down !== undefined && onZoom(down)} testid="zoom-out" round>
        <Minus size={16} />
      </SmallButton>
      {!compact && (
        <span dir="ltr" className="w-12 text-center text-xs font-bold text-(--c-ink)" data-testid="zoom-value">
          {value}
        </span>
      )}
      <SmallButton label={t("zoom.in")} disabled={up === undefined} onClick={() => up !== undefined && onZoom(up)} testid="zoom-in" round>
        <Plus size={16} />
      </SmallButton>
      <span className="mx-0.5 h-5 w-px bg-(--c-edge)" />
      <SmallButton label={t("zoom.fit")} onClick={onFit} testid="zoom-fit" round>
        <Maximize size={16} />
      </SmallButton>
    </>
  );
  const pill = "flex h-11 items-center rounded-full border border-(--c-edge) bg-(--c-panel) px-1 text-(--c-soft) shadow-(--c-shadow)";
  if (!compact)
    return (
      <div className={pill} data-testid="zoom">
        {buttons}
      </div>
    );
  return (
    <div ref={box} className="relative" data-testid="zoom">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t("zoom.in")}
        data-testid="zoom-value"
        dir="ltr"
        className={`${pill} px-3.5 text-xs font-bold text-(--c-ink)`}
      >
        {value}
      </button>
      {open && <div className={`${pill} absolute start-0 bottom-full mb-2`}>{buttons}</div>}
    </div>
  );
}

/** while a piece is looked at closely (3D): its name, the side it is seen from, nearer / further, and back to the bench */
function FocusBar({
  label,
  view,
  onView,
  onZoom,
  onClose,
  bottom,
}: {
  bottom: number;
  label: string;
  view: FocusView;
  onView: (v: FocusView) => void;
  onZoom: (k: number) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <div
      className="absolute left-1/2 z-30 flex max-w-[calc(100%-48px)] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-full border border-(--c-edge) bg-(--c-panel) py-1.5 ps-4 pe-1.5 shadow-(--c-shadow-lg) transition-[bottom] duration-300"
      // (just over the time bar, where nothing else is; above the Data Drawer when it is open)
      style={{ bottom: bottom + 64 }}
      data-testid="focus-bar"
    >
      <span className="me-1 max-w-[160px] truncate text-[13px] font-extrabold" dir="auto">
        {label}
      </span>
      <div className="flex rounded-full bg-(--c-paper) p-0.5 text-xs font-bold" role="group" aria-label={t("focus.label")}>
        {FOCUS_VIEWS.map((v, k) => (
          <button
            key={v}
            type="button"
            onClick={() => onView(v)}
            aria-pressed={view === v}
            title={`${t(`focus.${v}` as StringKey)} (${k + 1})`}
            data-testid={`focus-${v}`}
            className={`h-7 whitespace-nowrap rounded-full px-2.5 ${view === v ? "bg-(--c-blue) text-(--c-ink)" : "text-(--c-soft) hover:text-(--c-ink)"}`}
          >
            {t(`focus.${v}` as StringKey)}
          </button>
        ))}
      </div>
      <SmallButton label={t("focus.zoomOut")} onClick={() => onZoom(1.35)} testid="focus-out" round>
        <Minus size={16} />
      </SmallButton>
      <SmallButton label={t("focus.zoomIn")} onClick={() => onZoom(1 / 1.35)} testid="focus-in" round>
        <Plus size={16} />
      </SmallButton>
      <button
        type="button"
        onClick={onClose}
        title={`${t("focus.close")} (Esc)`}
        data-testid="focus-close"
        className="h-8 whitespace-nowrap rounded-full bg-(--c-blue) px-3.5 text-xs font-extrabold text-(--c-ink) hover:brightness-95"
      >
        {t("focus.close")}
      </button>
    </div>
  );
}

/** the 3D bench's zoom: nearer, further, everything in view */
function Zoom3D({ api }: { api: { current: Bench3DApi | null } }) {
  const { t } = useI18n();
  return (
    <div
      className="flex h-11 items-center rounded-full border border-(--c-edge) bg-(--c-panel) px-1 text-(--c-soft) shadow-(--c-shadow)"
      data-testid="zoom"
    >
      <SmallButton label={t("zoom.out")} onClick={() => api.current?.zoom(1.3)} testid="zoom-out" round>
        <Minus size={16} />
      </SmallButton>
      <SmallButton label={t("zoom.in")} onClick={() => api.current?.zoom(1 / 1.3)} testid="zoom-in" round>
        <Plus size={16} />
      </SmallButton>
      <span className="mx-0.5 h-5 w-px bg-(--c-edge)" />
      <SmallButton label={t("view3d.reset")} onClick={() => api.current?.fit()} testid="zoom-fit" round>
        <Maximize size={16} />
      </SmallButton>
    </div>
  );
}

/** an event of the log, in words */
export function eventText(e: LabEvent, t: T, name: (kind: string) => string): string {
  // the volume isolated left to right, so it reads right inside Arabic
  const v = e.mL !== undefined ? `\u2066${Math.round(e.mL * 10) / 10} mL\u2069` : "";
  if (e.type === "overflow") return t("event.overflow", { name: e.kind ? name(e.kind) : "" });
  if (e.type === "pastMark") return t("event.pastMark", { name: e.kind ? name(e.kind) : "" });
  if (e.type === "popped") return t("event.popped", { name: e.kind ? name(e.kind) : "" });
  if (e.type === "pop" || e.type === "relit" || e.type === "extinguished") return t(`event.${e.type}`, { name: e.kind ? name(e.kind) : "" });
  return t("event.spill", { v });
}

function SmallButton({
  label,
  onClick,
  disabled,
  testid,
  round,
  children,
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  testid: string;
  round?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      data-testid={testid}
      className={`grid place-items-center text-(--c-soft) enabled:hover:bg-(--c-hover) enabled:hover:text-(--c-ink) disabled:opacity-35 ${round ? "h-9 w-9 rounded-full" : "h-10 w-10 rounded-xl"}`}
    >
      {children}
    </button>
  );
}
