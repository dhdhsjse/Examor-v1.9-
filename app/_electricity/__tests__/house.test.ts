import { describe, expect, it } from "vitest";
import { houseReadings } from "../catalog/house";
import type { Part } from "../core/doc";
import { reader, solve, trips } from "../core/solver";

const home = (props: Part["props"] = {}): Part => ({ id: "H", kind: "house", label: "H", x: 0, z: 0, rot: 0, props, state: {} });
const run = (props: Part["props"]) => {
  const p = home(props);
  const s = solve([p], []);
  const el = reader(s, "H");
  return { r: houseReadings(el, (n) => s.v.get(n.startsWith("_") ? `H:${n}` : n) ?? 0), trips: trips([p], s) };
};

describe("house: normal use", () => {
  it("the lamp lights at about 100 W when switched on; nothing trips", () => {
    const { r, trips: t } = run({ lightSwitch: true });
    expect(r.lamp).toBeGreaterThan(90);
    expect(r.lamp).toBeLessThan(105);
    expect(r.leak).toBeLessThan(1e-4);
    expect(t).toEqual([]);
  });
  it("the meter sees the power of everything that is on", () => {
    const { r } = run({ lightSwitch: true, app1On: true });
    // (the rest is lost in the house's own wires)
    expect(Math.abs(r.total - (r.lamp + r.app1)) / r.total).toBeLessThan(0.01);
    expect(r.app1).toBeGreaterThan(1900);
  });
});

describe("house: protection of the circuits", () => {
  it("kettle and washing machine together overload the 16 A sockets circuit: its breaker trips after a while", () => {
    expect(run({ app1On: true, app2On: true }).trips).toEqual([{ id: "H", ms: 1500, props: { socketsOn: false } }]);
  });
  it("a short circuit in a cord trips the breaker at once; a fuse melts", () => {
    expect(run({ app1On: true, cordShort: true }).trips).toEqual([{ id: "H", ms: 10, props: { socketsOn: false } }]);
    expect(run({ app1On: true, cordShort: true, protection: "fuses" }).trips).toEqual([{ id: "H", ms: 30, props: { socketsOn: false } }]);
  });
});

describe("house: protection of people", () => {
  it("an insulation fault on an earthed machine: current leaks to earth and the differential breaker trips", () => {
    const { r, trips: t } = run({ fault: true });
    expect(r.leak).toBeGreaterThan(1);
    expect(t).toEqual([{ id: "H", ms: 30, props: { rcdOn: false } }]);
  });
  it("the same fault without the earth wire: the case is live, nothing trips until someone touches it", () => {
    const before = run({ fault: true, earthed: false });
    expect(before.r.caseV).toBeGreaterThan(200);
    expect(before.trips).toEqual([]);
    const touched = run({ fault: true, earthed: false, touch: "case2" });
    expect(touched.r.danger).toBe("danger");
    expect(touched.trips).toEqual([{ id: "H", ms: 30, props: { rcdOn: false } }]);
  });
  it("without a differential breaker the person stays in the current", () => {
    const { r, trips: t } = run({ fault: true, earthed: false, touch: "case2", rcdFitted: false });
    expect(r.body).toBeGreaterThan(0.1);
    expect(t).toEqual([]);
  });
  it("rubber-soled shoes: the current is only felt", () => {
    expect(run({ touch: "bareWire", body: "shoes" }).r.danger).toBe("felt");
    expect(run({ touch: "bareWire", body: "wet" }).r.danger).toBe("danger");
  });
});

describe("house: finding the phase", () => {
  it("the tester lights on the phase hole, not on the neutral hole", () => {
    expect(run({ tester: "socketL" }).r.testerLit).toBe(true);
    expect(run({ tester: "socketN" }).r.testerLit).toBe(false);
  });
  it("lamp switched off: its holder is dead with the switch on the phase, live with the switch on the neutral", () => {
    expect(run({ tester: "lampHolder", lightSwitch: false, switchOn: "phase" }).r.testerLit).toBe(false);
    expect(run({ tester: "lampHolder", lightSwitch: false, switchOn: "neutral" }).r.testerLit).toBe(true);
    expect(run({ touch: "lampHolder", lightSwitch: false, switchOn: "neutral", rcdFitted: false }).r.danger).toBe("danger");
  });
});
