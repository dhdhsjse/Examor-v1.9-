// Loads RDKit.js from /public/rdkit in the browser and in the Tauri webview. Nothing is fetched from the
// network: the script and the .wasm are files of the app (copied to public/rdkit, see THIRD_PARTY_LICENSES).
import type { MainModule } from "@rdkit/rdkit";
import { createRdkitEngine } from "./rdkitEngine";
import { createWorkerEngine } from "./rdkitWorker";
import type { ChemEngine } from "./ChemEngine";

declare global {
  interface Window {
    initRDKitModule?: (opts?: { locateFile?: (file: string) => string }) => Promise<MainModule>;
  }
}

const BASE = "/rdkit/";

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(s);
  });
}

async function loadModule(): Promise<MainModule> {
  if (!window.initRDKitModule) await loadScript(`${BASE}RDKit_minimal.js`);
  if (!window.initRDKitModule) throw new Error("RDKit did not register itself");
  return window.initRDKitModule({ locateFile: (file) => BASE + file });
}

let shared: ChemEngine | null = null;

// One engine for the whole app: the WASM is loaded once, on first use. RDKit runs in a background thread (rdkitWorker.ts) when
// the browser has workers, in the page otherwise or if the worker fails.
export function getBrowserEngine(): ChemEngine {
  shared ??=
    typeof Worker !== "undefined"
      ? createWorkerEngine("/rdkit-worker.js", () => createRdkitEngine(loadModule))
      : createRdkitEngine(loadModule);
  return shared;
}
