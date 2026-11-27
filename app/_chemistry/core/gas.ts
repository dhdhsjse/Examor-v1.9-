import { SYRINGE, specOf } from "../catalog/glass";
import { isInverted, type Item } from "./bench";
import { ROOM_T, volumeOf } from "./contents";
import { SPECIES } from "./species";
import { brimOf, holdsLiquid } from "./vessel";

// Gases (step 6): what a reaction gives off leaves the liquid. Where it goes depends on how the container is closed:
//   no stopper, or a stopper with a free hole → into the air (it bubbles);
//   a delivery tube into a liquid → it bubbles through that liquid and leaves;
//   a delivery tube to the gas syringe → it pushes the piston out (at the room's pressure), up to its 100 mL;
//   a delivery tube under a tube upside down in a water trough → it pushes the water down (over water), until the tube is full;
//   every hole taken by something that holds it (a pressure sensor, a full syringe) → the space over the liquid fills and its
//   pressure rises: P = P0 + n·R·T / V (the air stays at P0, the gas given off adds to it, as the lesson writes it). Past
//   POP_P the stopper pops out.

export const R = 8.314;
/** the room's pressure, Pa */
export const P0 = 101_325;
/** a stopper pops out past this pressure, Pa */
export const POP_P = 180_000;

/** holes in a stopper */
export const holesOf = (kind: string) => (kind === "stopper-2" ? 2 : kind === "stopper-1" ? 1 : 0);
export const isStopper = (kind: string) => specOf(kind).family === "stopper";

/** the stopper in a container's neck, if any */
export const stopperIn = (items: readonly Item[], id: string): Item | undefined =>
  items.find((i) => i.rel.t === "in" && i.rel.target === id && isStopper(i.kind));

/** the stopper a delivery tube to `id` leaves from */
export const tubeFrom = (items: readonly Item[], id: string): Item | undefined => items.find((i) => i.tubes?.includes(id));

/** total amount of gas, mol */
export const gasMol = (g: Record<string, number> | undefined) => Object.values(g ?? {}).reduce((a, b) => a + b, 0);
/** its mass, g */
export const gasMass = (g: Record<string, number> | undefined) => Object.entries(g ?? {}).reduce((a, [id, n]) => a + n * (SPECIES[id]?.M ?? 0), 0);
/** the volume of `n` mol of gas at the room's pressure and T (°C), mL */
export const molToML = (n: number, T = ROOM_T) => ((n * R * (T + 273.15)) / P0) * 1e6;

/** the space over the liquid in a container, mL */
export const headspace = (it: Item) => Math.max(1, brimOf(it.kind) - volumeOf(it.content));

/** the pressure of the gas a closed container holds over its liquid, Pa */
export const headPressure = (it: Item) => P0 + (gasMol(it.gas) * R * ((it.content?.T ?? ROOM_T) + 273.15)) / (headspace(it) * 1e-6);

/** the pressure in a container (Pa): over P0 only when it is closed and holds gas */
export function pressureOf(items: readonly Item[], id: string): number {
  const it = items.find((i) => i.id === id);
  return it && closed(items, it) ? headPressure(it) : P0;
}

/** a stopper with all its holes taken: nothing gets out but through its tubes */
const sealed = (items: readonly Item[], s: Item) => liveTubes(items, s).length >= holesOf(s.kind);
const liveTubes = (items: readonly Item[], s: Item) => (s.tubes ?? []).filter((t) => items.some((i) => i.id === t));

/** what a collector (the gas syringe, a tube over water) can still take, mL */
export function room(items: readonly Item[], it: Item): number {
  const fam = specOf(it.kind).family;
  const V = molToML(gasMol(it.gas));
  if (fam === "syringe") return SYRINGE.mL - V;
  if (isInverted(items, it)) return brimOf(it.kind) - V;
  return 0;
}

/** what can be at the end of a delivery tube: a pressure sensor, the gas syringe, a tube upside down in a trough, a liquid */
export function isGasTarget(items: readonly Item[], it: Item): boolean {
  const fam = specOf(it.kind).family;
  if (fam === "pressure" || fam === "syringe") return true;
  if (isInverted(items, it)) return true;
  return holdsLiquid(it.kind) && it.rel.t !== "lying" && !specOf(it.kind).source;
}

export type Route =
  /** it leaves into the air (bubbling in `at`, when it bubbles through a liquid or out of a full tube) */
  | { to: "air"; at?: string }
  /** into a collector (the syringe, a tube over water) */
  | { to: "collect"; id: string }
  /** into the closed space over the liquid */
  | { to: "head" };

/** where the gas given off in a container goes now (`popped`: stoppers already out) */
export function routeOf(items: readonly Item[], id: string, popped?: ReadonlySet<string>): Route {
  const s = stopperIn(items, id);
  if (!s || popped?.has(s.id) || !sealed(items, s)) return { to: "air" };
  const ends = liveTubes(items, s).map((t) => items.find((i) => i.id === t)!);
  let full: string | undefined;
  for (const e of ends) {
    const fam = specOf(e.kind).family;
    if (fam === "pressure") continue;
    if (fam === "syringe" || isInverted(items, e)) {
      if (room(items, e) > 1e-6) return { to: "collect", id: e.id };
      if (fam !== "syringe") full = e.id; // a full tube over water: the gas bubbles out of it
      continue;
    }
    // a liquid it bubbles through (or an empty container: straight out)
    return { to: "air", at: volumeOf(e.content) > 0 ? e.id : undefined };
  }
  return full ? { to: "air", at: full } : { to: "head" };
}

/** whether gas stays in a container (stoppered, every hole leading somewhere closed) */
export function closed(items: readonly Item[], it: Item): boolean {
  return routeOf(items, it.id).to !== "air";
}

/** Gas that can no longer be where it was is let out: a container opened (its stopper out, a hole freed), a tube taken out of
 *  the trough; delivery tubes to what is gone are taken away. The same list when nothing changes. */
export function vent(items: Item[]): Item[] {
  let out: Item[] | null = null;
  const ids = new Set(items.map((i) => i.id));
  items.forEach((it, k) => {
    let next = it;
    if (it.tubes && it.tubes.some((t) => !ids.has(t))) {
      const tubes = it.tubes.filter((t) => ids.has(t));
      next = { ...next, tubes };
      if (!tubes.length) delete next.tubes;
    }
    if (it.gas) {
      const fam = specOf(it.kind).family;
      const keep = fam === "syringe" || isInverted(items, it) || (holdsLiquid(it.kind) && closed(items, it));
      if (!keep) {
        next = { ...next };
        delete next.gas;
      }
    }
    if (next !== it) {
      out ??= items.slice();
      out[k] = next;
    }
  });
  return out ?? items;
}

/** what the gas syringe or a tube over water holds, mL (at the room's pressure) */
export const collected = (it: Item) => molToML(gasMol(it.gas));
