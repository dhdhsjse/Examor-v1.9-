// Electricity Lab: the open bench and its undo history. Every change goes through here:
//   change(fn)  — one step that Undo takes back;
//   begin() … live(fn) … end() — a gesture (a drag): many updates, one Undo step;
//   quiet(fn)   — a change Undo does not stop at (a lamp burning out by itself).

import { useSyncExternalStore } from "react";
import { defOf } from "../catalog/parts";
import { type BenchData, type BenchDoc, type Drawing, type Part, type Rot, type SymbolPlace, type Wire, emptyDoc } from "./doc";

const MAX_UNDO = 100;

export interface StoreState {
  doc: BenchDoc;
  past: BenchDoc[];
  future: BenchDoc[];
}

type Listener = (now: StoreState, before: StoreState) => void;

function createStore(initial: BenchDoc) {
  let state: StoreState = { doc: initial, past: [], future: [] };
  let gestureStart: BenchDoc | null = null;
  const listeners = new Set<Listener>();
  const set = (next: StoreState) => {
    const before = state;
    state = next;
    for (const l of listeners) l(state, before);
  };
  return {
    get: () => state,
    subscribe(l: Listener) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    change(fn: (d: BenchDoc) => BenchDoc) {
      const next = fn(state.doc);
      if (next === state.doc) return;
      set({ doc: next, past: [...state.past, state.doc].slice(-MAX_UNDO), future: [] });
    },
    quiet(fn: (d: BenchDoc) => BenchDoc) {
      const next = fn(state.doc);
      if (next !== state.doc) set({ ...state, doc: next });
    },
    begin() {
      gestureStart = state.doc;
    },
    live(fn: (d: BenchDoc) => BenchDoc) {
      const next = fn(state.doc);
      if (next !== state.doc) set({ ...state, doc: next });
    },
    end() {
      const start = gestureStart;
      gestureStart = null;
      if (start && start !== state.doc) set({ doc: state.doc, past: [...state.past, start].slice(-MAX_UNDO), future: [] });
    },
    undo() {
      const prev = state.past[state.past.length - 1];
      if (!prev) return;
      set({ doc: prev, past: state.past.slice(0, -1), future: [state.doc, ...state.future] });
    },
    redo() {
      const next = state.future[0];
      if (!next) return;
      set({ doc: next, past: [...state.past, state.doc], future: state.future.slice(1) });
    },
    /** another bench replaces this one (no undo across benches) */
    load(doc: BenchDoc) {
      set({ doc, past: [], future: [] });
    },
  };
}

export const benchStore = createStore(emptyDoc());
export type BenchStore = typeof benchStore;

export const useBench = () => useSyncExternalStore(benchStore.subscribe, benchStore.get, benchStore.get);

// ---- Pure edits (doc → doc) --------------------------------------------------------------------------------------

const mapParts = (d: BenchDoc, ids: string[] | string, fn: (p: Part) => Part): BenchDoc => {
  const set = new Set(Array.isArray(ids) ? ids : [ids]);
  return { ...d, parts: d.parts.map((p) => (set.has(p.id) ? fn(p) : p)) };
};

export const edit = {
  addPart: (d: BenchDoc, p: Part): BenchDoc => ({ ...d, parts: [...d.parts, p] }),
  movePart: (d: BenchDoc, id: string, at: Partial<Pick<Part, "x" | "z" | "col" | "row" | "host">>): BenchDoc => {
    const p = d.parts.find((q) => q.id === id);
    if (!p || Object.entries(at).every(([k, v]) => p[k as keyof Part] === v)) return d;
    return mapParts(d, id, (q) => ({ ...q, ...at }));
  },
  /** turn a quarter (bench parts) or round (board parts: the legs swap) */
  rotate: (d: BenchDoc, id: string): BenchDoc =>
    mapParts(d, id, (p) => ({ ...p, rot: (defOf(p.kind)?.mount === "board" ? (p.rot === 2 ? 0 : 2) : (p.rot + 1) % 4) as Rot })),
  /** a new setting; choosing another lamp, resistor or LED also puts in a new (unburnt) one */
  setProp: (d: BenchDoc, id: string, key: string, value: Part["props"][string]): BenchDoc =>
    mapParts(d, id, (p) =>
      p.props[key] === value
        ? p
        : { ...p, props: { ...p.props, [key]: value }, state: ["rating", "ohms", "color"].includes(key) ? { ...p.state, blown: false } : p.state },
    ),
  /** several settings at once, as they are (no new part put in) */
  setProps: (d: BenchDoc, id: string, props: Part["props"]): BenchDoc => mapParts(d, id, (p) => ({ ...p, props: { ...p.props, ...props } })),
  setState: (d: BenchDoc, ids: string[] | string, s: Part["state"]): BenchDoc => mapParts(d, ids, (p) => ({ ...p, state: { ...p.state, ...s } })),
  rename: (d: BenchDoc, id: string, label: string): BenchDoc => mapParts(d, id, (p) => ({ ...p, label })),
  /** removes parts, their board parts, their cables and their schematic places */
  removeParts: (d: BenchDoc, ids: string[]): BenchDoc => {
    const gone = new Set(ids);
    for (const p of d.parts) if (p.host && gone.has(p.host)) gone.add(p.id);
    const touches = (t: string) => gone.has(t.slice(0, t.indexOf(":")));
    const schematic = { ...d.schematic };
    for (const id of gone) delete schematic[id];
    return { ...d, parts: d.parts.filter((p) => !gone.has(p.id)), wires: d.wires.filter((w) => !touches(w.a) && !touches(w.b)), schematic };
  },
  addWire: (d: BenchDoc, w: Wire): BenchDoc => ({ ...d, wires: [...d.wires, w] }),
  removeWire: (d: BenchDoc, id: string): BenchDoc => ({ ...d, wires: d.wires.filter((w) => w.id !== id) }),
  placeSymbol: (d: BenchDoc, id: string, at: SymbolPlace): BenchDoc => ({ ...d, schematic: { ...d.schematic, [id]: at } }),
  resetSchematic: (d: BenchDoc): BenchDoc => (Object.keys(d.schematic).length ? { ...d, schematic: {} } : d),
  setDrawing: (d: BenchDoc, fn: (dr: Drawing) => Drawing): BenchDoc => ({ ...d, drawing: fn(d.drawing) }),
  setTitle: (d: BenchDoc, title: string): BenchDoc => (d.title === title ? d : { ...d, title }),
  setData: (d: BenchDoc, fn: (dd: BenchData) => BenchData): BenchDoc => ({ ...d, data: fn(d.data) }),
};

/** The next free label for a kind ("L1", "L2"…). */
export function nextLabel(parts: Part[], kind: string): string {
  const prefix = defOf(kind)?.labelPrefix ?? "P";
  const taken = new Set(parts.map((p) => p.label));
  for (let n = 1; ; n++) if (!taken.has(`${prefix}${n}`)) return `${prefix}${n}`;
}
