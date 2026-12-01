import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import type { ChemEngine } from "../engine/ChemEngine";
import { createWorkerEngine } from "../engine/rdkitWorker";
import { FIXTURES, testEngine } from "./helpers";

// The background-thread engine (rdkitWorker.ts + public/rdkit-worker.js) gives exactly what the in-page engine gives, and falls
// back to the in-page engine when the worker cannot start, breaks, or RDKit cannot start in it.
const require = createRequire(import.meta.url);
const SCRIPT = readFileSync(join(__dirname, "../../../public/rdkit-worker.js"), "utf8");

type Mode = "ok" | "rdkit-fails" | "breaks";

// public/rdkit-worker.js run as it is, in a sandbox standing in for a worker: RDKit loaded the Node way (the script's
// importScripts and /rdkit paths are browser ones).
function fakeWorker(mode: Mode) {
  return class FakeWorker {
    onmessage: ((e: { data: unknown }) => void) | null = null;
    onerror: (() => void) | null = null;
    onmessageerror: (() => void) | null = null;
    terminated = false;
    private self: { onmessage?: (e: { data: unknown }) => void; postMessage: (m: unknown) => void };
    constructor() {
      const rdkit = require("@rdkit/rdkit") as () => Promise<unknown>;
      this.self = { postMessage: (m) => setTimeout(() => !this.terminated && this.onmessage?.({ data: m })) };
      runInNewContext(SCRIPT, {
        self: this.self,
        importScripts: () => {},
        initRDKitModule: () => (mode === "rdkit-fails" ? Promise.reject(new Error("no wasm")) : rdkit()),
      });
    }
    postMessage(data: unknown) {
      if (mode === "breaks") return setTimeout(() => this.onerror?.());
      setTimeout(() => this.self.onmessage?.({ data: structuredClone(data) }));
    }
    terminate() {
      this.terminated = true;
    }
  };
}

function engineWith(worker: unknown): { engine: ChemEngine; usedInPage: () => boolean } {
  const g = globalThis as { Worker?: unknown };
  const before = g.Worker;
  g.Worker = worker;
  let used = false;
  const engine = createWorkerEngine("/rdkit-worker.js", () => {
    used = true;
    return testEngine();
  });
  // the worker is made on the first request: keep the fake in place until then
  const first = engine.init().finally(() => (g.Worker = before));
  void first.catch(() => {});
  return { engine, usedInPage: () => used };
}

const SMILES = [...Object.values(FIXTURES).slice(0, 12), "OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O", "[H][H]"];

describe("chemistry engine in a background thread", () => {
  it("gives the same molecules, SMILES and errors as the in-page engine", async () => {
    const { engine, usedInPage } = engineWith(fakeWorker("ok"));
    await engine.init();
    const ref = testEngine();
    for (const smi of SMILES) {
      const g = await engine.fromSmiles(smi);
      expect(g).toEqual(await ref.fromSmiles(smi));
      expect(await engine.toSmiles(g)).toBe(await ref.toSmiles(g));
    }
    const molfile = (await import("../engine/molfile")).writeMolfile(await ref.fromSmiles("CC(=O)O"));
    expect(await engine.fromMolfile(molfile)).toEqual(await ref.fromMolfile(molfile));
    await expect(engine.fromSmiles("C1CC(")).rejects.toThrow("Invalid SMILES");
    expect(usedInPage()).toBe(false);
  });

  it("falls back to the page when the worker cannot be made", async () => {
    const { engine, usedInPage } = engineWith(
      class {
        constructor() {
          throw new Error("no workers here");
        }
      },
    );
    expect(await engine.toSmiles(await engine.fromSmiles("CCO"))).toBe("CCO");
    expect(usedInPage()).toBe(true);
  });

  it("falls back to the page when RDKit cannot start in the worker", async () => {
    const { engine, usedInPage } = engineWith(fakeWorker("rdkit-fails"));
    expect(await engine.toSmiles(await engine.fromSmiles("CCO"))).toBe("CCO");
    expect(usedInPage()).toBe(true);
  });

  it("falls back to the page when the worker breaks, requests already waiting included", async () => {
    const { engine, usedInPage } = engineWith(fakeWorker("breaks"));
    const [a, b] = await Promise.all([engine.fromSmiles("CCO"), engine.fromSmiles("c1ccccc1")]);
    expect(a.atoms.length).toBe(9);
    expect(b.atoms.length).toBe(12);
    expect(usedInPage()).toBe(true);
  });
});
