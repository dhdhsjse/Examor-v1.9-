import { describe, expect, it } from "vitest";
import type { Item } from "../core/bench";
import { concentration, liquidAmount, mix, volumeOf, type Content } from "../core/contents";
import { arrhenius } from "../core/kinetics";
import { colorOf, conductivity } from "../core/measure";
import { DROPPERS, pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore } from "../core/store";

// Step 5: the slow reactions go on only while the clock runs, at their law's rate, faster when hot; the devices warm and cool
// what stands on them; the ice bath quenches; the loggers record as it happens.

const sol = (id: string, C: number, mL: number): Content => pourFromRecipe(RECIPES[id] ?? DROPPERS[id], mL, C);
const rgb = (c: string) => c.match(/\d+/g)!.map(Number);
/** a store with these items, the clock at ×100 */
const run = (items: Item[], cables: unknown[] = []) => {
  const s = createLabStore();
  s.actions.load({ items, cables });
  s.actions.setTimeScale(100);
  return s;
};
const content = (s: ReturnType<typeof run>, id: string) => s.getSnapshot().bench.items.find((i) => i.id === id)!.content!;
/** `seconds` of simulated time, playing */
const play = (s: ReturnType<typeof run>, seconds: number) => {
  s.actions.play();
  for (let left = seconds; left > 1e-9; left -= 40) s.actions.advanceReal(Math.min(40, left) / 100);
  s.actions.pause();
};
/** 1 mL of R-Cl in 25 mL of water and 25 mL of propanone */
const rclMix = (withAcetone = true): Content =>
  mix(
    mix(pourFromRecipe(RECIPES.water, withAcetone ? 25 : 50), withAcetone ? pourFromRecipe(RECIPES.propanone, 25) : undefined),
    pourFromRecipe(RECIPES.rcl, 1),
  );

describe("R-Cl hydrolysis (first order)", () => {
  it("half of it is gone after t½ = ln2/k ≈ 231 s at 25 °C; σ rises; only while the clock runs", () => {
    const s = run([{ id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: rclMix() }]);
    const n0 = liquidAmount(content(s, "k"), "RCl");
    s.actions.advanceReal(10); // paused: nothing happens
    expect(liquidAmount(content(s, "k"), "RCl")).toBe(n0);
    play(s, 231);
    // (its heat, ≈ 11 kJ/mol, warms it a few tenths of a degree: a little faster than at 25 °C)
    const left = liquidAmount(content(s, "k"), "RCl") / n0;
    expect(left).toBeGreaterThan(0.48);
    expect(left).toBeLessThan(0.505);
    expect(content(s, "k").T).toBeGreaterThan(25);
    expect(content(s, "k").reactions).toContain("rcl-hydrolysis");
    expect(conductivity(content(s, "k"))!).toBeGreaterThan(0.1);
  });
  it("without propanone it hardly goes; at 35 °C in a water bath it goes faster", () => {
    const water = run([{ id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: rclMix(false) }]);
    play(water, 231);
    expect(liquidAmount(content(water, "k"), "RCl") / liquidAmount(rclMix(false), "RCl")).toBeGreaterThan(0.95);
    const warm = run([
      { id: "b", kind: "water-bath", rel: { t: "table", x: 0 }, device: { on: true, T: 35 } },
      { id: "k", kind: "beaker-100", rel: { t: "on", target: "b", dx: 0 }, content: { ...rclMix(), T: 35 } },
    ]);
    play(warm, 231);
    expect(liquidAmount(content(warm, "k"), "RCl") / liquidAmount(rclMix(), "RCl")).toBeLessThan(0.4);
  });
});

describe("temperature", () => {
  it("Arrhenius: k grows with T", () => {
    expect(arrhenius(56_000, 25)).toBeCloseTo(1, 9);
    expect(arrhenius(56_000, 35)).toBeGreaterThan(1.9);
    expect(arrhenius(56_000, 0)).toBeLessThan(0.2);
  });
  it("a hot plate warms what stands on it; an ice bath cools it; off the device it drifts back towards 25 °C", () => {
    const s = run([
      { id: "hp", kind: "hot-plate", rel: { t: "table", x: 0 }, device: { on: true, T: 80 } },
      { id: "k", kind: "beaker-250", rel: { t: "on", target: "hp", dx: 0 }, content: pourFromRecipe(RECIPES.water, 100) },
      { id: "ib", kind: "ice-bath", rel: { t: "table", x: 400 } },
      { id: "c", kind: "beaker-100", rel: { t: "on", target: "ib", dx: 0 }, content: pourFromRecipe(RECIPES.water, 50) },
    ]);
    play(s, 300);
    expect(content(s, "k").T).toBeGreaterThan(60);
    expect(content(s, "c").T).toBeLessThan(5);
  });
});

describe("hydrogen peroxide and iodide", () => {
  /** 0.01 mol/L H2O2, 0.1 mol/L I-, in sulfuric acid */
  const start = (): Content => mix(mix(sol("ki", 0.2, 50), sol("h2o2", 0.02, 50)), sol("sulfuric", 0.5, 5));
  it("iodine appears as it goes (yellow-brown); quenched in ice water, a sample hardly goes on", () => {
    const s = run([
      { id: "k", kind: "beaker-250", rel: { t: "table", x: 0 }, content: start() },
      { id: "ib", kind: "ice-bath", rel: { t: "table", x: 400 } },
      {
        id: "q",
        kind: "beaker-250",
        rel: { t: "on", target: "ib", dx: 0 },
        content: { ...mix(mix(sol("ki", 0.2, 5), sol("h2o2", 0.02, 5)), pourFromRecipe(RECIPES.water, 50)), T: 0.5 },
      },
    ]);
    play(s, 120);
    const i2 = concentration(content(s, "k"), "I2");
    expect(i2).toBeGreaterThan(5e-4);
    expect(rgb(colorOf(content(s, "k")))[2]).toBeLessThan(200);
    // the quenched sample: diluted and cold, its iodine grew far less
    const quenched = (content(s, "q").solutes.I2 ?? 0) / volumeOf(content(s, "q"));
    const plain = (content(s, "k").solutes.I2 ?? 0) / volumeOf(content(s, "k"));
    expect(quenched).toBeLessThan(plain / 20);
  });
  it("the iodine clock: with a little thiosulfate and starch, it stays colourless, then turns blue-black at once", () => {
    const c = mix(mix(start(), sol("thiosulfate", 0.01, 2)), sol("starch", 0, 0.5)); // 0.02 mmol S2O3 2-: eats 0.01 mmol I2
    const s = run([{ id: "k", kind: "beaker-250", rel: { t: "table", x: 0 }, content: c }]);
    play(s, 5);
    expect(rgb(colorOf(content(s, "k")))[0]).toBeGreaterThan(180);
    play(s, 120);
    expect(content(s, "k").solutes["S2O3 2-"] ?? 0).toBe(0);
    expect(rgb(colorOf(content(s, "k")))[0]).toBeLessThan(120);
  });
});

describe("oxalic acid and permanganate (autocatalysed)", () => {
  const start = (withMn = false): Content => {
    const c = mix(mix(sol("oxalic", 0.05, 40), sol("sulfuric", 0.5, 10)), sol("kmno4", 0.02, 5));
    if (withMn) c.solutes["Mn2+"] = 0.0005; // a spatula of manganese(II) sulfate
    return c;
  };
  it("slow at first, then fast; with Mn2+ from the start it is fast at once (the catalyst)", () => {
    const plain = run([{ id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: start() }]);
    const cat = run([{ id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: start(true) }]);
    const n0 = start().solutes["MnO4-"]!;
    play(plain, 30);
    play(cat, 30);
    const left = (s: ReturnType<typeof run>) => (content(s, "k").solutes["MnO4-"] ?? 0) / n0;
    expect(left(plain)).toBeGreaterThan(0.8);
    expect(left(cat)).toBeLessThan(left(plain) - 0.3);
    play(plain, 600);
    expect(left(plain)).toBeLessThan(0.05); // it took off by itself
    expect(content(plain, "k").reactions).toContain("mno4-oxalic");
  });
});

describe("recording over time", () => {
  it("a conductivity probe in the R-Cl mixture records σ rising, each reading at its own time", () => {
    const s = run(
      [
        { id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: rclMix() },
        { id: "p", kind: "cond-probe", rel: { t: "in", target: "k" } },
        { id: "lg", kind: "logger", rel: { t: "table", x: 300 }, logger: { interval: 30, channels: {} } },
      ],
      [{ probe: "p", logger: "lg", port: 1 }],
    );
    play(s, 300);
    const rows = s.getSnapshot().bench.items.find((i) => i.id === "lg")!.logger!.channels[1]!.rows;
    expect(rows.map((r) => r.x)).toEqual([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300]);
    for (let k = 1; k < rows.length; k++) expect(rows[k].y).toBeGreaterThan(rows[k - 1].y);
    // first order: the steps get smaller
    expect(rows[2].y - rows[1].y).toBeLessThan(rows[1].y - rows[0].y);
  });
});
