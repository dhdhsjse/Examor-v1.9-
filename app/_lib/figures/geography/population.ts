// Population: the age pyramid (from the teacher's values, or a young, a transition or an ageing population), and the model
// of the demographic transition (birth and death rates, natural increase).
import { bool, clamp, ink, parseNum, r1, str, svg } from "../svg";
import type { FigureDef, Params } from "../types";
import type { Lang } from "../../types";
import { labeledFigure, type Part } from "../sciences/labeled";
import { head, say } from "../sciences/draw";

type Two = { fr: string; ar: string };
const tr = (lang: Lang, w: Two) => (lang === "ar" ? w.ar : w.fr);

// ---- The age pyramid ----
// The share of each age group (in %, from 0–4 years up, the last group open: 80 and more), men and women.
const PYRAMIDS: Record<string, { men: number[]; women: number[] }> = {
  young: {
    men: [7.8, 6.9, 6.0, 5.2, 4.5, 3.9, 3.3, 2.8, 2.3, 1.9, 1.5, 1.2, 0.9, 0.7, 0.5, 0.4, 0.3],
    women: [7.5, 6.7, 5.9, 5.1, 4.5, 3.9, 3.3, 2.8, 2.3, 1.9, 1.5, 1.2, 1.0, 0.8, 0.6, 0.5, 0.4],
  },
  transition: {
    men: [5.0, 4.8, 4.4, 4.2, 4.4, 4.6, 4.4, 3.9, 3.4, 2.9, 2.4, 2.0, 1.6, 1.1, 0.8, 0.5, 0.4],
    women: [4.8, 4.6, 4.2, 4.0, 4.3, 4.5, 4.3, 3.8, 3.3, 2.9, 2.4, 2.0, 1.6, 1.2, 0.9, 0.6, 0.5],
  },
  ageing: {
    men: [2.3, 2.4, 2.5, 2.6, 2.8, 3.0, 3.1, 3.2, 3.4, 3.5, 3.6, 3.5, 3.2, 2.9, 2.4, 1.8, 1.9],
    women: [2.2, 2.3, 2.4, 2.5, 2.7, 2.9, 3.0, 3.2, 3.4, 3.5, 3.7, 3.6, 3.4, 3.2, 2.8, 2.3, 3.4],
  },
};
const list = (v: number[]) => v.map((x) => String(x).replace(".", ",")).join(" ");
export const values = (s: string) =>
  s
    .split(/[\s;]+/)
    .filter(Boolean)
    .map((w) => parseNum(w.replace(/,$/, "")))
    .filter((v) => Number.isFinite(v))
    .map((v) => Math.max(0, v))
    .slice(0, 25);
const pyramidPreset = (k: string): Params => (PYRAMIDS[k] ? { men: list(PYRAMIDS[k].men), women: list(PYRAMIDS[k].women) } : {});

export const pyramidFigure: FigureDef = {
  id: "geo-pyramid",
  name: "Age pyramid",
  hint: "One value per age group, youngest first, men and women apart; the last group is open (80 and more).",
  params: [
    {
      key: "preset",
      label: "Population",
      kind: "select",
      options: [
        { value: "young", label: "Young (high birth rate)" },
        { value: "transition", label: "In transition" },
        { value: "ageing", label: "Ageing" },
        { value: "custom", label: "My values" },
      ],
    },
    { key: "men", label: "Men", kind: "text", placeholder: "7,8 6,9 6 …" },
    { key: "women", label: "Women", kind: "text", placeholder: "7,5 6,7 5,9 …" },
    { key: "step", label: "Age groups of", kind: "select", options: ["5", "10"].map((v) => ({ value: v, label: `${v} years` })), row: "u" },
    { key: "unit", label: "Unit", kind: "text", placeholder: "%", row: "u" },
    { key: "title", label: "Title", kind: "text", placeholder: "" },
    { key: "frame", label: "The frame only (to draw)", kind: "bool" },
  ],
  defaults: () => ({ preset: "young", ...pyramidPreset("young"), step: "5", unit: "%", title: "", frame: false }),
  normalize: (p, changed) => {
    if (changed === "preset") return { ...p, ...pyramidPreset(str(p, "preset")) };
    if (changed === "men" || changed === "women") return { ...p, preset: "custom" };
    return p;
  },
  build: (p, lang) => {
    const c = ink(p);
    // (a population of the list draws its own values; "My values" draws the teacher's)
    const preset = PYRAMIDS[str(p, "preset")];
    const men = preset ? preset.men : values(str(p, "men"));
    const women = preset ? preset.women : values(str(p, "women"));
    const n = Math.max(1, men.length, women.length);
    const step = Number(str(p, "step", "5")) || 5;
    const unit = str(p, "unit", "%");
    const frameOnly = bool(p, "frame");
    const max = Math.max(1, ...men, ...women);
    const tick = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((t) => max / t <= 6) ?? Math.ceil(max / 5);
    const top = Math.ceil(max / tick) * tick;
    const half = 190;
    const mid = 48; // the middle column (the ages)
    const L = 20;
    const T = str(p, "title") ? 56 : 36;
    const rowH = clamp(300 / n, 12, 26);
    const H = n * rowH;
    const cx = L + half + mid / 2;
    const xMen = (v: number) => cx - mid / 2 - (v / top) * half;
    const xWomen = (v: number) => cx + mid / 2 + (v / top) * half;
    let s = "";
    if (str(p, "title")) s += say(cx, 20, str(p, "title"), { size: 15, anchor: "middle", fill: c, bold: true });
    s += say(cx - mid / 2 - half / 2, T - 12, lang === "ar" ? "الذكور" : "Hommes", { size: 13, anchor: "middle", fill: c, bold: true });
    s += say(cx + mid / 2 + half / 2, T - 12, lang === "ar" ? "الإناث" : "Femmes", { size: 13, anchor: "middle", fill: c, bold: true });
    const yOf = (i: number) => T + H - (i + 1) * rowH;
    // the grid
    for (let v = 0; v <= top + 1e-9; v += tick) {
      for (const x of [xMen(v), xWomen(v)]) s += `<path d="M${r1(x)} ${T}V${T + H}" stroke="#c4c4c4" stroke-width="0.6"/><path d="M${r1(x)} ${T + H}v4" stroke-width="1"/>`;
      const t = String(Math.round(v * 10) / 10).replace(".", ",");
      s += say(xMen(v), T + H + 16, t, { size: 10.5, anchor: "middle", fill: c }) + say(xWomen(v), T + H + 16, t, { size: 10.5, anchor: "middle", fill: c });
    }
    s += `<path d="M${r1(xMen(top))} ${T + H}H${r1(cx - mid / 2)}V${T}M${r1(cx + mid / 2)} ${T}V${T + H}H${r1(xWomen(top))}" stroke-width="1.4"/>`;
    s += say(cx, T + H + 32, unit, { size: 11, anchor: "middle", fill: c });
    // the bars and the ages
    for (let i = 0; i < n; i++) {
      const y = yOf(i);
      const age = i === n - 1 ? `${i * step}+` : `${i * step}-${i * step + step - 1}`;
      s += say(cx, y + rowH / 2 + 3.5, age, { size: clamp(rowH * 0.62, 8, 11), anchor: "middle", fill: c });
      if (frameOnly) continue;
      const m = men[i] ?? 0;
      const w = women[i] ?? 0;
      if (m) s += `<rect x="${r1(xMen(m))}" y="${r1(y + 1)}" width="${r1(xMen(0) - xMen(m))}" height="${r1(rowH - 2)}" fill="#c8c8c8" stroke-width="1"/>`;
      if (w) s += `<rect x="${r1(xWomen(0))}" y="${r1(y + 1)}" width="${r1(xWomen(w) - xWomen(0))}" height="${r1(rowH - 2)}" fill="#ececec" stroke-width="1"/>`;
    }
    s += say(cx, T - 12, lang === "ar" ? "السن" : "Âge", { size: 11, anchor: "middle", fill: c, italic: true });
    return svg(L * 2 + half * 2 + mid, T + H + 42, s, c);
  },
};

// ---- The demographic transition ----
const X0 = 50;
const W = 420;
const Y0 = 230;
const HH = 190;
const phaseX = (k: number) => X0 + (W / 4) * k;
const yRate = (v: number) => Y0 - (v / 50) * HH;
const birth = (x: number) => 13 + 27 / (1 + Math.exp((x - (X0 + 250)) / 26));
const death = (x: number) => 10 + 26 / (1 + Math.exp((x - (X0 + 150)) / 22)) + 3 * Math.sin((x - X0) / 7) * Math.max(0, 1 - (x - X0) / 95);
const pop = (x: number) => Y0 - 10 - 150 / (1 + Math.exp(-(x - (X0 + 230)) / 42));
const curve = (f: (x: number) => number) => {
  const pts: string[] = [];
  for (let x = X0; x <= X0 + W; x += 3) pts.push(`${r1(x)} ${r1(yRate(f(x)))}`);
  return `M${pts.join("L")}`;
};

export const transitionFigure = labeledFigure({
  id: "geo-transition",
  name: "Demographic transition",
  params: [
    { key: "increase", label: "Natural increase hatched", kind: "bool", row: "a" },
    { key: "population", label: "Total population", kind: "bool", row: "a" },
    { key: "phases", label: "The phases", kind: "bool", row: "b" },
    { key: "scale", label: "Rates (‰)", kind: "bool", row: "b" },
  ],
  defaults: { increase: true, population: false, phases: true, scale: true },
  w: X0 + W + 10,
  h: (p) => (bool(p, "phases") ? Y0 + 52 : Y0 + 20),
  draw: (p, c, lang) => {
    let s = `<defs><pattern id="i" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)"><path d="M0 0V5" stroke="${c}" stroke-width="1"/></pattern></defs>`;
    if (bool(p, "increase")) {
      const top: string[] = [];
      const bottom: string[] = [];
      for (let x = X0; x <= X0 + W; x += 3) {
        top.push(`${r1(x)} ${r1(yRate(birth(x)))}`);
        bottom.unshift(`${r1(x)} ${r1(yRate(death(x)))}`);
      }
      s += `<path d="M${top.join("L")}L${bottom.join("L")}Z" fill="url(#i)" stroke="none"/>`;
    }
    if (bool(p, "phases"))
      for (let k = 1; k < 4; k++) s += `<path d="M${phaseX(k)} ${Y0 - HH - 6}V${Y0}" stroke-width="1" stroke-dasharray="4 4"/>`;
    s += `<path d="M${X0} ${Y0 - HH - 14}V${Y0}H${X0 + W + 6}" stroke-width="1.6"/>` + head([X0, Y0 - HH - 20], -90, c, 8) + head([X0 + W + 12, Y0], 0, c, 8);
    if (bool(p, "scale")) {
      for (let v = 10; v <= 50; v += 10) s += `<path d="M${X0} ${r1(yRate(v))}h-5" stroke-width="1"/>` + say(X0 - 8, yRate(v) + 4, String(v), { size: 10.5, anchor: "end", fill: c });
      s += say(X0 - 6, Y0 - HH - 24, lang === "ar" ? "المعدل (‰)" : "Taux (‰)", { size: 11, fill: c, anchor: "middle" });
    }
    s += say(X0 + W, Y0 + 16, lang === "ar" ? "الزمن" : "Temps", { size: 11, anchor: "end", fill: c, italic: true });
    s += `<path d="${curve(birth)}" stroke-width="2.6"/>`;
    s += `<path d="${curve(death)}" stroke-width="2.2" stroke-dasharray="7 4"/>`;
    if (bool(p, "population")) {
      const pts: string[] = [];
      for (let x = X0; x <= X0 + W; x += 3) pts.push(`${r1(x)} ${r1(pop(x))}`);
      s += `<path d="M${pts.join("L")}" stroke-width="1.6" stroke-dasharray="1.5 3.5"/>`;
    }
    if (bool(p, "phases")) {
      const names: Two[] = [
        { fr: "Régime traditionnel", ar: "النظام التقليدي" },
        { fr: "Transition démographique", ar: "التحول الديموغرافي" },
        { fr: "Régime moderne", ar: "النظام الحديث" },
      ];
      for (let k = 0; k < 4; k++) s += say((phaseX(k) + phaseX(k + 1)) / 2, Y0 - HH - 2, lang === "ar" ? `المرحلة ${k + 1}` : `Phase ${k + 1}`, { size: 11.5, anchor: "middle", fill: c, bold: true });
      const brace = (x1: number, x2: number, w: Two) =>
        `<path d="M${x1 + 4} ${Y0 + 24}v6H${x2 - 4}v-6" stroke-width="1.1"/>` + say((x1 + x2) / 2, Y0 + 46, tr(lang, w), { size: 11.5, anchor: "middle", fill: c });
      s += brace(phaseX(0), phaseX(1), names[0]) + brace(phaseX(1), phaseX(3), names[1]) + brace(phaseX(3), phaseX(4), names[2]);
    }
    return s;
  },
  parts: (p) => {
    const end = X0 + W;
    const parts: Part[] = [
      { key: "birth", at: [end - 4, yRate(birth(end - 4))], side: "r", fr: "Taux de natalité", ar: "معدل المواليد" },
      { key: "death", at: [end - 4, yRate(death(end - 4))], side: "r", fr: "Taux de mortalité", ar: "معدل الوفيات" },
    ];
    if (bool(p, "increase")) parts.push({ key: "increase", at: [X0 + 215, yRate(27)], side: "r", fr: "Accroissement naturel", ar: "الزيادة الطبيعية" });
    if (bool(p, "population")) parts.push({ key: "population", at: [end - 4, pop(end - 4)], side: "r", fr: "Population totale", ar: "مجموع السكان" });
    return parts;
  },
});

export const POPULATION_FIGURES: FigureDef[] = [pyramidFigure, transitionFigure];
