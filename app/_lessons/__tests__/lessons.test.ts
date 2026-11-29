import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { linePoints, partOf, project, reachOf, ringsOf, tilesInView } from "../core/geo";
import { parseLesson, parseLessonText } from "../core/parse";
import { advance, answer, blocked, canGo, fresh, goTo, limitOf, lockOf, problems, reached, replayOf, restore } from "../core/progress";
import type { Lesson, LessonSettings, LonLat, MapData } from "../core/types";
import { rgba } from "../player/mapgl";

// How free a student is (free by default; the lesson's settings can keep them from skipping ahead and make questions gates), lesson
// files checked before they are played, the app's own lesson files, and the section kept apart.

const make = (settings?: LessonSettings): Lesson => ({
  id: "t",
  title: "T",
  lang: "en",
  color: "#000",
  settings,
  scenes: [
    { id: "a", type: "title", title: "A" },
    { id: "b", type: "title", title: "B" },
    { id: "q1", type: "checkpoint", question: "?", options: ["x", "y"], answer: 1, replay: "a" },
    { id: "c", type: "title", title: "C" },
    { id: "q2", type: "checkpoint", question: "?", options: ["x", "y"], answer: 0 },
  ],
});

describe("a free lesson (the default)", () => {
  const lesson = make();
  it("any scene can be opened from the start", () => {
    expect(limitOf(lesson, fresh())).toBe(4);
    expect(goTo(lesson, fresh(), 3).at).toBe(3);
  });
  it("a question can be skipped", () => {
    const p = advance(lesson, advance(lesson, fresh()));
    expect(p.at).toBe(2);
    expect(blocked(lesson, p)).toBe(false);
    expect(advance(lesson, p).at).toBe(3);
  });
  it("jumping ahead does not count as reached", () => {
    expect(goTo(lesson, fresh(), 3).furthest).toBe(0);
  });
});

describe("skipAhead: false", () => {
  const lesson = make({ skipAhead: false });
  it("opens only what has been reached; questions can still be skipped", () => {
    let p = advance(lesson, fresh());
    expect(canGo(lesson, p, 2)).toBe(false);
    expect(lockOf(lesson, p, 2)).toBe("notYet");
    expect(goTo(lesson, p, 3)).toBe(p);
    p = advance(lesson, p);
    expect(goTo(lesson, p, 0).at).toBe(0);
    expect(advance(lesson, p).at).toBe(3);
  });
  it("once done, everything opens", () => {
    let p = fresh();
    for (let i = 0; i < 6; i++) p = advance(lesson, p);
    expect(p.done).toBe(true);
    expect(limitOf(lesson, p)).toBe(4);
  });
});

describe("requireAnswers: true", () => {
  const lesson = make({ requireAnswers: true });
  it("a question is a gate: nothing after it opens until it is answered right", () => {
    let p = fresh();
    expect(limitOf(lesson, p)).toBe(2);
    expect(lockOf(lesson, p, 3)).toBe("answer");
    p = goTo(lesson, p, 2);
    expect(blocked(lesson, p)).toBe(true);
    expect(advance(lesson, p)).toBe(p);
    expect(answer(lesson, p, 0).correct).toBe(false);
    p = answer(lesson, p, 1).progress;
    expect(advance(lesson, p).at).toBe(3);
    expect(limitOf(lesson, p)).toBe(4);
  });
  it("a question already answered is passed by when watching again", () => {
    let p = answer(lesson, goTo(lesson, fresh(), 2), 1).progress;
    p = goTo(lesson, p, 1);
    expect(advance(lesson, p).at).toBe(3);
  });
  it("the end is reached only through every question", () => {
    let p = answer(lesson, goTo(lesson, fresh(), 2), 1).progress;
    p = advance(lesson, advance(lesson, p));
    expect(p.at).toBe(4);
    p = advance(lesson, answer(lesson, p, 0).progress);
    expect(p.done).toBe(true);
    expect(reached(lesson, p)).toBe(1);
  });
});

describe("the rest of the rules", () => {
  it("Watch again goes to the checkpoint's replay scene, else the scene before", () => {
    expect(replayOf(make(), 2)).toBe(0);
    expect(replayOf(make(), 4)).toBe(3);
  });
  it("saved progress is made safe for the lesson", () => {
    const strict = make({ requireAnswers: true, skipAhead: false });
    expect(restore(strict, { at: 4, furthest: 4, passed: ["nope"], done: true })).toEqual({ at: 2, furthest: 2, passed: [], done: false });
    expect(restore(strict, { at: 4, furthest: 4, passed: ["q1"] })).toMatchObject({ at: 4, furthest: 4 });
    expect(restore(strict, { at: 3, furthest: 1, passed: ["q1"] })).toMatchObject({ at: 1, furthest: 1 });
    expect(restore(make(), { at: 3, furthest: 1 })).toMatchObject({ at: 3, furthest: 1 });
    expect(restore(make(), "junk")).toEqual(fresh());
    expect(restore(make(), { at: -3, furthest: 1.7 })).toMatchObject({ at: 0, furthest: 1 });
  });
});

describe("lesson files", () => {
  it("a good lesson is accepted", () => {
    expect(parseLesson(make({ skipAhead: false }))).toMatchObject({ ok: true });
  });
  it("says what is wrong, and where", () => {
    const bad = (patch: object) => {
      const r = parseLesson({ ...make(), ...patch });
      return r.ok ? [] : r.errors;
    };
    expect(bad({ id: "../x" })[0]).toMatch(/id/);
    expect(bad({ lang: "de" })[0]).toMatch(/lang/);
    expect(bad({ color: "red; x" })[0]).toMatch(/color/);
    expect(bad({ settings: { skipAhead: "no" } })[0]).toMatch(/skipAhead/);
    expect(bad({ scenes: [] })[0]).toMatch(/scenes/);
    expect(bad({ scenes: [{ id: "a", type: "video" }] })[0]).toMatch(/scene 1.*type/);
    expect(bad({ scenes: [{ id: "a", type: "map", camera: { from: { center: [500, 0], span: 10 } } }] })[0]).toMatch(/longitude/);
    expect(bad({ scenes: [{ id: "q", type: "checkpoint", question: "?", options: ["x", "y"], answer: 5 }] })[0]).toMatch(/answer/);
    expect(bad({ scenes: [{ id: "a", type: "map", camera: { from: { center: [0, 0], span: 10 } }, places: [{ place: "nowhere" }] }] })[0]).toMatch(/map/);
  });
  it("maps of several outlines, comparisons and the map's lines, pulses and points are checked too", () => {
    const sq = [
      [0, 0],
      [1, 0],
      [1, 1],
    ];
    const map = {
      look: "atlas",
      water: [],
      land: [sq],
      regions: { two: { shape: [sq, sq], from: [0, 0], color: "#123", hatch: true } },
      places: { p: { name: "P", at: [0, 0] } },
    };
    const scene = {
      id: "m",
      type: "map",
      camera: { from: { center: [0, 0], span: 10 } },
      shown: ["two"],
      focus: { keep: ["two"] },
      year: { text: "1945" },
      lines: [{ points: [[0, 0], [1, 1]], arrow: true, bend: 0.1, label: { text: "x", at: [0, 0] } }],
      pulses: [{ place: "p", big: true }],
      points: [{ place: "p", title: "T", n: "1" }],
    };
    const compare = { id: "c", type: "compare", sides: [{ title: "A", items: ["a"], count: { from: 0, to: 9 } }, { title: "B", person: { name: "N" } }] };
    const errs = (patch: object) => {
      const r = parseLesson({ ...make(), map, scenes: [scene, compare], ...patch });
      return r.ok ? [] : r.errors;
    };
    expect(errs({})).toEqual([]);
    expect(errs({ map: { ...map, look: "neon" } })[0]).toMatch(/look/);
    expect(errs({ scenes: [{ ...scene, focus: { keep: ["nope"] } }] })[0]).toMatch(/no region "nope"/);
    expect(errs({ scenes: [{ ...scene, points: [{ place: "nope", title: "T" }] }] })[0]).toMatch(/no place "nope"/);
    expect(errs({ scenes: [{ ...scene, lines: [{ points: [[0, 0]] }] }] })[0]).toMatch(/2 points/);
    expect(errs({ scenes: [{ ...compare, sides: [compare.sides[0]] }] })[0]).toMatch(/two columns/);
    expect(errs({ scenes: [{ ...compare, sides: [{ title: "A", count: { from: 0 } }, compare.sides[1]] }] })[0]).toMatch(/"to"/);
  });

  it("text that is not JSON, or not an object, is refused", () => {
    expect(parseLessonText("{oops")).toMatchObject({ ok: false });
    expect(parseLessonText("[1,2]")).toMatchObject({ ok: false });
    expect(problems(make())).toEqual([]);
  });

  it("the app's own lesson files are all lessons, listed once, with unique ids", () => {
    const dir = join(__dirname, "../../../public/lesson-files");
    const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8"));
    expect(Array.isArray(index.lessons)).toBe(true);
    const ids = new Set<string>();
    for (const name of index.lessons) {
      const r = parseLessonText(readFileSync(join(dir, name), "utf8"));
      expect(r.ok ? [] : r.errors, name).toEqual([]);
      if (r.ok) ids.add(r.lesson.id);
    }
    expect(ids.size).toBe(index.lessons.length);
    const files = readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json");
    expect(files.sort(), "every lesson file is listed in index.json").toEqual([...index.lessons].sort());
  });
});

describe("drawing lines on the map", () => {
  it("a line drawn part way ends at that share of its length, heading its way", () => {
    const pts: [number, number][] = [
      [0, 0],
      [10, 0],
      [10, 10],
    ];
    const half = partOf(pts, 0.5);
    expect(half.end).toEqual([10, 0]);
    expect(half.angle).toBeCloseTo(0);
    const most = partOf(pts, 0.75);
    expect(most.end[0]).toBeCloseTo(10);
    expect(most.end[1]).toBeCloseTo(5);
    expect(most.angle).toBeCloseTo(Math.PI / 2);
  });
  it("a bent two-point line becomes an arc from one end to the other", () => {
    const arc = linePoints(
      [
        [0, 0],
        [10, 0],
      ],
      0.2,
    );
    expect(arc.length).toBeGreaterThan(2);
    expect(arc[0][0]).toBeCloseTo(0);
    expect(arc[0][1]).toBeCloseTo(0);
    expect(arc[arc.length - 1][0]).toBeCloseTo(project([10, 0])[0]);
    expect(Math.abs(arc[16][1])).toBeGreaterThan(10);
  });
  it("a region of several outlines reaches its farthest point", () => {
    const shape: LonLat[][] = [
      [
        [0, 0],
        [1, 0],
        [1, 1],
      ],
      [
        [5, 0],
        [6, 0],
        [6, 1],
      ],
    ];
    expect(ringsOf(shape)).toHaveLength(2);
    expect(reachOf([0, 0], shape)).toBeGreaterThan(project([6, 1])[0]);
  });
});

describe("the painted world's tiles", () => {
  const tiles: NonNullable<MapData["tiles"]> = {
    dir: "maps/painted/",
    world: { src: "world.jpg", ppd: 8 },
    levels: [
      { z: 1, ppd: 20, deg: 30, tiles: ["0_60", "-30_60", "0_30", "150_60", "-180_60"] },
      { z: 2, ppd: 48, deg: 15, tiles: ["0_60", "15_60", "0_45", "15_45"] },
    ],
  };
  it("the whole world needs only its coarse picture", () => {
    expect(tilesInView(tiles, { center: [0, 20], span: 300 })).toEqual([]);
  });
  it("closer in, the sharper levels, coarse first, only the tiles that exist and are in view", () => {
    const keys = tilesInView(tiles, { center: [12, 50], span: 20 }).map((t) => t.key);
    expect(keys).toContain("1/0_60");
    expect(keys).toContain("2/15_45");
    expect(keys.indexOf("1/0_60")).toBeLessThan(keys.indexOf("2/0_60"));
    expect(keys).not.toContain("1/150_60");
  });
  it("leaning back needs sharper tiles than looking straight down", () => {
    const flat = tilesInView(tiles, { center: [12, 50], span: 100 });
    const leaning = tilesInView(tiles, { center: [12, 50], span: 100 }, 40);
    expect(flat.some((t) => t.z === 2)).toBe(false);
    expect(leaning.some((t) => t.z === 2)).toBe(true);
  });
  it("the view wraps round the date line", () => {
    expect(tilesInView(tiles, { center: [178, 70], span: 40 }).map((t) => t.key)).toContain("1/-180_60");
  });
});

describe("map colours", () => {
  it("reads #rgb, #rrggbb and rgba()", () => {
    expect(rgba("#fff")).toEqual([1, 1, 1, 1]);
    expect(rgba("#ff0000", 0.5)).toEqual([1, 0, 0, 0.5]);
    const c = rgba("rgba(0, 0, 0, 0.45)");
    expect(c[3]).toBeCloseTo(0.45);
  });
});

describe("kept apart", () => {
  it("nothing in app/_lessons imports exam making or the other labs (only the labs' kit and the app's language)", () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : /\.(ts|tsx)$/.test(f) ? [join(d, f)] : []));
    for (const file of walk(join(__dirname, ".."))) {
      for (const m of readFileSync(file, "utf8").matchAll(/from\s+["']([^"']+)["']/g)) {
        const spec = m[1];
        expect(spec.startsWith("@/") && !/^@\/app\/(_lang|_labkit)\//.test(spec), `${file} imports ${spec}`).toBe(false);
        expect(/^(\.\.\/)+(_lab|_lib|_components|_features|_chemistry|_electricity|_home)\b/.test(spec), `${file} imports ${spec}`).toBe(false);
      }
    }
  });
});
