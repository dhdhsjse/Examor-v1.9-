import { describe, expect, it } from "vitest";
import { colourTurns, drainCount, forgetColour, formationCount } from "../ui/formation";

// A precipitate forming: the scene replays its flakes falling each time more of it forms (not when a bench is opened),
// at most every 2.4 s while it keeps forming.

describe("precipitate forming (its flakes replayed)", () => {
  it("first sight: nothing; more of it: once; still forming: again only after a while; less: nothing", () => {
    expect(formationCount("x", 0.5, 0)).toBe(0);
    expect(formationCount("x", 0.5, 100)).toBe(0);
    expect(formationCount("x", 0.6, 200)).toBe(1);
    expect(formationCount("x", 0.6, 200)).toBe(1); // drawn twice: the same
    expect(formationCount("x", 0.7, 1000)).toBe(1);
    expect(formationCount("x", 0.8, 2700)).toBe(2);
    expect(formationCount("x", 0.3, 9000)).toBe(2);
    expect(formationCount("y", 0, 0)).toBe(0);
    expect(formationCount("y", 0.1, 10)).toBe(1);
  });
});

describe("a pipette emptying (its liquid drawn sinking)", () => {
  it("first sight: nothing; emptied: once, from what it held; filled again: no new count", () => {
    expect(drainCount("p", 10.05)).toEqual({ n: 0, from: 10.05 });
    expect(drainCount("p", 0.05)).toEqual({ n: 1, from: 10.05 });
    expect(drainCount("p", 0.05)).toEqual({ n: 1, from: 10.05 });
    expect(drainCount("p", 10.05).n).toBe(1);
    expect(drainCount("p", 4.05)).toEqual({ n: 2, from: 10.05 });
  });
});

describe("a liquid's colour turning (a ring of the new colour)", () => {
  it("first sight: nothing; a clear change: once; small steps add up; emptied and refilled: a first sight again", () => {
    expect(colourTurns("k", "rgb(209 230 247)", 0)).toBe(0);
    expect(colourTurns("k", "rgb(209 230 247)", 100)).toBe(0);
    expect(colourTurns("k", "rgb(230 120 200)", 200)).toBe(1); // colourless → pink
    expect(colourTurns("k", "rgb(225 125 200)", 2000)).toBe(1);
    expect(colourTurns("k", "rgb(240 160 210)", 3000)).toBe(1);
    expect(colourTurns("k", "rgb(209 230 247)", 5000)).toBe(2); // back to colourless
    forgetColour("k");
    expect(colourTurns("k", "rgb(60 60 200)", 6000)).toBe(0);
  });
});
