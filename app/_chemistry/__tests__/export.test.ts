import { describe, expect, it } from "vitest";
import { graphPicture } from "../core/graphPicture";
import { twoLines } from "../core/graphTools";

// Step 12: the graph as a picture (a standalone SVG for exam sheets).

describe("the graph as a picture", () => {
  const rows = Array.from({ length: 21 }, (_, k) => ({ x: k, y: k <= 12 ? 10 - 0.4 * k : 5.2 + 0.6 * (k - 12) }));
  it("a whole SVG, white, with its axes' names and its title (written safely)", () => {
    const p = graphPicture({ rows, line: false, xLabel: "V (mL)", yLabel: "σ (S/m)", title: 'Dosage <HCl> & "NaOH"' });
    expect(p.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(p.svg).toContain('fill="#ffffff"');
    expect(p.svg).toContain("Dosage &lt;HCl&gt; &amp; &quot;NaOH&quot;");
    expect(p.svg).toContain("V (mL)");
    expect(p.svg).toContain("σ (S/m)");
    expect(p.svg.match(/<circle /g)!.length).toBe(rows.length); // points one by one
    expect(p.w / p.h).toBeCloseTo(720 / 440, 6);
  });
  it("over time a line; the tools' lines and points drawn too", () => {
    const r = twoLines(rows)!;
    const p = graphPicture({
      rows,
      line: true,
      xLabel: "t (s)",
      yLabel: "y",
      marks: { lines: [r.l1, r.l2], points: [{ x: r.x, y: r.y }], vx: [r.x] },
    });
    expect(p.svg).toContain("<polyline");
    expect(p.svg.match(/stroke="#2f6fab" stroke-width="1.6"/g)!.length).toBe(2);
    expect(p.svg).toContain('stroke-dasharray="5 4"');
    expect(p.svg.match(/<circle /g)!.length).toBe(1);
  });
});
