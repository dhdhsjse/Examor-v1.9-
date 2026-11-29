import { describe, expect, it } from "vitest";
import { distanceGrid } from "../player/diorama/core/distance";
import { distTo, smooth, type V2 } from "../player/diorama/core/lines";

// The fast distance grid (diorama/core/distance.ts) against the slow exact one it replaced: every grid point measured against every
// point of the lines. Same values to well under a metre, so the scattering that reads them (palms, fields, houses) does not move.

const RIVER = smooth([[2900, -22000], [2400, -9000], [2100, -3800], [1980, -900], [2220, 1600], [2500, 4400], [3900, 9000], [3500, 22000]], 40);
const CANALS = [
  smooth([[-22000, 2300], [-6000, 2000], [-1400, 1560], [1300, 1520], [2000, 1560]], 30),
  smooth([[-22000, 4300], [-2500, 3620], [1400, 3300], [2050, 3150]], 30),
];
const exact = (lines: readonly (readonly V2[])[], x: number, z: number) => Math.min(...lines.map((l) => distTo(l, x, z)));

describe("diorama distance grid", () => {
  for (const [name, lines] of [["river", [RIVER]], ["canals", CANALS]] as const)
    it(`matches the exact distance at every node (${name})`, () => {
      for (const [half, cell] of [
        [3600, 40],
        [22000, 300],
      ]) {
        const d = distanceGrid(lines, half, cell);
        let worst = 0;
        for (let z = -half; z <= half; z += cell * 3) for (let x = -half; x <= half; x += cell * 3) worst = Math.max(worst, Math.abs(d(x, z) - exact(lines, x, z)));
        expect(worst).toBeLessThan(0.5);
      }
    });

  it("counts a line just outside the square", () => {
    // a straight line 200 m beyond the square's east edge: points by that edge are 200 m from it
    const line: V2[] = [
      [1200, -2000],
      [1200, 2000],
    ];
    const d = distanceGrid([line], 1000, 50, 1000);
    expect(d(1000, 0)).toBeCloseTo(200, 0);
    expect(d(0, 0)).toBeCloseTo(1200, 0);
  });
});
