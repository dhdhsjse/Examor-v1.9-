import { describe, expect, it } from "vitest";
import { phaseAt } from "../core/clock";
import { levelPath } from "../core/lesson";
import { fmtLength, niceLength, ramp, rng, seg } from "../core/math";
import { DURATION, PHASES } from "../lessons/proteins/timing";

describe("time helpers", () => {
  it("seg and ramp stay in 0…1", () => {
    expect(seg(-5, 0, 10)).toBe(0);
    expect(seg(5, 0, 10)).toBe(0.5);
    expect(seg(50, 0, 10)).toBe(1);
    expect(ramp(5, 0, 10)).toBe(0.5);
    expect(ramp(0, 3, 3)).toBe(0);
    expect(ramp(3, 3, 3)).toBe(1);
  });

  it("the seeded generator gives the same numbers for the same seed", () => {
    const a = rng(7);
    const b = rng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe("scale bar", () => {
  it("picks 1, 2 or 5 × 10ⁿ under the limit", () => {
    expect(niceLength(140e-9)).toBeCloseTo(100e-9);
    expect(niceLength(3.4e-6)).toBeCloseTo(2e-6);
    expect(niceLength(7e-6)).toBeCloseTo(5e-6);
  });
  it("writes lengths with their unit", () => {
    expect(fmtLength(5e-6)).toBe("5 µm");
    expect(fmtLength(200e-9)).toBe("200 nm");
    expect(fmtLength(2e-3)).toBe("2 mm");
  });
});

describe("protein synthesis timeline", () => {
  it("phases follow each other without gaps, from 0 to the end", () => {
    expect(PHASES[0].start).toBe(0);
    for (let i = 1; i < PHASES.length; i++) expect(PHASES[i].start).toBe(PHASES[i - 1].end);
    expect(PHASES[PHASES.length - 1].end).toBe(DURATION);
  });
  it("finds the phase going on", () => {
    expect(phaseAt(PHASES, 0).id).toBe("tx");
    expect(phaseAt(PHASES, 40).id).toBe("exit");
    expect(phaseAt(PHASES, 100).id).toBe("elong");
    expect(phaseAt(PHASES, DURATION).id).toBe("fold");
  });
  it("every phase has its name in the three languages", () => {
    for (const p of PHASES) for (const l of ["en", "fr", "ar"] as const) expect(p.name[l].length).toBeGreaterThan(0);
  });
});

describe("level paths", () => {
  it("go from the root down", () => {
    const lesson = {
      levels: {
        cell: { id: "cell", parent: undefined },
        nucleus: { id: "nucleus", parent: "cell" },
        transcription: { id: "transcription", parent: "nucleus" },
      },
    } as unknown as Parameters<typeof levelPath>[0];
    expect(levelPath(lesson, "transcription").map((l) => l.id)).toEqual(["cell", "nucleus", "transcription"]);
  });
});
