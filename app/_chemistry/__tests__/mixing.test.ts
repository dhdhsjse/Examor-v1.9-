import { describe, expect, it } from "vitest";
import { mix, volumeOf, type Content } from "../core/contents";
import { readSensor } from "../core/instruments";
import { colorOf, phOf } from "../core/measure";
import { bulkOf, isMixing, mixStep, pourIntoPlume } from "../core/mixing";
import { settle } from "../core/reactions";
import { DROPPERS, pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore, readBench } from "../core/store";

// Realistic mixing: a plume where it is poured (with some liquid drawn in), blending in by itself, fast when stirred, at
// once when swirled; solids dissolving bit by bit; probes reading the liquid low down; instant mixing unchanged.

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id] ?? DROPPERS[id], mL, C);
const pourIn = (...parts: Content[]) => parts.slice(1).reduce((a, b) => settle(mix(a, b), [a, b]), settle(mix(undefined, parts[0])));
const rgb = (c: string) => c.match(/\d+/g)!.map(Number);
/** hydrochloric acid with phenolphthalein, and `v` mL of sodium hydroxide already mixed in */
const titrated = (v: number) => pourIn(r("hcl", 20, 0.1), r("phenolphthalein", 0.15), ...(v ? [r("naoh", v, 0.1)] : []));
const drop = () => r("naoh", 0.05, 0.1);
const pink = (c: Content) => {
  const [R, G] = rgb(colorOf(c));
  return R - G > 40;
};

describe("a drop in a titration", () => {
  it("near the end, it turns pink where it falls; the rest stays acid; mixed in, the pink goes", () => {
    const c = pourIntoPlume(titrated(19.9), drop());
    expect(c.plume).toBeDefined();
    expect(pink({ ...c.plume!, liquids: c.plume!.liquids })).toBe(true);
    expect(phOf(bulkOf(c))!).toBeLessThan(5);
    let m = c;
    for (let k = 0; k < 200 && m.plume; k++) m = mixStep(m, 1, false);
    expect(m.plume).toBeUndefined();
    expect(pink(m)).toBe(false);
    // nothing lost: the sodium of the drop is all there
    expect(m.solutes["Na+"]).toBeCloseTo(0.00199 + 0.000005, 9);
  });
  it("early on, the drop's plume stays acid (no pink)", () => {
    const c = pourIntoPlume(titrated(5), drop());
    expect(pink({ ...c.plume!, liquids: c.plume!.liquids })).toBe(false);
  });
});

describe("on the bench", () => {
  const bench = (mixing: "instant" | "realistic", stirred = false) => {
    const s = createLabStore();
    s.actions.load({
      mixing,
      items: [
        ...(stirred ? [{ id: "st", kind: "stirrer", rel: { t: "table" as const, x: 0 }, device: { on: true } }] : []),
        {
          id: "b",
          kind: "beaker-100",
          rel: stirred ? { t: "on" as const, target: "st", dx: 0 } : { t: "table" as const, x: 0 },
          content: pourIn(r("water", 50)),
        },
        { id: "p", kind: "ph-probe", rel: { t: "in", target: "b" } },
        { id: "acid", kind: "hcl", rel: { t: "table", x: 300 }, bottle: { C: 1 } },
        { id: "jar", kind: "nacl-solid", rel: { t: "table", x: 400 } },
      ],
    });
    return s;
  };
  const b = (s: ReturnType<typeof bench>) => s.getSnapshot().bench.items.find((i) => i.id === "b")!;
  it("instant mixing: as before (no plume, the probe reads it at once)", () => {
    const s = bench("instant");
    s.actions.pourExact("acid", "b", 5);
    expect(b(s).content!.plume).toBeUndefined();
    expect(readSensor(s.getSnapshot().bench.items, "p")).toBeLessThan(1.5);
  });
  it("realistic: the probe low down does not see it yet; it blends in by itself, even with the clock paused", () => {
    const s = bench("realistic");
    s.actions.pourExact("acid", "b", 5);
    expect(b(s).content!.plume).toBeDefined();
    expect(readSensor(s.getSnapshot().bench.items, "p")).toBeGreaterThan(1.6);
    expect(s.getSnapshot().clock.playing).toBe(false);
    for (let k = 0; k < 400; k++) s.actions.advanceMixing(1);
    expect(b(s).content!.plume).toBeUndefined();
    expect(readSensor(s.getSnapshot().bench.items, "p")).toBeCloseTo(-Math.log10(5 / 55), 1);
  });
  it("swirled, it is mixed at once; on a running stirrer, as soon as it falls in", () => {
    const s = bench("realistic");
    s.actions.pourExact("acid", "b", 5);
    s.actions.swirl(["b"]);
    expect(b(s).content!.plume).toBeUndefined();
    // on a running stirrer: mixed in at once, like a swirl that never stops
    const t = bench("realistic", true);
    t.actions.pourExact("acid", "b", 5);
    expect(b(t).content!.plume).toBeUndefined();
    expect(readSensor(t.getSnapshot().bench.items, "p")).toBeCloseTo(-Math.log10(5 / 55), 1);
  });
  it("a solid dissolves bit by bit, faster when stirred; at once with instant mixing", () => {
    const s = bench("realistic");
    s.actions.pourExact("jar", "b", 1);
    expect(b(s).content!.solids?.["nacl-solid"]).toBeCloseTo(1, 6);
    for (let k = 0; k < 10; k++) s.actions.advanceMixing(1);
    const left = b(s).content!.solids?.["nacl-solid"] ?? 0;
    expect(left).toBeGreaterThan(0.3);
    expect(left).toBeLessThan(0.7);
    const t = bench("realistic", true);
    t.actions.pourExact("jar", "b", 1);
    for (let k = 0; k < 10; k++) t.actions.advanceMixing(1);
    expect(b(t).content!.solids?.["nacl-solid"] ?? 0).toBe(0);
    const u = bench("instant");
    u.actions.pourExact("jar", "b", 1);
    expect(b(u).content!.solids).toBeUndefined();
  });
  it("going back to instant mixing mixes everything; a plume is saved with the bench; pouring out mixes first", () => {
    const s = bench("realistic");
    s.actions.pourExact("acid", "b", 5);
    const back = readBench(JSON.parse(JSON.stringify(s.getSnapshot().bench)));
    expect(back.mixing).toBe("realistic");
    expect(back.items.find((i) => i.id === "b")!.content!.plume).toBeDefined();
    s.actions.addItem("beaker-250", 600, 0);
    const other = s.getSnapshot().bench.items.at(-1)!.id;
    s.actions.pourExact("b", other, 20);
    expect(isMixing(b(s).content)).toBe(false);
    expect(volumeOf(s.getSnapshot().bench.items.find((i) => i.id === other)!.content)).toBeCloseTo(20, 6);
    const t = bench("realistic");
    t.actions.pourExact("acid", "b", 5);
    t.actions.setMixing("instant");
    expect(b(t).content!.plume).toBeUndefined();
  });
});

describe("keeping a bench that keeps changing", () => {
  it("the autosave still writes every few seconds while it mixes (or a reaction runs)", async () => {
    const { vi } = await import("vitest");
    const { startAutosave } = await import("../core/autosave");
    vi.useFakeTimers();
    const s = createLabStore();
    const writes: unknown[] = [];
    const stop = startAutosave(s, async (_n, v) => void writes.push(v));
    for (let k = 0; k < 60; k++) {
      s.actions.setTitle(`t${k}`);
      vi.advanceTimersByTime(100);
    }
    expect(writes.length).toBeGreaterThanOrEqual(1);
    stop();
    vi.useRealTimers();
  });
});

describe("the ready titrations", () => {
  it("each one is stirred: the flask on a running stirrer on the stand's base, under the burette", async () => {
    const { allReady } = await import("../catalog/ready");
    const { isStirred } = await import("../core/heat");
    const { underTip } = await import("../core/pour");
    for (const id of ["colorimetric-titration", "conductimetric-titration", "permanganate-iron", "ph-titration"]) {
      const r = allReady().find((x) => x.id === id)!;
      const burette = r.items.find((i) => i.kind === "burette-25")!;
      const under = underTip(r.items, burette.id);
      expect(under, id).toBeTruthy();
      expect(isStirred(r.items, under!), id).toBe(true);
    }
  });
});
