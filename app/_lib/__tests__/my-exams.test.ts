import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExamDoc } from "../types";

// Each test loads the modules again (what they remember is gone, as after a restart); the files stay. (Loading them can be slow on a busy machine.)
vi.setConfig({ testTimeout: 30_000 });

const files = new Map<string, unknown>();
let failWrites = false;

const page = (id: string) => ({ id });
const text = (id: string, value: string, y: number, pageId = "p1", meta?: object) => ({ id, type: "text", text: value, layout: { pageId, x: 0, y, width: 100, height: 20 }, meta });
const question = (id: string, value: string, points: number, y: number) => ({ id, type: "open", text: value, points, layout: { pageId: "p1", x: 0, y, width: 100, height: 20 } });
const exam = (examId: string | undefined, title: string, blocks: unknown[] = []) => ({ version: 1, ...(examId ? { examId } : {}), meta: { title, lang: "fr", templateId: "t" }, pages: [page("p1")], blocks }) as unknown as ExamDoc;

async function load() {
  vi.resetModules();
  vi.doMock("../appStore", () => ({
    readJson: async (name: string) => (files.has(name) ? structuredClone(files.get(name)) : null),
    writeJson: async (name: string, value: unknown) => {
      if (failWrites) throw new Error("disk full");
      files.set(name, structuredClone(value));
    },
    removeJson: async (name: string) => void files.delete(name),
    keepStorage: () => {},
    idb: async () => [],
    OLD_VERSIONS: "versions",
  }));
  return { ...(await import("../myExams")), ...(await import("../storage")), ...(await import("../versions")) };
}

beforeEach(() => {
  files.clear();
  failWrites = false;
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
});

describe("My exams: keeping exams", () => {
  it("keeps an exam and lists it with its title, preview and counts", async () => {
    const m = await load();
    await m.keepExam(exam("a", "Contrôle 1", [question("q1", "Calculer x", 3, 100), question("q2", "Tracer", 2, 200)]));
    const [e] = await m.listExams();
    expect(e).toMatchObject({ id: "a", title: "Contrôle 1", preview: "Calculer x · Tracer", questions: 2, points: 5, pages: 1 });
    expect((await m.loadExam("a"))?.meta.title).toBe("Contrôle 1");
  });

  it("writes each exam to its own entry", async () => {
    const m = await load();
    await m.keepExam(exam("a", "A"));
    await m.keepExam(exam("b", "B"));
    await m.keepExam(exam("a", "A changed"));
    expect((await m.listExams()).length).toBe(2);
    expect((await m.loadExam("a"))?.meta.title).toBe("A changed");
    expect((await m.loadExam("b"))?.meta.title).toBe("B");
  });

  it("lists the exam changed last first", async () => {
    vi.useFakeTimers();
    try {
      const m = await load();
      vi.setSystemTime(1000);
      await m.keepExam(exam("a", "A"));
      vi.setSystemTime(2000);
      await m.keepExam(exam("b", "B"));
      vi.setSystemTime(3000);
      await m.keepExam(exam("a", "A again"));
      expect((await m.listExams()).map((e) => e.id)).toEqual(["a", "b"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves out a document with no id", async () => {
    const m = await load();
    await m.keepExam(exam(undefined, "Nobody"));
    expect(await m.listExams()).toEqual([]);
  });

  it("the list survives a restart", async () => {
    await (await load()).keepExam(exam("a", "A"));
    expect((await (await load()).listExams()).map((e) => e.title)).toEqual(["A"]);
  });

  it("loses nothing when two exams are written at the same time", async () => {
    const m = await load();
    await Promise.all([m.keepExam(exam("a", "A")), m.keepExam(exam("b", "B")), m.keepExam(exam("c", "C"))]);
    expect((await m.listExams()).map((e) => e.id).sort()).toEqual(["a", "b", "c"]);
    expect((files.get("exams/index.json") as unknown[]).length).toBe(3);
  });

  it("a failed write throws and leaves the list as it was", async () => {
    const m = await load();
    await m.keepExam(exam("a", "A"));
    failWrites = true;
    await expect(m.keepExam(exam("a", "A changed"))).rejects.toThrow("disk full");
    await expect(m.keepExam(exam("b", "B"))).rejects.toThrow("disk full");
    failWrites = false;
    expect((await m.listExams()).map((e) => e.title)).toEqual(["A"]);
    await m.keepExam(exam("b", "B"));
    expect((await m.listExams()).length).toBe(2);
  });
});

describe("My exams: the preview", () => {
  it("follows the reading order, without headers and footers", async () => {
    const m = await load();
    const doc = { ...exam("a", "A", [text("t2", "second", 300), text("h", "École", 10, "p1", { role: "header" }), text("t3", "next page", 5, "p2"), text("t1", "first", 100)]), pages: [page("p1"), page("p2")] };
    await m.keepExam(doc);
    expect((await m.listExams())[0].preview).toBe("first · second · next page");
  });

  it("leaves out the formulas and cuts a long text", async () => {
    const m = await load();
    await m.keepExam(exam("a", "A", [text("t", `Soit ￼ un réel ${"x".repeat(200)}`, 100)]));
    const { preview } = (await m.listExams())[0];
    expect(preview.startsWith("Soit un réel")).toBe(true);
    expect(preview.endsWith("…")).toBe(true);
    expect(preview.length).toBeLessThanOrEqual(111);
  });
});

describe("My exams: managing them", () => {
  it("renaming keeps the place in the list and the rest of the exam", async () => {
    vi.useFakeTimers();
    try {
      const m = await load();
      vi.setSystemTime(1000);
      await m.keepExam(exam("a", "A", [question("q", "Q", 1, 10)]));
      vi.setSystemTime(2000);
      await m.keepExam(exam("b", "B"));
      vi.setSystemTime(3000);
      await m.renameExam("a", "Physique");
      const list = await m.listExams();
      expect(list.map((e) => [e.id, e.title, e.time])).toEqual([["b", "B", 2000], ["a", "Physique", 1000]]);
      expect((await m.loadExam("a"))?.blocks.length).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a copy is an exam of its own", async () => {
    const m = await load();
    await m.keepExam(exam("a", "A", [question("q", "Q", 1, 10)]));
    await m.copyExam("a", "A (copy)");
    const copy = (await m.listExams()).find((e) => e.id !== "a")!;
    expect(copy.title).toBe("A (copy)");
    const doc = (await m.loadExam(copy.id))!;
    expect(doc.examId).toBe(copy.id);
    await m.keepExam({ ...doc, blocks: [] });
    expect((await m.loadExam("a"))?.blocks.length).toBe(1);
  });

  it("deleting removes it and leaves a copy in the version history", async () => {
    const m = await load();
    await m.keepExam(exam("a", "A", [question("q", "Q", 1, 10)]));
    await m.keepExam(exam("b", "B"));
    await m.deleteExam("a", "Before deleting A");
    expect((await m.listExams()).map((e) => e.id)).toEqual(["b"]);
    expect(await m.loadExam("a")).toBeNull();
    const [v] = await m.listVersions();
    expect(v).toMatchObject({ kind: "before", label: "Before deleting A", title: "A" });
    expect((await m.loadVersion(v.id)).doc.blocks.length).toBe(1);
  });

  it("deletes nothing when the copy can't be kept", async () => {
    const m = await load();
    await m.keepExam(exam("a", "A"));
    failWrites = true;
    await expect(m.deleteExam("a", "x")).rejects.toThrow("disk full");
    failWrites = false;
    expect((await (await load()).listExams()).map((e) => e.id)).toEqual(["a"]);
    expect(files.has("exams/a.exam.json")).toBe(true);
  });
});

describe("My exams: documents from elsewhere never replace another exam", () => {
  it("opening the same file twice makes one entry", async () => {
    const m = await load();
    const first = await m.adoptFile(exam(undefined, "Bac", [question("q", "Q", 1, 10)]));
    expect(first.listed).toBe(false);
    await m.keepExam(first.doc);
    const again = await m.adoptFile(exam(undefined, "Bac", [question("q", "Q", 1, 10)]));
    expect(again).toMatchObject({ listed: true, doc: { examId: first.doc.examId } });
    expect((await m.listExams()).length).toBe(1);
  });

  it("a file that differs from the entry with its id gets an entry of its own and replaces nothing", async () => {
    const m = await load();
    await m.keepExam(exam("a", "A", [question("q", "newer", 1, 10)]));
    const older = await m.adoptFile(exam("a", "A", [question("q", "older", 1, 10)]));
    expect(older.listed).toBe(false);
    expect(older.doc.examId).not.toBe("a");
    expect(((await m.loadExam("a"))?.blocks[0] as unknown as { text: string }).text).toBe("newer");
  });

  it("the id written in a file never names an entry", async () => {
    const m = await load();
    const { doc } = await m.adoptFile(exam("../../evil", "A"));
    expect(doc.examId).not.toContain("..");
    await m.keepExam(doc);
    expect([...files.keys()].every((name) => !name.includes(".."))).toBe(true);
  });

  it("a version of the open exam goes on in its entry", async () => {
    const m = await load();
    await m.keepExam(exam("a", "A", [question("q", "new", 1, 10)]));
    const v = await m.adoptVersion(exam("a", "A", [question("q", "old", 1, 10)]), "a");
    expect(v).toMatchObject({ listed: false, doc: { examId: "a" } });
  });

  it("a version of another exam never replaces it", async () => {
    const m = await load();
    await m.keepExam(exam("b", "B", [question("q", "latest", 1, 10)]));
    const v = await m.adoptVersion(exam("b", "B", [question("q", "old", 1, 10)]), "a");
    expect(v.listed).toBe(false);
    expect(v.doc.examId).not.toBe("b");
    expect(v.doc.examId).not.toBe("a");
  });

  it("a version from before My exams gets an entry of its own", async () => {
    const m = await load();
    const v = await m.adoptVersion(exam(undefined, "Old"), "a");
    expect(v.listed).toBe(false);
    expect(v.doc.examId).toBeTruthy();
    expect(v.doc.examId).not.toBe("a");
  });
});

describe("My exams: when the app starts", () => {
  it("brings an entry up to date, keeping its date", async () => {
    vi.useFakeTimers();
    try {
      const m = await load();
      vi.setSystemTime(1000);
      await m.keepExam(exam("a", "old"));
      vi.setSystemTime(5000);
      await m.syncExam(exam("a", "newer"));
      expect((await m.listExams())[0]).toMatchObject({ title: "newer", time: 1000 });
      expect((await m.loadExam("a"))?.meta.title).toBe("newer");
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not list an exam that was never changed", async () => {
    const m = await load();
    await m.saveAutosave(exam("fresh", "New"));
    expect((await m.loadStart()).doc?.examId).toBe("fresh");
    expect(await m.listExams()).toEqual([]);
  });

  it("lists an exam from before My exams once, across restarts", async () => {
    files.set("autosave/current.exam.json", exam(undefined, "Ancien", [question("q", "Q", 1, 10)]));
    const first = await (await load()).loadStart();
    const second = await (await load()).loadStart();
    expect(first.doc?.examId).toBeTruthy();
    expect(second.doc?.examId).toBe(first.doc?.examId);
    expect((await (await load()).listExams()).map((e) => e.title)).toEqual(["Ancien"]);
  });

  it("gives an empty exam from before an id without listing it", async () => {
    files.set("autosave/current.exam.json", exam(undefined, "Vide", [text("h", "École", 10, "p1", { role: "header" })]));
    const m = await load();
    expect((await m.loadStart()).doc?.examId).toBeTruthy();
    expect(await m.listExams()).toEqual([]);
  });

  it("still opens when nothing can be written", async () => {
    files.set("autosave/current.exam.json", exam(undefined, "Ancien"));
    failWrites = true;
    expect((await (await load()).loadStart()).doc?.meta.title).toBe("Ancien");
  });
});

describe("My exams on the desktop", () => {
  const disk = new Map<string, Uint8Array>();
  const baseDirs = new Set<unknown>();
  const writes: string[] = [];

  async function loadDesktop() {
    vi.resetModules();
    vi.doUnmock("../appStore");
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    vi.doMock("@tauri-apps/plugin-fs", () => ({
      BaseDirectory: { AppData: "AppData" },
      mkdir: async () => {},
      exists: async (p: string, o: { baseDir: unknown }) => (baseDirs.add(o.baseDir), disk.has(p)),
      readFile: async (p: string) => disk.get(p)!,
      writeFile: async (p: string, data: Uint8Array, o: { baseDir: unknown }) => {
        baseDirs.add(o.baseDir);
        writes.push(p);
        disk.set(p, data);
      },
      rename: async (from: string, to: string) => {
        disk.set(to, disk.get(from)!);
        disk.delete(from);
      },
      remove: async (p: string) => void disk.delete(p),
    }));
    return import("../myExams");
  }

  beforeEach(() => {
    disk.clear();
    baseDirs.clear();
    writes.length = 0;
  });

  it("each exam is a file in the app's folder, listed in an index", async () => {
    const m = await loadDesktop();
    await m.keepExam(exam("a", "A"));
    await m.keepExam(exam("b", "B"));
    expect([...disk.keys()].sort()).toEqual(["exams/a.exam.json", "exams/b.exam.json", "exams/index.json", "exams/index.json.bak"]);
    expect([...baseDirs]).toEqual(["AppData"]);
    expect(JSON.parse(new TextDecoder().decode(disk.get("exams/a.exam.json"))).meta.title).toBe("A");
  });

  it("writes through a temporary file and keeps the previous copy", async () => {
    const m = await loadDesktop();
    await m.keepExam(exam("a", "one"));
    await m.keepExam(exam("a", "two"));
    expect(writes).toContain("exams/a.exam.json.tmp");
    expect(writes).not.toContain("exams/a.exam.json");
    expect(JSON.parse(new TextDecoder().decode(disk.get("exams/a.exam.json.bak"))).meta.title).toBe("one");
    expect([...disk.keys()].some((k) => k.endsWith(".tmp"))).toBe(false);
  });

  it("falls back on the previous copy when a file is broken", async () => {
    const m = await loadDesktop();
    await m.keepExam(exam("a", "one"));
    await m.keepExam(exam("a", "two"));
    disk.set("exams/a.exam.json", new TextEncoder().encode("{broken"));
    expect((await m.loadExam("a"))?.meta.title).toBe("one");
  });

  it("the list comes back from the files after a restart, and deleting removes the file and its copy", async () => {
    let m = await loadDesktop();
    await m.keepExam(exam("a", "one"));
    await m.keepExam(exam("a", "two"));
    await m.keepExam(exam("b", "B"));
    m = await loadDesktop();
    expect((await m.listExams()).length).toBe(2);
    await m.deleteExam("a", "x");
    expect([...disk.keys()].filter((k) => k.startsWith("exams/a."))).toEqual([]);
  });
});
