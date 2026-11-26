// Electricity Lab: what the File menu and its shortcuts do. Whatever replaces the bench keeps it in My benches first;
// Save writes the bench's file (asks where the first time), Save as always asks.

import { type ReadyBench, readyDoc } from "../catalog/ready";
import { type BenchDoc, emptyDoc } from "../core/doc";
import { fileNameOf, fileState, openLabFile, saveLabAs, writeLabAt } from "../core/labFiles";
import { fileNameFor, keepBench, parseBench, toFile } from "../core/library";
import { benchStore } from "../core/store";

const doc = () => benchStore.get().doc;

async function replace(next: BenchDoc, file: { path: string | null; name: string } = { path: null, name: "" }) {
  await keepBench(doc()).catch(() => {});
  benchStore.load(next);
  fileState.set({ ...file, saved: next, failed: false });
}

export const newBench = () => replace(emptyDoc());

/** Save (Ctrl+S): over its file when it has one (desktop), else as Save as. `as`: always ask */
export async function saveBench(as = false) {
  const d = doc();
  const text = JSON.stringify(toFile(d), null, 1);
  const st = fileState.get();
  try {
    let path = st.path;
    if (!as && path) await writeLabAt(path, text);
    else {
      const got = await saveLabAs(text, st.name || fileNameFor(d.title));
      if (got === null) return; // cancelled
      path = got || null;
    }
    fileState.set({ path, name: path ? fileNameOf(path) : st.name || fileNameFor(d.title), saved: d, failed: false });
  } catch {
    fileState.set({ failed: true });
  }
}

/** Open (Ctrl+O): a bench file. Returns false when the file is not a bench. */
export async function openBench(): Promise<boolean> {
  const got = await openLabFile().catch(() => null);
  if (!got) return true;
  const b = parseBench(got.text);
  if (!b) return false;
  await replace(b, { path: got.path, name: got.name });
  return true;
}

export const openSaved = (b: BenchDoc) => replace(b);

/** a ready bench, opened as a new bench */
export const openReady = (r: ReadyBench) => replace(readyDoc(r));
