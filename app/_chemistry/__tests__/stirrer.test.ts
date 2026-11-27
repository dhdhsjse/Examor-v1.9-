import { describe, expect, it } from "vitest";
import { isStirred } from "../core/heat";
import { createLabStore } from "../core/store";

// A magnetic stirrer on a stand's base, a flask on it under the burette: a titration stirred.

describe("the stirrer under the burette", () => {
  it("goes on the stand's base; a flask goes on it, under the burette, and is stirred", () => {
    const s = createLabStore();
    s.actions.load({
      items: [
        { id: "st", kind: "stand", rel: { t: "table", x: 0 } },
        { id: "cl", kind: "clamp", rel: { t: "mounted", stand: "st", h: 450 } },
        { id: "bu", kind: "burette-25", rel: { t: "held", clamp: "cl", dy: -300 } },
        { id: "sti", kind: "stirrer", rel: { t: "table", x: 600 }, device: { on: true } },
        { id: "f", kind: "erlenmeyer-250", rel: { t: "table", x: 900 } },
        { id: "bal", kind: "balance", rel: { t: "table", x: 1300 } },
      ],
    });
    s.actions.drop([{ id: "sti", x: 125, b: 20 }]);
    const get = (id: string) => s.getSnapshot().bench.items.find((i) => i.id === id)!;
    expect(get("sti").rel).toMatchObject({ t: "on", target: "st" });
    s.actions.drop([{ id: "f", x: 125, b: 80 }]);
    expect(get("f").rel).toMatchObject({ t: "on", target: "sti" });
    expect(isStirred(s.getSnapshot().bench.items, "f")).toBe(true);
    // not on a balance
    s.actions.drop([{ id: "sti", x: 1300, b: 70 }]);
    expect(get("sti").rel.t).toBe("table");
  });
});
