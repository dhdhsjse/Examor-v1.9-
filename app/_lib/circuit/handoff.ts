// A circuit drawn on the 2D circuits page (/circuits) handed to the 3D bench (/electricity): written just before the page
// changes, read (and removed) by the bench when it opens. And the drawing that page keeps between visits.
import type { CircuitConfig } from "./types";

const HANDOFF_KEY = "examor.electricity.fromCircuit";
const KEPT_KEY = "examor.circuits2d";

const isCircuit = (v: unknown): v is CircuitConfig =>
  !!v && typeof v === "object" && Array.isArray((v as CircuitConfig).components) && Array.isArray((v as CircuitConfig).wires);

function read(key: string): CircuitConfig | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return isCircuit(v) ? v : null;
  } catch {
    return null;
  }
}
function write(key: string, config: CircuitConfig) {
  try {
    localStorage.setItem(key, JSON.stringify(config));
  } catch {
    /* (storage full or off: the drawing is not kept) */
  }
}

export const handCircuitOn = (config: CircuitConfig) => write(HANDOFF_KEY, config);

/** The circuit handed on, once: it is removed as it is read. */
export function takeHandedCircuit(): CircuitConfig | null {
  const c = read(HANDOFF_KEY);
  try {
    localStorage.removeItem(HANDOFF_KEY);
  } catch {}
  return c;
}

export const keptCircuit = () => read(KEPT_KEY);
export const keepCircuit = (config: CircuitConfig) => write(KEPT_KEY, config);
