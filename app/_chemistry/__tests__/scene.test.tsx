import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SPECS } from "../catalog/glass";
import { AUTOSAVE_FILE, startAutosave } from "../core/autosave";
import { createLabStore, readBench } from "../core/store";
import { makeT } from "../i18n";
import { drawItem } from "../ui/draw";
import { Scene, labelOf } from "../ui/Scene";

// The bench's picture: every component has a drawing with a back and a front; the scene draws each item, what is held or
// inserted between its holder's back and front, the labels in the bench's language; the bench is kept by autosave.

const bench = readBench({
  items: [
    { id: "i1", kind: "stand", rel: { t: "table", x: 0 } },
    { id: "i2", kind: "clamp", rel: { t: "mounted", stand: "i1", h: 330 } },
    { id: "i3", kind: "burette-25", rel: { t: "held", clamp: "i2", dy: -300 } },
    {
      id: "i4",
      kind: "erlenmeyer-250",
      rel: { t: "on", target: "i1", dx: 125 },
    },
    { id: "i5", kind: "pipette-10", rel: { t: "lying", x: 400 } },
  ],
});
const snap = () => {
  const s = createLabStore(bench);
  return s.getSnapshot();
};
const draw = (extra: Partial<ReturnType<typeof snap>> = {}) =>
  renderToStaticMarkup(
    <Scene
      snap={{ ...snap(), ...extra }}
      tool="select"
      view={{ cx: 200, cy: -250, zoom: 1 }}
      setView={() => {}}
      size={{ w: 900, h: 700 }}
      space={false}
    />,
  );

describe("drawings", () => {
  it("every component has one, standing and facing either way", () => {
    for (const kind of Object.keys(SPECS)) {
      for (const dir of [1, -1] as const) {
        const l = drawItem(kind, { dir, gripR: 6, onSurface: true });
        expect(
          renderToStaticMarkup(
            <svg>
              {l.back}
              {l.front}
            </svg>,
          ),
          kind,
        ).toMatch(/<(path|rect|ellipse|circle)/);
      }
    }
  });
});

describe("the scene", () => {
  it("draws each item; the burette between the clamp's back and its jaws", () => {
    const html = draw();
    for (const id of ["i1", "i2", "i3", "i4", "i5"]) expect(html).toContain(`data-item="${id}"`);
    const clampBack = html.indexOf('data-item="i2"');
    const burette = html.indexOf('data-item="i3"');
    const clampFront = html.lastIndexOf('data-item="i2"');
    expect(clampBack).toBeLessThan(burette);
    expect(burette).toBeLessThan(clampFront);
  });

  it("labels each item, in the bench's language; none when labels are off", () => {
    expect(draw()).toContain("Burette · \u206625 mL\u2069");
    expect(draw()).toContain(">Stand<");
    expect(draw({ bench: { ...bench, labels: false } })).not.toContain('class="d-label"');
  });

  it("marks what is selected, with a lock on a locked item", () => {
    const locked = {
      ...bench,
      items: bench.items.map((i) => (i.id === "i4" ? { ...i, locked: true } : i)),
    };
    const html = draw({ bench: locked, selection: ["i4"] });
    expect(html).toContain('class="sel"');
    expect(html).toContain('class="lock"');
  });

  it("labels read in French and Arabic", () => {
    expect(labelOf("beaker-250", "fr", makeT("fr"))).toBe("Bécher · \u2066250 mL\u2069");
    expect(labelOf("stand", "ar", makeT("ar"))).toBe("حامل");
    expect(labelOf("funnel", "en", makeT("en"))).toBe("Funnel");
  });
});

describe("autosave", () => {
  afterEach(() => vi.useRealTimers());
  it("writes the bench a moment after a change (once for many quick changes), and when stopped", async () => {
    vi.useFakeTimers();
    const s = createLabStore();
    const writes: { name: string; value: unknown }[] = [];
    const stop = startAutosave(s, async (name, value) => void writes.push({ name, value }));
    s.actions.addItem("beaker-250", 0, 0);
    s.actions.addItem("beaker-100", 300, 0);
    expect(writes).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(600);
    expect(writes).toHaveLength(1);
    expect(writes[0].name).toBe(AUTOSAVE_FILE);
    expect((writes[0].value as { bench: { items: unknown[] } }).bench.items).toHaveLength(2);
    s.actions.setTitle("x");
    stop();
    expect(writes).toHaveLength(2);
    // the clock alone is not a change to the bench
    s.actions.play();
    s.actions.advanceReal(1);
    await vi.advanceTimersByTimeAsync(600);
    expect(writes).toHaveLength(2);
  });
});
