import { useSyncExternalStore } from "react";
import type { Tool } from "./Scene";

// What the screen is doing at this moment, shared by the bench and Properties (never saved, never undone): the tool in hand,
// the pour being prepared or made (from what, into what, flowing or not), the burette whose stopcock is held open.

export interface UiState {
  tool: Tool;
  pour: {
    source: string | null;
    target: string | null;
    flowing: boolean;
  } | null;
  flowFrom: string | null;
  /** held open at the slow rate: it drips (drawn as drops, not a stream) */
  flowSlow: boolean;
  /** the Connect tool: the sensor whose cable is being taken to a logger */
  connectFrom: string | null;
  /** the cable selected (by its sensor) */
  cable: string | null;
  /** the delivery tube selected ("stopper|what it leads to") */
  tube: string | null;
  /** the particle view is open */
  particles: boolean;
  /** the electric wire selected (its place in the list) */
  wire: number | null;
  /** the burette whose stopcock bar is open */
  stopcock: string | null;
  /** a File window open: My labs, the ready benches, the versions */
  dialog: "labs" | "ready" | "versions" | null;
  /** a short message in the top bar (a string key): a file that could not be read… */
  notice: string | null;
  /** a soluble solid just poured in and dissolved at once (instant mixing): where, when (ms, the wall clock), its colour */
  dissolveFx: { id: string; at: number; color: string } | null;
  /** a container just stirred with its glass rod: which, when (ms, the wall clock) */
  stirFx: { id: string; at: number } | null;
}

let state: UiState = {
  tool: "select",
  pour: null,
  flowFrom: null,
  flowSlow: false,
  connectFrom: null,
  cable: null,
  tube: null,
  particles: false,
  wire: null,
  stopcock: null,
  dialog: null,
  notice: null,
  dissolveFx: null,
  stirFx: null,
};
const listeners = new Set<() => void>();

export const ui = {
  get: () => state,
  set(patch: Partial<UiState>) {
    state = { ...state, ...patch };
    for (const l of listeners) l();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  /** the Pour tool, with a source already chosen (from Properties) or not */
  startPour(source: string | null = null) {
    ui.set({ tool: "pour", pour: { source, target: null, flowing: false } });
  },
  setTool(tool: Tool) {
    ui.set({
      tool,
      pour: tool === "pour" ? (state.pour ?? { source: null, target: null, flowing: false }) : null,
      connectFrom: null,
    });
  },
};

export const useUi = () => useSyncExternalStore(ui.subscribe, ui.get, ui.get);
