import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createShown } from "../core/shown";
import { createLabStore } from "../core/store";

// What the screen shows of the store on a weak computer: what the user does at once, what the running clock does as often
// as the screen can draw it.

describe("what the screen shows", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** a store, what is shown of it, and a screen that takes `cost` ms to draw each change */
  const setUp = (cost: number) => {
    const store = createLabStore();
    let t = 0;
    const shown = createShown(store, () => t);
    let drawn = 0;
    shown.subscribe(() => {
      drawn++;
      t += cost;
    });
    const later = async (ms: number) => {
      t += ms;
      await vi.advanceTimersByTimeAsync(ms);
    };
    return { store, shown, drawn: () => drawn, later };
  };

  it("what the user does is shown at once", async () => {
    const { store, shown, drawn } = setUp(80);
    store.actions.addItem("beaker-100", 0, 0);
    expect(shown.get()).toBe(store.getSnapshot());
    store.actions.addItem("beaker-250", 200, 0);
    expect(shown.get()).toBe(store.getSnapshot());
    expect(drawn()).toBe(2);
  });

  it("on a slow screen, the clock's changes wait (most of the time stays free), and none is lost", async () => {
    const { store, shown, drawn, later } = setUp(80);
    store.actions.play();
    await later(1);
    const before = drawn();
    // 20 frames of the clock in a row
    for (let k = 0; k < 20; k++) {
      shown.byClock(() => store.actions.advanceReal(0.1));
      await later(16);
    }
    // (each drawing takes 80 ms: shown at most every 160 ms or so, not 20 times)
    expect(drawn() - before).toBeLessThan(6);
    await later(300);
    expect(shown.get()).toBe(store.getSnapshot());
    expect(store.getSnapshot().clock.ticks).toBeGreaterThan(0);
  });

  it("on a fast screen, every change of the clock is shown", async () => {
    const { store, shown, drawn, later } = setUp(1);
    store.actions.play();
    await later(1);
    const before = drawn();
    for (let k = 0; k < 10; k++) {
      shown.byClock(() => store.actions.advanceReal(0.1));
      await later(16);
    }
    expect(drawn() - before).toBe(10);
  });

  it("a click while the clock's change waits shows it all at once", async () => {
    const { store, shown, later } = setUp(80);
    store.actions.play();
    await later(1);
    shown.byClock(() => store.actions.advanceReal(0.1));
    shown.byClock(() => store.actions.advanceReal(0.1));
    expect(shown.get()).not.toBe(store.getSnapshot());
    store.actions.select([]);
    store.actions.addItem("beaker-100", 0, 0);
    expect(shown.get()).toBe(store.getSnapshot());
  });
});
