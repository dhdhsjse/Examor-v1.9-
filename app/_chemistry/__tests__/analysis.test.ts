import { describe, expect, it } from "vitest";
import { check, expectedOf, tablesOf } from "../core/analysis";
import type { Item } from "../core/bench";
import { mix, take, type Content } from "../core/contents";
import { compile, derivative, halfTime, parallelTangents, tangentAt, twoLines, type Pt } from "../core/graphTools";
import { phOf } from "../core/measure";
import { settle } from "../core/reactions";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore, readBench } from "../core/store";

// Step 8: the progress tables (initial state = what was put in), the checks of "My calculations", the graph tools.

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
const pourIn = (...parts: Content[]) => parts.slice(1).reduce((a, b) => settle(mix(a, b), [a, b]), settle(parts[0]));

describe("progress tables", () => {
  it("hydrochloric acid and sodium hydroxide: n₀ from what was poured, x_f, x_max, the limiting reactant, τ = 1", () => {
    const [p] = tablesOf(pourIn(r("hcl", 10, 0.1), r("naoh", 5, 0.1)));
    expect(p.id).toBe("h3o-ho");
    const col = (id: string) => p.columns.find((c) => c.id === id)!;
    expect(col("H3O+").n0).toBeCloseTo(0.001, 9);
    expect(col("HO-").n0).toBeCloseTo(0.0005, 9);
    expect(col("H2O").solvent).toBe(true);
    expect(p.xf).toBeCloseTo(0.0005, 7);
    expect(p.xmax).toBeCloseTo(0.0005, 9);
    expect(p.limiting).toBe("HO-");
    expect(p.tau).toBeCloseTo(1, 4);
  });
  it("ethanoic acid alone in water: τ is small, Qr = Ka", () => {
    const c = settle(r("ethanoic", 50, 0.1));
    const [p] = tablesOf(c);
    expect(p.id).toBe("acid-water");
    expect(p.tau!).toBeCloseTo(10 ** -phOf(c)! / 0.1, 3);
    expect(p.tau!).toBeLessThan(0.02);
    expect(p.Qr! / p.K!).toBeCloseTo(1, 2);
  });
  it("a precipitate: silver chloride, limited by the silver ions", () => {
    const [p] = tablesOf(pourIn(r("nacl", 10, 0.1), r("silver-nitrate", 5)));
    expect(p.id).toBe("ppt-agcl");
    expect(p.xf).toBeCloseTo(0.0005, 7);
    expect(p.limiting).toBe("Ag+");
  });
  it("magnesium in acid: its own column (as a solid), the dihydrogen marked as a gas", () => {
    const s = createLabStore();
    s.actions.load({
      items: [{ id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: { ...r("hcl", 50, 0.5), solids: { magnesium: 0.05 } } }],
    });
    s.actions.setTimeScale(100);
    s.actions.play();
    for (let k = 0; k < 25; k++) s.actions.advanceReal(0.4);
    const c = s.getSnapshot().bench.items[0].content!;
    const [p] = tablesOf(c);
    expect(p.id).toBe("mg-acid");
    expect(p.limiting).toBe("magnesium");
    expect(p.columns.find((x) => x.id === "H2")!.gas).toBe(true);
    expect(p.xf).toBeCloseTo(0.05 / 24.31, 6);
    expect(c.half?.["mg-acid"]).toBeGreaterThan(0);
  });
  it("what was put in follows the liquid: a part poured out takes its share", () => {
    const c = pourIn(r("hcl", 10, 0.1), r("naoh", 10, 0.1));
    const { part, rest } = take(c, 5);
    expect(part.added!["H3O+"]).toBeCloseTo(0.00025, 9);
    expect(rest.added!["H3O+"]).toBeCloseTo(0.00075, 9);
  });
});

describe("my calculations", () => {
  /** a titration: the burette of sodium hydroxide over the flask of hydrochloric acid (an unknown bottle) */
  const bench = (): Item[] => [
    { id: "st", kind: "stand", rel: { t: "table", x: 0 } },
    { id: "cl", kind: "clamp", rel: { t: "mounted", stand: "st", h: 330 } },
    { id: "bu", kind: "burette-25", rel: { t: "held", clamp: "cl", dy: -300 }, content: r("naoh", 25, 0.1) },
    { id: "f", kind: "erlenmeyer-250", rel: { t: "on", target: "st", dx: 125 }, content: pourIn(r("hcl", 20, 0.08), r("naoh", 5, 0.1)) },
    { id: "u", kind: "hcl", rel: { t: "table", x: 500 }, bottle: { C: 0.08, unknown: true } },
  ];
  it("each answer is checked against the table (±2 %), the unknown bottle, the burette", () => {
    const items = bench();
    expect(expectedOf(items, "f", "xmax")).toBeCloseTo(0.0005, 9);
    expect(expectedOf(items, "f", "limiting")).toBe("HO-");
    expect(expectedOf(items, "f", "n0", "H3O+")).toBeCloseTo(0.0016, 9);
    expect(expectedOf(items, "f", "C")).toBe(0.08);
    expect(expectedOf(items, "f", "VE")).toBeCloseTo(16, 6);
    expect(check({ q: "VE", v: "16.2" }, 16)).toBe(true);
    expect(check({ q: "VE", v: "16,5" }, 16)).toBe(false);
    expect(check({ q: "limiting", v: "HO-" }, "HO-")).toBe(true);
    expect(check({ q: "VE", v: "" }, 16)).toBeNull();
    expect(expectedOf([{ id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: settle(r("ethanoic", 50, 0.1)) }], "b", "pKa")).toBe(4.76);
  });
  it("the answers are kept with the bench", () => {
    const s = createLabStore();
    s.actions.load({ items: bench() });
    s.actions.setAnswers("f", [
      { q: "VE", v: "16" },
      { q: "n0", sp: "H3O+", v: "1.6e-3" },
    ]);
    const back = readBench(JSON.parse(JSON.stringify(s.getSnapshot().bench)));
    expect(back.items.find((i) => i.id === "f")!.answers).toEqual([
      { q: "VE", v: "16" },
      { q: "n0", sp: "H3O+", v: "1.6e-3" },
    ]);
  });
});

describe("graph tools", () => {
  const line = (a: number, b: number, xs: number[]) => xs.map((x) => ({ x, y: a * x + b }));
  it("the tangent's slope; the derivative", () => {
    const rows = [0, 1, 2, 3, 4, 5].map((x) => ({ x, y: x * x }));
    expect(tangentAt(rows, 3)!.a).toBeCloseTo(6, 0);
    expect(derivative(line(2, 1, [0, 1, 2, 3])).every((p) => Math.abs(p.y - 2) < 1e-12)).toBe(true);
  });
  it("two straight lines (a conductimetric titration) meet at the equivalence", () => {
    const xs = Array.from({ length: 21 }, (_, k) => k);
    const rows: Pt[] = xs.map((x) => ({ x, y: x <= 12 ? 10 - 0.4 * x : 5.2 + 0.6 * (x - 12) }));
    expect(twoLines(rows)!.x).toBeCloseTo(12, 6);
  });
  it("the parallel tangents find the equivalence of a pH-metric titration (simulated here)", () => {
    const rows: Pt[] = [];
    for (let v = 0; v <= 30; v += 0.5) rows.push({ x: v, y: phOf(pourIn(r("ethanoic", 20, 0.1), ...(v ? [r("naoh", v, 0.1)] : [])))! });
    const pt = parallelTangents(rows)!;
    expect(pt.x).toBeGreaterThan(19.3);
    expect(pt.x).toBeLessThan(20.7);
    const d = derivative(rows);
    const top = d.reduce((a, p) => (p.y > a.y ? p : a));
    expect(top.x).toBeCloseTo(20, 0);
  });
  it("t½ of a first-order growth", () => {
    const k = Math.LN2 / 231;
    const rows = Array.from({ length: 121 }, (_, i) => ({ x: i * 20, y: 1 - Math.exp(-k * i * 20) }));
    expect(halfTime(rows)!.x).toBeCloseTo(231, -1);
  });
  it("a formula of x and y, read safely", () => {
    expect(compile("2*x + y")!(3, 1)).toBe(7);
    expect(compile("y / (7.63e-3 + 4.09e-3) * 0.05")!(0, 1)).toBeCloseTo(4.266, 3);
    expect(compile("sqrt(y) - log(100) + ln(exp(2)) + 2^3 - -1")!(0, 9)).toBe(3 - 2 + 2 + 8 + 1);
    expect(compile("2 × x ÷ 4")!(4, 0)).toBe(2);
    expect(compile("2 *")).toBeNull();
    expect(compile("x)")).toBeNull();
    expect(compile("alert(1)")).toBeNull();
  });
});
