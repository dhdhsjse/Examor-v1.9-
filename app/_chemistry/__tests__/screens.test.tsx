import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import ChemistryApp from "../ChemistryApp";
import { AR, EN, FR } from "../strings";
import { dirOf, makeT } from "../i18n";
import { Formula, Meta } from "../ui/format";

// What the user sees in step 0: the top bar (no Sandbox/Exam switch), Properties, the bench with its tools, looks, status,
// zoom, time bar and Data Drawer, the shelf of the year; Arabic mirrors the layout; no help sentences.

const page = (lang?: "en" | "fr" | "ar", mode: "2d" | "3d" = "2d") => {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => (k === "examBuilder.uiLang" ? (lang ?? null) : null),
    setItem: () => {},
    removeItem: () => {},
  });
  return renderToStaticMarkup(<ChemistryApp mode={mode} />);
};
afterEach(() => vi.unstubAllGlobals());

describe("the screen", () => {
  it("has the top bar, Properties, the bench, the shelf, the time bar and the Data Drawer", () => {
    const html = page("en");
    for (const id of [
      "top-bar",
      "menu-file",
      "menu-view",
      "menu-export",
      "bench-title",
      "level",
      "theme",
      "lang",
      "properties",
      "props-empty",
      "bench",
      "dock",
      "play",
      "pause",
      "step",
      "reset",
      "slow",
      "speed",
      "clock",
      "drawer",
      "drawer-button",
      "shelf",
      "shelf-search",
      "zoom",
      "status",
      "events-toggle",
      "undo",
      "redo",
    ])
      expect(html, id).toContain(`data-testid="${id}"`);
    for (const tool of ["select", "hand", "connect", "pour", "measure"]) expect(html).toContain(`data-testid="tool-${tool}"`);
    // the 2D lab draws the bench in three looks; the 3D lab has none of them, and says which lab it is
    for (const look of ["flat", "hand", "exam"]) expect(html).toContain(`data-testid="look-${look}"`);
    expect(html).toContain('data-lab="2d"');
    const three = page("en", "3d");
    expect(three).toContain('data-lab="3d"');
    expect(three).toContain('data-testid="lab-mode"');
    for (const look of ["flat", "hand", "exam"]) expect(three).not.toContain(`data-testid="look-${look}"`);
    expect(html).toContain(">00:00<");
    expect(html).toContain("×10");
  });

  it("has no Sandbox / Exam mode switch (the Exam look stays)", () => {
    const html = page("en");
    expect(html).not.toMatch(/Sandbox/i);
    expect(html).not.toContain("data-mode");
    expect(html).toContain("Exam look");
  });

  it("the shelf shows the year's glassware (3AS sciences by default)", () => {
    const html = page("en");
    expect(html).toContain('data-testid="shelf-item-burette-25"');
    expect(html).toContain('data-testid="shelf-item-beaker-250"');
    expect(html).toContain('data-testid="shelf-group-beakers"');
    expect(html).not.toContain('data-testid="shelf-item-zinc-strip"');
  });

  it("Arabic mirrors the whole layout; English and French read left to right", () => {
    expect(page("ar")).toMatch(/data-testid="chemistry"/);
    expect(page("ar")).toContain('dir="rtl"');
    expect(page("ar")).toContain("ملف");
    expect(page("fr")).toContain("Fichier");
    expect(page("en")).toMatch(/class="chem[^"]*" dir="ltr"/);
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("fr")).toBe("ltr");
  });

  it("no help sentences", () => {
    for (const lang of ["en", "fr", "ar"] as const) {
      const html = page(lang);
      expect(html).not.toMatch(/Drag an item|Click something|Glissez|Cliquez|اسحب|انقر/);
    }
  });
});

describe("words", () => {
  it("French and Arabic have every key, none empty", () => {
    for (const k of Object.keys(EN) as (keyof typeof EN)[]) {
      expect(FR[k]?.trim(), `FR ${k}`).toBeTruthy();
      expect(AR[k]?.trim(), `AR ${k}`).toBeTruthy();
    }
  });
  it("placeholders are filled", () => {
    expect(makeT("en")("drawer.channel", { n: 3 })).toBe("Channel 3");
    expect(makeT("fr")("status.running", { s: 10 })).toBe("En cours ×10");
    expect(makeT("ar")("drawer.noProbe", { n: 2 })).toBe("لا يوجد مسبار على القناة 2");
  });
});

describe("formulas", () => {
  it("subscripts, charges, coefficients", () => {
    expect(renderToStaticMarkup(<Formula f="H3O+" />)).toContain("H<sub>3</sub>O<sup>+</sup>");
    expect(renderToStaticMarkup(<Formula f="Cu2+" />)).toContain("Cu<sup>2+</sup>");
    expect(renderToStaticMarkup(<Formula f="SO4 2-" />)).toContain("SO<sub>4</sub><sup>2−</sup>");
    expect(renderToStaticMarkup(<Formula f="R-Cl" />)).not.toContain("<sup>");
    const hydrate = renderToStaticMarkup(<Formula f="CuSO4, 5H2O" />);
    expect(hydrate).toContain(", 5H<sub>2</sub>O");
  });
  it("a shelf detail: species joined by +, sizes as written", () => {
    const plain = (html: string) => html.replace(/<\/?span[^>]*>/g, "");
    expect(plain(renderToStaticMarkup(<Meta text="H3O+ + Cl-" />))).toBe("H<sub>3</sub>O<sup>+</sup> + Cl<sup>−</sup>");
    expect(plain(renderToStaticMarkup(<Meta text="2Na+ + S2O3 2-" />))).toBe("2Na<sup>+</sup> + S<sub>2</sub>O<sub>3</sub><sup>2−</sup>");
    expect(renderToStaticMarkup(<Meta text="250 mL" />)).toContain("250 mL");
    expect(renderToStaticMarkup(<Meta text="37 % · d = 1.18" />)).toContain("37 % · d = 1.18");
  });
});
