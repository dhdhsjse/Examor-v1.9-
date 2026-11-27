import { describe, expect, it } from "vitest";
import { BATTERY, LAMP_BLOW, LAMP_RATINGS, LED, LED_COLORS, filament } from "../catalog/parts";
import type { Part, Wire } from "../core/doc";
import { canPlace, legHoles } from "../core/geometry";
import { overloaded, solve } from "../core/solver";

const part = (id: string, kind: string, extra: Partial<Part> = {}): Part => ({ id, kind, label: id, x: 0, z: 0, rot: 0, props: {}, state: {}, ...extra });
const bat = (id = "bat") => part(id, "battery");
const lamp = (id = "L", rating = "4.5V") => part(id, "lamp", { props: { rating } });
const sw = (closed: boolean) => part("K", "switch", { state: { closed } });
const bb = part("bb", "breadboard");
const res = (ohms = 220, col = 2, row = "b") => part("R", "resistor", { host: "bb", col, row, props: { ohms } });
const led = (col = 6, row = "d", rot: Part["rot"] = 0) => part("D", "led", { host: "bb", col, row, rot });
let n = 0;
const w = (a: string, b: string): Wire => ({ id: `w${n++}`, a, b, color: "#000" });
const R_LAMP = LAMP_RATINGS["4.5V"].u / LAMP_RATINGS["4.5V"].i;

describe("electricity solver", () => {
  it("battery and one lamp: I = E / (R + r), the filament's R at that current", () => {
    const s = solve([bat(), lamp()], [w("bat:+", "L:a"), w("L:b", "bat:-")]);
    const i = s.el.get("L")!.i;
    const r = filament(R_LAMP, 0.3)(i);
    expect(i).toBeCloseTo(BATTERY.emf / (r + BATTERY.r + 0.02), 4);
    expect(r).toBeGreaterThan(0.85 * R_LAMP);
    expect(s.shortCircuit).toEqual([]);
  });

  it("two lamps in series share the voltage, each dimmer than one alone", () => {
    const s = solve([bat(), lamp("L1"), lamp("L2")], [w("bat:+", "L1:a"), w("L1:b", "L2:a"), w("L2:b", "bat:-")]);
    const alone = solve([bat(), lamp()], [w("bat:+", "L:a"), w("L:b", "bat:-")]).el.get("L")!.p;
    expect(s.el.get("L1")!.u).toBeCloseTo(s.el.get("L2")!.u, 6);
    expect(s.el.get("L1")!.p).toBeLessThan(0.5 * alone);
  });

  it("open switch: no current; closed switch: lamp lit", () => {
    const wires = (): Wire[] => [w("bat:+", "K:a"), w("K:b", "L:a"), w("L:b", "bat:-")];
    expect(Math.abs(solve([bat(), lamp(), sw(false)], wires()).el.get("L")!.i)).toBeLessThan(1e-6);
    expect(solve([bat(), lamp(), sw(true)], wires()).el.get("L")!.i).toBeGreaterThan(0.25);
  });

  it("a wire across the battery is a short circuit", () => {
    expect(solve([bat()], [w("bat:+", "bat:-")]).shortCircuit).toEqual(["bat"]);
  });

  it("a 2 V lamp on 4.5 V burns out; a 12 V lamp barely glows", () => {
    const two = [bat(), lamp("L", "2V")];
    const s2 = solve(two, [w("bat:+", "L:a"), w("L:b", "bat:-")]);
    expect(overloaded(two, s2)).toEqual(["L"]);
    const twelve = [bat(), lamp("L", "12V")];
    const s12 = solve(twelve, [w("bat:+", "L:a"), w("L:b", "bat:-")]);
    expect(overloaded(twelve, s12)).toEqual([]);
    expect(s12.el.get("L")!.p / (12 * 0.1)).toBeLessThan(0.3);
  });

  it("two batteries in series blow a 4.5 V lamp", () => {
    const parts = [bat("b1"), bat("b2"), lamp()];
    const s = solve(parts, [w("b1:+", "L:a"), w("L:b", "b2:-"), w("b2:+", "b1:-")]);
    expect(s.el.get("L")!.p).toBeGreaterThan(R_LAMP * 0.3 * 0.3 * LAMP_BLOW);
    expect(overloaded(parts, s)).toEqual(["L"]);
  });

  it("breadboard: LED lights through its resistor, the right way round only", () => {
    const fwd = solve([bat(), bb, res(), led()], [w("bat:+", "bb:h2.a"), w("bb:h7.e", "bat:-")]);
    const vf = LED_COLORS.red.vf;
    expect(fwd.el.get("D")!.i).toBeCloseTo((BATTERY.emf - vf) / (220 + LED.rs + BATTERY.r + 0.02), 4);
    // turned round: the anode is now in column 7, so the LED is reversed
    const rev = solve([bat(), bb, res(), led(6, "d", 2)], [w("bat:+", "bb:h2.a"), w("bb:h7.e", "bat:-")]);
    expect(Math.abs(rev.el.get("D")!.i)).toBeLessThan(1e-6);
  });

  it("a bigger resistor gives a smaller current", () => {
    const i = (ohms: number) => solve([bat(), bb, res(ohms), led()], [w("bat:+", "bb:h2.a"), w("bb:h7.e", "bat:-")]).el.get("D")!.i;
    expect(i(1000)).toBeLessThan(i(220));
  });

  it("an LED straight on the battery burns out", () => {
    const parts = [bat(), bb, led()];
    const s = solve(parts, [w("bat:+", "bb:h6.a"), w("bb:h7.a", "bat:-")]);
    expect(overloaded(parts, s)).toEqual(["D"]);
  });

  it("board parts use free holes only", () => {
    expect(legHoles(res()).map((h) => `${h.col}.${h.row}`)).toEqual(["2.b", "6.b"]);
    const parts = [bb, res()];
    expect(canPlace(parts, [], led(), "bb", 6, "b")).toBe(false); // the resistor's leg is there
    expect(canPlace(parts, [], led(), "bb", 7, "b")).toBe(true);
    expect(canPlace(parts, [], led(), "bb", 15, "b")).toBe(false); // second leg off the board
    expect(canPlace(parts, [], led(), "bb", 3, "tp")).toBe(false); // not on a rail
  });
});
