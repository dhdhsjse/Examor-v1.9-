import { describe, expect, it } from "vitest";
import { CATALOG } from "../i18n/catalog";
import { catalogTexts } from "../i18n/catalogTexts";
import { L, setLang } from "../i18n/lang";
import { S, STRINGS } from "../strings";

/** "file.save" → value, for every leaf of a table */
function leaves(t: object, at = ""): [string, unknown][] {
  return Object.entries(t).flatMap(([k, v]) =>
    v && typeof v === "object" ? leaves(v, `${at}${k}.`) : [[`${at}${k}`, v] as [string, unknown]],
  );
}

/** texts that stay the same in every language (symbols, empty, keys) */
const SAME = new Set(["inspector.heat", "data.noMeters", "data.x", "data.y"]);

describe("phase 10: French and Arabic", () => {
  it("every catalogue text has a French and an Arabic translation", () => {
    const missing = catalogTexts().filter((s) => !CATALOG[s]?.fr || !CATALOG[s]?.ar);
    expect(missing).toEqual([]);
  });

  it("every interface text has a French and an Arabic translation", () => {
    for (const lang of ["fr", "ar"] as const) {
      const have = new Map(leaves(STRINGS[lang]));
      const missing = leaves(STRINGS.en)
        .map(([k]) => k)
        .filter((k) => !SAME.has(k) && !have.has(k));
      expect(missing, lang).toEqual([]);
    }
  });

  it("the language in use changes S and L, and comes back to English", () => {
    setLang("ar");
    expect(S.file.save).toBe("حفظ");
    expect(L("Ammeter")).toBe("أمبير متر");
    expect(S.myBenches.parts(3)).toBe("3 عنصر");
    setLang("fr");
    expect(S.file.save).toBe("Enregistrer");
    expect(L("Capacitor")).toBe("Condensateur");
    setLang("en");
    expect(S.file.save).toBe("Save");
    expect(L("Ammeter")).toBe("Ammeter");
    expect(S.myBenches.parts(1)).toBe("1 part");
  });
});

describe("phase 10: Arabic mixed with numbers and units", () => {
  it("keeps a quantity in its order and starts right to left", async () => {
    const { arabicText } = await import("../i18n/lang");
    expect(arabicText("عمود 4.5 V")).toBe("عمود \u20664.5\u00a0V\u2069");
    expect(arabicText("تغذية مستمرة 0–12 V")).toBe("تغذية مستمرة \u20660\u2060–\u206012\u00a0V\u2069");
    expect(arabicText("المأخذ 1")).toBe("المأخذ 1");
    expect(arabicText("Y1 فولط / تدريجة")).toBe("\u200fY1 فولط / تدريجة");
    expect(arabicText("Battery 4.5 V")).toBe("Battery 4.5 V");
  });
});
