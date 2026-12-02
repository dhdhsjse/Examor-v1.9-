// The oxygen-probe bench's state: the settings being chosen, the run started with them (it replaces the lesson's first
// experiment while it is on), and the results collected (one initial speed per run). Plus what the bench shows at
// each moment of the lesson.

import { useSyncExternalStore } from "react";
import { clock } from "../../core/clock";
import { view } from "../../core/view";
import { CONTROL, EXPERIMENTS, initialSpeed, PH_SERIES, RUN_LEN, type RunConfig, SERIES, STANDARD, T_SERIES } from "./exao";
import { runAt, span } from "./timing";

export interface ResultRow {
  id: number;
  cfg: RunConfig;
  /** the initial speed (mg of O₂ per litre per minute) */
  vi: number;
  /** collected by the lesson (its experiment 3), not by the user */
  lesson?: boolean;
}

interface ExaoState {
  draft: RunConfig;
  /** the user's run (null: the lesson's experiments) */
  manual: RunConfig | null;
  results: ResultRow[];
}
let state: ExaoState = { draft: STANDARD, manual: null, results: [] };
let nextId = 1;
const subs = new Set<() => void>();
export const exaoStore = {
  get: () => state,
  subscribe(f: () => void) {
    subs.add(f);
    return () => void subs.delete(f);
  },
  set(patch: Partial<ExaoState>) {
    state = { ...state, ...patch };
    subs.forEach((f) => f());
  },
  setDraft(patch: Partial<RunConfig>) {
    this.set({ draft: { ...state.draft, ...patch } });
  },
  /** run the settings chosen: on the bench, in place of the lesson's first experiment */
  run() {
    this.set({ manual: { ...state.draft } });
    const r = span("o2");
    view.set({ bench: "exao" });
    clock.pause();
    clock.setRange([r.start, r.end - 0.05]);
    clock.seek(r.start);
    clock.play();
  },
  /** the speed of the run shown on the bench, added to the results */
  keep(cfg: RunConfig) {
    const key = JSON.stringify(cfg);
    if (state.results.some((r) => !r.lesson && JSON.stringify(r.cfg) === key)) return;
    this.set({ results: [...state.results, { id: nextId++, cfg, vi: initialSpeed(cfg) }] });
  },
  remove(id: number) {
    this.set({ results: state.results.filter((r) => r.id !== id) });
  },
  clear() {
    this.set({ results: state.results.filter((r) => r.lesson) });
  },
};
export const useExao = () => useSyncExternalStore(exaoStore.subscribe, exaoStore.get, exaoStore.get);

/** the lesson's series (glucose concentration, pH, temperature), each once the lesson has run it */
const rowsOf = (list: RunConfig[], from: number): ResultRow[] => list.map((cfg, i) => ({ id: -from - i, cfg, vi: initialSpeed(cfg), lesson: true }));
const LESSON_ROWS = { speed: rowsOf(SERIES, 1), phcurve: rowsOf(PH_SERIES, 100), tcurve: rowsOf(T_SERIES, 200) };
export function seriesRows(t: number): ResultRow[] {
  return (Object.keys(LESSON_ROWS) as (keyof typeof LESSON_ROWS)[]).filter((k) => t >= span(k).end).flatMap((k) => LESSON_ROWS[k]);
}

/** what the bench shows at time t: the run(s) on the screen, the run time, the substrate's syringe */
export function benchAt(t: number): { runs: RunConfig[]; control: RunConfig | null; runT: number; step: ReturnType<typeof runAt>["step"]; manual: boolean } {
  const { step, runT } = runAt(t, RUN_LEN);
  // the user's run, while the bench is on (the lesson's experiments otherwise)
  const m = view.get().bench === "exao" ? state.manual : null;
  if (step === "o2") return m ? { runs: [m], control: null, runT, step, manual: true } : { runs: [EXPERIMENTS.o2], control: CONTROL, runT, step, manual: false };
  if (step === "speed") return { runs: SERIES, control: null, runT, step, manual: false };
  if (step === "phcurve") return { runs: PH_SERIES, control: null, runT, step, manual: false };
  if (step === "tcurve") return { runs: T_SERIES, control: null, runT, step, manual: false };
  return { runs: [EXPERIMENTS[step]], control: null, runT, step, manual: false };
}
