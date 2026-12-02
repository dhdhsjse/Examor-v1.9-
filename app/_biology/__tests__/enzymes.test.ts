import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { enzymeActivity } from "../lessons/enzymes";
import { fructoseAtoms, glucoseAtoms } from "../lessons/enzymes/sugars";
import { PHASES, span } from "../lessons/enzymes/timing";

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("the enzymes lesson", () => {
  it("phases follow one another, steps fill their phase, each phase happens at a level", () => {
    for (let i = 1; i < PHASES.length; i++) expect(PHASES[i].start).toBe(PHASES[i - 1].end);
    for (const p of PHASES) {
      if (p.steps) {
        expect(p.steps[0].start).toBe(p.start);
        expect(p.steps[p.steps.length - 1].end).toBe(p.end);
      }
      expect(enzymeActivity.levels[enzymeActivity.phaseLevel![p.id]], p.id).toBeDefined();
    }
    expect(span("fit").start).toBe(span("site").start);
  });

  it("every name drawn is an element; every deeper level exists", () => {
    const dir = path.join(__dirname, "../lessons/enzymes");
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".tsx") && f !== "minis.tsx")) {
      const src = fs.readFileSync(path.join(dir, f), "utf8");
      for (const [, id] of src.matchAll(/\bid="([a-zA-Z0-9]+)"/g)) expect(enzymeActivity.elements[id], `${f}: ${id}`).toBeDefined();
    }
    for (const e of Object.values(enzymeActivity.elements)) if (typeof e.deeper === "string") expect(enzymeActivity.levels[e.deeper], e.id).toBeDefined();
  });

  it("glucose and fructose: six carbons each; the bonds the length of real ones", () => {
    for (const m of [glucoseAtoms(), fructoseAtoms()]) {
      expect(m.atoms.filter((a) => a.el === "C")).toHaveLength(6);
      expect(m.atoms.filter((a) => a.el === "O")).toHaveLength(6);
      for (const [i, j] of m.bonds) {
        const d = dist(m.atoms[i].p, m.atoms[j].p);
        expect(d, `${i}-${j}`).toBeGreaterThan(0.7);
        expect(d, `${i}-${j}`).toBeLessThan(1.6);
      }
    }
  });

  it("lock and key: fructose's OH groups are not where glucose's are held", () => {
    const g = glucoseAtoms().atoms.filter((a) => a.role === "bind");
    expect(g).toHaveLength(4);
    const fo = fructoseAtoms().atoms.filter((a) => a.el === "O");
    // at most one of the four places has a fructose oxygen near it: no complex
    const matched = g.filter((b) => fo.some((o) => dist(o.p, b.p) < 0.8));
    expect(matched.length).toBeLessThanOrEqual(1);
  });
});

describe("the oxygen-probe experiment", async () => {
  const X = await import("../lessons/enzymes/exao");

  it("glucose with the enzyme: the O₂ is used up; without enzyme, or with fructose: it stays", () => {
    const run = X.simulate(X.STANDARD);
    expect(run[0]).toBe(8);
    expect(run[X.INJECT_AT[0] - 1]).toBeCloseTo(8, 5);
    expect(run[X.RUN_LEN]).toBeLessThan(1);
    for (const c of [X.CONTROL, X.EXPERIMENTS.fructose]) expect(X.simulate(c)[X.RUN_LEN]).toBeCloseTo(8, 5);
  });

  it("two small doses: down, stops (glucose used up), down again: the enzyme is not used up", () => {
    const r = X.simulate(X.EXPERIMENTS.again);
    expect(r[30] - r[120]).toBeGreaterThan(2);
    expect(Math.abs(r[120] - r[129])).toBeLessThan(0.15);
    expect(r[129] - r[230]).toBeGreaterThan(2);
  });

  it("speed against glucose: faster with more, up to a limit (saturation)", () => {
    const v = X.SERIES.map((c) => X.initialSpeed(c));
    for (let i = 1; i < v.length; i++) expect(v[i]).toBeGreaterThan(v[i - 1]);
    expect(v[v.length - 1] / v[v.length - 2]).toBeLessThan(1.15);
    expect(v[0]).toBeLessThan(v[v.length - 1] / 3);
  });

  it("best at pH 7 and near 35 °C; nothing at pH 4 nor at 60 °C", () => {
    const at = (pH: number, temp: number) => X.initialSpeed({ ...X.STANDARD, pH, temp });
    expect(at(7, 35)).toBeGreaterThan(at(6, 35));
    expect(at(7, 35)).toBeGreaterThan(at(8, 35));
    expect(at(4, 35)).toBeLessThan(0.1);
    expect(at(7, 60)).toBeLessThan(0.1);
    expect(at(7, 10)).toBeLessThan(at(7, 35) / 3);
    const temps = Array.from({ length: 70 }, (_, i) => i);
    const best = temps.reduce((a, b) => (X.tempFactor(b) > X.tempFactor(a) ? b : a));
    expect(best).toBeGreaterThanOrEqual(33);
    expect(best).toBeLessThanOrEqual(38);
  });
});

describe("pH and temperature at the active site", async () => {
  const T = await import("../lessons/enzymes/timing");
  const X = await import("../lessons/enzymes/exao");

  it("glucose held at pH 7 only; back at pH 7, held again (reversible)", () => {
    const ph = T.span("phsite");
    const at = (u: number) => T.siteCondition(ph.start + u)!;
    expect(at(2)).toMatchObject({ pH: 7, held: true });
    expect(at(7)).toMatchObject({ pH: 3, held: false });
    expect(at(12)).toMatchObject({ pH: 10, held: false });
    expect(at(17)).toMatchObject({ pH: 7, held: true });
  });

  it("cold: slow but held; hot: the site broken, and it stays broken once cooled (irreversible)", () => {
    const ts = T.span("tsite");
    const at = (u: number) => T.siteCondition(ts.start + u)!;
    expect(at(3)).toMatchObject({ temp: 10, held: true });
    expect(at(3).slow).toBeGreaterThan(1);
    expect(at(12)).toMatchObject({ temp: 60, held: false });
    expect(at(12).broken).toBeGreaterThan(0.9);
    expect(at(18)).toMatchObject({ temp: 35, held: false, broken: 1 });
    expect(T.siteCondition(T.span("enzyme").start + 2)).toBeNull();
  });

  it("the pH and temperature series: highest at pH 7 and at 35 °C", () => {
    const best = (list: typeof X.PH_SERIES) => list.reduce((a, b) => (X.initialSpeed(b) > X.initialSpeed(a) ? b : a));
    expect(best(X.PH_SERIES).pH).toBe(7);
    expect(best(X.T_SERIES).temp).toBe(35);
    expect(X.initialSpeed(X.T_SERIES[X.T_SERIES.length - 1])).toBeLessThan(0.1);
  });

  it("the bench shows, between its steps, the last run finished", () => {
    expect(T.runAt(T.span("enzyme").start + 1, 240)).toEqual({ step: "fructose", runT: 240 });
    expect(T.runAt(T.span("phsite").start + 1, 240)).toEqual({ step: "phcurve", runT: 240 });
  });
});
