import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { SIDEREAL_DAY, circularSpeed, geoAltitude, pinLaunch, satelliteOf, setSatellite, studyOf } from "../edit";
import { motionDefaults, motionEquations } from "../exporter";
import { READY_MADE } from "../presets";
import { G_CONST } from "../scenes";
import type { Experiment } from "../types";

// The geostationary satellite studied as the others: O at the centre of the Earth, its altitude and speed set by hand.

const sat = (patch: (e: Experiment) => Experiment = (e) => e, hours = 26) => {
  const e0 = READY_MADE.find((r) => r.key === "satellite")!.build();
  e0.readyMade = "satellite";
  const e = pinLaunch(patch({ ...e0, duration: hours * 3600 }));
  const sim = new Sim(e);
  sim.runTo(e.duration);
  return { e, sim, s: satelliteOf(e)! };
};
const radii = (sim: Sim) => {
  let lo = Infinity;
  let hi = 0;
  for (let i = 0; i < sim.n; i += 10) {
    const r = Math.hypot(sim.get(i, 0, BF.x), sim.get(i, 0, BF.y));
    lo = Math.min(lo, r);
    hi = Math.max(hi, r);
  }
  return { lo, hi };
};

describe("the satellite studied", () => {
  it("O at the centre of the Earth, the satellite on the geostationary orbit at the circular speed", () => {
    const { e, s } = sat();
    expect(studyOf(e)).toBe("satellite");
    expect([s.planet.x, s.planet.y]).toEqual([0, 0]);
    expect([e.display.axes.x, e.display.axes.y, e.display.axes.on]).toEqual([0, 0, true]);
    const r = Math.hypot(s.body.x, s.body.y);
    expect(Math.abs(r - s.planet.r - geoAltitude(s.planet))).toBeLessThan(2000);
    expect(s.body.v0).toBeCloseTo(circularSpeed(s.planet, r), 9);
  });

  it("its period is a sidereal day (it turns with the Earth) and its graphs are x, y, v, r with the equations of a circle", () => {
    const { e, sim, s } = sat((x) => {
      const p = satelliteOf(x)!.planet;
      return setSatellite(x, geoAltitude(p), circularSpeed(p, p.r + geoAltitude(p)));
    });
    const r = s.planet.r + geoAltitude(s.planet);
    const T = 2 * Math.PI * Math.sqrt(r ** 3 / (G_CONST * s.planet.M));
    expect(Math.abs(T - SIDEREAL_DAY)).toBeLessThan(1e-6);
    const { lo, hi } = radii(sim);
    expect((hi - lo) / r).toBeLessThan(1e-3);
    expect(motionDefaults(e)).toEqual(["x", "y", "v", "r"]);
    const eq = motionEquations(e, sim, s.body.id)!;
    expect(eq.x).toMatch(/^x = 4216\d{4}·cos\(0\.0000729\d·t \+ 1\.571\)$/);
    expect(eq.v).toMatch(/^v = 307\d$/);
  });

  it("a lower altitude keeps the orbit circular (v₀ follows √(GM/r)); a = GM/r² on every frame", () => {
    const { sim, s } = sat((x) => setSatellite(x, 400e3), 3);
    const r = s.planet.r + 400e3;
    expect(s.body.v0).toBeCloseTo(circularSpeed(s.planet, r), 9);
    const { lo, hi } = radii(sim);
    expect((hi - lo) / r).toBeLessThan(1e-3);
    const GM = G_CONST * s.planet.M;
    for (let i = 0; i < sim.n; i += 997) {
      const rr = Math.hypot(sim.get(i, 0, BF.x), sim.get(i, 0, BF.y));
      expect(Math.hypot(sim.get(i, 0, BF.ax), sim.get(i, 0, BF.ay))).toBeCloseTo(GM / (rr * rr), 9);
    }
  });

  it("slower than the circular speed: an ellipse, its highest point the start, no equations", () => {
    const { e, sim, s } = sat((x) => {
      const y = setSatellite(x, geoAltitude(satelliteOf(x)!.planet));
      return { ...y, elements: y.elements.map((b) => (b.kind === "body" ? { ...b, v0: b.v0 * 0.8 } : b)) };
    });
    const r0 = Math.hypot(s.body.x, s.body.y);
    const { lo, hi } = radii(sim);
    expect(hi).toBeCloseTo(r0, -4);
    expect(lo).toBeLessThan(0.6 * r0);
    expect(motionEquations(e, sim, s.body.id)).toBeNull();
  });
});
