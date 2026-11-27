import { describe, expect, it } from "vitest";
import { LAB_CORE_GAIN, coilDefaults, fmtL, inductanceOf, inductorCode, solenoidL, solenoidR, wireROf } from "../study/coil";
import { TAU_ON_SCREEN } from "../study/rc";
import { R_SPARK, createRl, stepRl } from "../study/rl";

function run(
  rl: ReturnType<typeof createRl>,
  seconds: number,
  k: "rise" | "open" | "fall",
  e: number,
  r: number,
  rw: number,
  l: number,
  model = "m",
) {
  for (let n = 0; n < seconds * 60; n++) rl.advance(1 / 60, k, e, r, rw, l, model, n * 17);
}

describe("study of parts: the coil", () => {
  it("the solenoid follows L = μ0·μr·N²·S/ℓ", () => {
    // 500 turns, 20 cm long, 2 cm radius, air: about 1.97 mH
    expect(solenoidL(500, 20, 2, "air")).toBeCloseTo(1.974e-3, 5);
    expect(solenoidL(1000, 20, 2, "air") / solenoidL(500, 20, 2, "air")).toBeCloseTo(4);
    expect(solenoidL(500, 40, 2, "air") / solenoidL(500, 20, 2, "air")).toBeCloseTo(0.5);
    expect(solenoidL(500, 20, 2, "iron") / solenoidL(500, 20, 2, "air")).toBeCloseTo(100);
    // the wire: 500 turns of 2π·2 cm of 0.5 mm copper ≈ 5.4 Ω
    expect(solenoidR(500, 2)).toBeCloseTo(5.44, 1);
  });

  it("the lab coil loses most of its L without its core; codes and units print as on parts", () => {
    const st = { ...coilDefaults(), model: "lab" as const, labL: 1 };
    expect(inductanceOf(st)).toBe(1);
    expect(inductanceOf({ ...st, labCore: false })).toBeCloseTo(1 / LAB_CORE_GAIN);
    expect(wireROf(st)).toBe(10);
    expect(inductorCode(1e-3)).toBe("102");
    expect(inductorCode(10e-6)).toBe("100");
    expect(inductorCode(100e-6)).toBe("101");
    expect(fmtL(1.974e-3)).toBe("1.97 mH");
    expect(fmtL(0.04)).toBe("40 mH");
    expect(fmtL(10e-6)).toBe("10 µH");
  });

  it("one exact step follows the exponential, with the coil's voltage from the loop", () => {
    const s = stepRl(0, "rise", 6, 10, 10, 1, 0.05);
    expect(s.i).toBeCloseTo(0.3 * (1 - Math.exp(-1)), 6);
    expect(s.u).toBeCloseTo(6 - 10 * s.i, 9);
    const f = stepRl(0.3, "fall", 6, 10, 10, 1, 0.05);
    expect(f.i).toBeCloseTo(0.3 * Math.exp(-1), 6);
    expect(f.u).toBeCloseTo(-10 * f.i, 9);
  });

  it("rises to 63 % of E/(R+r) in one τ = L/(R+r), then settles with u = r·i", () => {
    const rl = createRl();
    run(rl, 0.1, "open", 6, 10, 10, 1);
    run(rl, TAU_ON_SCREEN, "rise", 6, 10, 10, 1);
    const s = rl.get();
    expect(s.tau).toBeCloseTo(0.05);
    expect(s.t / s.tau).toBeCloseTo(1, 1);
    expect(s.i / 0.3).toBeCloseTo(1 - Math.exp(-s.t / s.tau), 2);
    run(rl, 14, "rise", 6, 10, 10, 1);
    expect(rl.get().i).toBeCloseTo(0.3, 3);
    expect(rl.get().u).toBeCloseTo(3, 1);
  });

  it("broken while the current flows: a spark, and a very high voltage across the coil", () => {
    const rl = createRl();
    run(rl, 0.1, "open", 6, 10, 10, 1);
    run(rl, 14, "rise", 6, 10, 10, 1);
    run(rl, 0.05, "open", 6, 10, 10, 1);
    const s = rl.get();
    expect(s.i).toBe(0);
    expect(s.spark).toBeGreaterThan(0);
    expect(s.peak).toBeCloseTo(-(10 + 10 + R_SPARK) * 0.3, -1);
    run(rl, 1, "open", 6, 10, 10, 1);
    expect(rl.get().spark).toBe(0);
  });

  it("falls through R on position 2; another model starts again", () => {
    const rl = createRl();
    run(rl, 0.1, "open", 6, 10, 10, 1, "a");
    run(rl, 14, "rise", 6, 10, 10, 1, "a");
    run(rl, TAU_ON_SCREEN, "fall", 6, 10, 10, 1, "a");
    const s = rl.get();
    expect(s.i).toBeCloseTo(s.seg.i0 * Math.exp(-(s.t - s.seg.t0) / s.tau), 3);
    expect(s.u).toBeLessThan(0);
    run(rl, 0.1, "rise", 6, 10, 10, 1, "b");
    expect(rl.get().t).toBeLessThan(0.01);
  });
});
