import { describe, expect, it } from "vitest";
import { MULTIMETER, ammeterReading, multimeterReading } from "../catalog/instruments";
import { PARTS, defOf } from "../catalog/parts";
import type { Drawing, Part, Wire } from "../core/doc";
import { readDoc } from "../core/library";
import { benchComponents, drawnComponents, sameCircuit } from "../core/netlist";
import { overloads, reader, solve } from "../core/solver";
import { fitLine } from "../ui/DataDrawer";

const part = (id: string, kind: string, props: Part["props"] = {}, state: Part["state"] = {}): Part => ({
  id,
  kind,
  label: id,
  x: 0,
  z: 0,
  rot: 0,
  props,
  state: { ...defOf(kind)?.initial, ...state },
});
let n = 0;
const w = (a: string, b: string): Wire => ({ id: `w${n++}`, a, b, color: "#000" });
const mm = (dial: string) => part("X", "multimeter", { dial });
const dmm = (parts: Part[], wires: Wire[]) => multimeterReading(parts.find((p) => p.id === "X")!, reader(solve(parts, wires), "X"));

describe("3AM: the lab supply", () => {
  it("holds its voltage, and holds its current limit on a short circuit (no damage)", () => {
    const g = part("G", "supply", { volts: 6, ilim: 0.5 });
    const ok = solve([g, part("R", "resistorModule", { ohms: 100 })], [w("G:+", "R:a"), w("R:b", "G:-")]);
    expect(ok.el.get("R")!.i).toBeCloseTo(6 / 100.07, 3);
    expect(ok.limited).toEqual([]);
    const short = solve([g], [w("G:+", "G:-")]);
    expect(-short.el.get("G")!.i).toBeCloseTo(0.5, 6);
    expect(short.limited).toEqual(["G"]);
    expect(short.shortCircuit).toEqual([]);
  });
});

describe("3AM: ohmic conductor and lamp", () => {
  const ratio = (kind: string, props: Part["props"], volts: number) => {
    const s = solve([part("G", "supply", { volts, ilim: 2 }), part("D", kind, props)], [w("G:+", "D:a"), w("D:b", "G:-")]);
    const e = s.el.get("D")!;
    return e.u / e.i;
  };
  it("a resistor: U / I is the same at every voltage (Ohm's law)", () => {
    for (const v of [1, 3, 6, 9]) expect(ratio("resistorModule", { ohms: 47 }, v)).toBeCloseTo(47, 6);
  });
  it("a lamp: U / I grows with the voltage (not ohmic)", () => {
    const low = ratio("lamp", { rating: "6V" }, 0.5);
    const high = ratio("lamp", { rating: "6V" }, 6);
    expect(high).toBeGreaterThan(2.5 * low);
    expect(high).toBeCloseTo(30, 0);
  });
});

describe("3AM: laws of currents and voltages", () => {
  it("lamps in parallel: the battery's current is the sum of the branches", () => {
    const parts = [part("G", "battery"), part("L1", "lamp"), part("L2", "lamp")];
    const s = solve(parts, [w("G:+", "L1:b"), w("G:+", "L2:b"), w("L1:a", "G:-"), w("L2:a", "G:-")]);
    expect(-s.el.get("G")!.i).toBeCloseTo(Math.abs(s.el.get("L1")!.i) + Math.abs(s.el.get("L2")!.i), 6);
  });
  it("in series: the voltages add up to the generator's", () => {
    const parts = [part("G", "supply", { volts: 9, ilim: 2 }), part("L", "lamp", { rating: "6V" }), part("R", "resistorModule", { ohms: 22 })];
    const s = solve(parts, [w("G:+", "L:b"), w("L:a", "R:a"), w("R:b", "G:-")]);
    expect(Math.abs(s.el.get("L")!.u) + Math.abs(s.el.get("R")!.u)).toBeCloseTo(9, 1);
  });
});

describe("3AM: the multimeter", () => {
  const lampLoop = (dial: string) => {
    const parts = [part("G", "battery"), part("L", "lamp", { rating: "12V" }), mm(dial)];
    // ammeter in series: G+ → mA, COM → lamp → G−
    return { parts, wires: [w("G:+", "X:mA"), w("X:COM", "L:b"), w("L:a", "G:-")] };
  };
  it("V⎓ 20 V across the battery reads its emf", () => {
    const r = dmm([part("G", "battery"), mm("V20")], [w("G:+", "X:V"), w("G:-", "X:COM")]);
    expect(r.text).toBe("4.50");
    expect(r.suffix).toBe("V");
  });
  it("turned round it reads minus; on 200 mV it is over the range", () => {
    expect(dmm([part("G", "battery"), mm("V20")], [w("G:-", "X:V"), w("G:+", "X:COM")]).text).toBe("-4.50");
    const over = dmm([part("G", "battery"), mm("V200m")], [w("G:+", "X:V"), w("G:-", "X:COM")]);
    expect(over.text).toBe("1.");
    expect(over.value).toBeNull();
  });
  it("A⎓ 200 mA in series with the lamp reads its current; 20 mA is over the range", () => {
    const a = lampLoop("A200m");
    const r = dmm(a.parts, a.wires);
    const i = solve(a.parts, a.wires).el.get("L")!.i;
    expect(Number(r.text)).toBeCloseTo(Math.abs(i) * 1000, 0);
    expect(r.suffix).toBe("mA");
    const b = lampLoop("A20m");
    expect(dmm(b.parts, b.wires).text).toBe("1.");
  });
  it("the mA socket across the battery blows the meter's fuse; after that it reads 0", () => {
    const parts = [part("G", "battery"), mm("A200m")];
    const wires = [w("G:+", "X:mA"), w("X:COM", "G:-")];
    expect(overloads(parts, solve(parts, wires))).toEqual([{ id: "X", ms: 150, fails: "blow" }]);
    const blown = [part("G", "battery"), part("X", "multimeter", { dial: "A200m" }, { blown: true })];
    expect(dmm(blown, wires).text).toBe("0.0");
  });
  it("a voltmeter put in series: the lamp goes out and it reads nearly the whole emf", () => {
    const parts = [part("G", "battery"), part("L", "lamp"), mm("V20")];
    const wires = [w("G:+", "X:V"), w("X:COM", "L:b"), w("L:a", "G:-")];
    const s = solve(parts, wires);
    expect(Math.abs(s.el.get("L")!.i)).toBeLessThan(1e-5);
    expect(Number(dmm(parts, wires).text)).toBeCloseTo(4.5, 1);
  });
  it("Ω 200 on a 100 Ω resistor reads 100.0; with nothing between the probes, over the range", () => {
    const r = dmm([part("R", "resistorModule", { ohms: 100 }), mm("O200")], [w("R:a", "X:V"), w("R:b", "X:COM")]);
    expect(r.text).toBe("100.0");
    expect(dmm([mm("O2k")], []).text).toBe("1.");
    expect(MULTIMETER.rV).toBe(10e6);
  });
});

describe("3AM: analog meters and the rheostat", () => {
  it("the ammeter's needle: in range, past the end, and against the stop when reversed", () => {
    const parts = [part("G", "battery"), part("A", "ammeter", { range: 1 }), part("L", "lamp")];
    const ok = ammeterReading(parts[1], reader(solve(parts, [w("G:+", "A:+"), w("A:-", "L:b"), w("L:a", "G:-")]), "A"));
    expect(ok.needle!).toBeGreaterThan(0.2);
    expect(ok.needle!).toBeLessThan(0.4);
    const small = [part("G", "battery"), part("A", "ammeter", { range: 0.1 }), part("L", "lamp")];
    expect(ammeterReading(small[1], reader(solve(small, [w("G:+", "A:+"), w("A:-", "L:b"), w("L:a", "G:-")]), "A")).needle).toBeCloseTo(1.06, 6);
    const rev = ammeterReading(parts[1], reader(solve(parts, [w("G:+", "A:-"), w("A:+", "L:b"), w("L:a", "G:-")]), "A"));
    expect(rev.needle).toBeCloseTo(-0.04, 6);
  });
  it("moving the rheostat's slider changes the lamp's current", () => {
    const current = (pos: number) =>
      Math.abs(
        solve(
          [part("G", "supply", { volts: 6, ilim: 2 }), part("Rh", "rheostat", { ohms: 33, pos }), part("L", "lamp", { rating: "6V" })],
          [w("G:+", "Rh:a"), w("Rh:c", "L:b"), w("L:a", "G:-")],
        ).el.get("L")!.i,
      );
    expect(current(0.1)).toBeGreaterThan(current(0.9));
  });
  it("a multimeter is drawn as the meter its dial makes it", () => {
    expect(PARTS.multimeter.symbolOf!(mm("V2"))?.kind).toBe("voltmeter");
    expect(PARTS.multimeter.symbolOf!(mm("A20m"))).toEqual({ kind: "ammeter", terms: ["COM", "mA"] });
    expect(PARTS.multimeter.symbolOf!(mm("off"))).toBeUndefined();
  });
  it("the check: an ammeter drawn in series matches; drawn across the lamp, it does not", () => {
    const parts = [part("G", "battery"), part("L", "lamp"), mm("A200m")];
    const wires = [w("G:+", "X:mA"), w("X:COM", "L:b"), w("L:a", "G:-")];
    const sym = (id: string, kind: string) => ({ id, kind, x: 0, y: 0, rot: 0 as const });
    const ln = (a: string, ta: number, b: string, tb: number) => ({ id: `l${n++}`, a: { sym: a, term: ta }, b: { sym: b, term: tb } });
    const series: Drawing = {
      symbols: [sym("b", "battery"), sym("a", "ammeter"), sym("l", "lamp")],
      lines: [ln("b", 1, "a", 1), ln("a", 0, "l", 0), ln("l", 1, "b", 0)],
    };
    expect(sameCircuit(benchComponents({ parts, wires }), drawnComponents(series))).toBe(true);
    const across: Drawing = {
      symbols: [sym("b", "battery"), sym("a", "ammeter"), sym("l", "lamp")],
      lines: [ln("b", 1, "l", 0), ln("l", 1, "b", 0), ln("a", 1, "l", 0), ln("a", 0, "l", 1)],
    };
    expect(sameCircuit(benchComponents({ parts, wires }), drawnComponents(across))).toBe(false);
  });
});

describe("3AM: data", () => {
  it("the best line through measured points of a 47 Ω resistor has a slope of 47 Ω", () => {
    const pts = [1, 2, 3, 4, 5].map((v) => ({ x: v / 47, y: v }));
    const f = fitLine(pts)!;
    expect(f.a).toBeCloseTo(47, 6);
    expect(f.b).toBeCloseTo(0, 6);
    expect(fitLine([{ x: 1, y: 1 }])).toBeNull();
  });
  it("recorded rows are saved and read back", () => {
    const d = readDoc({ benchId: "d", parts: [mm("V20")], data: { rows: [{ id: "r1", v: { X: { value: 4.5, unit: "V" } } }, { id: "r2", v: { X: { value: "bad" } } }], x: "X", y: null } });
    expect(d.data.rows).toHaveLength(2);
    expect(d.data.rows[0].v.X).toEqual({ value: 4.5, unit: "V" });
    expect(d.data.rows[1].v.X.value).toBeNull();
    expect(d.data.x).toBe("X");
  });
});
