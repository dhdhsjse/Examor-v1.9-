// Natural environments and major risks: the climate diagram (ombrothermic, P = 2T), an earthquake, a volcano, plate
// boundaries, a river in flood, and what makes a major risk (hazard and stakes).
import { bool, clamp, ink, parseNum, r1, str, svg, type Pt } from "../svg";
import type { FigureDef, Params } from "../types";
import type { Lang } from "../../types";
import { labeledFigure, type Part } from "../sciences/labeled";
import { head, say, textWidth } from "../sciences/draw";
import { mapText } from "./maps";

type Two = { fr: string; ar: string };
const tr = (lang: Lang, w: Two) => (lang === "ar" ? w.ar : w.fr);
const hatch = (id: string, c: string, gap = 5) =>
  `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="${gap}" height="${gap}" patternTransform="rotate(45)"><path d="M0 0V${gap}" stroke="${c}" stroke-width="1"/></pattern></defs>`;

// ---- The climate diagram ----
// Monthly normals (≈, rounded) of a station of each climate; the teacher writes their own values.
const CLIMATES: Record<string, { station: Two; t: number[]; p: number[] }> = {
  mediterranean: { station: { fr: "Alger", ar: "الجزائر العاصمة" }, t: [11.1, 11.6, 13.6, 15.9, 19.2, 23.1, 26.1, 26.8, 24, 20.4, 15.6, 12.5], p: [81, 72, 60, 55, 37, 11, 3, 10, 29, 57, 92, 89] },
  semiarid: { station: { fr: "Djelfa", ar: "الجلفة" }, t: [4.9, 6.5, 9.4, 12.6, 17.4, 22.9, 26.6, 26, 20.9, 15.4, 9.5, 5.9], p: [30, 27, 28, 30, 31, 16, 8, 14, 29, 32, 28, 28] },
  desert: { station: { fr: "Tamanrasset", ar: "تمنراست" }, t: [13.1, 15.4, 19.2, 23, 26.4, 28.9, 28.9, 28.4, 26.5, 22.3, 17.6, 14.3], p: [3, 1, 1, 3, 6, 4, 2, 9, 7, 3, 2, 2] },
  tropical: { station: { fr: "", ar: "" }, t: [25, 28, 31, 32.5, 32, 29, 27, 26.5, 27, 28, 27, 25], p: [0, 0, 3, 15, 50, 135, 230, 300, 190, 60, 5, 0] },
  equatorial: { station: { fr: "", ar: "" }, t: [25.5, 25.8, 25.9, 25.8, 25.6, 25, 24.4, 24.4, 24.8, 25.1, 25.2, 25.2], p: [95, 115, 150, 180, 160, 115, 130, 160, 180, 215, 190, 100] },
};
const MONTHS_FR = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
// (the months as they are named in Algeria, written slanted under the axis)
const MONTHS_AR = ["جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان", "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const listText = (v: number[]) => v.map((x) => String(x).replace(".", ",")).join(" ");
// "11,1 11,6 13" → twelve numbers (missing ones: 0).
export function twelve(s: string): number[] {
  const v = s
    .split(/[\s;]+/)
    .filter(Boolean)
    .map((w) => parseNum(w.replace(/,$/, "")));
  return Array.from({ length: 12 }, (_, i) => (Number.isFinite(v[i]) ? v[i] : 0));
}
// (the station's name is written in the exam's language when the picture is drawn: `station` is the teacher's own name)
const presetParams = (preset: string): Params => {
  const cl = CLIMATES[preset];
  return cl ? { station: "", temps: listText(cl.t), rain: listText(cl.p) } : {};
};

export const climateFigure: FigureDef = {
  id: "geo-climate",
  name: "Climate diagram",
  hint: "Precipitation is drawn at twice the scale of temperature (P = 2T): a month is dry where its bar is under the curve.",
  params: [
    {
      key: "preset",
      label: "Climate",
      kind: "select",
      options: [
        { value: "mediterranean", label: "Mediterranean (Algiers)" },
        { value: "semiarid", label: "Semi-arid (Djelfa)" },
        { value: "desert", label: "Desert (Tamanrasset)" },
        { value: "tropical", label: "Tropical (wet and dry)" },
        { value: "equatorial", label: "Equatorial" },
        { value: "custom", label: "My values" },
      ],
    },
    { key: "station", label: "Station", kind: "text", placeholder: "Alger" },
    { key: "temps", label: "Temperatures (°C), January to December", kind: "text", placeholder: "11,1 11,6 13,6 …" },
    { key: "rain", label: "Precipitation (mm), January to December", kind: "text", placeholder: "81 72 60 …" },
    {
      key: "style",
      label: "Precipitation",
      kind: "select",
      options: [
        { value: "bars", label: "Bars" },
        { value: "curve", label: "Curve" },
      ],
      row: "s",
    },
    {
      key: "data",
      label: "Drawn",
      kind: "select",
      options: [
        { value: "drawn", label: "The diagram" },
        { value: "frame", label: "The frame only (to draw)" },
      ],
      row: "s",
    },
    { key: "dry", label: "Dry months hatched", kind: "bool", row: "o" },
    { key: "totals", label: "Yearly totals", kind: "bool", row: "o" },
  ],
  defaults: () => ({ preset: "mediterranean", ...presetParams("mediterranean"), style: "bars", data: "drawn", dry: true, totals: false }),
  normalize: (p, changed) => {
    if (changed === "preset") return { ...p, ...presetParams(str(p, "preset")) };
    if (changed === "temps" || changed === "rain") return { ...p, preset: "custom" };
    return p;
  },
  build: (p, lang) => {
    const c = ink(p);
    // (a climate of the list draws its own values; "My values" draws the teacher's)
    const cl = CLIMATES[str(p, "preset")];
    const T = cl ? cl.t : twelve(str(p, "temps"));
    const P = (cl ? cl.p : twelve(str(p, "rain"))).map((v) => Math.max(0, v));
    const frameOnly = str(p, "data", "drawn") === "frame";
    const bars = str(p, "style", "bars") === "bars";
    const step = 10;
    const tMax = Math.max(step * 2, Math.ceil(Math.max(...T, ...P.map((v) => v / 2)) / step) * step);
    const tMin = Math.min(0, Math.floor(Math.min(...T) / step) * step);
    const x0 = 62;
    const top = 58;
    const w = 12 * 32;
    const h = 250;
    const y0 = top + h;
    const Y = (t: number) => y0 - ((t - tMin) / (tMax - tMin)) * h;
    const X = (i: number) => x0 + 16 + i * 32;
    let s = hatch("d", c, 4);
    // the axes: P on the left (mm), T on the right (°C)
    for (let t = tMin; t <= tMax; t += step) {
      s += `<path d="M${x0} ${r1(Y(t))}H${x0 + w}" stroke="#bdbdbd" stroke-width="0.6"/>`;
      // (a very rainy month raises the scale: the temperatures are written up to 50 °C, the precipitation all the way)
      if (t <= Math.max(50, Math.ceil(Math.max(...T) / step) * step)) s += say(x0 + w + 8, Y(t) + 4, String(t), { size: 11, fill: c });
      if (t >= 0) s += say(x0 - 8, Y(t) + 4, String(t * 2), { size: 11, anchor: "end", fill: c });
    }
    s += `<path d="M${x0} ${top - 12}V${y0}H${x0 + w}V${top - 12}" stroke-width="1.6"/>` + head([x0, top - 18], -90, c, 8) + head([x0 + w, top - 18], -90, c, 8);
    if (tMin < 0) s += `<path d="M${x0} ${r1(Y(0))}H${x0 + w}" stroke-width="1.2"/>`;
    s += say(x0 - 6, top - 26, lang === "ar" ? "التساقط P (مم)" : "P (mm)", { size: 12, fill: c, bold: true, anchor: "middle" });
    s += say(x0 + w + 6, top - 26, lang === "ar" ? "الحرارة T (°م)" : "T (°C)", { size: 12, fill: c, bold: true, anchor: "middle" });
    if (lang === "ar") MONTHS_AR.forEach((m, i) => (s += `<g transform="rotate(-45 ${X(i)} ${y0 + 10})">${say(X(i) + 4, y0 + 14, m, { size: 10.5, anchor: "end", fill: c })}</g>`));
    else MONTHS_FR.forEach((m, i) => (s += say(X(i), y0 + 17, m, { size: 11.5, anchor: "middle", fill: c })));
    const station = str(p, "station") || (cl ? tr(lang, cl.station) : "");
    if (station) s += say(x0 + w / 2, 18, station, { size: 15, anchor: "middle", fill: c, bold: true });
    if (!frameOnly) {
      const tPts: Pt[] = T.map((t, i) => [X(i), Y(t)]);
      const pPts: Pt[] = P.map((v, i) => [X(i), Y(v / 2)]);
      // dry months: between the precipitation and the temperature, where precipitation is under (P < 2T)
      if (bool(p, "dry")) {
        if (bars)
          P.forEach((v, i) => {
            if (v / 2 < T[i]) s += `<rect x="${X(i) - 11}" y="${r1(Y(T[i]))}" width="22" height="${r1(Y(v / 2) - Y(T[i]))}" fill="url(#d)" stroke="none"/>`;
          });
        else {
          // sampled finely: each run where the temperature curve is above
          const at = (pts: Pt[], x: number) => {
            const i = clamp(Math.floor((x - X(0)) / 32), 0, 10);
            const k = (x - pts[i][0]) / 32;
            return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k;
          };
          let run: Pt[][] = [];
          const flush = () => {
            if (run.length > 1) s += `<path d="M${run.map((q) => `${r1(q[0][0])} ${r1(q[0][1])}`).join("L")}L${[...run].reverse().map((q) => `${r1(q[1][0])} ${r1(q[1][1])}`).join("L")}Z" fill="url(#d)" stroke="none"/>`;
            run = [];
          };
          for (let x = X(0); x <= X(11) + 0.01; x += 2) {
            const yt = at(tPts, x);
            const yp = at(pPts, x);
            if (yt < yp) run.push([[x, yt], [x, yp]]);
            else flush();
          }
          flush();
        }
      }
      if (bars) P.forEach((v, i) => (s += `<rect x="${X(i) - 11}" y="${r1(Y(v / 2))}" width="22" height="${r1(Y(0) - Y(v / 2))}" fill="#d6d6d6" stroke-width="1"/>`));
      else s += `<path d="M${pPts.map((q) => `${r1(q[0])} ${r1(q[1])}`).join("L")}" stroke-width="2" stroke-dasharray="6 3"/>` + pPts.map((q) => `<rect x="${r1(q[0] - 3)}" y="${r1(q[1] - 3)}" width="6" height="6" fill="#ffffff" stroke-width="1.3"/>`).join("");
      s += `<path d="M${tPts.map((q) => `${r1(q[0])} ${r1(q[1])}`).join("L")}" stroke-width="2.4"/>` + tPts.map((q) => `<circle cx="${r1(q[0])}" cy="${r1(q[1])}" r="3" fill="${c}" stroke="none"/>`).join("");
    }
    // the legend (and the totals)
    let y = y0 + (lang === "ar" ? 62 : 40);
    const ly = y;
    s += (bars ? `<rect x="${x0}" y="${ly - 9}" width="18" height="11" fill="#d6d6d6" stroke-width="1"/>` : `<path d="M${x0} ${ly - 4}h18" stroke-width="2" stroke-dasharray="6 3"/>`) + say(x0 + 24, ly, lang === "ar" ? "التساقط (مم)" : "Précipitations (mm)", { size: 11.5, fill: c });
    const lx = x0 + 34 + textWidth(lang === "ar" ? "التساقط (مم)" : "Précipitations (mm)", 11.5) + 20;
    s += `<path d="M${r1(lx)} ${ly - 4}h18" stroke-width="2.4"/><circle cx="${r1(lx + 9)}" cy="${ly - 4}" r="3" fill="${c}" stroke="none"/>` + say(lx + 24, ly, lang === "ar" ? "درجة الحرارة (°م)" : "Températures (°C)", { size: 11.5, fill: c });
    let right = lx + 34 + textWidth(lang === "ar" ? "درجة الحرارة (°م)" : "Températures (°C)", 11.5);
    if (bool(p, "dry") && !frameOnly) {
      const dx = lx + 34 + textWidth(lang === "ar" ? "درجة الحرارة (°م)" : "Températures (°C)", 11.5) + 20;
      s += `<rect x="${r1(dx)}" y="${ly - 9}" width="18" height="11" fill="url(#d)" stroke-width="0.8"/>` + say(dx + 24, ly, lang === "ar" ? "فترة الجفاف" : "Période sèche", { size: 11.5, fill: c });
      right = dx + 24 + textWidth(lang === "ar" ? "فترة الجفاف" : "Période sèche", 11.5);
    }
    if (bool(p, "totals") && !frameOnly) {
      y += 24;
      const total = P.reduce((a, b) => a + b, 0);
      const mean = T.reduce((a, b) => a + b, 0) / 12;
      const range = Math.max(...T) - Math.min(...T);
      const f = (v: number) => String(Math.round(v * 10) / 10).replace(".", ",");
      const lines = lang === "ar" ? [`مجموع التساقط السنوي: ${Math.round(total)} مم`, `المعدل الحراري السنوي: ${f(mean)} °م — المدى الحراري: ${f(range)} °م`] : [`Total annuel des précipitations : ${Math.round(total)} mm`, `Température moyenne annuelle : ${f(mean)} °C — Amplitude thermique : ${f(range)} °C`];
      lines.forEach((l, i) => (s += say(x0, y + i * 17, l, { size: 11.5, fill: c })));
      right = Math.max(right, x0 + Math.max(...lines.map((l) => textWidth(l, 11.5))));
      y += 17;
    }
    return svg(Math.max(x0 + w + 46, right + 12), y + 10, s, c);
  },
};

// ---- An earthquake ----
export const earthquakeFigure = labeledFigure({
  id: "geo-earthquake",
  name: "Earthquake",
  params: [{ key: "waves", label: "Seismic waves", kind: "bool" }],
  defaults: { waves: true },
  w: 320,
  h: 240,
  draw: (p, c) => {
    const G = 70; // the ground
    let s = `<defs><clipPath id="g"><rect x="0" y="${G}" width="320" height="170"/></clipPath></defs>`;
    s += `<rect x="0" y="${G}" width="320" height="170" fill="#f2f2f2" stroke="none"/>`;
    // layers of rock, broken and shifted along the fault
    let d = "";
    for (const y of [110, 150, 190]) d += `M0 ${y}H${r1(170 - (y - G) * 0.42)}M${r1(170 - (y - G) * 0.42)} ${y + 10}H320`;
    s += `<path d="${d}" stroke-width="0.8" stroke="#8a8a8a"/>`;
    s += `<path d="M0 ${G}H170L176 ${G - 6}H320" stroke-width="2"/>`;
    s += `<path d="M170 ${G}L178 ${G - 6}" stroke-width="2"/>`;
    // the fault
    s += `<path d="M174 ${G - 3}L72 240" stroke-width="2.4"/>`;
    // the two blocks moving: half-arrows along the fault
    s += `<path d="M128 140l-14 23" stroke-width="1.5"/>` + head([112, 166], 121, c, 8) + `<path d="M146 152l14 -23" stroke-width="1.5"/>` + head([162, 126], -59, c, 8);
    // the focus, the epicentre above it, the waves
    const F: Pt = [126, 152];
    if (bool(p, "waves")) {
      let w = "";
      for (const r of [28, 52, 78, 104]) w += `<circle cx="${F[0]}" cy="${F[1]}" r="${r}" stroke-width="1" stroke-dasharray="5 4"/>`;
      s += `<g clip-path="url(#g)">${w}</g>`;
    }
    let star = "";
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? 4.5 : 11;
      star += `${i ? "L" : "M"}${r1(F[0] + rr * Math.cos(a))} ${r1(F[1] + rr * Math.sin(a))}`;
    }
    s += `<path d="${star}Z" fill="${c}" stroke="#ffffff" stroke-width="1"/>`;
    s += `<path d="M${F[0]} ${F[1] - 14}V${G + 4}" stroke-width="1" stroke-dasharray="3 3"/>`;
    s += `<circle cx="${F[0]}" cy="${G}" r="5" fill="${c}" stroke="#ffffff" stroke-width="1"/>`;
    // houses on the ground
    for (const [x, hgt] of [
      [30, 26],
      [62, 34],
      [214, 30],
      [258, 22],
    ]) {
      const base = x > 170 ? G - 6 : G;
      s += `<path d="M${x} ${base}v${-hgt}h22v${hgt}" fill="#ffffff" stroke-width="1.4"/><path d="M${x - 2} ${base - hgt}l13 -10l13 10" fill="#ffffff" stroke-width="1.4"/>`;
    }
    return s;
  },
  parts: (p) => [
    { key: "epicentre", at: [126, 70], side: "t", fr: "Épicentre", ar: "المركز السطحي" },
    { key: "focus", at: [118, 152], side: "l", fr: "Foyer (hypocentre)", ar: "البؤرة" },
    ...(bool(p, "waves") ? [{ key: "waves", at: [206, 128], side: "r", fr: "Ondes sismiques", ar: "الموجات الزلزالية" } as Part] : []),
    { key: "fault", at: [96, 205], side: "l", fr: "Faille", ar: "الصدع" },
    { key: "ground", at: [292, 64], side: "r", fr: "Surface du sol", ar: "سطح الأرض" },
  ],
});

// ---- A volcano ----
export const volcanoFigure = labeledFigure({
  id: "geo-volcano",
  name: "Volcano (cross-section)",
  params: [{ key: "eruption", label: "Eruption (cloud, lava)", kind: "bool" }],
  defaults: { eruption: true },
  w: 320,
  h: 280,
  draw: (p, c) => {
    const G = 210;
    let s = `<rect x="0" y="${G}" width="320" height="70" fill="#f2f2f2" stroke="none"/>`;
    // the cone, its layers of lava and ash
    s += `<path d="M10 ${G}Q70 ${G - 20} 140 92H180Q250 ${G - 20} 310 ${G}" fill="#f2f2f2" stroke-width="2"/>`;
    let d = "";
    for (const k of [0.3, 0.55, 0.78]) d += `M${r1(10 + 120 * k)} ${r1(G - (G - 92) * k * 0.9)}Q${r1(70 + 40 * k)} ${r1(G - 10 - 60 * k)} ${r1(30 + 60 * k)} ${G}M${r1(310 - 120 * k)} ${r1(G - (G - 92) * k * 0.9)}Q${r1(250 - 40 * k)} ${r1(G - 10 - 60 * k)} ${r1(290 - 60 * k)} ${G}`;
    s += `<path d="${d}" stroke-width="0.8" stroke="#8a8a8a"/>`;
    s += `<path d="M0 ${G}H10M310 ${G}H320" stroke-width="2"/>`;
    // the magma chamber and the chimneys
    s += `<ellipse cx="160" cy="252" rx="70" ry="20" fill="#9e9e9e" stroke-width="1.8"/>`;
    s += `<path d="M154 234V95H166V234Z" fill="#9e9e9e" stroke="none"/><path d="M154 236V95M166 236V95" stroke-width="1.6"/>`;
    s += `<path d="M166 200L236 156L240 164L166 212Z" fill="#9e9e9e" stroke="none"/><path d="M166 200L236 156M166 212L240 164" stroke-width="1.4"/>`;
    // the crater
    s += `<path d="M140 92Q160 104 180 92" fill="#ffffff" stroke-width="1.6"/>`;
    if (bool(p, "eruption")) {
      // the lava flow down the right side
      s += `<path d="M181 92Q250 190 296 206L301 199Q258 180 189 87Z" fill="${c}" stroke="none"/>`;
      // the cloud of ash and gas, and bombs
      s += `<path d="M146 88Q120 70 132 52Q118 30 146 24Q156 2 182 14Q206 4 214 28Q238 34 226 56Q236 76 206 80Q192 92 172 84Q160 96 146 88Z" fill="#ffffff" stroke-width="1.6"/>`;
      s += `<path d="M150 60q8 -6 16 0M176 40q8 -6 16 0M190 64q8 -6 14 0" stroke-width="1"/>`;
      for (const [x, y] of [
        [118, 74],
        [104, 92],
        [232, 82],
        [248, 100],
      ])
        s += `<circle cx="${x}" cy="${y}" r="3.5" fill="${c}" stroke="none"/>`;
    }
    return s;
  },
  parts: (p) => [
    ...(bool(p, "eruption")
      ? ([
          { key: "cloud", at: [200, 30], side: "r", fr: "Nuage de cendres et de gaz", ar: "سحابة الرماد والغازات" },
          { key: "bombs", at: [104, 92], side: "l", fr: "Bombes volcaniques", ar: "القذائف البركانية" },
          { key: "lava", at: [262, 182], side: "r", fr: "Coulée de lave", ar: "سيل الحمم (اللافا)" },
        ] as Part[])
      : []),
    { key: "crater", at: [146, 96], side: "l", fr: "Cratère", ar: "الفوهة" },
    { key: "chimney", at: [160, 150], side: "l", fr: "Cheminée principale", ar: "المدخنة الرئيسية" },
    { key: "side", at: [222, 170], side: "r", fr: "Cheminée secondaire", ar: "المدخنة الثانوية" },
    { key: "cone", at: [70, 180], side: "l", fr: "Cône volcanique", ar: "المخروط البركاني" },
    { key: "chamber", at: [190, 254], side: "r", fr: "Chambre magmatique", ar: "خزان الصهارة (الماغما)" },
  ],
});

// ---- Plate boundaries ----
export const platesFigure = labeledFigure({
  id: "geo-plates",
  name: "Plate boundaries",
  params: [
    {
      key: "kind",
      label: "Boundary",
      kind: "select",
      options: [
        { value: "convergent", label: "Convergence (subduction)" },
        { value: "divergent", label: "Divergence (ocean ridge)" },
      ],
    },
  ],
  defaults: { kind: "convergent" },
  w: 360,
  h: 230,
  draw: (p, c) => {
    let s = `<rect x="0" y="120" width="360" height="110" fill="#f7f7f7" stroke="none"/>`;
    const sea = (x1: number, x2: number) => `<path d="M${x1} 70H${x2}" stroke-width="1.2"/>` + `<path d="M${x1 + 6} 66q5 -4 10 0M${x1 + 40} 66q5 -4 10 0M${x1 + 74} 66q5 -4 10 0" stroke-width="1"/>`;
    if (str(p, "kind", "convergent") === "divergent") {
      // two oceanic plates moving apart from the ridge; magma rises between them
      s += sea(0, 360);
      s += `<path d="M0 100H150L168 84L176 96L184 84L202 100H360V128H202L180 230H180L158 128H0Z" fill="#d9d9d9" stroke-width="1.8"/>`;
      s += `<path d="M180 230Q172 170 180 100Q188 170 180 230" fill="#9e9e9e" stroke="none"/>`;
      s += `<path d="M168 196q-26 -30 -60 -36M192 196q26 -30 60 -36" stroke-width="1.2"/>` + head([104, 159], 190, c, 8) + head([256, 159], -10, c, 8);
      s += `<path d="M110 114H40" stroke-width="2"/>` + head([34, 114], 180, c, 10) + `<path d="M250 114H320" stroke-width="2"/>` + head([326, 114], 0, c, 10);
      return s;
    }
    // an oceanic plate going down under a continental plate
    s += sea(0, 150);
    s += `<path d="M0 100H150Q172 104 186 120L330 230H290L170 140Q160 130 150 128H0Z" fill="#d9d9d9" stroke-width="1.8"/>`;
    s += `<path d="M150 70Q166 72 172 96Q186 70 210 52L250 40L264 56L280 30L300 46L360 44V150L330 172L200 104Q178 94 172 96" fill="#f2f2f2" stroke-width="1.8"/>`;
    // a volcano on the continent, fed from the plate going down
    s += `<path d="M248 44L262 14L276 44" fill="#bdbdbd" stroke-width="1.4"/><path d="M262 14Q258 70 250 150" stroke-width="1.2" stroke-dasharray="4 3"/>`;
    // the trench, and the earthquakes along the plate going down
    s += `<path d="M150 70Q160 90 172 96" stroke-width="1.4"/>`;
    for (const [x, y] of [
      [196, 132],
      [226, 156],
      [258, 180],
      [176, 116],
    ])
      s += `<path d="M${x - 5} ${y}h10M${x} ${y - 5}v10M${x - 3.5} ${y - 3.5}l7 7M${x + 3.5} ${y - 3.5}l-7 7" stroke-width="1.4"/>`;
    s += `<path d="M40 114H110" stroke-width="2"/>` + head([116, 114], 0, c, 10) + `<path d="M340 90H300" stroke-width="2"/>` + head([294, 90], 180, c, 10);
    return s;
  },
  parts: (p) =>
    str(p, "kind", "convergent") === "divergent"
      ? [
          { key: "ridge", at: [180, 88], side: "t", fr: "Dorsale océanique (rift)", ar: "الظهرة المحيطية (الأخدود)" },
          { key: "plateA", at: [60, 114], side: "l", fr: "Plaque océanique", ar: "صفيحة محيطية" },
          { key: "ocean", at: [60, 80], side: "l", fr: "Océan", ar: "المحيط" },
          { key: "magma", at: [180, 190], side: "r", fr: "Remontée de magma", ar: "صعود الصهارة" },
          { key: "plateB", at: [300, 114], side: "r", fr: "Plaques qui s'écartent", ar: "صفيحتان متباعدتان" },
          { key: "mantle", at: [300, 200], side: "r", fr: "Manteau", ar: "الوشاح" },
        ]
      : [
          { key: "ocean", at: [60, 84], side: "l", fr: "Océan", ar: "المحيط" },
          { key: "oceanic", at: [60, 114], side: "l", fr: "Plaque océanique", ar: "صفيحة محيطية" },
          { key: "trench", at: [160, 82], side: "t", fr: "Fosse océanique", ar: "الخندق المحيطي" },
          { key: "volcano", at: [262, 30], side: "t", fr: "Volcan", ar: "بركان" },
          { key: "continental", at: [330, 70], side: "r", fr: "Plaque continentale", ar: "صفيحة قارية" },
          { key: "quakes", at: [226, 156], side: "r", fr: "Foyers des séismes", ar: "بؤر الزلازل" },
          { key: "subduction", at: [290, 205], side: "r", fr: "Zone de subduction", ar: "منطقة الاندساس (الغوص)" },
          { key: "mantle", at: [80, 190], side: "l", fr: "Manteau", ar: "الوشاح" },
        ],
});

// ---- A river in flood ----
export const floodFigure = labeledFigure({
  id: "geo-flood",
  name: "River in flood (cross-section)",
  params: [{ key: "flood", label: "Flood level", kind: "bool" }],
  defaults: { flood: true },
  w: 360,
  h: 200,
  draw: (p, c) => {
    const ground = "M0 40L50 112L70 140H140L148 168H190L198 140H280L300 112L360 40";
    let s = `<path d="${ground}V200H0Z" fill="#f2f2f2" stroke="none"/>`;
    if (bool(p, "flood")) s += hatch("w", c, 6) + `<path d="M54 118H296L280 140H198L190 168H148L140 140H70Z" fill="url(#w)" stroke="none"/><path d="M54 118H296" stroke-width="1.6" stroke-dasharray="7 4"/>`;
    // the river at its usual level
    s += `<path d="M143 152H195L190 168H148Z" fill="#9e9e9e" stroke="none"/><path d="M143 152H195" stroke-width="1.2"/>`;
    s += `<path d="${ground}" stroke-width="2"/>`;
    // houses on the flood plain, a road
    for (const x of [90, 228]) s += `<path d="M${x} 140v-22h24v22" fill="#ffffff" stroke-width="1.4"/><path d="M${x - 2} 118l14 -11l14 11" fill="#ffffff" stroke-width="1.4"/><rect x="${x + 9}" y="128" width="6" height="12" fill="${c}" stroke="none"/>`;
    // the two beds, measured under the ground
    s += `<path d="M70 184H280" stroke-width="1"/>` + head([70, 184], 180, c, 7) + head([280, 184], 0, c, 7);
    s += `<path d="M148 176H190" stroke-width="1"/>` + head([148, 176], 180, c, 6) + head([190, 176], 0, c, 6);
    return s;
  },
  parts: (p) => [
    { key: "slope", at: [30, 70], side: "l", fr: "Versant", ar: "السفح" },
    ...(bool(p, "flood") ? [{ key: "flood", at: [62, 118], side: "l", fr: "Niveau de la crue", ar: "مستوى الفيضان" } as Part] : []),
    { key: "usual", at: [168, 152], side: "t", fr: "Niveau habituel de l'oued", ar: "المستوى العادي للوادي" },
    { key: "minor", at: [170, 176], side: "b", fr: "Lit mineur", ar: "المجرى الأصغر" },
    { key: "major", at: [250, 184], side: "r", fr: "Lit majeur (zone inondable)", ar: "المجرى الأكبر (منطقة الفيضان)" },
    { key: "houses", at: [240, 120], side: "r", fr: "Habitations exposées", ar: "مساكن معرضة للخطر" },
  ],
});

// ---- Hazard × stakes = major risk ----
export const riskFigure: FigureDef = {
  id: "geo-risk",
  name: "Major risk: hazard and stakes",
  params: [
    {
      key: "words",
      label: "Words",
      kind: "select",
      options: [
        { value: "names", label: "Written" },
        { value: "blank", label: "To fill" },
      ],
    },
    { key: "examples", label: "Examples", kind: "bool", row: "o" },
    { key: "formula", label: "Formula", kind: "bool", row: "o" },
  ],
  defaults: () => ({ words: "names", examples: true, formula: true }),
  build: (p, lang) => {
    const c = ink(p);
    const blank = str(p, "words", "names") === "blank";
    const A: Pt = [150, 125];
    const B: Pt = [290, 125];
    const r = 110;
    let s = hatch("h", c, 5) + `<defs><clipPath id="a"><circle cx="${A[0]}" cy="${A[1]}" r="${r}"/></clipPath></defs>`;
    s += `<circle cx="${B[0]}" cy="${B[1]}" r="${r}" fill="url(#h)" stroke="none" clip-path="url(#a)"/>`;
    s += `<circle cx="${A[0]}" cy="${A[1]}" r="${r}" stroke-width="2"/><circle cx="${B[0]}" cy="${B[1]}" r="${r}" stroke-width="2"/>`;
    const word = (at: Pt, w: Two, bold = true, size = 14) =>
      blank ? `<rect x="${at[0] - 42}" y="${at[1] - 13}" width="84" height="22" rx="3" fill="#ffffff" stroke-width="1.1" stroke-dasharray="3 3"/>` : mapText(at[0], at[1] + 4, tr(lang, w), { size, anchor: "middle", fill: c, bold });
    s += word([100, 112], { fr: "Aléa", ar: "الحدث الطبيعي" });
    s += word([340, 112], { fr: "Enjeux", ar: "العناصر المعرضة" });
    // (in the middle, on two lines: the lens is narrow)
    if (blank) s += `<rect x="190" y="112" width="60" height="26" rx="3" fill="#ffffff" stroke-width="1.1" stroke-dasharray="3 3"/>`;
    else {
      const [w1, ...rest] = tr(lang, { fr: "Risque majeur", ar: "الخطر الكبير" }).split(" ");
      s += mapText(220, 122, w1, { size: 13, anchor: "middle", fill: c, bold: true }) + mapText(220, 138, rest.join(" "), { size: 13, anchor: "middle", fill: c, bold: true });
    }
    if (bool(p, "examples") && !blank) {
      const ex = (at: Pt, w: Two) => {
        const lines = tr(lang, w).split("\n");
        return lines.map((l, i) => say(at[0], at[1] + i * 14, l, { size: 11, anchor: "middle", fill: c, italic: true })).join("");
      };
      s += ex([100, 138], { fr: "séisme, inondation,\nglissement de terrain…", ar: "زلزال، فيضان،\nانزلاق أرضي…" });
      s += ex([340, 138], { fr: "population, habitations,\nroutes, usines…", ar: "السكان، المساكن،\nالطرق، المصانع…" });
    }
    let h = 250;
    if (bool(p, "formula")) {
      h += 26;
      s += blank
        ? say(220, 266, "……………… = ……………… × ………………", { size: 13, anchor: "middle", fill: c })
        : say(220, 266, lang === "ar" ? "الخطر = الحدث الطبيعي × الهشاشة" : "Risque = Aléa × Vulnérabilité", { size: 14, anchor: "middle", fill: c, bold: true });
    }
    return svg(440, h, s, c);
  },
};

export const NATURE_FIGURES: FigureDef[] = [climateFigure, earthquakeFigure, volcanoFigure, platesFigure, floodFigure, riskFigure];
