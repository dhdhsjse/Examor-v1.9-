// How far each piece stands toward the viewer (z, mm; + is the front), on the one row of the bench. Never stored: it is
// worked out from the bench, so the diagram and the 3D view always show the same bench.
//  - What stands, and everything resting on it or held, is on the row (z = its parent's).
//  - What lies on the table lies in front of the row, in lanes: two things lying at the same place lie one in front of the
//    other, never through each other.
//  - Probes, electrodes, rods and thermometers sharing one opening are spread round it (each where it was let go along the
//    row, at the depth that keeps it off the others and off the wall; over a stir bar, see core/bench.ts).

import { specOf } from "../catalog/glass";
import { boxOf, layout, type Item, type Pose } from "./bench";
import { depthOfBox, HOLDER_HANDLE } from "./bodies";

/** the front of the deepest piece standing on the row (a stirrer, a stand's base), mm: lanes start in front of it */
export const FRONT = 95;
/** the space between two lanes, and between two things sharing an opening, mm */
const GAP = 3;

/** what shares a wide opening with others (where it was let go) */
export const SHARES = new Set(["electrode", "bridge", "probe", "cell", "rod", "thermometer", "loop"]);

/** a stir bar's length (core/bench.ts) */
export { stirBarLength } from "./bench";

/** the radius a piece takes round its axis when standing (a probe, a rod), mm */
const radiusOf = (kind: string) => {
  const s = specOf(kind);
  return Math.max(s.insert?.r ?? 0, s.w / 2);
};

/** Every piece's z, mm. */
export function depthOf(items: readonly Item[], poses: Map<string, Pose> = layout(items)): Map<string, number> {
  const byId = new Map(items.map((i) => [i.id, i]));
  const own = new Map<string, number>(); // a piece's own z (lanes), or its offset in a shared opening

  // ---- lanes for what lies on the table ----
  const lying = items.filter((i) => poses.get(i.id)?.lying);
  const spans = lying
    .map((i) => {
      const b = boxOf(i, poses.get(i.id)!);
      // (a test-tube holder rests flat, its handle toward the viewer: its lane is as deep as it is long)
      const s = specOf(i.kind);
      return { id: i.id, x0: b.x0, x1: b.x1, w: s.family === "holder" ? depthOfBox(s) + HOLDER_HANDLE : s.w };
    })
    .sort((a, b) => a.x0 - b.x0 || a.id.localeCompare(b.id));
  const lanes: { end: number; w: number }[] = [];
  const laneOf = new Map<string, number>();
  for (const s of spans) {
    let k = lanes.findIndex((l) => l.end + GAP <= s.x0);
    if (k < 0) {
      lanes.push({ end: -Infinity, w: 0 });
      k = lanes.length - 1;
    }
    lanes[k].end = s.x1;
    lanes[k].w = Math.max(lanes[k].w, s.w);
    laneOf.set(s.id, k);
  }
  const laneZ: number[] = [];
  const laneEdge: number[] = [];
  let edge = FRONT;
  for (const l of lanes) {
    laneEdge.push(edge);
    laneZ.push(edge + l.w / 2);
    edge += l.w + GAP;
  }
  for (const [id, k] of laneOf) {
    const s = specOf(byId.get(id)!.kind);
    own.set(id, s.family === "holder" ? laneEdge[k] + depthOfBox(s) / 2 : laneZ[k]);
  }

  // ---- what shares an opening: spread round it ----
  const sharing = new Map<string, Item[]>();
  for (const i of items) {
    if (i.rel.t !== "in" || !SHARES.has(specOf(i.kind).family) || specOf(i.kind).family === "bridge") continue;
    const list = sharing.get(i.rel.target) ?? [];
    list.push(i);
    sharing.set(i.rel.target, list);
  }
  for (const [cid, inside] of sharing) {
    const c = byId.get(cid);
    const cp = poses.get(cid);
    if (!c || !cp) continue;
    const R = (specOf(c.kind).opening?.r ?? 0) - 0.5;
    const placed: { x: number; z: number; r: number }[] = [];
    for (const i of inside) {
      const x = poses.get(i.id)!.x - cp.x;
      const r = radiusOf(i.kind);
      const ok = (z: number) => Math.hypot(x, z) + r <= R && placed.every((o) => Math.hypot(o.x - x, o.z - z) >= o.r + r + GAP / 2);
      let z = 0;
      // (toward the back first: the front of the glass stays clear to look through)
      for (let k = 0; k <= 2 * Math.ceil(R); k++) {
        const cand = k % 2 ? -Math.ceil(k / 2) : Math.ceil(k / 2);
        if (ok(cand)) {
          z = cand;
          break;
        }
      }
      placed.push({ x, z, r });
      own.set(i.id, z);
    }
  }

  // ---- everything else: its parent's depth (plus its own offset) ----
  const out = new Map<string, number>();
  const visiting = new Set<string>();
  const zOf = (id: string): number => {
    const done = out.get(id);
    if (done !== undefined) return done;
    const it = byId.get(id);
    if (!it || visiting.has(id)) return 0;
    visiting.add(id);
    const r = it.rel;
    const parent = r.t === "on" || r.t === "in" ? r.target : r.t === "mounted" ? r.stand : r.t === "held" ? r.clamp : r.t === "slot" ? r.rack : null;
    let z = 0;
    if (r.t === "lying") z = own.get(id) ?? FRONT;
    else if (parent && byId.has(parent)) z = zOf(parent) + (own.get(id) ?? 0);
    visiting.delete(id);
    out.set(id, z);
    return z;
  };
  for (const i of items) zOf(i.id);
  return out;
}
