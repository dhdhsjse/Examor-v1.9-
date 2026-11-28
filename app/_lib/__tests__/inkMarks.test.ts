import { describe, expect, it } from "vitest";
import { eraseMarks, finishMark, markPoints, readInk, toScene, toScreen, type InkView } from "../ink/marks";

// The Mechanics Lab's view: metres, y up, 50 px per metre, (0, 0) at the middle of an 800×600 scene.
const MECH: InkView = { a: 50, d: -50, e: 400, f: 300 };
// The Chemistry Lab's view: millimetres, y down, 1.1 px per mm.
const CHEM: InkView = { a: 1.1, d: 1.1, e: 100, f: 50 };
// Space: kilometres of metres, a millionth of a pixel per metre.
const SPACE: InkView = { a: 1e-6, d: -1e-6, e: 400, f: 300 };

const pencil = { tool: "pencil" as const, color: "#262626", size: 4, smoothing: 0 as const };
/** a straight stroke on the screen from (x0, y) to (x1, y) */
const across = (view: InkView, x0: number, x1: number, y: number) => {
  const pts = [];
  for (let x = x0; x <= x1; x += 2) pts.push({ x, y, p: 0.7 });
  return finishMark(pts, view, pencil)!;
};

describe("marks over a lab's scene", () => {
  it("a stroke is kept in the scene's units, its width too", () => {
    const m = across(MECH, 400, 500, 300);
    expect(m.px).toBe(50);
    expect(m.size).toBeCloseTo(4 / 50);
    const pts = markPoints(m);
    // from (0, 0) m to (2, 0) m
    expect(pts[0].x).toBeCloseTo(0, 2);
    expect(pts[pts.length - 1].x).toBeCloseTo(2, 2);
    for (const q of pts) expect(q.y).toBeCloseTo(0, 2);
  });

  it("goes back to the same place on the screen", () => {
    for (const v of [MECH, CHEM, SPACE]) {
      const m = across(v, 300, 420, 200);
      const ends = [markPoints(m)[0], markPoints(m).at(-1)!].map((q) => toScreen(v, q.x, q.y));
      expect(ends[0].x).toBeCloseTo(300, 1);
      expect(ends[1].x).toBeCloseTo(420, 1);
      expect(ends[0].y).toBeCloseTo(200, 1);
      const back = toScene(v, ends[0].x, ends[0].y);
      expect(toScreen(v, back.x, back.y).x).toBeCloseTo(300, 1);
    }
  });

  it("the real eraser cuts a stroke in two where it goes, the pieces stay in place", () => {
    for (const v of [MECH, CHEM, SPACE]) {
      const m = across(v, 100, 300, 200);
      const out = eraseMarks([m], [{ x: 200, y: 190 }, { x: 200, y: 210 }], 10, "partial", v)!;
      expect(out).toHaveLength(2);
      expect(out[0].id).toBe(m.id);
      expect(out[1].id).not.toBe(m.id);
      const xs = out.map((p) => markPoints(p).map((q) => toScreen(v, q.x, q.y).x));
      expect(Math.max(...xs[0])).toBeLessThan(195);
      expect(Math.min(...xs[1])).toBeGreaterThan(205);
      expect(Math.min(...xs[0])).toBeCloseTo(100, 0);
    }
  });

  it("the stroke eraser takes the whole stroke; far from it nothing changes", () => {
    const a = across(MECH, 100, 300, 200);
    const b = across(MECH, 100, 300, 400);
    expect(eraseMarks([a, b], [{ x: 150, y: 200 }], 6, "stroke", MECH)).toEqual([b]);
    expect(eraseMarks([a, b], [{ x: 600, y: 50 }], 6, "partial", MECH)).toBeNull();
  });

  it("what is read back from a file: broken marks are left out", () => {
    const m = across(CHEM, 0, 50, 0);
    expect(readInk([m, { ...m, tool: "crayon" }, { ...m, size: -1 }, { ...m, adj: ["x"] }, null, 3])).toEqual([m]);
    expect(readInk(undefined)).toEqual([]);
  });
});
