import { describe, expect, it } from "vitest";
import { TAU_ON_SCREEN, createRc, fmtSI, stepRc } from "../study/rc";

/** runs the circuit for `seconds` of screen time in frames of 1/60 s */
function run(rc: ReturnType<typeof createRc>, seconds: number, k: "charge" | "open" | "discharge", e: number, r: number, c: number, model = "m") {
  for (let n = 0; n < seconds * 60; n++) rc.advance(1 / 60, k, e, r, c, model, n * 17);
}

describe("study of parts: the capacitor in its circuit", () => {
  it("one exact step follows the exponential", () => {
    const c = 1e-3;
    const s = stepRc(0, "charge", 10, 1000, c, 1);
    expect(s.q / c).toBeCloseTo(10 * (1 - Math.exp(-1)), 6);
    expect(s.i).toBeCloseTo((10 - s.q / c) / 1000, 9);
    const d = stepRc(c * 10, "discharge", 10, 1000, c, 1);
    expect(d.q / c).toBeCloseTo(10 * Math.exp(-1), 6);
    expect(d.i).toBeLessThan(0);
    expect(stepRc(c * 5, "open", 10, 1000, c, 1)).toEqual({ q: c * 5, i: 0 });
  });

  it("charges to 63 % in one τ, whatever τ is, and τ takes the same time on screen", () => {
    for (const [r, c] of [
      [1e3, 1e-3],
      [1e3, 100e-12],
    ]) {
      const rc = createRc();
      run(rc, 0.1, "open", 6, r, c);
      run(rc, TAU_ON_SCREEN, "charge", 6, r, c);
      const s = rc.get();
      expect(s.t / (r * c)).toBeCloseTo(1, 1);
      expect(s.u / 6).toBeCloseTo(1 - Math.exp(-s.t / (r * c)), 2);
    }
  });

  it("settles, then discharges through R; the curve's start is kept for the τ mark", () => {
    const rc = createRc();
    run(rc, 0.1, "open", 6, 1e3, 1e-3);
    run(rc, 14, "charge", 6, 1e3, 1e-3);
    // settled after 7 τ: 6 × (1 − e^−7)
    expect(rc.get().u).toBeCloseTo(6 * (1 - Math.exp(-7)), 3);
    expect(rc.get().running).toBe(false);
    run(rc, TAU_ON_SCREEN, "discharge", 6, 1e3, 1e-3);
    const s = rc.get();
    expect(s.seg.k).toBe("discharge");
    expect(s.seg.u0).toBeCloseTo(6 * (1 - Math.exp(-7)), 3);
    expect(s.u).toBeCloseTo(s.seg.u0 * Math.exp(-(s.t - s.seg.t0) / 1), 2);
    expect(s.i).toBeLessThan(0);
  });

  it("switch open: the charge stays, so a smaller C (plates moved apart) gives a larger u", () => {
    const rc = createRc();
    run(rc, 0.1, "open", 6, 1e3, 100e-12);
    run(rc, 14, "charge", 6, 1e3, 100e-12);
    run(rc, 0.2, "open", 6, 1e3, 100e-12);
    const q = rc.get().q;
    run(rc, 0.2, "open", 6, 1e3, 100e-12 / 3);
    expect(rc.get().q).toBeCloseTo(q, 15);
    expect(rc.get().u).toBeCloseTo(18, 1);
  });

  it("another capacitor model starts empty; emptying starts the time again", () => {
    const rc = createRc();
    run(rc, 0.1, "open", 6, 1e3, 1e-3, "a");
    run(rc, 3, "charge", 6, 1e3, 1e-3, "a");
    expect(rc.get().u).toBeGreaterThan(5);
    run(rc, 0.1, "charge", 6, 1e3, 1e-3, "b");
    expect(rc.get().u).toBeLessThan(0.5);
    rc.reset();
    expect(rc.get()).toMatchObject({ t: 0, q: 0, u: 0 });
  });

  it("values get an SI prefix", () => {
    expect(fmtSI(0.00379, "A")).toBe("3.79 mA");
    expect(fmtSI(99.6e-9, "s")).toBe("99.6 ns");
    expect(fmtSI(1e3, "Ω")).toBe("1 kΩ");
    expect(fmtSI(-6.94e-6, "A")).toBe("-6.94 µA");
    expect(fmtSI(0, "V")).toBe("0 V");
  });
});
