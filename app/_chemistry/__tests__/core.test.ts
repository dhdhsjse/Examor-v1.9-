import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { startClock } from "../core/clock";
import { pathOf } from "../core/files";
import { createLabStore, readBench } from "../core/store";
import { MAX_TICKS_PER_ADVANCE, SLOW_FACTOR, TIMESTEP, formatClock, timeOf } from "../core/time";

// The clock against the decisions: fixed ticks (the same time gives the same state at any speed and frame rate), Play / Pause /
// Slow / Step / Reset, the speeds; the bench's settings; the lab's own files; and the lab kept apart from the rest of the app.

describe("time", () => {
  it("a tick is 0.1 s and time is computed from the tick count, never summed", () => {
    expect(TIMESTEP).toBe(0.1);
    expect(timeOf(3)).toBe(0.3);
    expect(timeOf(36000)).toBe(3600);
  });
  it("the clock reads mm:ss, then h:mm:ss", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(65.9)).toBe("01:05");
    expect(formatClock(3723)).toBe("1:02:03");
  });
});

describe("the clock", () => {
  it("opens paused at 0, ×10; real time does nothing while paused", () => {
    const s = createLabStore();
    expect(s.getSnapshot().clock).toMatchObject({
      t: 0,
      ticks: 0,
      playing: false,
      slow: false,
      timeScale: 10,
    });
    s.actions.advanceReal(1);
    expect(s.getSnapshot().clock.t).toBe(0);
  });

  it("playing at ×10, one real second is 10 simulated seconds (100 ticks)", () => {
    const s = createLabStore();
    s.actions.play();
    s.actions.advanceReal(1);
    expect(s.getSnapshot().clock).toMatchObject({ t: 10, ticks: 100 });
  });

  it("the same simulated time whatever the frame rate", () => {
    const a = createLabStore();
    const b = createLabStore();
    a.actions.play();
    b.actions.play();
    a.actions.advanceReal(2);
    for (let i = 0; i < 120; i++) b.actions.advanceReal(1 / 60);
    expect(b.getSnapshot().clock.ticks).toBe(a.getSnapshot().clock.ticks);
  });

  it("every speed, and Slow at a quarter of it", () => {
    for (const scale of [1, 2, 5, 10, 20, 50, 100]) {
      const s = createLabStore();
      s.actions.setTimeScale(scale);
      s.actions.play();
      s.actions.advanceReal(4);
      expect(s.getSnapshot().clock.t).toBeCloseTo(4 * scale, 6);
    }
    const s = createLabStore();
    s.actions.toggleSlow(); // turns Slow on and plays
    expect(s.getSnapshot().clock).toMatchObject({ playing: true, slow: true });
    s.actions.advanceReal(4);
    expect(s.getSnapshot().clock.t).toBeCloseTo(4 * 10 * SLOW_FACTOR, 6);
    s.actions.toggleSlow();
    expect(s.getSnapshot().clock.slow).toBe(false);
  });

  it("Pause stops it; Step pauses and adds exactly 1 s; Reset goes back to 0, paused", () => {
    const s = createLabStore();
    s.actions.play();
    s.actions.advanceReal(0.5);
    s.actions.pause();
    const t = s.getSnapshot().clock.t;
    s.actions.advanceReal(3);
    expect(s.getSnapshot().clock.t).toBe(t);
    s.actions.play();
    s.actions.step();
    expect(s.getSnapshot().clock.playing).toBe(false);
    expect(s.getSnapshot().clock.t).toBeCloseTo(t + 1, 9);
    s.actions.reset();
    expect(s.getSnapshot().clock).toMatchObject({
      t: 0,
      ticks: 0,
      playing: false,
    });
  });

  it("each tick is told to the tick listeners, in order", () => {
    const s = createLabStore();
    const seen: number[] = [];
    const off = s.subscribeTicks((c) => seen.push(c.ticks));
    s.actions.play();
    s.actions.advanceReal(0.3); // 3 s at ×10 = 30 ticks
    off();
    s.actions.advanceReal(0.3);
    expect(seen).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
  });

  it("a long pause of the page runs at most MAX_TICKS_PER_ADVANCE ticks and does not owe the rest", () => {
    const s = createLabStore();
    s.actions.setTimeScale(100);
    s.actions.play();
    s.actions.advanceReal(1000);
    expect(s.getSnapshot().clock.ticks).toBe(MAX_TICKS_PER_ADVANCE);
    s.actions.advanceReal(0.01);
    expect(s.getSnapshot().clock.ticks).toBe(MAX_TICKS_PER_ADVANCE + 10);
  });

  it("refuses a speed that is not a positive number", () => {
    const s = createLabStore();
    s.actions.setTimeScale(0);
    s.actions.setTimeScale(-5);
    s.actions.setTimeScale(Number.NaN);
    expect(s.getSnapshot().clock.timeScale).toBe(10);
  });

  it("startClock feeds real time from animation frames and stops when cancelled", () => {
    const s = createLabStore();
    s.actions.play();
    const queue: ((now: number) => void)[] = [];
    const stop = startClock(
      s,
      (cb) => queue.push(cb),
      () => {},
    );
    queue.shift()!(0);
    queue.shift()!(200); // 0.2 s → 2 s at ×10
    expect(s.getSnapshot().clock.t).toBe(2);
    queue.shift()!(10_000); // one frame counts at most 0.25 s → 2.5 s more
    expect(s.getSnapshot().clock.t).toBeCloseTo(4.5, 9);
    stop();
    queue.shift()?.(20_000);
    expect(s.getSnapshot().clock.t).toBeCloseTo(4.5, 9);
  });
});

describe("the bench's settings", () => {
  it("a new bench: no name, 3AS sciences, flat look, labels on", () => {
    expect(createLabStore().getSnapshot().bench).toEqual({
      labId: expect.stringMatching(/^lab-/),
      title: "",
      level: "3S",
      look: "flat",
      labels: true,
      inside: true,
      items: [],
      spills: [],
      events: [],
      cables: [],
      wires: [],
      mixing: "instant",
      ink: [],
    });
  });
  it("drawings: a stroke is one Undo step, so is one rub of the eraser; they are read back from a file", () => {
    const s = createLabStore();
    const mark = { id: "ink-a", tool: "pencil" as const, color: "#262626", size: 3, px: 1.1, x: 0, y: 0, w: 10, h: 4, adj: [0, 0.5, 1, 0.5], pressure: [0.7, 0.7] };
    s.actions.addInk(mark);
    s.actions.addInk({ ...mark, id: "ink-b" });
    expect(s.getSnapshot().bench.ink.map((m) => m.id)).toEqual(["ink-a", "ink-b"]);
    s.actions.eraseInk([mark], true);
    s.actions.eraseInk([], false);
    expect(s.getSnapshot().bench.ink).toEqual([]);
    s.actions.undo();
    expect(s.getSnapshot().bench.ink.map((m) => m.id)).toEqual(["ink-a", "ink-b"]);
    s.actions.undo();
    expect(s.getSnapshot().bench.ink.map((m) => m.id)).toEqual(["ink-a"]);
    s.actions.redo();
    expect(s.getSnapshot().bench.ink).toHaveLength(2);
    expect(readBench({ ink: [mark, { ...mark, tool: "crayon" }] }).ink).toEqual([mark]);
  });
  it("year, look and labels change; a wrong year or look is refused; a name is cut at 120 characters", () => {
    const s = createLabStore();
    s.actions.setLevel("1L");
    s.actions.setLook("exam");
    s.actions.setLabels(false);
    // @ts-expect-error a year that does not exist
    s.actions.setLevel("4AS");
    // @ts-expect-error a look that does not exist
    s.actions.setLook("neon");
    s.actions.setTitle("x".repeat(200));
    expect(s.getSnapshot().bench).toMatchObject({
      title: "x".repeat(120),
      level: "1L",
      look: "exam",
      labels: false,
      items: [],
    });
  });
  it("New bench empties it and stops the clock, keeping the year, the look and the speed", () => {
    const s = createLabStore();
    s.actions.setLevel("2");
    s.actions.setLook("hand");
    s.actions.setTitle("Titrage");
    s.actions.setTimeScale(50);
    s.actions.play();
    s.actions.advanceReal(1);
    s.actions.newBench();
    const snap = s.getSnapshot();
    expect(snap.bench).toMatchObject({ title: "", level: "2", look: "hand" });
    expect(snap.clock).toMatchObject({ t: 0, playing: false, timeScale: 50 });
  });
});

describe("the lab's own files", () => {
  it("every file lives under chemistry/, with no way out of it", () => {
    expect(pathOf("autosave/bench.json")).toBe("chemistry/autosave/bench.json");
    expect(pathOf("..\\..\\exam.json")).toBe("chemistry/exam.json");
    expect(pathOf("./a/../b.json")).toBe("chemistry/a/b.json");
    expect(() => pathOf("../")).toThrow();
  });
});

describe("kept apart", () => {
  const importsOf = (dir: string) => {
    const out: { file: string; spec: string }[] = [];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(f)) for (const m of readFileSync(p, "utf8").matchAll(/from\s+["']([^"']+)["']/g)) out.push({ file: p, spec: m[1] });
      }
    };
    walk(dir);
    return out;
  };

  it("nothing in app/_chemistry imports exam making, the physics Lab or the app's shared code (only the labs' kit, the app's language and the Draw tool)", () => {
    // the Draw tool (brush, pencil, highlighter, eraser) is the exam's own, shared on purpose (decided with the user on 2026-11-27)
    for (const { file, spec } of importsOf(join(__dirname, ".."))) {
      expect(spec.startsWith("@/") && !/^@\/app\/(_labkit|_lang|_lib\/ink|_components\/ink)\//.test(spec), `${file} imports ${spec}`).toBe(false);
      expect(/^(\.\.\/)+(_lab|_lib|_components|_features|_molecule|labv2|lab)\b/.test(spec), `${file} imports ${spec}`).toBe(false);
    }
  });

  it("the labs' kit (app/_labkit) and the app's language (app/_lang) import nothing of the app", () => {
    for (const { file, spec } of [...importsOf(join(__dirname, "../../_labkit")), ...importsOf(join(__dirname, "../../_lang"))]) {
      expect(spec.startsWith("@/") || spec.startsWith(".."), `${file} imports ${spec}`).toBe(false);
    }
  });
});
