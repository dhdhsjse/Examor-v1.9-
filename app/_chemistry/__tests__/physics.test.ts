import { describe, expect, it } from "vitest";
import { allReady, equipmentOf } from "../catalog/ready";
import { layout, type Item } from "../core/bench";
import { clashes, settleDrops, worldOf } from "../core/collide";
import { depthOf, FRONT } from "../core/depth";
import { createLabStore } from "../core/store";
import { specOf } from "../catalog/glass";
import { volumeOf } from "../core/contents";
import { readSensor } from "../core/instruments";
import type { Body } from "../core/bodies";
import { drape, insideAny, PLUGGED, type P } from "../core/rope";
import { CABLE_R, cablesOf, WIRE_R, wiresOf } from "../view3d/leads";

// The physics of the bench: pieces never cross each other. Every ready bench is clash-free, and whatever is let go lands
// where it crosses nothing (or goes back).

const named = (items: Item[], ids: [string, string][]) =>
  ids.map(([a, b]) => `${items.find((i) => i.id === a)?.kind}(${a}) × ${items.find((i) => i.id === b)?.kind}(${b})`);

describe("ready benches", () => {
  for (const r of allReady()) {
    it(`${r.id}: nothing crosses anything, assembled and as equipment`, () => {
      expect(named(r.items, clashes(r.items))).toEqual([]);
      const eq = equipmentOf(r).items;
      expect(named(eq, clashes(eq))).toEqual([]);
    });
  }
});

describe("ready benches: what is measured", () => {
  for (const r of allReady()) {
    const dipped = r.items.filter((i) => {
      if (!specOf(i.kind).sensor || specOf(i.kind).family === "distill" || i.rel.t !== "in") return false;
      const target = (i.rel as { target: string }).target;
      return volumeOf(r.items.find((c) => c.id === target)?.content) > 0;
    });
    if (!dipped.length) continue;
    it(`${r.id}: every probe dipped in a liquid reads a value (over a stir bar or not)`, () => {
      for (const p of dipped) expect(readSensor(r.items, p.id), p.kind).not.toBeNull();
    });
  }
});

const titration = (): Item[] => [
  { id: "i1", kind: "stand", rel: { t: "table", x: 0 } },
  { id: "i2", kind: "clamp", rel: { t: "mounted", stand: "i1", h: 330 } },
  { id: "i3", kind: "burette-25", rel: { t: "held", clamp: "i2", dy: -300 } },
];

describe("letting go", () => {
  it("a beaker let go where the burette's tip would go through its wall moves to where it does not", () => {
    const items: Item[] = [...titration(), { id: "i4", kind: "beaker-250", rel: { t: "table", x: 400 } }];
    // the burette's tip is 30 mm over the table: a 95 mm beaker under it, its wall at the tip
    const low: Item[] = items.map((i) => (i.id === "i2" ? { ...i, rel: { t: "mounted", stand: "i1", h: 330 } } : i));
    const tip = layout(low).get("i3")!;
    expect(tip.b).toBeLessThan(95);
    const r = settleDrops(low, [{ id: "i4", x: tip.x + 34, b: 0 }]);
    expect(clashes(r.items)).toEqual([]);
    const p = layout(r.items).get("i4")!;
    // either the tip is inside its mouth, or it stands clear of it
    const inside = Math.abs(p.x - tip.x) + 2.5 <= 33.5;
    const clear = Math.abs(p.x - tip.x) >= 35 + 2;
    expect(inside || clear).toBe(true);
  });

  it("a burette let go in a clamp so low its tip would go through a flask's bottom is held higher", () => {
    const items: Item[] = [
      { id: "i1", kind: "stand", rel: { t: "table", x: 0 } },
      { id: "i2", kind: "clamp", rel: { t: "mounted", stand: "i1", h: 330 } },
      { id: "i4", kind: "erlenmeyer-250", rel: { t: "on", target: "i1", dx: 125 } },
      { id: "i3", kind: "burette-25", rel: { t: "table", x: 500 } },
    ];
    const jaw = layout(items).get("i2")!;
    // let go with its bottom at 5 mm over the base: through the flask's floor
    const r = settleDrops(items, [{ id: "i3", x: jaw.x + 125, b: 20 }]);
    expect(clashes(r.items)).toEqual([]);
    const it = r.items.find((i) => i.id === "i3")!;
    expect(it.rel.t).toBe("held");
    expect(layout(r.items).get("i3")!.b).toBeGreaterThan(14 + 2 - 1);
  });

  it("a clamp slid onto another one on the same rod stops next to it", () => {
    const items: Item[] = [
      { id: "i1", kind: "stand", rel: { t: "table", x: 0 } },
      { id: "i2", kind: "clamp", rel: { t: "mounted", stand: "i1", h: 300 } },
      { id: "i3", kind: "clamp", rel: { t: "mounted", stand: "i1", h: 450 } },
    ];
    const r = settleDrops(items, [{ id: "i3", x: 0, b: 305, slideOn: "i1" }]);
    expect(clashes(r.items)).toEqual([]);
    const h = (r.items.find((i) => i.id === "i3")!.rel as { h: number }).h;
    expect(Math.abs(h - 300)).toBeGreaterThanOrEqual(22 - 1);
  });

  it("a tall bottle cannot stand under a clamp's arm: it goes aside", () => {
    const items: Item[] = [
      { id: "i1", kind: "stand", rel: { t: "table", x: 0 } },
      { id: "i2", kind: "clamp", rel: { t: "mounted", stand: "i1", h: 120 } },
      { id: "i3", kind: "hcl", rel: { t: "table", x: 600 } },
    ];
    const r = settleDrops(items, [{ id: "i3", x: 300, b: 0 }]);
    expect(clashes(r.items)).toEqual([]);
  });

  it("probes sharing a beaker on a stirrer are spread round it, off each other, over the stir bar", () => {
    const items: Item[] = [
      { id: "i1", kind: "stirrer", rel: { t: "table", x: 0 }, device: { on: true } },
      { id: "i2", kind: "beaker-250", rel: { t: "on", target: "i1", dx: 0 } },
      { id: "i3", kind: "ph-probe", rel: { t: "in", target: "i2", dx: 0 } },
      { id: "i4", kind: "cond-probe", rel: { t: "in", target: "i2", dx: 0 } },
      { id: "i5", kind: "thermometer", rel: { t: "table", x: 400 } },
    ];
    // the third one let go in the middle: no room there, it goes in where there is
    const settled = settleDrops(items, [{ id: "i5", x: 0, b: 120 }]).items;
    expect(settled.find((i) => i.id === "i5")!.rel.t).toBe("in");
    expect(clashes(settled)).toEqual([]);
    const z = depthOf(settled);
    const w = worldOf(settled);
    const at = (id: string) => ({ x: w.poses.get(id)!.x, z: z.get(id)! });
    // each stands over the stir bar (7 mm high on the floor), not on it
    const floor = w.poses.get("i2")!.b + 1.5;
    for (const id of ["i3", "i4", "i5"]) expect(w.poses.get(id)!.b).toBeGreaterThan(floor + 7);
    expect(Math.hypot(at("i3").x - at("i4").x, at("i3").z - at("i4").z)).toBeGreaterThan(7 + 8);
  });

  it("things lying on the table lie in lanes in front of the row, never through each other", () => {
    const items: Item[] = [
      { id: "i1", kind: "pipette-10", rel: { t: "lying", x: 0 } },
      { id: "i2", kind: "pipette-20", rel: { t: "lying", x: 50 } },
      { id: "i3", kind: "glass-rod", rel: { t: "lying", x: 600 } },
    ];
    const z = depthOf(items);
    expect(z.get("i1")).toBeGreaterThan(FRONT);
    expect(z.get("i2")).not.toBe(z.get("i1"));
    expect(z.get("i3")).toBe(z.get("i1"));
    expect(clashes(items)).toEqual([]);
  });

  it("a test-tube holder put down rests flat, its handle in its own lane: nothing lying next to it crosses it", () => {
    const items: Item[] = [
      { id: "i1", kind: "tongs", rel: { t: "lying", x: 0 } },
      { id: "i2", kind: "pipette-10", rel: { t: "lying", x: 10 } },
      { id: "i3", kind: "glass-rod", rel: { t: "lying", x: -20 } },
    ];
    expect(clashes(items)).toEqual([]);
    const z = depthOf(items);
    expect(new Set([z.get("i1"), z.get("i2"), z.get("i3")]).size).toBe(3);
  });

  it("the store: something let go where there is no room goes back", () => {
    const s = createLabStore();
    s.actions.addItem("stand", 0, 0);
    s.actions.addItem("burette-25", 600, 0);
    const before = s.getSnapshot().bench.items;
    expect(clashes(before)).toEqual([]);
    // every drop leaves a bench where nothing crosses
    for (const x of [-60, 0, 60, 125, 200]) {
      s.actions.drop([{ id: before[2].id, x, b: 40 }]);
      expect(clashes(s.getSnapshot().bench.items)).toEqual([]);
    }
  });
});

describe("wires and cables", () => {
  const off = (a: P, b: P, p: P) => Math.min(Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]), Math.hypot(p[0] - b[0], p[1] - b[1], p[2] - b[2]));
  /** the points along a laid lead that cross a body (its links too, not only its nodes), away from where it is plugged in */
  const crossing = (pts: P[], bodies: Body[], r: number) => {
    const out: P[] = [];
    const [a, b] = [pts[0], pts[pts.length - 1]];
    for (let k = 1; k < pts.length; k++)
      for (let u = 0; u < 1; u += 0.25) {
        const p: P = [0, 1, 2].map((c) => pts[k - 1][c] + (pts[k][c] - pts[k - 1][c]) * u) as P;
        if (off(a, b, p) > PLUGGED + 1 && insideAny(p, bodies, r)) out.push(p.map((v) => Math.round(v)) as P);
      }
    return out;
  };

  it("a lead pulled straight through a beaker is laid round it or over its rim, on the table, its ends where they were", () => {
    const beaker: Body = { t: "cyl", x: 0, z: 0, y0: 0, y1: 90, r: 40, ri: 38.7 };
    const a: P = [-120, 60, 0];
    const b: P = [120, 60, 0];
    const pts = drape([a, [0, 30, 0], b], [beaker], 2.5);
    expect(pts[0]).toEqual(a);
    expect(pts[pts.length - 1]).toEqual(b);
    expect(crossing(pts, [beaker], 2.5)).toEqual([]);
    expect(pts.every((p) => p[1] >= 2.4)).toBe(true);
  });

  for (const r of allReady()) {
    if (!r.wires.length && !r.cables.length) continue;
    it(`${r.id}: no wire or cable goes through a piece`, () => {
      const world = worldOf(r.items);
      const byId = new Map(r.items.map((i) => [i.id, i]));
      const bodies = [...world.bodies.values()].flat();
      for (const w of wiresOf(r, byId, world)) expect(crossing(w.pts, bodies, WIRE_R), `wire ${w.k}`).toEqual([]);
      for (const c of cablesOf(r, byId, world)) expect(crossing(c.pts, bodies, CABLE_R), `cable ${c.key}`).toEqual([]);
    });
  }
});
