import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { MOON, moonState, orbitPeriod, pinLaunch, setMoon } from "../edit";
import { READY_MADE } from "../presets";
import { G_CONST } from "../scenes";
import { SIDEREAL, rotatingSim, spriteOf } from "../space";
import type { Body, Experiment } from "../types";

// The Space lessons of 1AS (the Earth and the Moon, gravitation and altitude, two frames) and 3AS (the planets), each against
// its lesson.

const run = (key: string, patch: (e: Experiment) => Experiment = (e) => e) => {
  const e0 = READY_MADE.find((r) => r.key === key)!.build();
  e0.readyMade = key;
  const e = pinLaunch(patch(e0));
  const sim = new Sim(e);
  sim.runTo(e.duration, 5e6);
  return { e, sim, bodies: e.elements.filter((x): x is Body => x.kind === "body" && !x.fixed) };
};
const planet = (e: Experiment) => e.elements.find((x) => x.kind === "planet") as Extract<Experiment["elements"][number], { kind: "planet" }>;
const turnTime = (sim: Sim, bi: number) => {
  let prev = Math.atan2(sim.get(0, bi, BF.y), sim.get(0, bi, BF.x));
  let tot = 0;
  for (let k = 1; k < sim.n; k++) {
    const a = Math.atan2(sim.get(k, bi, BF.y), sim.get(k, bi, BF.x));
    let d = a - prev;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    tot += d;
    prev = a;
    if (Math.abs(tot) >= 2 * Math.PI) return k * sim.dt;
  }
  return -1;
};

describe("Space lessons", () => {
  it("the Earth and the Moon: F = G·M·m/d², period 2π√(d³/GM) ≈ 27.4 d, drawn as the Moon", () => {
    const { e, sim, bodies } = run("moon");
    const pl = planet(e);
    const m = bodies[0];
    expect(spriteOf(e, m)).toBe("moon");
    const f = sim.forcesAt(0)[sim.bodyIndex(m.id)].find((x) => x.kind === "gravity")!;
    expect(Math.abs(Math.hypot(f.x, f.y) / ((G_CONST * pl.M * MOON.M) / MOON.d ** 2) - 1)).toBeLessThan(1e-9);
    const T = turnTime(sim, sim.bodyIndex(m.id));
    expect(Math.abs(T / orbitPeriod(pl.M, MOON.d) - 1)).toBeLessThan(2e-3);
    expect(T / 86400).toBeGreaterThan(27);
    expect(T / 86400).toBeLessThan(28);
  });

  it("the Moon without the Earth's attraction goes on in a straight line at constant speed", () => {
    const { e, sim, bodies } = run("moon", (x) => setMoon(x, { cut: 5 * 86400 }));
    expect(moonState(e)?.cut).toBe(5 * 86400);
    const bi = sim.bodyIndex(bodies[0].id);
    const k1 = Math.ceil((5 * 86400) / sim.dt) + 2;
    const k2 = sim.n - 1;
    const v1 = { x: sim.get(k1, bi, BF.vx), y: sim.get(k1, bi, BF.vy) };
    const v2 = { x: sim.get(k2, bi, BF.vx), y: sim.get(k2, bi, BF.vy) };
    expect(Math.abs(Math.hypot(v2.x, v2.y) / Math.hypot(v1.x, v1.y) - 1)).toBeLessThan(1e-9);
    expect(Math.abs(Math.atan2(v2.y, v2.x) - Math.atan2(v1.y, v1.x))).toBeLessThan(1e-9);
    expect(sim.forcesAt(k2)[bi].filter((x) => x.kind === "gravity").every((x) => Math.hypot(x.x, x.y) === 0)).toBe(true);
  });

  it("gravitation and altitude: F·d² the same for every object, F four times weaker at twice the distance", () => {
    const { e, sim, bodies } = run("gravitation");
    const pl = planet(e);
    const F = bodies.map((b) => {
      const f = sim.forcesAt(0)[sim.bodyIndex(b.id)].find((x) => x.kind === "gravity")!;
      return Math.hypot(f.x, f.y);
    });
    const d = bodies.map((b) => Math.hypot(b.x - pl.x, b.y - pl.y));
    const prods = F.map((x, k) => x * d[k] * d[k]);
    for (const p of prods) expect(Math.abs(p / (G_CONST * pl.M * bodies[0].mass) - 1)).toBeLessThan(1e-9);
    expect(Math.abs(F[1] / F[3] - 4)).toBeLessThan(1e-9);
    // a 1 kg object near the ground weighs about 9.8 N
    expect(Math.abs(F[0] - 9.8)).toBeLessThan(0.05);
    // every object has fallen on the Earth by the end of the run
    for (const b of bodies) {
      const bi = sim.bodyIndex(b.id);
      expect(Math.hypot(sim.get(sim.n - 1, bi, BF.x), sim.get(sim.n - 1, bi, BF.y))).toBeLessThan(pl.r * 1.001);
    }
  });

  it("two frames: the geostationary satellite stays still in the terrestrial frame, the far one turns the other way", () => {
    const { sim, bodies } = run("frames");
    const rs = rotatingSim(sim, (2 * Math.PI) / SIDEREAL);
    const [s1, s2, s3] = bodies.map((b) => sim.bodyIndex(b.id));
    const k = sim.n - 1;
    const p0 = { x: rs.get(0, s1, BF.x), y: rs.get(0, s1, BF.y) };
    const p1 = { x: rs.get(k, s1, BF.x), y: rs.get(k, s1, BF.y) };
    expect(Math.hypot(p1.x - p0.x, p1.y - p0.y) / Math.hypot(p0.x, p0.y)).toBeLessThan(2e-3);
    // its speed relative to the Earth is almost 0, while it is 3.07 km/s in the geocentric frame
    expect(Math.hypot(rs.get(k, s1, BF.vx), rs.get(k, s1, BF.vy))).toBeLessThan(10);
    expect(Math.abs(Math.hypot(sim.get(k, s1, BF.vx), sim.get(k, s1, BF.vy)) - 3075)).toBeLessThan(5);
    // the low one goes round the same way as the Earth, the far one the other way (its angle in the turning frame falls)
    const ang = (s: Sim, bi: number, i: number) => Math.atan2(s.get(i, bi, BF.y), s.get(i, bi, BF.x));
    const step = Math.round(600 / sim.dt);
    let d2 = ang(rs, s2, step) - ang(rs, s2, 0);
    let d3 = ang(rs, s3, step) - ang(rs, s3, 0);
    d2 = Math.atan2(Math.sin(d2), Math.cos(d2));
    d3 = Math.atan2(Math.sin(d3), Math.cos(d3));
    expect(d2).toBeGreaterThan(0);
    expect(d3).toBeLessThan(0);
  });

  it("the planets round the Sun: 88, 225, 365 and 687 days, drawn as themselves", () => {
    const { e, sim, bodies } = run("planets", (x) => ({ ...x, duration: 700 * 86400 }));
    expect(bodies.map((b) => spriteOf(e, b))).toEqual(["mercury", "venus", "earth", "mars"]);
    const days = bodies.map((b) => turnTime(sim, sim.bodyIndex(b.id)) / 86400);
    [88, 224.7, 365.25, 687].forEach((T, k) => expect(Math.abs(days[k] / T - 1)).toBeLessThan(0.01));
  });
});
