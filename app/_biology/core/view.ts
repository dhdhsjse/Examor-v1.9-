"use client";
// What is being looked at: the level shown, the element clicked (and where), the one under the pointer, the camera move
// asked for (dive into a level, pull out to one, frame the level again), whether names show, and the scale bar.

import { useSyncExternalStore } from "react";
import type { Vec3 } from "./lesson";

export interface Move {
  kind: "in" | "out" | "home";
  level: string;
  /** where to dive (in the level shown now) */
  point?: Vec3;
  /** a new number for every move asked */
  n: number;
}

export interface ViewState {
  level: string;
  selected: { id: string; point: Vec3 } | null;
  hovered: string | null;
  labels: boolean;
  phaseNames: boolean;
  /** the genetic code table window is open (where the lesson has one) */
  codeTable: boolean;
  /** the amino acid picked in the table: all its codons light */
  codeAa: string | null;
  move: Move | null;
  /** the camera is diving or pulling out: the scene does not answer clicks */
  moving: boolean;
  scale: { px: number; text: string };
}

const KEY = "examor.biology.view";

function saved(): Pick<ViewState, "labels" | "phaseNames" | "codeTable"> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<ViewState>;
    return { labels: v.labels !== false, phaseNames: v.phaseNames !== false, codeTable: v.codeTable !== false };
  } catch {
    return { labels: true, phaseNames: true, codeTable: true };
  }
}

let state: ViewState = {
  level: "",
  selected: null,
  hovered: null,
  labels: true,
  phaseNames: true,
  codeTable: true,
  codeAa: null,
  move: null,
  moving: false,
  scale: { px: 0, text: "" },
};
let loaded = false;
const listeners = new Set<() => void>();

function set(patch: Partial<ViewState>) {
  state = { ...state, ...patch };
  if ("labels" in patch || "phaseNames" in patch || "codeTable" in patch) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ labels: state.labels, phaseNames: state.phaseNames, codeTable: state.codeTable }));
    } catch {}
  }
  listeners.forEach((f) => f());
}

let moves = 0;

export const view = {
  get: () => state,
  set,
  subscribe(f: () => void) {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  /** a lesson opened: its top level, nothing selected */
  open(level: string) {
    if (!loaded) {
      loaded = true;
      state = { ...state, ...saved() };
    }
    set({ level, selected: null, hovered: null, move: null, moving: false, codeAa: null });
  },
  select(id: string, point: Vec3) {
    set({ selected: { id, point } });
  },
  deselect() {
    if (state.selected) set({ selected: null });
  },
  hover(id: string | null) {
    if (state.hovered !== id) set({ hovered: id });
  },
  dive(level: string, point: Vec3) {
    if (state.moving) return;
    set({ move: { kind: "in", level, point, n: ++moves }, selected: null, hovered: null });
  },
  pullOut(level: string) {
    if (state.moving || level === state.level) return;
    set({ move: { kind: "out", level, n: ++moves }, selected: null, hovered: null });
  },
  home() {
    if (state.moving) return;
    set({ move: { kind: "home", level: state.level, n: ++moves } });
  },
};

export function useView<T>(pick: (s: ViewState) => T): T {
  return useSyncExternalStore(
    view.subscribe,
    () => pick(state),
    () => pick(state),
  );
}
