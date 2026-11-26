import { describe, expect, it } from "vitest";
import { solidMass, volumeOf } from "../core/contents";
import { createLabStore } from "../core/store";

// The fast pour: exactly the amount asked, at once, one Undo step; what overflows still spills.

const bench = () => {
  const s = createLabStore();
  s.actions.load({
    items: [
      { id: "bottle", kind: "hcl", rel: { t: "table", x: 0 } },
      { id: "tube", kind: "test-tube", rel: { t: "slot", rack: "rack", slot: 0 } },
      { id: "rack", kind: "tube-rack", rel: { t: "table", x: 200 } },
      { id: "b", kind: "beaker-100", rel: { t: "table", x: 400 } },
      { id: "jar", kind: "nacl-solid", rel: { t: "table", x: 500 } },
    ],
  });
  return s;
};
const item = (s: ReturnType<typeof bench>, id: string) => s.getSnapshot().bench.items.find((i) => i.id === id)!;

describe("the fast pour", () => {
  it("exactly the amount, even into a narrow tube without a funnel; one Undo step", () => {
    const s = bench();
    s.actions.pourExact("bottle", "tube", 7.5);
    expect(volumeOf(item(s, "tube").content)).toBeCloseTo(7.5, 9);
    expect(s.getSnapshot().bench.spills).toHaveLength(0);
    s.actions.undo();
    expect(item(s, "tube").content).toBeUndefined();
  });
  it("past the brim it overflows; a solid by mass; nothing for nothing", () => {
    const s = bench();
    s.actions.pourExact("bottle", "b", 500);
    expect(s.getSnapshot().bench.spills.length).toBe(1);
    expect(s.getSnapshot().bench.events.some((e) => e.type === "overflow")).toBe(true);
    s.actions.pourExact("jar", "b", 0.585);
    expect(solidMass(item(s, "b").content) + (item(s, "b").content!.solutes["Na+"] ?? 0) * 58.44).toBeCloseTo(0.585, 6);
    const before = s.getSnapshot().bench;
    s.actions.pourExact("bottle", "b", 0);
    s.actions.pourExact("bottle", "b", Number.NaN);
    expect(s.getSnapshot().bench).toBe(before);
  });
});
