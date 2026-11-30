import {
  addItem,
  clampH,
  copyItems,
  deleteItems,
  descendants,
  duplicateItems,
  layout,
  pasteItems,
  readItems,
  type Clip,
  type Drop,
  type Item,
} from "./bench";
import { readInk, type InkMark } from "@/app/_lib/ink/marks";
import { specOf } from "../catalog/glass";
import { DEFAULT_LEVEL, isLevel, type LevelId } from "./levels";
import { amountOf, combine, consume, inventory, ROOM_T, volumeOf, type Content } from "./contents";
import { closed, gasMol, headPressure, headspace, holesOf, isGasTarget, isStopper, POP_P, R, routeOf, stopperIn, vent } from "./gas";
import { loopsInFlame, SAMPLE_S, withLoopSamples } from "./flame";
import { soakedStrip } from "./migration";
import { extract, INTERFACE_TAU, organicVapour, settleEmulsion, shaken, SWIRL_EXTRACT, unextracted } from "./layers";
import { isStirred, surroundingsOf } from "./heat";
import { boils, OUTLET, surfaceArea, vaporize, vapourRoute } from "./evaporation";
import { SPECIES } from "./species";
import { bulkOf, isMixing, mixAll, mixStep, settleZones, swirl as swirlContent, withPlume } from "./mixing";
import { markHalf } from "./analysis";
import { clashes, settleDrops, settleIds } from "./collide";
import type { Answer } from "./answers";
import { electrolyse, solve, terminalsOf, type End, type Wire } from "./circuit";
import { INTERVALS, markPapers, newLogger, PORTS, readSensor, sensorOnPort, type Cable, type Channel, type Port } from "./instruments";
import { stepContent, type Surroundings } from "./kinetics";
import { holdsLiquid } from "./vessel";
import {
  addSpill,
  buretteFlow,
  emptyToSink,
  layDownSpills,
  pipetteDeliver,
  pipetteFill,
  pour,
  type LabEvent,
  type Result,
  type Spill,
  type Wet,
} from "./pour";
import { MAX_TICKS_PER_ADVANCE, SLOW_FACTOR, STEP_SECONDS, TIMESTEP, timeOf } from "./time";

// The store: one snapshot readable from anywhere, written only through its actions. It holds the bench (what a saved lab is
// made of: its settings and its items), what is selected, and the clock. Every change to the items can be undone. The clock
// moves by fixed ticks; every change is emitted to the subscribers and every tick to the tick listeners (the engine and the
// instruments of later steps), so the clock never knows who reads it.

/** How the bench is drawn: pastel stickers, hand-drawn, or black line art on white for exam sheets. */
export type Look = "flat" | "hand" | "exam";
export const LOOKS: readonly Look[] = ["flat", "hand", "exam"];

export interface BenchDoc {
  /** who it is in My labs (a new bench gets a new one; Save as keeps it, the file is a copy) */
  labId: string;
  /** the name the user gives it ("" until they do) */
  title: string;
  level: LevelId;
  look: Look;
  labels: boolean;
  /** "Show what's inside": the exact contents in Properties (a teacher can save a bench with it off) */
  inside: boolean;
  items: Item[];
  /** liquid on the table */
  spills: Spill[];
  /** what happened (the event log), oldest first */
  events: LabEvent[];
  /** the cables from sensors to data loggers */
  cables: Cable[];
  /** the electric wires between terminals (step 11) */
  wires: Wire[];
  /** how what is poured mixes: at once, or realistically (a plume that blends in; swirl or stir) */
  mixing: "instant" | "realistic";
  /** what was drawn over the bench with the Draw tool (brush, pencil, highlighter), in mm */
  ink: InkMark[];
}

export interface ClockState {
  /** simulated time, s */
  t: number;
  ticks: number;
  playing: boolean;
  slow: boolean;
  /** simulated seconds per real second */
  timeScale: number;
}

export interface LabSnapshot {
  bench: BenchDoc;
  /** the ids selected on the bench (not saved, not undone) */
  selection: string[];
  canUndo: boolean;
  canRedo: boolean;
  canPaste: boolean;
  clock: ClockState;
}

export type SnapshotListener = (now: LabSnapshot, before: LabSnapshot) => void;
export type TickListener = (clock: ClockState) => void;
export type SelectMode = "set" | "toggle" | "add";

export interface LabStore {
  getSnapshot(): LabSnapshot;
  subscribe(listener: SnapshotListener): () => void;
  /** every simulated tick, in order (many in one frame at a high speed) */
  subscribeTicks(listener: TickListener): () => void;
  actions: {
    /** an empty bench, the clock back to 0 (keeps the year and the look) */
    newBench(): void;
    /** a saved bench, opened (no undo history), its clock where it was (paused) */
    load(doc: unknown, clock?: unknown): void;
    setTitle(title: string): void;
    setLevel(level: LevelId): void;
    setLook(look: Look): void;
    setLabels(on: boolean): void;
    setInside(on: boolean): void;

    /** a component taken from the shelf, let go with its bottom at (x, b) mm; it is selected */
    addItem(kind: string, x: number, b: number): void;
    /** items dragged and let go */
    drop(drops: Drop[]): void;
    select(ids: string[], mode?: SelectMode): void;
    deleteSelected(): void;
    duplicateSelected(): void;
    copySelected(): void;
    paste(): void;
    setLocked(ids: string[], locked: boolean): void;
    /** which side a stand's clamps reach to */
    setFlip(id: string, flip: boolean): void;
    /** a clamp's height on its stand's rod, mm */
    setClampHeight(id: string, h: number): void;
    undo(): void;
    redo(): void;
    /** a stroke drawn over the bench (the Draw tool); one Undo step */
    addInk(mark: InkMark): void;
    /** the drawings after the eraser went over them (the `first` change of a rub starts its one Undo step) */
    eraseInk(marks: InkMark[], first: boolean): void;

    /** the start of a pour or of holding a stopcock open: one Undo step for the whole of it */
    beginGesture(): void;
    /** `mL` poured from a source onto a target (part of the current gesture) */
    pour(source: string, target: string, mL: number): void;
    /** the fast pour: exactly `amount` (mL, or g of a solid) from a source onto a target, at once; one Undo step */
    pourExact(source: string, target: string, amount: number): void;
    /** `mL` out of a burette's stopcock (a drop: 0.05 mL, on its own an Undo step; held: part of the gesture) */
    buretteFlow(id: string, mL: number, inGesture?: boolean): void;
    pipetteFill(id: string): void;
    pipetteDeliver(id: string, mL?: number): void;
    emptyToSink(id: string): void;
    /** a reagent bottle's concentration (mol/L) or its "unknown" label */
    setBottle(id: string, patch: { C?: number; unknown?: boolean }): void;
    /** the liquid on the table, wiped away */
    wipe(): void;

    /** a cable from a sensor to a data logger's port (a sensor has one cable: an old one is unplugged) */
    connect(probe: string, logger: string, port: Port): void;
    disconnect(probe: string): void;
    setCell(id: string, cell: { S?: number; L?: number }): void;
    /** a hot plate, a water bath or a stirrer: switched on or off, its set temperature (°C) */
    setDevice(id: string, patch: { on?: boolean; T?: number; V?: number; air?: boolean }): void;
    /** a delivery tube from a stopper's hole to a pressure sensor, the gas syringe, a tube over water or a liquid (a stopper
     *  whose holes are all taken gives up its oldest tube; whatever it leads to had no other tube) */
    pipe(stopper: string, target: string): void;
    unpipe(stopper: string, target: string): void;
    /** the gas syringe pushed back to 0, a tube over water filled again */
    emptyGas(id: string): void;
    /** instant or realistic mixing (going to instant mixes everything at once) */
    setMixing(mode: "instant" | "realistic"): void;
    /** containers swirled: what is poured blends in at once, solids dissolve faster; two layers exchange a little */
    swirl(ids: string[]): void;
    /** a stoppered container shaken: mixed at once, its layers an emulsion that settles (what dissolves in both goes to its
     *  partition), the vapour of its organic liquid filling its head (an Undo step) */
    shake(id: string): void;
    /** real time passed (s): realistic mixing goes on (the clock calls it every frame, playing or not) */
    advanceMixing(seconds: number): void;
    /** an electric wire between two terminals (the same two once only) */
    wire(a: End, b: End): void;
    /** the wire at this place in the list taken away */
    unwire(index: number): void;
    /** a container's "My calculations" */
    setAnswers(id: string, answers: Answer[]): void;
    /** a wooden splint lit, glowing (blown out just now) or out */
    setSplint(id: string, state: "lit" | "glowing" | "out"): void;
    /** the balance reads 0 with what is on it now */
    tare(id: string, mass: number): void;
    setLoggerInterval(id: string, seconds: number): void;
    setChannel(id: string, port: Port, patch: Partial<Omit<Channel, "rows">>): void;
    /** point by point: the sensor's reading now, with its x */
    recordPoint(id: string, port: Port, x: number): void;
    clearChannel(id: string, port: Port): void;

    play(): void;
    pause(): void;
    /** Slow on or off (it plays when turned on) */
    toggleSlow(): void;
    /** pauses, then runs STEP_SECONDS of simulated time */
    step(): void;
    /** back to t = 0, paused */
    reset(): void;
    setTimeScale(scale: number): void;
    /** real time passed (s): the clock calls it each frame; it runs the ticks due (none when paused) */
    advanceReal(seconds: number): void;
  };
}

/** a new lab's identity */
export const newLabId = () => `lab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const newBench = (): BenchDoc => ({
  labId: newLabId(),
  title: "",
  level: DEFAULT_LEVEL,
  look: "flat",
  labels: true,
  inside: true,
  items: [],
  spills: [],
  events: [],
  cables: [],
  wires: [],
  mixing: "instant",
  ink: [],
});
/** how many events the log keeps */
export const MAX_EVENTS = 300;
const CLOCK0: ClockState = {
  t: 0,
  ticks: 0,
  playing: false,
  slow: false,
  timeScale: 10,
};
/** how many steps Undo can go back */
export const HISTORY = 100;

/** A saved bench, read back: whatever is missing or broken takes its default. */
export function readBench(v: unknown): BenchDoc {
  const d = newBench();
  if (!v || typeof v !== "object") return d;
  const o = v as Record<string, unknown>;
  const items = readItems(o.items);
  return {
    labId: typeof o.labId === "string" && /^[\w-]{3,80}$/.test(o.labId) ? o.labId : d.labId,
    title: typeof o.title === "string" ? o.title.slice(0, 120) : d.title,
    level: isLevel(o.level) ? o.level : d.level,
    look: (LOOKS as readonly unknown[]).includes(o.look) ? (o.look as Look) : d.look,
    labels: typeof o.labels === "boolean" ? o.labels : d.labels,
    inside: typeof o.inside === "boolean" ? o.inside : d.inside,
    items,
    spills: Array.isArray(o.spills)
      ? o.spills.filter(
          (x): x is Spill =>
            !!x && typeof x.x === "number" && Number.isFinite(x.x) && typeof x.mL === "number" && x.mL > 0 && typeof x.color === "string",
        )
      : [],
    events: Array.isArray(o.events)
      ? o.events
          .filter(
            (e): e is LabEvent =>
              !!e && typeof e.t === "number" && ["spill", "overflow", "pastMark", "popped", "pop", "relit", "extinguished"].includes(e.type),
          )
          .slice(-MAX_EVENTS)
      : [],
    cables: readCables(o.cables, new Set(items.map((i) => i.id))),
    wires: readWires(o.wires, items),
    mixing: o.mixing === "realistic" ? "realistic" : "instant",
    ink: readInk(o.ink),
  };
}

/** the wires of a saved bench whose two ends are still there, on terminals they have */
export function readWires(v: unknown, items: readonly Item[]): Wire[] {
  if (!Array.isArray(v)) return [];
  const ok = (e: unknown): e is End => {
    if (!e || typeof e !== "object") return false;
    const o = e as Record<string, unknown>;
    const it = items.find((i) => i.id === o.id);
    return !!it && typeof o.term === "string" && terminalsOf(it.kind).includes(o.term);
  };
  return v
    .filter((w): w is Wire => !!w && typeof w === "object" && ok((w as Wire).a) && ok((w as Wire).b))
    .map((w) => ({ a: { ...w.a }, b: { ...w.b } }));
}

/** a saved clock: its time (in whole ticks), paused */
export function readClock(v: unknown): Pick<ClockState, "t" | "ticks"> {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const ticks = typeof o.ticks === "number" && Number.isFinite(o.ticks) && o.ticks >= 0 ? Math.round(o.ticks) : 0;
  return { ticks, t: timeOf(ticks) };
}

/** what of the clock is kept with a bench */
export const clockToSave = (c: ClockState) => ({ ticks: c.ticks, t: c.t });

/** the cables of a saved bench whose two ends are still there (one per sensor, one per port) */
export function readCables(v: unknown, ids: Set<string>): Cable[] {
  if (!Array.isArray(v)) return [];
  const out: Cable[] = [];
  for (const c of v) {
    if (!c || typeof c !== "object") continue;
    const { probe, logger, port } = c as Record<string, unknown>;
    if (
      typeof probe !== "string" ||
      typeof logger !== "string" ||
      !ids.has(probe) ||
      !ids.has(logger) ||
      !(PORTS as readonly unknown[]).includes(port)
    )
      continue;
    if (out.some((x) => x.probe === probe || (x.logger === logger && x.port === port))) continue;
    out.push({ probe, logger, port: port as Port });
  }
  return out;
}

/** a stoppered container's next shake, after a vent, fills its head with this share of the vapour the one before did */
export const VENT_LEFT = 0.3;
/** containers no longer stoppered forget their vents (a new head of air) */
function clearVents(items: Item[]): Item[] {
  if (!items.some((i) => i.vents)) return items;
  return items.map((i) => {
    if (!i.vents || stopperIn(items, i.id)) return i;
    const out = { ...i };
    delete out.vents;
    return out;
  });
}

export function createLabStore(bench: BenchDoc = newBench()): LabStore {
  let snap: LabSnapshot = {
    bench,
    selection: [],
    canUndo: false,
    canRedo: false,
    canPaste: false,
    clock: CLOCK0,
  };
  // simulated seconds owed to the clock, not yet a whole tick
  let owed = 0;
  // what Undo takes back: the items and the liquid on the table
  type Undoable = Wet & { cables: Cable[]; wires: Wire[]; ink?: InkMark[]; meta?: Pick<BenchDoc, "title" | "level" | "look" | "labels" | "inside"> };
  let past: Undoable[] = [];
  let future: Undoable[] = [];
  // (typing a title is one Undo step, not one per letter)
  let typingTitle = false;
  let clip: Clip | null = null;
  const listeners = new Set<SnapshotListener>();
  const tickListeners = new Set<TickListener>();

  const set = (patch: Partial<LabSnapshot>) => {
    const before = snap;
    snap = { ...snap, ...patch };
    for (const l of listeners) l(snap, before);
  };
  const setBench = (patch: Partial<BenchDoc>) => set({ bench: { ...snap.bench, ...patch } });
  const setClock = (patch: Partial<ClockState>) => set({ clock: { ...snap.clock, ...patch } });
  const flags = () => ({
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    canPaste: clip !== null,
  });

  const wet = (): Undoable => ({
    items: snap.bench.items,
    spills: snap.bench.spills,
    cables: snap.bench.cables,
    wires: snap.bench.wires,
    mixing: snap.bench.mixing,
    ink: snap.bench.ink,
    meta: { title: snap.bench.title, level: snap.bench.level, look: snap.bench.look, labels: snap.bench.labels, inside: snap.bench.inside },
  });
  const checkpoint = () => {
    past = [...past.slice(-(HISTORY - 1)), wet()];
    future = [];
    typingTitle = false;
  };
  /** the items (and the liquid on the table) changed; `events` go to the log; Undo can take it back (unless it is part of a
   *  gesture, already checkpointed) */
  const apply = (w0: Wet, events: Result["events"] = [], selection = snap.selection, history = true) => {
    // gas that can no longer stay where it was leaves
    const w = { ...w0, items: clearVents(markPapers(vent(w0.items))) };
    const sameCables = !("cables" in w) || (w as { cables: Cable[] }).cables === snap.bench.cables;
    const sameWires = !("wires" in w) || (w as { wires: Wire[] }).wires === snap.bench.wires;
    if (w.items === snap.bench.items && w.spills === snap.bench.spills && sameCables && sameWires && !events.length) return;
    if (history) checkpoint();
    const ids = new Set(w.items.map((i) => i.id));
    const log = events.length ? [...snap.bench.events, ...events.map((e) => ({ ...e, t: snap.clock.t }))].slice(-MAX_EVENTS) : snap.bench.events;
    // a cable whose sensor or logger is gone goes with it
    const cables = ("cables" in w ? (w as { cables: Cable[] }).cables : snap.bench.cables).filter((c) => ids.has(c.probe) && ids.has(c.logger));
    // so do the wires of what is gone
    const wires0 = "wires" in w ? (w as { wires: Wire[] }).wires : snap.bench.wires;
    const wires = wires0.every((x) => ids.has(x.a.id) && ids.has(x.b.id)) ? wires0 : wires0.filter((x) => ids.has(x.a.id) && ids.has(x.b.id));
    set({
      bench: {
        ...snap.bench,
        items: w.items,
        spills: w.spills,
        events: log,
        cables,
        wires,
      },
      selection: selection.filter((s) => ids.has(s)),
      ...flags(),
    });
  };
  /** a change to the items, which Undo can take back */
  const commit = (items: Item[], selection = snap.selection) => {
    if (items === snap.bench.items) return;
    apply({ items, spills: snap.bench.spills }, [], selection);
  };
  const restore = (w: Undoable) => {
    const ids = new Set(w.items.map((i) => i.id));
    typingTitle = false;
    set({
      bench: {
        ...snap.bench,
        ...(w.meta ?? {}),
        items: w.items,
        spills: w.spills,
        cables: w.cables,
        wires: w.wires,
        ink: w.ink ?? snap.bench.ink,
      },
      selection: snap.selection.filter((s) => ids.has(s)),
      ...flags(),
    });
  };
  /** a change to one item that is not undone (recordings, settings of an instrument) */
  const patchItem = (id: string, f: (i: Item) => Item) =>
    set({
      bench: {
        ...snap.bench,
        items: snap.bench.items.map((i) => (i.id === id ? f(i) : i)),
      },
    });
  const channelOf = (id: string, port: Port): Channel =>
    snap.bench.items.find((i) => i.id === id)?.logger?.channels[port] ?? {
      mode: "time",
      rows: [],
    };
  const withChannel = (i: Item, port: Port, ch: Channel): Item => {
    const lg = i.logger ?? newLogger();
    return {
      ...i,
      logger: { ...lg, channels: { ...lg.channels, [port]: ch } },
    };
  };
  // the overflows and passed marks the current gesture has already told of (once per pour, not every frame)
  let told = new Set<string>();
  const once = (events: Result["events"]) =>
    events.filter((e) => {
      if (e.type === "spill") return true;
      const key = `${e.type}:${e.kind}`;
      if (told.has(key)) return false;
      told.add(key);
      return true;
    });

  /** n ticks from now: each one is told to the tick listeners; in every container, the temperature drifts and the slow
   *  reactions go on (on working copies); the gases given off go where the container lets them (the air, a collector, the
   *  closed space over the liquid: a stopper pops out past POP_P); the loggers read their sensors at each multiple of their
   *  interval, at that very tick; then what changed settles (the instant reactions) and is emitted once. */
  const runTicks = (n: number) => {
    if (n <= 0) return;
    const items0 = snap.bench.items;
    const t0 = snap.clock.t;
    const work = new Map<string, Content>();
    const env = new Map<string, Surroundings>();
    for (const i of items0) {
      if (!i.content || !holdsLiquid(i.kind)) continue;
      work.set(i.id, { ...structuredClone(i.content), added: i.content.added ?? inventory(i.content) });
      env.set(i.id, surroundingsOf(items0, i.id));
    }
    const changed = new Set<string>();
    // the gas each item holds, as it changes (copied when first touched)
    const gasWork = new Map<string, Record<string, number>>();
    const fizz = new Map<string, number>();
    // the liquid each open container loses as vapour into the air (its steam is drawn)
    const steam = new Map<string, number>();
    // what boils with its vapour sent back (the drops in its reflux condenser are drawn)
    const reflux = new Set<string>();
    // the gas going through each stopper's delivery tubes (by the tube's end; its bubbles are drawn)
    const flows = new Map<string, Record<string, number>>();
    const flowsTo = (from: string, to: string, mol: number, now: Item[]) => {
      const st = stopperIn(now, from);
      if (!st) return;
      const f = flows.get(st.id) ?? {};
      f[to] = (f[to] ?? 0) + mol;
      flows.set(st.id, f);
    };
    // the gas escaping into the air from each container's mouth (its wisps are drawn)
    const escape = new Map<string, Record<string, number>>();
    const escapes = (id: string, g: Record<string, number>) => {
      const was = escape.get(id) ?? {};
      for (const [sp, mol] of Object.entries(g)) was[sp] = (was[sp] ?? 0) + mol;
      escape.set(id, was);
    };
    const popped = new Map<string, string>(); // stopper → its container
    const current = () =>
      items0.map((i) => {
        const c = changed.has(i.id);
        const g = gasWork.has(i.id);
        if (!c && !g) return i;
        const out: Item = { ...i };
        if (c) out.content = work.get(i.id)!;
        if (g) {
          const gas = gasWork.get(i.id)!;
          if (gasMol(gas) > 0) out.gas = gas;
          else delete out.gas;
        }
        return out;
      });
    const addGas = (id: string, g: Record<string, number>) => {
      const was = gasWork.get(id) ?? { ...(items0.find((i) => i.id === id)?.gas ?? {}) };
      for (const [sp, mol] of Object.entries(g)) was[sp] = (was[sp] ?? 0) + mol;
      gasWork.set(id, was);
    };
    const bump = (id: string, mol: number) => fizz.set(id, (fizz.get(id) ?? 0) + mol);
    // the gases each container gave off (for the splint at its mouth)
    const given = new Map<string, Record<string, number>>();
    const note = (id: string, g: Record<string, number>) => {
      const was = given.get(id) ?? {};
      for (const [sp, mol] of Object.entries(g)) was[sp] = (was[sp] ?? 0) + mol;
      given.set(id, was);
    };
    // the channels recording over time, and what they read
    const channels = items0
      .filter((i) => i.kind === "logger")
      .flatMap((lg) =>
        PORTS.flatMap((port) => {
          const probe = sensorOnPort(snap.bench.cables, lg.id, port);
          const ch = lg.logger?.channels[port] ?? { mode: "time" as const, rows: [] };
          return probe && ch.mode === "time" ? [{ lg: lg.id, port, probe, interval: lg.logger?.interval ?? 5, rows: ch.rows.slice() }] : [];
        }),
      );
    const read = (t: number) => {
      const now = current();
      for (const c of channels) {
        if (Math.abs(t / c.interval - Math.round(t / c.interval)) > 1e-6) continue;
        const y = readSensor(now, c.probe);
        if (y !== null) c.rows.push({ x: Math.round(t * 1000) / 1000, y });
      }
    };
    if (t0 === 0) for (const c of channels) if (!c.rows.length) read(0);

    // the current through electrochemical cells (worked out once for these ticks) and the electrodes it changes
    const circuit = snap.bench.wires.length ? solve(items0, snap.bench.wires) : null;
    const kinds = new Map(items0.map((i) => [i.id, i.kind]));
    const elWork = new Map(items0.flatMap((i) => (i.electrode ? [[i.id, structuredClone(i.electrode)] as const] : [])));
    const elChanged = new Set<string>();
    // where each container's vapour goes (open, back down a condenser, out through a distillation set-up)
    const routes = new Map(items0.filter((i) => holdsLiquid(i.kind)).map((i) => [i.id, vapourRoute(items0, i.id)] as const));
    let distillSpill: Content | undefined;
    let spillAt = 0;

    let clock = snap.clock;
    const events: LabEvent[] = [];
    for (let k = 0; k < n; k++) {
      const ticks = clock.ticks + 1;
      clock = { ...clock, ticks, t: timeOf(ticks) };
      const released: [string, Record<string, number>][] = [];
      for (const [id, c] of work) {
        const g: Record<string, number> = {};
        if (c.plume) {
          // not mixed yet: each zone goes on its own
          const bulk = bulkOf(c);
          const plume = { ...c.plume, liquids: { ...c.plume.liquids }, solutes: { ...c.plume.solutes } };
          const a = stepContent(bulk, TIMESTEP, env.get(id)!, g);
          const b = stepContent(plume, TIMESTEP, env.get(id)!, g);
          if (a || b) {
            work.set(id, withPlume(bulk, plume, { added: c.added, half: c.half }));
            changed.add(id);
          }
        } else if (stepContent(c, TIMESTEP, env.get(id)!, g)) changed.add(id);
        if (gasMol(g) > 0) released.push([id, g]);
      }
      // boiling and evaporation; a distillation's vapour, condensed into what is under its outlet
      for (const [id, c0] of [...work]) {
        let c = c0;
        const route = routes.get(id) ?? ({ to: "air" } as const);
        if (c.plume) {
          // (not mixed yet: it boils only once mixed — boiling mixes it)
          if (!boils(c)) continue;
          c = mixAll(c);
          work.set(id, c);
        }
        const v = vaporize(c, TIMESTEP, route, () => surfaceArea(kinds.get(id)!, c));
        const went = Object.keys(v.left);
        if (went.length || v.boiling) changed.add(id);
        if (v.boiling) bump(id, 1e-4);
        if (route.to === "back" && v.boiling) reflux.add(id);
        if (route.to === "air" && went.length) steam.set(id, (steam.get(id) ?? 0) + went.reduce((a, k) => a + v.left[k], 0));
        if (route.to !== "collect" || !went.length) continue;
        const part: Content = { liquids: v.left, solutes: {}, T: ROOM_T };
        const mol = went.reduce((a, k) => a + (v.left[k] * (SPECIES[k]?.liquid?.density ?? 1)) / (SPECIES[k]?.M ?? 18), 0);
        bump(route.head, mol);
        if (route.into) {
          if (!work.has(route.into)) env.set(route.into, surroundingsOf(items0, route.into));
          work.set(route.into, combine(work.get(route.into), part));
          changed.add(route.into);
        } else {
          distillSpill = combine(distillSpill, part);
          spillAt = layout(items0).get(route.head)!.x + OUTLET.dx;
        }
      }
      if (circuit?.cells.length) {
        const made = new Map<string, Record<string, number>>();
        for (const e of circuit.cells) {
          electrolyse(e, TIMESTEP, work, elWork, kinds, made);
          changed.add(e.anodeIn).add(e.cathodeIn);
          elChanged.add(e.anode).add(e.cathode);
        }
        for (const [id, g] of made) released.push([id, g]);
      }
      if (released.length) {
        const poppedNow = new Set(popped.keys());
        for (const [id, g] of released) {
          const now = current();
          const route = routeOf(now, id, poppedNow);
          const dn = gasMol(g);
          bump(id, dn);
          note(id, g);
          if (route.to === "air") {
            // (out of its mouth, or of what it bubbles through; carbon dioxide stays in that liquid)
            if (!route.at) escapes(id, g);
            if (route.at) {
              flowsTo(id, route.at, dn, now);
              bump(route.at, dn);
              // carbon dioxide bubbling through a liquid dissolves in it (limewater turns milky); the others pass through
              const into = work.get(route.at);
              if (into && g.CO2) {
                into.solutes.H2CO3 = (into.solutes.H2CO3 ?? 0) + g.CO2;
                changed.add(route.at);
              }
              const { CO2, ...rest } = g;
              void CO2;
              // ethene through permanganate: in acid it is oxidised (Mn2+: the purple goes, CO2 leaves); not in acid, the purple
              // goes and brown MnO2 forms (with ethane-1,2-diol)
              if (into && (rest.C2H4 ?? 0) > 0 && (into.solutes["MnO4-"] ?? 0) > 0) {
                const V = volumeOf(into) / 1000;
                const acid = V > 0 && (into.solutes["H3O+"] ?? 0) / V > 0.01;
                const per = acid ? 12 / 5 : 2 / 3;
                const n = Math.min(rest.C2H4, into.solutes["MnO4-"] / per, acid ? (into.solutes["H3O+"] ?? 0) / (36 / 5) : Infinity);
                into.solutes["MnO4-"] -= n * per;
                if (into.solutes["MnO4-"] <= 1e-15) delete into.solutes["MnO4-"];
                if (acid) {
                  into.solutes["H3O+"] -= (n * 36) / 5;
                  into.solutes["Mn2+"] = (into.solutes["Mn2+"] ?? 0) + n * per;
                  rest.CO2 = (rest.CO2 ?? 0) + 2 * n;
                } else {
                  into.solids = { ...(into.solids ?? {}), mno2: (into.solids?.mno2 ?? 0) + n * per * 86.94 };
                  into.solutes["HO-"] = (into.solutes["HO-"] ?? 0) + n * per;
                  into.solutes["C2H4(OH)2"] = (into.solutes["C2H4(OH)2"] ?? 0) + n;
                }
                rest.C2H4 -= n;
                if (rest.C2H4 <= 1e-15) delete rest.C2H4;
                changed.add(route.at);
              }
              // ethene bubbling through bromine water: it takes the dibromine (the colour goes); the rest passes
              if (into && (rest.C2H4 ?? 0) > 0 && (into.solutes.Br2 ?? 0) > 0) {
                const n = Math.min(rest.C2H4, into.solutes.Br2);
                into.solutes.Br2 -= n;
                if (into.solutes.Br2 <= 1e-15) delete into.solutes.Br2;
                into.solutes.C2H4Br2 = (into.solutes.C2H4Br2 ?? 0) + n;
                rest.C2H4 -= n;
                if (rest.C2H4 <= 1e-15) delete rest.C2H4;
                changed.add(route.at);
              }
              if (gasMol(rest) > 0) {
                note(route.at, rest);
                escapes(route.at, rest);
              }
            }
          } else if (route.to === "collect") {
            flowsTo(id, route.id, dn, now);
            addGas(route.id, g);
            bump(route.id, dn);
          } else {
            addGas(id, g);
            const it = now.find((i) => i.id === id)!;
            if (headPressure({ ...it, gas: gasWork.get(id) }) > POP_P) {
              const st = stopperIn(now, id)!;
              popped.set(st.id, id);
              poppedNow.add(st.id);
              gasWork.set(id, {});
              events.push({ t: clock.t, type: "popped", kind: it.kind });
            }
          }
        }
      }
      if (channels.length) read(clock.t);
      for (const l of tickListeners) l(clock);
    }

    let items = items0;
    if (
      changed.size ||
      gasWork.size ||
      fizz.size ||
      steam.size ||
      escape.size ||
      reflux.size ||
      flows.size ||
      items0.some((i) => i.fizz || i.steam || i.escaping || i.refluxing || i.flowing)
    ) {
      const seconds = n * TIMESTEP;
      items = current().map((i) => {
        let out = changed.has(i.id) ? { ...i, content: markHalf(settleZones(work.get(i.id)!), clock.t) } : i;
        const f = (fizz.get(i.id) ?? 0) / seconds;
        const made = given.get(i.id);
        const main = made ? Object.entries(made).sort((a, z) => z[1] - a[1])[0][0] : undefined;
        if (f > 0 && (f !== i.fizz || main !== i.fizzGas)) out = { ...out, fizz: f, ...(main ? { fizzGas: main } : {}) };
        else if (!(f > 0) && (out.fizz || out.fizzGas)) {
          out = { ...out };
          delete out.fizz;
          delete out.fizzGas;
        }
        const esc = escape.get(i.id);
        const e = gasMol(esc) / seconds;
        const eGas = esc ? Object.entries(esc).sort((a, z) => z[1] - a[1])[0][0] : undefined;
        if (e > 0 && (e !== i.escaping || eGas !== i.escapingGas)) out = { ...out, escaping: e, escapingGas: eGas };
        else if (!(e > 0) && (out.escaping || out.escapingGas)) {
          out = { ...out };
          delete out.escaping;
          delete out.escapingGas;
        }
        const fl = flows.get(i.id);
        if (fl) out = { ...out, flowing: Object.fromEntries(Object.entries(fl).map(([to, mol]) => [to, mol / seconds])) };
        else if (out.flowing) {
          out = { ...out };
          delete out.flowing;
        }
        if (reflux.has(i.id) !== !!i.refluxing) {
          out = { ...out };
          if (reflux.has(i.id)) out.refluxing = true;
          else delete out.refluxing;
        }
        const st = (steam.get(i.id) ?? 0) / seconds;
        if (st > 0 && st !== i.steam) out = { ...out, steam: st };
        else if (!(st > 0) && out.steam) {
          out = { ...out };
          delete out.steam;
        }
        return out;
      });
    }
    // a splint at the mouth of what gives off a gas: dihydrogen pops, dioxygen relights a glowing splint, carbon dioxide puts
    // the flame out
    for (const sp of items.filter((i) => specOf(i.kind).family === "splint" && i.rel.t === "in")) {
      const at = sp.rel.t === "in" ? sp.rel.target : "";
      const made = given.get(at);
      if (!made || gasMol(made) / (n * TIMESTEP) < 1e-7) continue;
      const gas = Object.entries(made).sort((a, z) => z[1] - a[1])[0][0];
      const state = sp.splint ?? "lit";
      const host = items.find((i) => i.id === at)!;
      let next: Item["splint"] | null = null;
      if (state === "lit" && gas === "H2") {
        next = "out";
        events.push({ t: clock.t, type: "pop", kind: host.kind });
      } else if (state === "glowing" && gas === "O2") {
        next = "lit";
        events.push({ t: clock.t, type: "relit", kind: host.kind });
      } else if (state === "lit" && gas === "CO2") {
        next = "out";
        events.push({ t: clock.t, type: "extinguished", kind: host.kind });
      }
      if (next) items = items.map((i) => (i.id === sp.id ? { ...i, splint: next } : i));
    }
    if (elChanged.size) items = items.map((i) => (elChanged.has(i.id) ? { ...i, electrode: elWork.get(i.id) } : i));
    // after the steps: what goes on slowly over the time that passed
    {
      const elapsed = n * TIMESTEP;
      // realistic mixing: what dissolves in both layers passes slowly through their still interface (hours)
      if (snap.bench.mixing === "realistic")
        items = items.map((i) =>
          i.content && unextracted(i.content) ? { ...i, content: extract(i.content, 1 - Math.exp(-elapsed / INTERFACE_TAU)) } : i,
        );
      // a wire loop's sample burns off in the flame (in seconds)
      const burning = new Set(items.filter((i) => specOf(i.kind).family === "burner" && i.device?.on).flatMap((b) => loopsInFlame(items, b.id)));
      if (burning.size)
        items = items.map((i) => {
          if (!burning.has(i.id)) return i;
          const left = (i.sampleLeft ?? SAMPLE_S) - elapsed;
          if (left > 0) return { ...i, sampleLeft: left };
          const out = { ...i };
          delete out.sample;
          delete out.sampleLeft;
          return out;
        });
    }
    // ion-migration strips with a voltage across them: their ions move on (V·s)
    if (circuit && Object.keys(circuit.plates).length) {
      const elapsed = n * TIMESTEP;
      items = items.map((i) => {
        const U = circuit.plates[i.id];
        return U ? { ...i, migration: (i.migration ?? 0) + U * elapsed } : i;
      });
    }
    // the stoppers that popped out: on the table beside their container
    if (popped.size) {
      const poses = layout(items);
      items = items.map((i) => {
        const from = popped.get(i.id);
        if (!from) return i;
        const fp = poses.get(from)!;
        // (where it flew from, for its flight)
        const popFrom = { x: fp.x, b: fp.b + specOf(items.find((c) => c.id === from)!.kind).h, at: Date.now() };
        return { ...i, rel: { t: "lying" as const, x: Math.round(fp.x + 70) }, popFrom };
      });
    }
    if (channels.length)
      items = items.map((i) => {
        let out = i;
        for (const c of channels)
          if (c.lg === i.id) out = withChannel(out, c.port, { ...(out.logger?.channels[c.port] ?? { mode: "time" }), rows: c.rows.slice(-5000) });
        return out;
      });
    if (items === items0 && !distillSpill) return set({ clock });
    const log = events.length ? [...snap.bench.events, ...events].slice(-MAX_EVENTS) : snap.bench.events;
    // a distillate with nothing under the outlet: on the table
    const spills = distillSpill ? addSpill(snap.bench.spills, spillAt, distillSpill) : snap.bench.spills;
    set({ clock, bench: { ...snap.bench, items, events: log, spills } });
  };

  const unlocked = (ids: string[]) => ids.filter((id) => !snap.bench.items.find((i) => i.id === id)?.locked);

  const actions: LabStore["actions"] = {
    newBench() {
      owed = 0;
      past = [];
      future = [];
      const { level, look, labels, inside } = snap.bench;
      set({
        bench: { ...newBench(), level, look, labels, inside },
        selection: [],
        clock: { ...CLOCK0, timeScale: snap.clock.timeScale },
        ...flags(),
      });
    },
    load(doc, clock) {
      owed = 0;
      past = [];
      future = [];
      const c = readClock(clock);
      set({
        bench: readBench(doc),
        selection: [],
        clock: { ...CLOCK0, timeScale: snap.clock.timeScale, ...c },
        ...flags(),
      });
    },
    setTitle(title) {
      const t = title.slice(0, 120);
      if (t === snap.bench.title) return;
      if (!typingTitle) checkpoint();
      typingTitle = true;
      setBench({ title: t });
      set(flags());
    },
    setLevel(level) {
      if (!isLevel(level) || level === snap.bench.level) return;
      checkpoint();
      setBench({ level });
      set(flags());
    },
    setLook(look) {
      if (!(LOOKS as readonly string[]).includes(look) || look === snap.bench.look) return;
      checkpoint();
      setBench({ look });
      set(flags());
    },
    setLabels(on) {
      if (on === snap.bench.labels) return;
      checkpoint();
      setBench({ labels: on });
      set(flags());
    },
    setInside(on) {
      if (on === snap.bench.inside) return;
      checkpoint();
      setBench({ inside: on });
      set(flags());
    },

    addItem(kind, x, b) {
      const a = addItem(snap.bench.items, kind, x, b);
      // (it lands where it crosses nothing)
      const r0 = { ...a, items: settleDrops(a.items, [{ id: a.ids[0], x, b }]).items };
      // (an ion-migration strip comes wet with its salt solution)
      const r = kind === "migration-strip" ? { ...r0, items: r0.items.map((i) => (i.id === r0.ids[0] ? { ...i, content: soakedStrip() } : i)) } : r0;
      // (a wire loop let go into a solution takes some up)
      commit(withLoopSamples(r.items), [r.ids[0]]);
    },
    drop(drops) {
      const free = drops.filter((d) => unlocked([d.id]).length);
      if (!free.length) return;
      // glassware that lands lying down spills what it held
      const r = layDownSpills({
        items: withLoopSamples(settleDrops(snap.bench.items, free).items),
        spills: snap.bench.spills,
      });
      apply(r, r.events);
    },
    select(ids, mode = "set") {
      const known = ids.filter((id) => snap.bench.items.some((i) => i.id === id));
      let next: string[];
      if (mode === "set") next = known;
      else if (mode === "add") next = [...new Set([...snap.selection, ...known])];
      else {
        next = snap.selection.slice();
        for (const id of known) next = next.includes(id) ? next.filter((s) => s !== id) : [...next, id];
      }
      set({ selection: next });
    },
    deleteSelected() {
      const ids = unlocked(snap.selection);
      if (ids.length)
        commit(
          deleteItems(snap.bench.items, ids),
          snap.selection.filter((s) => !ids.includes(s)),
        );
    },
    duplicateSelected() {
      if (!snap.selection.length) return;
      const r = duplicateItems(snap.bench.items, snap.selection);
      commit(settleIds(r.items, r.ids).items, r.ids);
    },
    copySelected() {
      if (!snap.selection.length) return;
      clip = copyItems(snap.bench.items, snap.selection);
      set(flags());
    },
    paste() {
      if (!clip) return;
      const r = pasteItems(snap.bench.items, clip);
      commit(settleIds(r.items, r.ids).items, r.ids);
    },
    setLocked(ids, locked) {
      const want = new Set(ids);
      if (!snap.bench.items.some((i) => want.has(i.id) && !!i.locked !== locked)) return;
      commit(snap.bench.items.map((i) => (want.has(i.id) ? { ...i, locked: locked || undefined } : i)));
    },
    setFlip(id, flip) {
      const it = snap.bench.items.find((i) => i.id === id);
      if (!it || it.kind !== "stand" || it.locked || !!it.flip === flip) return;
      // the stand turns round its rod: what stands on its base turns with it
      const turned = snap.bench.items.map((i) => {
        if (i.id === id) return { ...i, flip: flip || undefined };
        if (i.rel.t === "on" && i.rel.target === id) return { ...i, rel: { ...i.rel, dx: -i.rel.dx } };
        return i;
      });
      // (turned round, its clamps' arms reach the other way: if that crosses something, the stand moves aside; with no room,
      // it is not turned)
      const moving = new Set([id, ...descendants(turned, id)]);
      if (!clashes(turned, moving).length) return commit(turned);
      const r = settleIds(turned, [id]);
      if (!r.back.length) commit(r.items);
    },
    setClampHeight(id, h) {
      const it = snap.bench.items.find((i) => i.id === id);
      if (!it || it.rel.t !== "mounted" || it.locked || !Number.isFinite(h)) return;
      const nh = clampH(h);
      if (nh === it.rel.h) return;
      // slid along its rod: it stops where it (and what it holds) crosses nothing
      const stand = layout(snap.bench.items).get(it.rel.stand);
      if (!stand) return;
      const r = settleDrops(snap.bench.items, [{ id, x: stand.x, b: stand.b + nh, slideOn: it.rel.stand }]);
      if (!r.back.length) commit(r.items);
    },
    undo() {
      const prev = past.pop();
      if (!prev) return;
      future = [wet(), ...future];
      restore(prev);
    },
    redo() {
      const next = future.shift();
      if (!next) return;
      past = [...past, wet()];
      restore(next);
    },
    addInk(mark) {
      checkpoint();
      setBench({ ink: [...snap.bench.ink, mark] });
      set(flags());
    },
    eraseInk(marks, first) {
      if (first) checkpoint();
      setBench({ ink: marks });
      set(flags());
    },

    beginGesture() {
      told = new Set();
      checkpoint();
      set(flags());
    },
    pour(source, target, mL) {
      const r = pour(wet(), source, target, mL);
      apply(r, once(r.events), snap.selection, false);
    },
    pourExact(source, target, amount) {
      if (!(amount > 0) || !Number.isFinite(amount)) return;
      told = new Set();
      const r = pour(wet(), source, target, amount, true);
      apply(r, r.events);
    },
    buretteFlow(id, mL, inGesture = false) {
      if (!inGesture) told = new Set();
      const r = buretteFlow(wet(), id, mL);
      apply(r, inGesture ? once(r.events) : r.events, snap.selection, !inGesture);
    },
    pipetteFill(id) {
      apply(pipetteFill(wet(), id));
    },
    pipetteDeliver(id, mL) {
      const r = pipetteDeliver(wet(), id, mL);
      apply(r, r.events);
    },
    emptyToSink(id) {
      apply(emptyToSink(wet(), id));
    },
    setBottle(id, patch) {
      const it = snap.bench.items.find((i) => i.id === id);
      if (!it || it.locked) return;
      const C = patch.C !== undefined && Number.isFinite(patch.C) && patch.C > 0 ? Math.min(20, patch.C) : it.bottle?.C;
      const unknown = patch.unknown ?? it.bottle?.unknown;
      commit(
        snap.bench.items.map((i) =>
          i.id === id
            ? {
                ...i,
                bottle: {
                  ...(C !== undefined ? { C } : {}),
                  ...(unknown ? { unknown: true } : {}),
                },
              }
            : i,
        ),
      );
    },
    wipe() {
      if (snap.bench.spills.length) apply({ items: snap.bench.items, spills: [] });
    },

    connect(probe, logger, port) {
      const items = snap.bench.items;
      if (!items.some((i) => i.id === probe) || items.find((i) => i.id === logger)?.kind !== "logger") return;
      const cables = [...snap.bench.cables.filter((c) => c.probe !== probe && !(c.logger === logger && c.port === port)), { probe, logger, port }];
      apply({ items, spills: snap.bench.spills, cables } as Wet);
    },
    disconnect(probe) {
      if (!snap.bench.cables.some((c) => c.probe === probe)) return;
      apply({
        items: snap.bench.items,
        spills: snap.bench.spills,
        cables: snap.bench.cables.filter((c) => c.probe !== probe),
      } as Wet);
    },
    setDevice(id, p) {
      const it = snap.bench.items.find((i) => i.id === id);
      if (!it || it.locked) return;
      const hot = ["hotPlate", "mantle"].includes(specOf(it.kind).family);
      const T = p.T !== undefined && Number.isFinite(p.T) ? Math.min(hot ? 300 : 100, Math.max(20, p.T)) : it.device?.T;
      const V = p.V !== undefined && Number.isFinite(p.V) ? Math.round(Math.min(12, Math.max(0, p.V)) * 10) / 10 : it.device?.V;
      const on = p.on ?? it.device?.on ?? false;
      const air = p.air ?? it.device?.air;
      commit(
        snap.bench.items.map((i) =>
          i.id === id
            ? { ...i, device: { on, ...(T !== undefined ? { T } : {}), ...(V !== undefined ? { V } : {}), ...(air !== undefined ? { air } : {}) } }
            : i,
        ),
      );
    },
    pipe(stopper, target) {
      const items = snap.bench.items;
      const s = items.find((i) => i.id === stopper);
      const t = items.find((i) => i.id === target);
      if (!s || !t || !isStopper(s.kind) || s.locked || stopper === target) return;
      if ((s.rel.t === "in" && s.rel.target === target) || !isGasTarget(items, t) || stopperIn(items, target)) return;
      // (the solid stopper given a delivery tube: it becomes the one with a hole, the tube through it)
      const kind = holesOf(s.kind) ? s.kind : "stopper-1";
      let tubes = (s.tubes ?? []).filter((x) => x !== target);
      if (tubes.length >= holesOf(kind)) tubes = tubes.slice(1);
      tubes = [...tubes, target];
      commit(
        items.map((i) => {
          if (i.id === stopper) return { ...i, kind, tubes };
          if (i.tubes?.includes(target)) {
            const rest = i.tubes.filter((x) => x !== target);
            const out: Item = { ...i, tubes: rest };
            if (!rest.length) delete out.tubes;
            return out;
          }
          return i;
        }),
      );
    },
    unpipe(stopper, target) {
      const s = snap.bench.items.find((i) => i.id === stopper);
      if (!s?.tubes?.includes(target) || s.locked) return;
      const rest = s.tubes.filter((x) => x !== target);
      commit(
        snap.bench.items.map((i) => {
          if (i.id !== stopper) return i;
          const out: Item = { ...i, tubes: rest };
          if (!rest.length) delete out.tubes;
          return out;
        }),
      );
    },
    setAnswers(id, answers) {
      const it = snap.bench.items.find((i) => i.id === id);
      if (!it) return;
      // typing is not undone letter by letter: not an Undo step
      patchItem(id, (i) => {
        const out: Item = { ...i, answers: answers.slice(0, 30) };
        if (!answers.length) delete out.answers;
        return out;
      });
    },
    setSplint(id, state) {
      const it = snap.bench.items.find((i) => i.id === id);
      if (!it || specOf(it.kind).family !== "splint" || it.locked) return;
      commit(snap.bench.items.map((i) => (i.id === id ? { ...i, splint: state } : i)));
    },
    setMixing(mode) {
      if (mode !== "instant" && mode !== "realistic") return;
      if (mode === snap.bench.mixing) return;
      const items =
        mode === "instant"
          ? snap.bench.items.map((i) => (i.content && isMixing(i.content) ? { ...i, content: mixAll(i.content) } : i))
          : snap.bench.items;
      set({ bench: { ...snap.bench, mixing: mode, items } });
    },
    swirl(ids) {
      const want = new Set(ids);
      let any = false;
      const items = snap.bench.items.map((i) => {
        if (!want.has(i.id) || !i.content || !(isMixing(i.content) || unextracted(i.content))) return i;
        any = true;
        return { ...i, content: extract(swirlContent(i.content), SWIRL_EXTRACT) };
      });
      if (any) set({ bench: { ...snap.bench, items } });
    },
    shake(id) {
      const items0 = snap.bench.items;
      const it = items0.find((i) => i.id === id);
      if (!it?.content || it.locked || volumeOf(it.content) <= 0 || !closed(items0, it)) return;
      const sh = shaken(snap.bench.mixing === "realistic" ? mixAll(it.content) : it.content);
      const content: Content = { ...sh, liquids: { ...sh.liquids }, solutes: { ...sh.solutes } };
      // the head fills with the organic liquid's vapour (beyond the air: P = P0 + its vapour pressure), taken from the liquid
      const gas = { ...(it.gas ?? {}) };
      const V = headspace({ ...it, content }) * 1e-6;
      const T = content.T + 273.15;
      // (each vent since it was stoppered leaves less to come: the air over it is already full of the vapour; what still comes
      // is the hands' warmth)
      const left = VENT_LEFT ** (it.vents ?? 0);
      for (const [gid, p] of Object.entries(organicVapour(content))) {
        const lid = gid.slice(0, -3);
        const more = Math.min((left * p * V) / (R * T) - (gas[gid] ?? 0), amountOf(content, lid) * 0.5);
        if (more <= 1e-12) continue;
        gas[gid] = (gas[gid] ?? 0) + more;
        consume(content, lid, more);
      }
      commit(items0.map((i) => (i.id === id ? { ...i, content, ...(gasMol(gas) > 0 ? { gas } : {}) } : i)));
    },
    advanceMixing(seconds) {
      if (!(seconds > 0)) return;
      const realistic = snap.bench.mixing === "realistic";
      const items0 = snap.bench.items;
      if (!items0.some((i) => (realistic && isMixing(i.content)) || (i.content?.emulsion ?? 0) > 0)) return;
      const items = items0.map((i) => {
        let c = i.content;
        if (!c) return i;
        if (realistic && isMixing(c)) c = mixStep(c, seconds, isStirred(items0, i.id));
        // a shaken liquid's layers coming apart (in either mixing)
        if ((c.emulsion ?? 0) > 0) c = settleEmulsion(c, seconds);
        return c === i.content ? i : { ...i, content: c };
      });
      set({ bench: { ...snap.bench, items } });
    },
    wire(a, b) {
      const items = snap.bench.items;
      const ok = (e: End) => {
        const it = items.find((i) => i.id === e.id);
        return !!it && terminalsOf(it.kind).includes(e.term);
      };
      if (!ok(a) || !ok(b) || (a.id === b.id && a.term === b.term)) return;
      const same = (x: Wire) =>
        (x.a.id === a.id && x.a.term === a.term && x.b.id === b.id && x.b.term === b.term) ||
        (x.a.id === b.id && x.a.term === b.term && x.b.id === a.id && x.b.term === a.term);
      if (snap.bench.wires.some(same)) return;
      apply({ items, spills: snap.bench.spills, wires: [...snap.bench.wires, { a: { ...a }, b: { ...b } }] } as Wet);
    },
    unwire(index) {
      if (!snap.bench.wires[index]) return;
      apply({ items: snap.bench.items, spills: snap.bench.spills, wires: snap.bench.wires.filter((_, k) => k !== index) } as Wet);
    },
    emptyGas(id) {
      const it = snap.bench.items.find((i) => i.id === id);
      if (!it?.gas || it.locked) return;
      // (a stoppered container vented: counted, for its next shakes)
      const vented = holdsLiquid(it.kind) && !!stopperIn(snap.bench.items, id);
      commit(
        snap.bench.items.map((i) => {
          if (i.id !== id) return i;
          const out = { ...i, ...(vented ? { vents: (i.vents ?? 0) + 1 } : {}) };
          delete out.gas;
          return out;
        }),
      );
    },
    setCell(id, cell) {
      const it = snap.bench.items.find((i) => i.id === id);
      if (!it || it.locked) return;
      const ok = (v: number | undefined) => v !== undefined && Number.isFinite(v) && v > 0;
      const S = ok(cell.S) ? Math.min(20, cell.S!) : (it.cell?.S ?? 1);
      const L = ok(cell.L) ? Math.min(10, cell.L!) : (it.cell?.L ?? 1);
      commit(snap.bench.items.map((i) => (i.id === id ? { ...i, cell: { S, L } } : i)));
    },
    tare(id, mass) {
      patchItem(id, (i) => ({
        ...i,
        tare: Math.round(((i.tare ?? 0) + mass) * 1e6) / 1e6,
      }));
    },
    setLoggerInterval(id, seconds) {
      if (!INTERVALS.includes(seconds)) return;
      patchItem(id, (i) => ({
        ...i,
        logger: { ...(i.logger ?? newLogger()), interval: seconds },
      }));
    },
    setChannel(id, port, p) {
      const ch = channelOf(id, port);
      // changing the mode starts a new series
      const rows = p.mode && p.mode !== ch.mode ? [] : ch.rows;
      patchItem(id, (i) => withChannel(i, port, { ...ch, ...p, rows }));
    },
    recordPoint(id, port, x) {
      const probe = sensorOnPort(snap.bench.cables, id, port);
      if (!probe || !Number.isFinite(x)) return;
      const y = readSensor(snap.bench.items, probe);
      if (y === null) return;
      const ch = channelOf(id, port);
      patchItem(id, (i) =>
        withChannel(i, port, {
          ...ch,
          mode: "points",
          rows: [...ch.rows, { x, y }].sort((a, b) => a.x - b.x),
        }),
      );
    },
    clearChannel(id, port) {
      const ch = channelOf(id, port);
      patchItem(id, (i) => withChannel(i, port, { ...ch, rows: [] }));
    },

    play() {
      setClock({ playing: true });
    },
    pause() {
      owed = 0;
      setClock({ playing: false });
    },
    toggleSlow() {
      setClock(snap.clock.slow ? { slow: false } : { slow: true, playing: true });
    },
    step() {
      owed = 0;
      if (snap.clock.playing) setClock({ playing: false });
      runTicks(Math.round(STEP_SECONDS / TIMESTEP));
    },
    reset() {
      owed = 0;
      setClock({ t: 0, ticks: 0, playing: false });
      // a new run: what was recorded over time is cleared
      const items = snap.bench.items.map((i) => {
        if (!i.logger) return i;
        const channels = Object.fromEntries(Object.entries(i.logger.channels).map(([p, c]) => [p, c && c.mode === "time" ? { ...c, rows: [] } : c]));
        return { ...i, logger: { ...i.logger, channels } };
      });
      set({ bench: { ...snap.bench, items } });
    },
    setTimeScale(scale) {
      if (scale > 0 && Number.isFinite(scale)) setClock({ timeScale: scale });
    },
    advanceReal(seconds) {
      if (!snap.clock.playing || !(seconds > 0)) return;
      owed += seconds * snap.clock.timeScale * (snap.clock.slow ? SLOW_FACTOR : 1);
      const n = Math.floor(owed / TIMESTEP + 1e-9);
      if (n <= 0) return;
      const run = Math.min(n, MAX_TICKS_PER_ADVANCE);
      owed = n > run ? 0 : owed - n * TIMESTEP;
      runTicks(run);
    },
  };

  return {
    getSnapshot: () => snap,
    subscribe(l) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    subscribeTicks(l) {
      tickListeners.add(l);
      return () => void tickListeners.delete(l);
    },
    actions,
  };
}

/** The app's store (tests make their own with createLabStore). */
export const labStore = createLabStore();
