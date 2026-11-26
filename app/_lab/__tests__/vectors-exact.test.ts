import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { pinLaunch, setFallGround, setLaunch } from "../edit";
import { READY_MADE } from "../presets";
import { vectorScales } from "../SceneSvg";
import type { Body, Experiment } from "../types";

// The vectors drawn are the true ones: on every frame the acceleration recorded is ΣF/m of the forces drawn (exactly), it is
// the textbook's (g without air; g − k·v/m or g − k·v·v⃗/m with the air), the velocity is the change of the position and the
// acceleration the change of the velocity; the arrows are as long as the scale written on the sheet says.

const CM = 96 / 2.54;
const air2 = { on: true, model: "quadratic" as const, k: 0.01 };
const air1 = { on: true, model: "linear" as const, k: 0.1 };
const cases: [string, string, (e: Experiment) => Experiment][] = [
  ["projectile, no air", "projectile", (e) => e],
  ["projectile, air k·v²", "projectile", (e) => ({ ...e, air: air2 })],
  ["projectile from a cliff 20 m high, air k·v", "projectile", (e) => setLaunch({ ...e, air: air1 }, "cliff", 20)],
  ["fall, no air", "fall", (e) => e],
  ["fall, air k·v², no ground", "fall", (e) => setFallGround({ ...e, air: air2 }, false, 0)],
  ["fall, air k·v, no ground", "fall", (e) => setFallGround({ ...e, air: air1 }, false, 0)],
];

describe("the vectors are the true ones", () => {
  for (const [name, key, patch] of cases)
    it(name, () => {
      const e0 = READY_MADE.find((r) => r.key === key)!.build();
      e0.readyMade = key;
      const e = pinLaunch(patch(e0));
      const sim = new Sim(e);
      sim.runTo(e.stopOnLanding ? 200 : e.duration);
      const m = e.elements.find((x): x is Body => x.kind === "body")!.mass;
      const g = e.g;
      const dt = sim.dt;
      const get = (i: number, f: number) => sim.get(i, 0, f);
      for (let i = 0; i < sim.n; i++) {
        const forces = sim.forcesAt(i)[0];
        const ax = get(i, BF.ax);
        const ay = get(i, BF.ay);
        // a = ΣF/m, the forces as drawn on the same frame (the impact frame too)
        expect(Math.abs(forces.reduce((s, f) => s + f.x, 0) / m - ax)).toBeLessThan(1e-9);
        expect(Math.abs(forces.reduce((s, f) => s + f.y, 0) / m - ay)).toBeLessThan(1e-9);
        // the textbook's acceleration with the speed of this frame
        const vx = get(i, BF.vx);
        const vy = get(i, BF.vy);
        const k = !e.air.on ? 0 : e.air.model === "linear" ? e.air.k : e.air.k * Math.hypot(vx, vy);
        expect(Math.abs(ax - (-k * vx) / m)).toBeLessThan(1e-9);
        expect(Math.abs(ay - (-g - (k * vy) / m))).toBeLessThan(1e-9);
        if (i > 0 && i < sim.n - 2) {
          // v = dx/dt and a = dv/dt, read on the record (central differences)
          expect(Math.abs((get(i + 1, BF.x) - get(i - 1, BF.x)) / (2 * dt) - vx)).toBeLessThan(1e-8);
          expect(Math.abs((get(i + 1, BF.y) - get(i - 1, BF.y)) / (2 * dt) - vy)).toBeLessThan(1e-8);
          expect(Math.abs((get(i + 1, BF.vx) - get(i - 1, BF.vx)) / (2 * dt) - ax)).toBeLessThan(1e-4);
          expect(Math.abs((get(i + 1, BF.vy) - get(i - 1, BF.vy)) / (2 * dt) - ay)).toBeLessThan(1e-4);
        }
      }
      // the arrows: 1 cm on the sheet stands for the value the legend writes
      for (const i of [0, Math.floor(sim.n / 2), sim.n - 1]) {
        const sc = vectorScales(e, sim, i);
        expect(sc.pxPerA * sc.perCm.acceleration).toBeCloseTo(CM, 9);
        expect(sc.pxPerV * sc.perCm.velocity).toBeCloseTo(CM, 9);
        expect(sc.pxPerN * sc.perCm.force).toBeCloseTo(CM, 9);
        // the weight drawn is m·g, straight down
        const w = sc.forces[0].find((f) => f.kind === "weight")!;
        expect(w.x).toBe(0);
        expect(w.y).toBeCloseTo(-m * g, 12);
      }
    });
});
