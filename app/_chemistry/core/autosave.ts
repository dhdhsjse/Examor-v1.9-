import { readJson, writeJson } from "./files";
import { clockToSave, type BenchDoc, type ClockState, type LabStore } from "./store";

// The bench being worked on is kept all the time, in the lab's own files: a moment after each change, and when the window is
// closing, with its clock. Opening the lab brings it back. (My labs, files and versions: library.ts.)

export const AUTOSAVE_FILE = "autosave/bench.json";
const DELAY = 500;
const MAX_WAIT = 3000;

interface Saved {
  version: 1;
  savedAt: string;
  bench: BenchDoc;
  /** where its clock was */
  clock?: { ticks: number; t: number };
}

/** the bench kept last time and its clock, or null */
export async function loadAutosave(file = AUTOSAVE_FILE): Promise<{ bench: unknown; clock: unknown } | null> {
  const v = await readJson<Saved>(file);
  return v && typeof v === "object" && "bench" in v ? { bench: v.bench, clock: v.clock } : null;
}

/** Keeps the store's bench written. Returns the stop (which writes what is pending). */
export function startAutosave(store: LabStore, write: (name: string, value: unknown) => Promise<void> = writeJson, file = AUTOSAVE_FILE): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: BenchDoc | null = null;
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!pending) return;
    const bench = pending;
    pending = null;
    const saved: Saved = {
      version: 1,
      savedAt: new Date().toISOString(),
      bench,
      clock: clockToSave(store.getSnapshot().clock),
    };
    void write(file, saved).catch(() => {
      // (a failed write is tried again with the next change)
    });
  };
  // (a bench that keeps changing — mixing, a reaction running — is still written every MAX_WAIT)
  let since = 0;
  const off = store.subscribe((now, before) => {
    if (now.bench === before.bench) return;
    if (!pending) since = Date.now();
    pending = now.bench;
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, Date.now() - since >= MAX_WAIT ? 0 : DELAY);
  });
  const onHide = () => flush();
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onHide);
  }
  return () => {
    off();
    flush();
    if (typeof window !== "undefined") {
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("beforeunload", onHide);
    }
  };
}

/** A bench written as the one being worked on (in another lab: it opens there next). */
export async function writeAutosave(file: string, bench: BenchDoc, clock: ClockState): Promise<void> {
  const saved: Saved = { version: 1, savedAt: new Date().toISOString(), bench, clock: clockToSave(clock) };
  await writeJson(file, saved);
}
