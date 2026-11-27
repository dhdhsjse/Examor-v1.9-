import { describe, expect, it } from "vitest";
import type { Item } from "../core/bench";
import { mix, volumeOf, type Content } from "../core/contents";
import { boilingPoint } from "../core/evaporation";
import { layersOf } from "../core/layers";
import { settle } from "../core/reactions";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore } from "../core/store";

// 2AS organic chemistry: an alcohol → a haloalkane (concentrated hydrochloric acid), an alcohol's dehydration (concentrated
// sulfuric acid, hot: ethene, which takes bromine water's colour), an alkene's hydration (cyclohexene → cyclohexanol, then
// oxidised to cyclohexanone).

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
const pourIn = (...parts: Content[]) => parts.slice(1).reduce((a, b) => settle(mix(a, b), [a, b]), settle(mix(undefined, parts[0])));
const run = (items: Item[]) => {
  const s = createLabStore();
  s.actions.load({ items });
  s.actions.setTimeScale(100);
  return s;
};
type Store = ReturnType<typeof run>;
const item = (s: Store, id: string) => s.getSnapshot().bench.items.find((i) => i.id === id)!;
const play = (s: Store, seconds: number) => {
  s.actions.play();
  for (let left = seconds; left > 1e-9; left -= 40) s.actions.advanceReal(Math.min(40, left) / 100);
  s.actions.pause();
};

describe("2AS organic chemistry", () => {
  it("2-methylpropan-2-ol in concentrated HCl: 2-chloro-2-methylpropane forms in minutes, as a layer on top", () => {
    const s = run([{ id: "f", kind: "beaker-100", rel: { t: "table", x: 0 }, content: pourIn(r("tert-butanol", 10), r("hcl-commercial", 30)) }]);
    play(s, 1200);
    const c = item(s, "f").content!;
    expect(c.liquids.RCl ?? 0).toBeGreaterThan(5);
    const L = layersOf(c)!;
    expect(L.organic).toBe("top");
    // in dilute acid: next to nothing
    const d = run([{ id: "f", kind: "beaker-100", rel: { t: "table", x: 0 }, content: pourIn(r("tert-butanol", 10), r("hcl", 30, 0.1)) }]);
    play(d, 1200);
    expect(item(d, "f").content!.liquids.RCl ?? 0).toBeLessThan(0.05);
  });

  it("ethanol in concentrated sulfuric acid is held (it does not boil off); heated, ethene takes the bromine water's colour", () => {
    const acid = pourIn(r("ethanol", 5), r("sulfuric-commercial", 15));
    // (it boils far above ethanol's 78 °C)
    expect(boilingPoint(acid)!).toBeGreaterThan(110);
    const items: Item[] = [
      { id: "m", kind: "heating-mantle", rel: { t: "table", x: 0 }, device: { on: true, T: 300 } },
      { id: "f", kind: "round-250", rel: { t: "on", target: "m", dx: 0 }, content: acid },
      { id: "st", kind: "stopper-1", rel: { t: "in", target: "f" }, tubes: ["w"] },
      { id: "w", kind: "beaker-100", rel: { t: "table", x: 250 }, content: r("bromine-water", 50) },
    ];
    const s = run(items);
    const br0 = item(s, "w").content!.solutes.Br2!;
    play(s, 2400);
    expect(item(s, "f").content!.T).toBeGreaterThan(150);
    expect(item(s, "w").content!.solutes.Br2 ?? 0).toBeLessThan(br0 * 0.5);
    expect(item(s, "w").content!.solutes.C2H4Br2).toBeGreaterThan(0);
  });

  it("without the acid, heated ethanol boils off: no ethene", () => {
    const s = run([
      { id: "m", kind: "heating-mantle", rel: { t: "table", x: 0 }, device: { on: true, T: 300 } },
      { id: "f", kind: "round-250", rel: { t: "on", target: "m", dx: 0 }, content: pourIn(r("ethanol", 5), r("water", 5)) },
      { id: "st", kind: "stopper-1", rel: { t: "in", target: "f" }, tubes: ["w"] },
      { id: "w", kind: "beaker-100", rel: { t: "table", x: 250 }, content: r("bromine-water", 50) },
    ]);
    const br0 = item(s, "w").content!.solutes.Br2!;
    play(s, 600);
    expect(item(s, "w").content!.solutes.Br2).toBeCloseTo(br0, 9);
  });

  it("cyclohexene in warm sulfuric acid: cyclohexanol forms; dichromate oxidises it to cyclohexanone (DNPH: positive)", () => {
    const s = run([
      { id: "m", kind: "heating-mantle", rel: { t: "table", x: 0 }, device: { on: true, T: 95 } },
      { id: "f", kind: "round-250", rel: { t: "on", target: "m", dx: 0 }, content: pourIn(r("cyclohexene", 5), r("sulfuric", 20, 3)) },
      { id: "c", kind: "condenser", rel: { t: "in", target: "f" } },
    ]);
    play(s, 3600);
    const c = item(s, "f").content!;
    expect(c.liquids.C6H11OH ?? 0).toBeGreaterThan(1);
    expect(c.liquids.C6H10 ?? 0).toBeLessThan(4);
    const ox = run([
      {
        id: "t",
        kind: "beaker-100",
        rel: { t: "table", x: 0 },
        content: pourIn({ liquids: { C6H11OH: 0.5 }, solutes: {}, T: 25 }, r("dichromate", 20), r("sulfuric", 5, 1)),
      },
    ]);
    play(ox, 900);
    const o = item(ox, "t").content!;
    expect(o.liquids.C6H10O ?? 0).toBeGreaterThan(0.05);
    const dnph = pourIn(o, r("dnph", 5));
    expect(dnph.solids?.hydrazone ?? 0).toBeGreaterThan(0);
    expect(volumeOf(o)).toBeGreaterThan(20);
  });
});
