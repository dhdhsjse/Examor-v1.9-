import { beforeEach, describe, expect, it } from "vitest";
import { isPlaceable } from "../catalog/glass";
import { SHELF } from "../catalog/shelf";
import { layout, type Item } from "../core/bench";
import { volumeOf } from "../core/contents";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { labStore } from "../core/store";
import { ACTION_TOOLS, isActionTool, itemAt, runActionTool } from "../ui/actionTools";
import { ui } from "../ui/uiState";

// The shelf's tools that are actions, not things on the bench: let go on the bench (or on something there) they start what
// they do.

const items: Item[] = [
  { id: "k", kind: "beaker-250", rel: { t: "table", x: 0 }, content: pourFromRecipe(RECIPES.water, 150) },
  { id: "p", kind: "pipette-10", rel: { t: "in", target: "k" } },
  { id: "probe", kind: "ph-probe", rel: { t: "table", x: 300 } },
  { id: "j", kind: "nacl-solid", rel: { t: "table", x: 450 } },
  { id: "f", kind: "erlenmeyer-250", rel: { t: "table", x: 600 } },
  { id: "st", kind: "stopper-1", rel: { t: "in", target: "f" } },
  { id: "k2", kind: "beaker-250", rel: { t: "table", x: 800 }, content: pourFromRecipe(RECIPES.cuso4, 150, 0.5) },
];
const centre = (id: string) => {
  const its = labStore.getSnapshot().bench.items;
  const p = layout(its).get(id)!;
  return { x: p.x, y: p.b + 20 };
};

describe("the action tools", () => {
  beforeEach(() => {
    labStore.actions.load({ items });
    labStore.actions.pause();
    ui.set({ tool: "select", pour: null, connectFrom: null });
  });

  it("every shelf item can be put on the bench or is an action tool", () => {
    for (const s of SHELF) expect(isPlaceable(s.id) || isActionTool(s.id), s.id).toBe(true);
    expect(ACTION_TOOLS.length).toBe(7);
  });

  it("what is under a point: the smallest thing there (the pipette before its beaker)", () => {
    const its = labStore.getSnapshot().bench.items;
    expect(itemAt(its, 0, 60)!.id).toBe("p");
    expect(itemAt(its, 0, 60, (i) => i.kind.startsWith("beaker"))!.id).toBe("k");
    expect(itemAt(its, 2000, 50)).toBeUndefined();
  });

  it("the cable and the delivery tube: the Connect tool, from the probe or the stopper let go on", () => {
    runActionTool("cable", centre("probe"));
    expect(ui.get().tool).toBe("connect");
    expect(ui.get().connectFrom).toBe("probe");
    runActionTool("delivery-tube", centre("f"));
    expect(ui.get().connectFrom).toBe("st");
    runActionTool("cable");
    expect(ui.get().connectFrom).toBeNull();
    // a flask closed with the solid stopper: the tube from it too, and laid, it becomes the one-hole stopper
    labStore.actions.load({ items: [...items.filter((i) => i.id !== "st"), { id: "s0", kind: "stopper-0", rel: { t: "in", target: "f" } }] });
    runActionTool("delivery-tube", centre("f"));
    expect(ui.get().tool).toBe("connect");
    expect(ui.get().connectFrom).toBe("s0");
    labStore.actions.pipe("s0", "k");
    const s0 = labStore.getSnapshot().bench.items.find((i) => i.id === "s0")!;
    expect(s0.kind).toBe("stopper-1");
    expect(s0.tubes).toEqual(["k"]);
    labStore.actions.undo();
    expect(labStore.getSnapshot().bench.items.find((i) => i.id === "s0")!.kind).toBe("stopper-0");
  });

  it("the spatula on a jar: pouring from it; the pipette filler on a pipette: it fills", () => {
    runActionTool("spatula", centre("j"));
    expect(ui.get().tool).toBe("pour");
    expect(ui.get().pour?.source).toBe("j");
    runActionTool("pipette-filler", { x: 0, y: 200 });
    expect(volumeOf(labStore.getSnapshot().bench.items.find((i) => i.id === "p")!.content)).toBeGreaterThan(10);
  });

  it("the stopwatch starts and stops the clock; the electrolyser puts graphite electrodes into the beaker", () => {
    runActionTool("stopwatch");
    expect(labStore.getSnapshot().clock.playing).toBe(true);
    runActionTool("stopwatch");
    expect(labStore.getSnapshot().clock.playing).toBe(false);
    // (the first beaker has a pipette in it: they do not share; the second one)
    runActionTool("electrolyser", { x: 800, y: 120 });
    const el = labStore.getSnapshot().bench.items.find((i) => i.kind === "graphite-electrodes")!;
    expect(el.rel).toMatchObject({ t: "in", target: "k2" });
  });
});
