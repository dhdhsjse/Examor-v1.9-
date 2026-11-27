import { describe, expect, it } from "vitest";
import { FUSE, MCB, RCD, breakerDefaults, createProt, fuseDefaults, solveSwitch, switchDefaults, timeTo } from "../study/p6";

const run = (p: ReturnType<typeof createProt>, s: number, part: "fuse" | "breaker", fuse = fuseDefaults(), br = breakerDefaults()) => {
  for (let n = 0; n < s * 60; n++) p.advance(1 / 60, part, fuse, br, n * 17);
};

describe("study of parts: fuse, breaker, switches", () => {
  it("a fuse never melts at its rating, melts sooner the larger the current", () => {
    expect(timeTo(1, 1, FUSE.limit, FUSE.melt, 0.5)).toBe(Infinity);
    expect(timeTo(1.4, 1, FUSE.limit, FUSE.melt, 0.5)).toBe(Infinity);
    const t2 = timeTo(2, 1, FUSE.limit, FUSE.melt, 0.5);
    const t10 = timeTo(10, 1, FUSE.limit, FUSE.melt, 0.5);
    expect(t2).toBeGreaterThan(0.2);
    expect(t10).toBeLessThan(0.02);
    expect(t10).toBeLessThan(t2);
  });

  it("the fuse's wire heats, then melts and opens the circuit; a new one starts cold", () => {
    const p = createProt();
    run(p, 3, "fuse", { ...fuseDefaults(), k: 1, on: true });
    expect(p.get().open).toBe(false);
    expect(p.get().temp).toBeGreaterThan(400);
    run(p, 2, "fuse", { ...fuseDefaults(), k: 3, on: true });
    expect(p.get()).toMatchObject({ open: true, why: "melt", i: 0 });
    p.reset();
    expect(p.get().open).toBe(false);
    expect(p.get().temp).toBe(20);
  });

  it("the MCB trips thermally after a while, magnetically at once", () => {
    const p = createProt();
    run(p, 20, "breaker", undefined, { ...breakerDefaults(), k: 1, on: true });
    expect(p.get().open).toBe(false);
    run(p, 30, "breaker", undefined, { ...breakerDefaults(), k: 2, on: true });
    expect(p.get()).toMatchObject({ open: true, why: "thermal" });
    const q = createProt();
    run(q, 0.05, "breaker", undefined, { ...breakerDefaults(), k: MCB.magnetic, on: true });
    expect(q.get()).toMatchObject({ open: true, why: "magnetic" });
    // switched back on at once, while the bimetal is still hot, it trips again within a couple of seconds
    const r = createProt();
    run(r, 8, "breaker", undefined, { ...breakerDefaults(), k: 2, on: true });
    expect(r.get().why).toBe("thermal");
    r.reset(true);
    run(r, 2.5, "breaker", undefined, { ...breakerDefaults(), k: 2, on: true });
    expect(r.get().open).toBe(true);
    // left to cool down, it holds again
    expect(p.get().temp).toBeLessThan(40);
  });

  it("the residual-current device trips from 30 mA of leak, and on its test button", () => {
    const p = createProt();
    run(p, 1, "breaker", undefined, { ...breakerDefaults(), model: "rcd", leak: 0.02, on: true });
    expect(p.get().open).toBe(false);
    expect(p.get().i).toBe(RCD.load);
    run(p, 0.1, "breaker", undefined, { ...breakerDefaults(), model: "rcd", leak: 0.03, on: true });
    expect(p.get()).toMatchObject({ open: true, why: "leak" });
    p.reset();
    p.trip("test");
    expect(p.get().why).toBe("test");
  });

  it("a lamp lights when the switch is closed; two two-way switches on the same position light it", () => {
    expect(solveSwitch({ ...switchDefaults(), closed: false }).lit).toBe(false);
    expect(solveSwitch({ ...switchDefaults(), closed: true })).toMatchObject({ lit: true });
    expect(solveSwitch({ ...switchDefaults(), closed: false }).u).toBe(4.5);
    const tw = { ...switchDefaults(), model: "twoway" as const };
    expect(solveSwitch({ ...tw, closed: false, other: false }).lit).toBe(true);
    expect(solveSwitch({ ...tw, closed: true, other: false }).lit).toBe(false);
    expect(solveSwitch({ ...tw, closed: true, other: true }).lit).toBe(true);
  });
});
