import { describe, expect, it } from "vitest";
import type { Item } from "../core/bench";
import { solve, type Wire } from "../core/circuit";
import { volumeOf, type Content } from "../core/contents";
import { pour } from "../core/pour";
import { spotsOf } from "../core/migration";
import { createLabStore } from "../core/store";

// 2AS: ion migration on wet filter paper — a drop of copper(II) sulfate and potassium permanganate in the middle, a DC
// voltage across: the blue spot moves towards the − clip, the purple one towards the + clip.

const drop: Content = { liquids: { H2O: 0.05 }, solutes: { "Cu2+": 2.5e-5, "SO4 2-": 2.5e-5, "K+": 2.5e-6, "MnO4-": 2.5e-6 }, T: 25 };
const rig = (kind = "dc-supply"): { items: Item[]; wires: Wire[] } => ({
  items: [
    { id: "p", kind: "migration-strip", rel: { t: "table", x: 0 }, content: drop },
    { id: "s", kind, rel: { t: "table", x: 300 }, device: { on: true, V: 12 } },
  ],
  // + to clip a, − to clip b
  wires: [
    { a: { id: "s", term: "+" }, b: { id: "p", term: "a" } },
    { a: { id: "s", term: "-" }, b: { id: "p", term: "b" } },
  ],
});

describe("ion migration", () => {
  it("wired to the DC supply: the voltage is across the strip; with AC, the ions only go to and fro", () => {
    const r = rig();
    expect(solve(r.items, r.wires).plates.p).toBeCloseTo(12, 1);
    const ac = rig("ac-generator");
    expect(solve(ac.items, ac.wires).plates.p ?? 0).toBe(0);
  });

  it("the blue copper(II) moves towards the − clip, the purple permanganate towards the + clip; ≈ 15 mm in 15 min at 12 V", () => {
    const s = createLabStore();
    const r = rig();
    s.actions.load({ items: r.items, wires: r.wires });
    s.actions.setTimeScale(100);
    s.actions.play();
    for (let k = 0; k < 23; k++) s.actions.advanceReal(0.4);
    s.actions.pause();
    const strip = s.getSnapshot().bench.items.find((i) => i.id === "p")!;
    expect(strip.migration).toBeGreaterThan(10000);
    const spots = spotsOf(strip.content, strip.migration);
    const cu = spots.find((x) => x.id === "Cu2+")!;
    const mn = spots.find((x) => x.id === "MnO4-")!;
    // (clip b is the − one: towards +x)
    expect(cu.x).toBeGreaterThan(12);
    expect(cu.x).toBeLessThan(20);
    expect(mn.x).toBeLessThan(-12);
    // colourless ions are not seen
    expect(spots.map((x) => x.id).sort()).toEqual(["Cu2+", "MnO4-"]);
  });

  it("a coloured species with no charge (diiodine) stays where it was put; the strip holds only a drop", () => {
    expect(spotsOf({ liquids: { H2O: 0.05 }, solutes: { I2: 1e-6 }, T: 25 }, 20000)[0].x).toBe(0);
    const w = pour(
      {
        items: [
          { id: "p", kind: "migration-strip", rel: { t: "table", x: 0 } },
          { id: "b", kind: "cuso4", rel: { t: "table", x: 200 } },
        ],
        spills: [],
      },
      "b",
      "p",
      2,
      true,
    );
    expect(volumeOf(w.items.find((i) => i.id === "p")!.content)).toBeLessThan(0.2);
    expect(w.events.some((e) => e.type === "overflow")).toBe(true);
  });
});
