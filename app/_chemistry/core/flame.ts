import { flameOf, specOf } from "../catalog/glass";
import { layout, type Item } from "./bench";
import { SPECIES } from "./species";

// Flame tests (1AS, emission spectra): a wire loop dipped into a solution takes up a little of it (its metal ions); held in
// a burner's flame, the flame takes the colour of what it holds — sodium yellow-orange (it masks the others), calcium brick
// red, copper green, barium apple green, potassium lilac — and its emission spectrum shows each one's lines. Dipped again
// (into hydrochloric acid, to clean it), it holds what that holds.

/** the metal ions a flame shows: its colour, and the lines of its emission spectrum (nm, in the visible) */
export const FLAME_IONS: Readonly<Record<string, { color: string; lines: number[] }>> = {
  "Na+": { color: "#ffb000", lines: [589.0, 589.6] },
  "Ca2+": { color: "#ff5a36", lines: [422.7, 554.0, 616.2, 622.0] },
  "Cu2+": { color: "#3ddc84", lines: [510.5, 515.3, 521.8] },
  "Ba2+": { color: "#a6e06a", lines: [455.4, 493.4, 553.5] },
  "K+": { color: "#c89cff", lines: [404.4, 766.5] },
};
/** how long a dip's sample colours a flame, s (of the clock): then it has burnt off */
export const SAMPLE_S = 10;
/** which one shows when several are there (sodium masks the others) */
const PRIORITY = ["Na+", "Ca2+", "Cu2+", "Ba2+", "K+"];

/** what a wire loop takes up from a content: its metal ions that colour a flame */
export function sampleOf(solutes: Record<string, number> | undefined): string[] {
  return PRIORITY.filter((id) => (solutes?.[id] ?? 0) > 1e-9);
}

/** the wire loops dipped into a container take up what it holds (a new list, the same when nothing changes) */
export function withLoopSamples(items: Item[]): Item[] {
  let changed = false;
  const out = items.map((i) => {
    if (specOf(i.kind).family !== "loop" || i.rel.t !== "in") return i;
    const target = (i.rel as { target: string }).target;
    const into = items.find((c) => c.id === target);
    const sample = sampleOf(into?.content?.solutes);
    if (JSON.stringify(sample) === JSON.stringify(i.sample ?? [])) return i;
    changed = true;
    const next: Item = { ...i, sample, sampleLeft: SAMPLE_S };
    if (!sample.length) {
      delete next.sample;
      delete next.sampleLeft;
    }
    return next;
  });
  return changed ? out : items;
}

/** the wire loops with a sample held in a lit burner's flame */
export function loopsInFlame(items: readonly Item[], burnerId: string): string[] {
  const bu = items.find((i) => i.id === burnerId);
  if (!bu?.device?.on) return [];
  const poses = layout(items);
  const bp = poses.get(burnerId)!;
  const top = bp.b + specOf(bu.kind).h;
  const fl = flameOf(bu.device.air);
  return items
    .filter((it) => {
      if (specOf(it.kind).family !== "loop" || !it.sample?.length) return false;
      const p = poses.get(it.id)!;
      return Math.abs(p.x - bp.x) < 18 && p.b >= top - 5 && p.b <= top + fl.h;
    })
    .map((it) => it.id);
}

/** what is in a lit burner's flame: the samples of the wire loops held there */
export function inFlame(items: readonly Item[], burnerId: string): string[] {
  const bu = items.find((i) => i.id === burnerId);
  if (!bu?.device?.on) return [];
  const poses = layout(items);
  const bp = poses.get(burnerId)!;
  const top = bp.b + specOf(bu.kind).h;
  const fl = flameOf(bu.device.air);
  const ids = new Set<string>();
  for (const it of items) {
    if (specOf(it.kind).family !== "loop" || !it.sample?.length) continue;
    const p = poses.get(it.id)!;
    if (Math.abs(p.x - bp.x) < 18 && p.b >= top - 5 && p.b <= top + fl.h) for (const id of it.sample) ids.add(id);
  }
  return PRIORITY.filter((id) => ids.has(id));
}

/** the colour a flame takes from what is in it (null: its own) */
export const flameColour = (ions: string[]): string | null => (ions.length ? FLAME_IONS[ions[0]].color : null);

/** an ion's name, for the spectrum */
export const ionName = (id: string) => SPECIES[id]?.formula ?? id;
