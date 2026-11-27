import { describe, expect, it } from "vitest";
import { SHELF, SHELF_TABS, TAB_GROUPS, shelfItems } from "../catalog/shelf";
import { LEVELS } from "../core/levels";
import { LANGS } from "../i18n";
import { hasIcon } from "../ui/shelfIcons";

// The shelf: every item complete (icon, years, names in the three languages), filtered by the year, searched across the tabs.

describe("the shelf's items", () => {
  it("ids are unique; each item has a picture, at least one year, and a name in every language", () => {
    const ids = new Set<string>();
    for (const i of SHELF) {
      expect(ids.has(i.id), i.id).toBe(false);
      ids.add(i.id);
      expect(hasIcon(i.icon), `${i.id}: icon ${i.icon}`).toBe(true);
      expect(i.levels.length, i.id).toBeGreaterThan(0);
      for (const l of i.levels) expect(LEVELS).toContain(l);
      for (const lang of LANGS) expect(i.name[lang].trim(), `${i.id} (${lang})`).not.toBe("");
      expect(TAB_GROUPS[i.tab], `${i.id}: group ${i.group}`).toContain(i.group);
    }
  });

  it("every year has something in every tab", () => {
    for (const level of LEVELS) for (const tab of SHELF_TABS) expect(shelfItems(level, tab, "", "en").length, `${level} ${tab}`).toBeGreaterThan(0);
  });
});

describe("the year filters the shelf", () => {
  const ids = (level: (typeof LEVELS)[number], tab: (typeof SHELF_TABS)[number]) => shelfItems(level, tab, "", "en").map((i) => i.id);

  it("1AS letters: beakers and cylinders, no burette, no data logger", () => {
    expect(ids("1L", "glassware")).toEqual(expect.arrayContaining(["beaker-250", "cylinder-100", "test-tube", "distillation"]));
    expect(ids("1L", "glassware")).not.toContain("burette-25");
    expect(ids("1L", "instruments")).not.toContain("logger");
  });
  it("2AS: the conductance cell, the AC generator, KMnO₄ and Fe²⁺", () => {
    expect(ids("2", "instruments")).toEqual(expect.arrayContaining(["cond-cell", "ac-generator", "voltmeter", "ammeter"]));
    expect(ids("2", "reagents")).toEqual(expect.arrayContaining(["kmno4", "feso4", "serum", "dnph"]));
  });
  it("3AS: R-Cl, H₂O₂, marble chips and powder; the Daniell cell only in maths / technical maths", () => {
    expect(ids("3S", "reagents")).toEqual(expect.arrayContaining(["rcl", "h2o2", "marble-chips", "marble-powder", "ethanoyl-chloride"]));
    expect(ids("3S", "instruments")).not.toContain("zinc-strip");
    expect(ids("3M", "instruments")).toEqual(expect.arrayContaining(["zinc-strip", "copper-strip", "salt-bridge"]));
  });
});

describe("search", () => {
  it("looks in every tab of the year, by name in the language shown, in English, or by formula", () => {
    expect(shelfItems("3S", "tools", "burette", "en").map((i) => i.id)).toEqual(["burette-25"]);
    expect(shelfItems("3S", "glassware", "سحاحة", "ar").map((i) => i.id)).toEqual(["burette-25"]);
    expect(shelfItems("3S", "glassware", "burette", "ar").map((i) => i.id)).toEqual(["burette-25"]);
    expect(shelfItems("3S", "glassware", "H2O2", "fr").map((i) => i.id)).toEqual(["h2o2"]);
    expect(shelfItems("1L", "glassware", "burette", "en")).toEqual([]);
  });
});
