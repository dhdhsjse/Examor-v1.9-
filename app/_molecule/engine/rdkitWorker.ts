// The chemistry engine with RDKit running in a background thread (public/rdkit-worker.js), so the molecule tools never freeze the
// page while RDKit starts (its WASM) or reads a molecule. The worker only does RDKit's part and sends back text (molfiles, SMILES);
// the rest is done here, with the same code as the in-page engine (rdkitEngine.ts). When the worker cannot start, breaks, or RDKit
// cannot start in it, every request (those waiting too) goes to the in-page engine instead: the results are the same.
import { formula, perceiveRings, valence } from "../chem";
import type { MolGraph } from "../model";
import type { ChemEngine } from "./ChemEngine";
import { writeMolfile } from "./molfile";
import { withSkeletalPositions } from "./rdkitEngine";

type Reply = { id: number; value: unknown } | { id: number; error: string; failed?: boolean };
interface Waiting {
  fromWorker: (v: unknown) => unknown;
  inPage: () => Promise<unknown>;
  resolve: (v: unknown) => void;
  reject: (e: unknown) => void;
}

export function createWorkerEngine(workerUrl: string, makeInPage: () => ChemEngine): ChemEngine {
  let worker: Worker | null = null;
  let broken = false;
  let next = 0;
  const waiting = new Map<number, Waiting>();
  let inPageEngine: ChemEngine | null = null;
  const inPage = () => (inPageEngine ??= makeInPage());

  const fallBack = () => {
    if (broken) return;
    broken = true;
    worker?.terminate();
    for (const w of waiting.values()) w.inPage().then(w.resolve, w.reject);
    waiting.clear();
  };
  const start = () => {
    if (worker || broken) return;
    try {
      worker = new Worker(workerUrl);
    } catch {
      broken = true;
      return;
    }
    worker.onerror = fallBack;
    worker.onmessageerror = fallBack;
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const r = e.data;
      const w = waiting.get(r.id);
      if (!w) return;
      if ("failed" in r && r.failed) return fallBack(); // RDKit did not start in the worker (w is still waiting: retried in the page)
      waiting.delete(r.id);
      if ("value" in r) {
        try {
          w.resolve(w.fromWorker(r.value));
        } catch (err) {
          w.reject(err);
        }
      } else w.reject(new Error(r.error));
    };
  };
  function call<T>(op: string, args: unknown, fromWorker: (v: unknown) => T, retry: () => Promise<T>): Promise<T> {
    start();
    if (broken) return retry();
    return new Promise<T>((resolve, reject) => {
      const id = next++;
      waiting.set(id, { fromWorker, inPage: retry, resolve: resolve as (v: unknown) => void, reject });
      worker!.postMessage({ id, op, args });
    });
  }

  const graph = (v: unknown): MolGraph => {
    const d = v as { withH: string; heavy: string | null };
    return withSkeletalPositions(d.withH, d.heavy);
  };
  return {
    init: () => call("init", null, () => undefined, () => inPage().init()),
    fromSmiles: (smiles) => call("depict", { input: smiles.trim(), what: "SMILES" }, graph, () => inPage().fromSmiles(smiles)),
    fromMolfile: (molfile) => call("depict", { input: molfile, what: "molfile" }, graph, () => inPage().fromMolfile(molfile)),
    toSmiles: (g) => {
      const molfile = writeMolfile(g);
      return call("smiles", { molfile }, (v) => v as string, () => inPage().toSmiles(g));
    },
    formula,
    valence,
    perceiveRings,
  };
}
