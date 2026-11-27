// Electricity Lab: copy, paste and duplicate a part (a breadboard comes with what is plugged into it). The copy is kept in
// the lab (not the system clipboard), so it can be pasted into another bench too. Cables are not copied.

import { defOf } from "../catalog/parts";
import { type BenchDoc, type Part, newId } from "./doc";
import { freePlace } from "./geometry";
import { nextLabel } from "./store";

let clip: Part[] | null = null;

export function copyPart(doc: BenchDoc, id: string): boolean {
  const p = doc.parts.find((q) => q.id === id);
  if (!p || p.kind === "house") return false;
  clip = [p, ...(p.kind === "breadboard" ? doc.parts.filter((c) => c.host === id) : [])].map((q) => structuredClone(q));
  return true;
}

export const hasCopy = () => !!clip;

/** a free spot for a bench part near (x, z): one plate further along, then further back */
function spotNear(parts: Part[], x: number, z: number): { x: number; z: number } {
  const bench = parts.filter((p) => !p.host);
  const free = (sx: number, sz: number) => bench.every((p) => Math.abs(p.x - sx) > 11 || Math.abs(p.z - sz) > 9);
  for (let k = 1; k < 12; k++) for (const [dx, dz] of [[12, 0], [0, 10], [12, 10], [-12, 0], [0, -10]]) if (free(x + dx * k, z + dz * k)) return { x: x + dx * k, z: z + dz * k };
  return { x: x + 12, z: z + 10 };
}

/** the copy put on the bench: the new doc and the id of the part to select (null: nowhere to put it) */
export function pasteCopy(doc: BenchDoc): { doc: BenchDoc; id: string } | null {
  if (!clip?.length) return null;
  const [main, ...children] = clip;
  // a new part of the same kind and settings (not charged, not magnetised, not burnt)
  const fresh = (p: Part, parts: Part[]): Part => {
    const props = { ...p.props };
    delete props.charge;
    delete props.mag;
    return { ...structuredClone(p), props, id: newId(p.kind.slice(0, 3)), label: nextLabel(parts, p.kind), state: { ...defOf(p.kind)?.initial } };
  };
  const parts = [...doc.parts];
  if (defOf(main.kind)?.mount === "board") {
    // a board part: the first free holes of its breadboard (or of any breadboard)
    const boards = parts.filter((p) => p.kind === "breadboard").sort((a, b) => (a.id === main.host ? -1 : b.id === main.host ? 1 : 0));
    const copy = fresh(main, parts);
    for (const b of boards) {
      const at = freePlace(parts, doc.wires, copy, b.id);
      if (at) {
        const placed = { ...copy, host: b.id, ...at };
        return { doc: { ...doc, parts: [...parts, placed] }, id: placed.id };
      }
    }
    return null;
  }
  const copy = { ...fresh(main, parts), ...spotNear(parts, main.x, main.z) };
  parts.push(copy);
  for (const c of children) parts.push({ ...fresh(c, parts), host: copy.id, col: c.col, row: c.row });
  return { doc: { ...doc, parts }, id: copy.id };
}
