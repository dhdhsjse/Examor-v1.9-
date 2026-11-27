import { describe, expect, it } from "vitest";
import { MOTOR, createMotor, motorDefaults, solveCell, solveMic, solveSpeaker, soundDefaults, stepMotor } from "../study/p5";

describe("study of parts: cell, motor, loudspeaker", () => {
  it("a cell gives U = E − r·I on its load", () => {
    const d = solveCell({ model: "daniell", load: 10 });
    expect(d.i).toBeCloseTo(1.1 / 13, 6);
    expect(d.u).toBeCloseTo(1.1 - 3 * d.i, 6);
    expect(d.pLoad + d.pLost).toBeCloseTo(d.e * d.i, 6);
    expect(solveCell({ model: "zinc", load: Infinity })).toMatchObject({ i: 0, u: 1.5 });
    const s = solveCell({ model: "zinc", load: 0 });
    expect(s.short).toBe(true);
    expect(s.i).toBeCloseTo(1.5 / 0.4);
    expect(s.u).toBeCloseTo(0);
    expect(solveCell({ model: "flat", load: 10 }).e).toBe(4.5);
  });

  it("a motor starts with a large current, then turns at E′ ≈ U with a small one", () => {
    const st = { ...motorDefaults(), model: "demo" as const, u: 6, on: true };
    const m = MOTOR.demo;
    expect(stepMotor(0, st, 1e-4).i).toBeCloseTo(6 / m.r, 1);
    const motor = createMotor();
    for (let n = 0; n < 300; n++) motor.advance(1 / 60, st, n * 17);
    const s = motor.get();
    // free running: a small current (about 0.2 A against the friction), E′ = U − r·I
    expect(s.i).toBeLessThan(0.3);
    expect(m.k * s.w).toBeCloseTo(6 - m.r * s.i, 2);
    expect(s.hist.length).toBeGreaterThan(100);
    // held still: no back e.m.f., the current is U / r
    expect(stepMotor(s.w, { ...st, hold: true }, 0.01)).toEqual({ w: 0, i: 6 / m.r });
    // a load slows it down and takes more current
    const loaded = createMotor();
    for (let n = 0; n < 300; n++) loaded.advance(1 / 60, { ...st, load: "heavy" }, n * 17);
    expect(loaded.get().w).toBeLessThan(s.w);
    expect(loaded.get().i).toBeGreaterThan(s.i);
    // switched off, it coasts to a stop
    for (let n = 0; n < 600; n++) motor.advance(1 / 60, { ...st, on: false }, 9000 + n * 17);
    expect(motor.get().w).toBe(0);
  });

  it("the loudspeaker's cone moves far more for low notes; the microphone gives a few mV per pascal", () => {
    const low = solveSpeaker({ ...soundDefaults(), f: 50, u: 2 });
    const high = solveSpeaker({ ...soundDefaults(), f: 2000, u: 2 });
    expect(low.i).toBeCloseTo(0.25);
    expect(low.x).toBeGreaterThan(50 * high.x);
    const mic = solveMic({ ...soundDefaults(), model: "mic", f: 200, p: 1 });
    expect(mic.e / 1).toBeGreaterThan(1e-3);
    expect(mic.e / 1).toBeLessThan(1e-2);
    // twice the sound, twice the voltage
    expect(solveMic({ ...soundDefaults(), model: "mic", f: 200, p: 2 }).e).toBeCloseTo(2 * mic.e, 9);
  });
});
