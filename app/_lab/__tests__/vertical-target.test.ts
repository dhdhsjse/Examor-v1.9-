import { describe, expect, it } from "vitest";
import { Sim, targetOutcome } from "../engine";
import { handlesOf, pinLaunch } from "../edit";
import { READY_MADE } from "../presets";
import type { Body, Experiment, Target } from "../types";

// A target standing up (a board, a target on a wall): the ball hits it at the height of the parabola there,
// y(x) = x·tan α − g·x²/(2·v₀²·cos²α), and the run stops on it; or the ball goes under it, over it, or comes down before it.

function projectile() {
  const e = READY_MADE.find((r) => r.key === "projectile")!.build();
  e.readyMade = "projectile";
  return pinLaunch(e);
}

function withBoard(e: Experiment, d: number, bottom: number, size: number) {
  const b = e.elements.find((x): x is Body => x.kind === "body")!;
  const tg: Target = { id: "TG", kind: "target", x: b.x + d, y: b.y + bottom, width: size, vertical: true };
  const exp = { ...e, elements: [...e.elements, tg] };
  const sim = new Sim(exp);
  sim.runTo(200);
  return { exp, sim, b, tg, o: targetOutcome(sim, sim.bodyIndex(b.id), tg) };
}

describe("a target standing up", () => {
  const e = projectile();
  const b = e.elements.find((x): x is Body => x.kind === "body")!;
  const a = (b.v0Angle * Math.PI) / 180;
  const yAt = (x: number) => x * Math.tan(a) - (e.g * x * x) / (2 * b.v0 ** 2 * Math.cos(a) ** 2);
  const range = (b.v0 ** 2 * Math.sin(2 * a)) / e.g;
  const d = range * 0.7;

  it("hit: at the height of the parabola, and the run stops on it", () => {
    const { sim, o, tg } = withBoard(e, d, yAt(d) - 0.5, 2);
    expect(o.kind).toBe("in");
    if (o.kind === "in") expect(o.off).toBeCloseTo(-0.5, 2);
    expect(sim.impact!.on).toBe(tg.id);
    expect(sim.impact!.x).toBeCloseTo(tg.x, 9);
  });

  it("passes under it, by the gap to its bottom", () => {
    const { o, sim, tg } = withBoard(e, d, yAt(d) + 1, 2);
    expect(o.kind).toBe("low");
    if (o.kind === "low") expect(o.d).toBeCloseTo(1, 2);
    expect(sim.impact!.on).not.toBe(tg.id);
  });

  it("passes over it, by the gap to its top", () => {
    const { o } = withBoard(e, d, yAt(d) - 3, 2);
    expect(o.kind).toBe("high");
    if (o.kind === "high") expect(o.d).toBeCloseTo(1, 2);
  });

  it("too far: the ball comes down before it", () => {
    const { o, sim, tg } = withBoard(e, range + 5, -10, 30);
    expect(o.kind).toBe("short");
    if (o.kind === "short") expect(o.d).toBeCloseTo(tg.x - sim.impact!.x, 9);
  });

  it("its handle is at its top: dragged, it sets its height", () => {
    const tg: Target = { id: "TG", kind: "target", x: 3, y: 1, width: 2, vertical: true };
    expect(handlesOf(tg, e, 0.001, 1)).toEqual([{ key: "end", p: { x: 3, y: 3 } }]);
  });
});
