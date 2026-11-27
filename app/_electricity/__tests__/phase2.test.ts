import { describe, expect, it } from "vitest";
import { BATTERY9, MATERIALS, PARTS, STEEL_WOOL, defOf } from "../catalog/parts";
import { READY, readyDoc } from "../catalog/ready";
import type { Drawing, Part, Wire } from "../core/doc";
import { terminalNames, terminalWorld } from "../core/geometry";
import { readDoc } from "../core/library";
import { benchComponents, drawnComponents, sameCircuit } from "../core/netlist";
import { overloads, reader, solve } from "../core/solver";

const part = (id: string, kind: string, extra: Partial<Part> = {}): Part => ({
  id,
  kind,
  label: id,
  x: 0,
  z: 0,
  rot: 0,
  props: {},
  state: { ...defOf(kind)?.initial },
  ...extra,
});
let n = 0;
const w = (a: string, b: string): Wire => ({ id: `w${n++}`, a, b, color: "#000" });

describe("1AM parts", () => {
  it("two-way switches light the lamp from either place", () => {
    const wires = [w("G:+", "K1:c"), w("K1:1", "K2:1"), w("K1:2", "K2:2"), w("K2:c", "L:b"), w("L:a", "G:-")];
    const lit = (k1: boolean, k2: boolean) =>
      Math.abs(
        solve([part("G", "battery"), part("K1", "twoway", { state: { closed: k1 } }), part("K2", "twoway", { state: { closed: k2 } }), part("L", "lamp")], wires).el.get("L")!.i,
      ) > 0.2;
    expect(lit(false, false)).toBe(true);
    expect(lit(true, false)).toBe(false);
    expect(lit(true, true)).toBe(true);
    expect(lit(false, true)).toBe(false);
  });

  it("the motor turns, and the other way when the battery is turned round", () => {
    const parts = [part("G", "battery"), part("M", "motor")];
    const fwd = solve(parts, [w("G:+", "M:b"), w("M:a", "G:-")]);
    const back = solve(parts, [w("G:+", "M:a"), w("M:b", "G:-")]);
    const speed = (s: ReturnType<typeof solve>) => PARTS.motor.speed!(parts[1], reader(s, "M"));
    expect(speed(fwd)).toBeGreaterThan(0.5);
    expect(speed(back)).toBeLessThan(-0.5);
  });

  it("the LED module lights only the right way round, safely on 9 V", () => {
    const parts = [part("G", "battery9"), part("D", "ledModule")];
    const fwd = solve(parts, [w("G:+", "D:+"), w("D:-", "G:-")]);
    const i = fwd.el.get("D")!.i;
    expect(i).toBeGreaterThan(0.03);
    expect(overloads(parts, fwd)).toEqual([]);
    expect(i).toBeCloseTo((BATTERY9.emf - 1.9) / (150 + 15 + BATTERY9.r + 0.02), 3);
    const rev = solve(parts, [w("G:+", "D:-"), w("D:+", "G:-")]);
    expect(Math.abs(rev.el.get("D")!.i)).toBeLessThan(1e-6);
  });

  it("the tester: metals and pencil lead conduct, plastic, wood, glass, rubber and paper do not", () => {
    for (const [m, info] of Object.entries(MATERIALS)) {
      const s = solve([part("G", "battery"), part("T", "tester", { props: { material: m } }), part("L", "lamp")], [w("G:+", "T:a"), w("T:b", "L:b"), w("L:a", "G:-")]);
      const i = Math.abs(s.el.get("L")!.i);
      if (info.r === null) expect(i, m).toBeLessThan(1e-6);
      // salt water conducts, but poorly: the lamp only just glows
      else if (info.r > 10) {
        expect(i, m).toBeGreaterThan(0.02);
        expect(i, m).toBeLessThan(0.2);
      } else expect(i, m).toBeGreaterThan(0.2);
    }
  });

  it("steel wool across the battery glows, then burns after a while; through a lamp it stays cold", () => {
    const parts = [part("G", "battery"), part("W", "steelwool")];
    const s = solve(parts, [w("G:+", "W:a"), w("W:b", "G:-")]);
    expect(PARTS.steelwool.glow!(parts[1], reader(s, "W"))).toBeGreaterThan(0.5);
    expect(overloads(parts, s)).toEqual([{ id: "W", ms: STEEL_WOOL.burnMs, fails: "blow" }]);
    const withLamp = [...parts, part("L", "lamp")];
    const s2 = solve(withLamp, [w("G:+", "W:a"), w("W:b", "L:b"), w("L:a", "G:-")]);
    expect(PARTS.steelwool.glow!(parts[1], reader(s2, "W"))).toBe(0);
    expect(overloads(withLamp, s2)).toEqual([]);
  });

  it("a fuse holds a lamp's current and melts on a short circuit", () => {
    const parts = [part("G", "battery"), part("F", "fuse", { props: { amps: 0.5 } }), part("L", "lamp")];
    const normal = solve(parts, [w("G:+", "F:b"), w("F:a", "L:b"), w("L:a", "G:-")]);
    expect(overloads(parts, normal)).toEqual([]);
    const short = solve(parts, [w("G:+", "F:b"), w("F:a", "L:b"), w("L:a", "G:-"), w("L:a", "L:b")]);
    expect(overloads(parts, short)).toEqual([{ id: "F", ms: 250, fails: "blow" }]);
  });

  it("a breaker trips (opens) on a short circuit", () => {
    const parts = [part("G", "battery"), part("Q", "breaker", { props: { amps: 0.5 } }), part("L", "lamp")];
    expect(parts[1].state.closed).toBe(true);
    const short = solve(parts, [w("G:+", "Q:b"), w("Q:a", "L:b"), w("L:a", "G:-"), w("L:a", "L:b")]);
    expect(overloads(parts, short)).toEqual([{ id: "Q", ms: 150, fails: "open" }]);
  });

  it("every part has sockets or legs where cables can plug in", () => {
    for (const def of Object.values(PARTS)) {
      // parts with no electrical connection (boards, the house, magnets, compass, filings…)
      if (def.kind === "breadboard" || def.kind === "house" || (!def.sockets && !def.legs)) continue;
      const p = part("P", def.kind, def.mount === "board" ? { host: "bb", col: 2, row: "b" } : {});
      expect(terminalNames(p).length, def.kind).toBeGreaterThanOrEqual(2);
      if (def.mount === "bench") for (const t of terminalNames(p)) expect(terminalWorld([p], `P:${t}`), `${def.kind}:${t}`).not.toBeNull();
      if (def.symbol) expect(def.symbol.terms.every((t) => terminalNames(p).includes(t)), def.kind).toBe(true);
    }
  });
});

describe("1AM schematic", () => {
  it("a two-way switch drawn with its outputs swapped is the same circuit", () => {
    const parts = [part("G", "battery"), part("K1", "twoway"), part("K2", "twoway"), part("L", "lamp")];
    const wires = [w("G:+", "K1:c"), w("K1:1", "K2:1"), w("K1:2", "K2:2"), w("K2:c", "L:b"), w("L:a", "G:-")];
    const sym = (id: string, kind: string) => ({ id, kind, x: 0, y: 0, rot: 0 as const });
    const ln = (a: string, ta: number, b: string, tb: number) => ({ id: `l${n++}`, a: { sym: a, term: ta }, b: { sym: b, term: tb } });
    // terminals: two-way 0 = common, 1 and 2 = outputs; battery 0 = −, 1 = +
    const d: Drawing = {
      symbols: [sym("b", "battery"), sym("k1", "twoway"), sym("k2", "twoway"), sym("l", "lamp")],
      lines: [ln("b", 1, "k1", 0), ln("k1", 1, "k2", 2), ln("k1", 2, "k2", 1), ln("k2", 0, "l", 0), ln("l", 1, "b", 0)],
    };
    expect(sameCircuit(benchComponents({ parts, wires }), drawnComponents(d))).toBe(true);
    // the common of K2 joined to the battery instead: another circuit
    const bad: Drawing = { ...d, lines: [ln("b", 1, "k1", 1), ln("k1", 0, "k2", 2), ln("k1", 2, "k2", 1), ln("k2", 0, "l", 0), ln("l", 1, "b", 0)] };
    expect(sameCircuit(benchComponents({ parts, wires }), drawnComponents(bad))).toBe(false);
  });
});

describe("1AM ready benches", () => {
  it("every ready bench is a valid bench whose cables reach real sockets", () => {
    for (const r of READY) {
      const d = readyDoc(r);
      const back = readDoc(JSON.parse(JSON.stringify(d)));
      expect(back.parts.length, r.id).toBe(d.parts.length);
      expect(back.wires.length, r.id).toBe(d.wires.length);
      for (const wire of d.wires) for (const t of [wire.a, wire.b]) expect(terminalWorld(d.parts, t), `${r.id} ${t}`).not.toBeNull();
    }
  });

  it("the wired ready benches work as soon as they open", () => {
    const lampCurrent = (id: string) => {
      const d = readyDoc(READY.find((r) => r.id === id)!);
      const s = solve(d.parts, d.wires);
      const lamp = d.parts.find((p) => p.kind === "lamp")!;
      return Math.abs(s.el.get(lamp.id)!.i);
    };
    expect(lampCurrent("1am-two-way")).toBeGreaterThan(0.2);
    expect(lampCurrent("1am-conductors")).toBeGreaterThan(0.2); // copper to start with
    expect(lampCurrent("1am-protection")).toBeGreaterThan(0.2);
  });
});
