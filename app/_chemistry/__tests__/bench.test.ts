import { describe, expect, it } from "vitest";
import { CLAMP, SPECS, STAND } from "../catalog/glass";
import { SHELF } from "../catalog/shelf";
import { addItem, boxOf, copyItems, deleteItems, dropItems, duplicateItems, layout, pasteItems, readItems, type Item } from "../core/bench";
import { createLabStore, readBench } from "../core/store";

// How things rest on the bench: gravity, the table, the stand's base, clamps on the rod, held in the jaws, tubes in the rack,
// funnels and pipettes in openings, what cannot stand lying down; moving, deleting, duplicating, copying; undo.

const put = (items: Item[], kind: string, x: number, b = 100) => addItem(items, kind, x, b);
const rel = (items: Item[], id: string) => items.find((i) => i.id === id)!.rel;
const pose = (items: Item[], id: string) => layout(items).get(id)!;

/** a stand at x = 0 with its clamp at 300 mm */
const withStand = () => put([], "stand", 0);

describe("the shelf and the bench agree", () => {
  it("every placeable kind is on the shelf (glassware, tools, and the reagents' bottles)", () => {
    for (const kind of Object.keys(SPECS)) {
      const s = SHELF.find((i) => i.id === kind);
      expect(s, kind).toBeDefined();
      expect(["glassware", "tools", "reagents", "instruments"]).toContain(s!.tab);
      if (s!.tab === "reagents") expect(["bottle", "jar", "dropper", "strip"]).toContain(SPECS[kind].family);
    }
  });
});

describe("letting go: gravity", () => {
  it("a beaker falls onto the table where it was let go", () => {
    const { items, ids } = put([], "beaker-250", 300, 250);
    expect(rel(items, ids[0])).toEqual({ t: "table", x: 300 });
    expect(pose(items, ids[0])).toMatchObject({ x: 300, b: 0, lying: false });
  });

  it("what cannot stand (a burette, a pipette, a loose test tube) lies down on the table", () => {
    for (const kind of ["burette-25", "pipette-10", "test-tube", "funnel"]) {
      const { items, ids } = put([], kind, 500);
      expect(rel(items, ids[0]).t, kind).toBe("lying");
      expect(pose(items, ids[0]).lying).toBe(true);
    }
  });

  it("two things never stand in the same place: the second moves aside to the nearest free spot", () => {
    let r = put([], "beaker-250", 300);
    r = put(r.items, "beaker-250", 310);
    const [a, b] = r.items.map((i) => boxOf(i, pose(r.items, i.id)));
    expect(b.x0 >= a.x1 || b.x1 <= a.x0).toBe(true);
    expect(Math.abs(pose(r.items, r.ids[0]).x - 310)).toBeLessThan(80);
  });
});

describe("the stand", () => {
  it("comes with its clamp on the rod at 300 mm, reaching to the right", () => {
    const { items, ids } = withStand();
    expect(ids).toHaveLength(2);
    expect(rel(items, ids[1])).toEqual({ t: "mounted", stand: ids[0], h: 300 });
    expect(pose(items, ids[1])).toMatchObject({ x: 0, b: 300, dir: 1 });
  });

  it("an Erlenmeyer let go over its base stands on the base", () => {
    let r = withStand();
    const stand = r.ids[0];
    r = put(r.items, "erlenmeyer-250", CLAMP.reach, 40); // below the jaws (let go at their height, its neck would be gripped)
    expect(rel(r.items, r.ids[0])).toEqual({
      t: "on",
      target: stand,
      dx: CLAMP.reach,
    });
    expect(pose(r.items, r.ids[0]).b).toBe(STAND.baseH);
  });

  it("a burette let go at the jaws is held by the clamp, gripped where it was let go; moving the stand moves both", () => {
    let r = withStand();
    const [stand, clamp] = r.ids;
    r = put(r.items, "burette-25", CLAMP.reach + 10, 0); // its bottom at the table: the jaws at 300 grip it 300 mm up
    const bur = r.ids[0];
    expect(rel(r.items, bur)).toEqual({ t: "held", clamp, dy: -300 });
    expect(pose(r.items, bur)).toMatchObject({ x: CLAMP.reach, b: 0 });
    const moved = dropItems(r.items, [{ id: stand, x: 400, b: 0 }]);
    expect(pose(moved, stand).x).toBe(400);
    expect(pose(moved, clamp).x).toBe(400);
    expect(pose(moved, bur)).toMatchObject({ x: 400 + CLAMP.reach, b: 0 });
  });

  it("a clamp holds one thing; the second one lies down", () => {
    let r = withStand();
    r = put(r.items, "burette-25", CLAMP.reach, 0);
    r = put(r.items, "test-tube", CLAMP.reach, 250);
    expect(rel(r.items, r.ids[0]).t).toBe("lying");
  });

  it("a second clamp put against the rod goes on it, at the height it was let go", () => {
    let r = withStand();
    const stand = r.ids[0];
    r = put(r.items, "clamp", 15, 450);
    expect(rel(r.items, r.ids[0])).toEqual({ t: "mounted", stand, h: 450 });
    r = put(r.items, "clamp", 600, 450);
    expect(rel(r.items, r.ids[0]).t).toBe("table");
  });

  it("deleting the stand takes its clamps; what they held falls", () => {
    let r = withStand();
    const [stand] = r.ids;
    r = put(r.items, "burette-25", CLAMP.reach, 0);
    r = put(r.items, "beaker-250", 60, 100);
    const left = deleteItems(r.items, [stand]);
    expect(left.map((i) => i.kind).sort()).toEqual(["beaker-250", "burette-25"]);
    expect(left.find((i) => i.kind === "burette-25")!.rel.t).toBe("lying");
    expect(left.find((i) => i.kind === "beaker-250")!.rel.t).toBe("table");
  });
});

describe("the test-tube rack", () => {
  it("a tube let go over a slot stands in it; a taken slot sends it to the next one", () => {
    let r = put([], "tube-rack", 0);
    const rack = r.ids[0];
    r = put(r.items, "test-tube", -14, 120);
    expect(rel(r.items, r.ids[0])).toEqual({ t: "slot", rack, slot: 2 });
    r = put(r.items, "test-tube", -14, 120);
    expect(rel(r.items, r.ids[0]).t).not.toEqual("slot");
  });
});

describe("openings", () => {
  it("a funnel's stem goes into a volumetric flask's neck; a pipette goes down into a beaker, not down a burette", () => {
    let r = put([], "volumetric-100", 0);
    const flask = r.ids[0];
    r = put(r.items, "funnel", 2, 200);
    expect(rel(r.items, r.ids[0])).toEqual({ t: "in", target: flask });
    expect(pose(r.items, r.ids[0]).b).toBe(SPECS["volumetric-100"].h - SPECS.funnel.insert!.depth!);
    r = put(r.items, "beaker-250", 300);
    const beaker = r.ids[0];
    r = put(r.items, "pipette-10", 305, 150);
    expect(rel(r.items, r.ids[0])).toEqual({ t: "in", target: beaker });
  });
});

describe("editing", () => {
  it("duplicate copies a stand with its clamp and what it holds, to the right", () => {
    let r = withStand();
    r = put(r.items, "burette-25", CLAMP.reach, 0);
    const d = duplicateItems(r.items, [r.items[0].id]);
    expect(d.items).toHaveLength(6);
    const copy = d.ids[0];
    expect(pose(d.items, copy).x).toBeGreaterThan(200);
    expect(d.items.filter((i) => i.rel.t === "held")).toHaveLength(2);
  });

  it("copy and paste, twice, give two more copies", () => {
    const r = put([], "beaker-100", 0);
    const clip = copyItems(r.items, r.ids);
    const p1 = pasteItems(r.items, clip);
    const p2 = pasteItems(p1.items, clip);
    expect(p2.items).toHaveLength(3);
    expect(new Set(p2.items.map((i) => i.id)).size).toBe(3);
  });

  it("locked items do not move and are not deleted", () => {
    const r = put([], "beaker-250", 0);
    const locked = r.items.map((i) => ({ ...i, locked: true }));
    expect(dropItems(locked, [{ id: r.ids[0], x: 500, b: 0 }])).toEqual(locked);
    expect(deleteItems(locked, r.ids)).toEqual(locked);
  });
});

describe("the store", () => {
  it("adds, selects, moves, deletes, undoes and redoes", () => {
    const s = createLabStore();
    s.actions.addItem("beaker-250", 100, 50);
    const id = s.getSnapshot().selection[0];
    expect(s.getSnapshot().bench.items).toHaveLength(1);
    s.actions.drop([{ id, x: 400, b: 0 }]);
    expect(s.getSnapshot().bench.items[0].rel).toEqual({ t: "table", x: 400 });
    s.actions.deleteSelected();
    expect(s.getSnapshot().bench.items).toHaveLength(0);
    s.actions.undo();
    expect(s.getSnapshot().bench.items[0].rel).toEqual({ t: "table", x: 400 });
    s.actions.undo();
    expect(s.getSnapshot().bench.items[0].rel).toEqual({ t: "table", x: 100 });
    s.actions.redo();
    s.actions.redo();
    expect(s.getSnapshot().bench.items).toHaveLength(0);
    expect(s.getSnapshot()).toMatchObject({ canUndo: true, canRedo: false });
  });

  it("turning a stand round turns what stands on its base; a clamp's height stays on the rod", () => {
    const s = createLabStore();
    s.actions.addItem("stand", 0, 0);
    const [stand] = s.getSnapshot().selection;
    s.actions.addItem("beaker-100", 100, 100);
    s.actions.setFlip(stand, true);
    const items = s.getSnapshot().bench.items;
    expect(layout(items).get(items[2].id)!.x).toBe(-100);
    s.actions.setClampHeight(items[1].id, 2000);
    expect(s.getSnapshot().bench.items[1].rel).toMatchObject({
      h: STAND.clampMax,
    });
  });

  it("a saved bench is read back; unknown or broken items are left out", () => {
    const doc = readBench({
      title: "Titrage",
      level: "2",
      look: "exam",
      labels: false,
      items: [
        { id: "i1", kind: "beaker-250", rel: { t: "table", x: 5 } },
        { id: "i2", kind: "spaceship", rel: { t: "table", x: 5 } },
        { id: "i3", kind: "funnel", rel: { t: "in", target: "i9" } },
        { id: "i4", kind: "test-tube", rel: { t: "nowhere" } },
      ],
    });
    expect(doc).toMatchObject({
      title: "Titrage",
      level: "2",
      look: "exam",
      labels: false,
    });
    expect(doc.items.map((i) => i.id)).toEqual(["i1", "i3"]);
    expect(doc.items[1].rel).toEqual({ t: "table", x: 0 });
    expect(readItems("nope")).toEqual([]);
    expect(readBench(null).items).toEqual([]);
  });
});
