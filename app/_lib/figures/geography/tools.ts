// The tools of geography: the compass rose, the scale of a map, the Earth's parallels and meridians, geographic coordinates to
// read or place, contour lines and their topographic profile, and the conventional signs of a sketch map.
import { bool, clamp, ink, num, parseNum, r1, str, svg, type Pt } from "../svg";
import type { FigureDef } from "../types";
import type { Lang } from "../../types";
import { labeledFigure } from "../sciences/labeled";
import { head, say, textWidth } from "../sciences/draw";
import { mapText, SYMBOLS } from "./maps";

type Two = { fr: string; ar: string };
const tr = (lang: Lang, w: Two) => (lang === "ar" ? w.ar : w.fr);
const RAD = Math.PI / 180;

// ---- The compass rose ----
const POINTS: Two[] = [
  { fr: "N", ar: "ش" },
  { fr: "NE", ar: "ش ق" },
  { fr: "E", ar: "ق" },
  { fr: "SE", ar: "ج ق" },
  { fr: "S", ar: "ج" },
  { fr: "SO", ar: "ج غ" },
  { fr: "O", ar: "غ" },
  { fr: "NO", ar: "ش غ" },
];
export const compassFigure: FigureDef = {
  id: "geo-compass",
  name: "Compass rose",
  params: [
    {
      key: "points",
      label: "Directions",
      kind: "select",
      options: [
        { value: "4", label: "4 cardinal points" },
        { value: "8", label: "8 points" },
      ],
    },
    {
      key: "names",
      label: "Their names",
      kind: "select",
      options: [
        { value: "letters", label: "Letters" },
        { value: "boxes", label: "Boxes to fill" },
        { value: "north", label: "North only" },
      ],
    },
  ],
  defaults: () => ({ points: "8", names: "letters" }),
  build: (p, lang) => {
    const c = ink(p);
    const eight = str(p, "points", "8") === "8";
    const names = str(p, "names", "letters");
    const C: Pt = [150, 150];
    const R = 92;
    const at = (deg: number, r: number): Pt => [C[0] + r * Math.sin(deg * RAD), C[1] - r * Math.cos(deg * RAD)];
    let s = `<circle cx="${C[0]}" cy="${C[1]}" r="${R * 0.62}" stroke-width="1.2"/><circle cx="${C[0]}" cy="${C[1]}" r="${R * 0.66}" stroke-width="0.8"/>`;
    // each point: a long thin diamond, one half dark and one half white (the light from the left)
    const ray = (deg: number, r: number, w: number) => {
      const tip = at(deg, r);
      const l = at(deg - 90, w);
      const rt = at(deg + 90, w);
      return `<path d="M${r1(C[0])} ${r1(C[1])}L${r1(l[0])} ${r1(l[1])}L${r1(tip[0])} ${r1(tip[1])}Z" fill="#ffffff" stroke-width="1.2"/><path d="M${r1(C[0])} ${r1(C[1])}L${r1(rt[0])} ${r1(rt[1])}L${r1(tip[0])} ${r1(tip[1])}Z" fill="${c}" stroke-width="1.2"/>`;
    };
    if (eight) for (const d of [45, 135, 225, 315]) s += ray(d, R * 0.7, 9);
    for (const d of [0, 90, 180, 270]) s += ray(d, R, 13);
    s += `<circle cx="${C[0]}" cy="${C[1]}" r="3" fill="#ffffff" stroke-width="1.2"/>`;
    const list = eight ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 2, 4, 6];
    for (const i of list) {
      const deg = i * 45;
      const far = i % 2 ? R * 0.7 + 22 : R + 20;
      const q = at(deg, far);
      if (names === "north" && i !== 0) continue;
      if (names === "boxes") {
        s += `<rect x="${r1(q[0] - 15)}" y="${r1(q[1] - 11)}" width="30" height="22" rx="3" fill="#ffffff" stroke-width="1.2"/>`;
        continue;
      }
      s += say(q[0], q[1] + 6, tr(lang, POINTS[i]), { size: i % 2 ? 14 : 18, anchor: "middle", fill: c, bold: true });
    }
    return svg(300, 300, s, c);
  },
};

// ---- The scale of a map ----
const fmtInt = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const fmtNum = (v: number) => String(Math.round(v * 100) / 100).replace(".", ",");
export const scaleFigure: FigureDef = {
  id: "geo-scale",
  name: "Map scale",
  hint: "One segment is 1 cm on the page when the figure keeps its size.",
  params: [
    { key: "denominator", label: "Numeric scale 1 /", kind: "number", min: 100, max: 100000000, step: 100 },
    { key: "segments", label: "Segments of 1 cm", kind: "number", min: 2, max: 8, row: "s" },
    {
      key: "show",
      label: "Write",
      kind: "select",
      options: [
        { value: "both", label: "Both scales" },
        { value: "graphic", label: "The graphic scale (numeric to find)" },
        { value: "numeric", label: "The numeric scale (graphic to complete)" },
      ],
    },
  ],
  defaults: () => ({ denominator: 1000000, segments: 4, show: "both" }),
  build: (p, lang) => {
    const c = ink(p);
    const den = Math.round(clamp(num(p, "denominator", 1000000), 1, 1e9));
    const n = Math.round(clamp(num(p, "segments", 4), 2, 8));
    const show = str(p, "show", "both");
    const CM = 96 / 2.54; // 1 cm on the page
    const cmReal = den / 100; // metres for 1 cm
    const unit = cmReal >= 1000 ? "km" : "m";
    const per = unit === "km" ? cmReal / 1000 : cmReal;
    const x0 = 30;
    const y0 = 56;
    let s = "";
    // (the words and the number apart: in Arabic the number stays "1 / 50 000", on the left of the words)
    const words = lang === "ar" ? "المقياس العددي :" : "Échelle numérique :";
    const value = show !== "graphic" ? `1 / ${fmtInt(den)}` : "1 / ……………";
    const ww = textWidth(words, 14);
    const vw = textWidth(value, 14);
    if (lang === "ar") s += say(x0, 22, value, { size: 14, fill: c, bold: true }) + say(x0 + vw + 8, 22, words, { size: 14, fill: c, bold: true });
    else s += say(x0, 22, words, { size: 14, fill: c, bold: true }) + say(x0 + ww + 6, 22, value, { size: 14, fill: c, bold: true });
    // the bar: black and white segments, the first one cut in tenths (for reading less than a segment)
    for (let i = 0; i < n; i++) s += `<rect x="${r1(x0 + i * CM)}" y="${y0}" width="${r1(CM)}" height="8" fill="${i % 2 ? "#ffffff" : c}" stroke-width="1.2"/>`;
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * CM;
      s += `<path d="M${r1(x)} ${y0}v-5" stroke-width="1.2"/>`;
      const v = show === "numeric" && i > 0 ? "…" : fmtNum(per * i);
      s += say(x, y0 - 8, i === n && show !== "numeric" ? `${v} ${unit}` : v, { size: 12, anchor: "middle", fill: c });
    }
    s += say(x0, y0 + 26, lang === "ar" ? "المقياس الخطي" : "Échelle graphique", { size: 12, fill: c, italic: true });
    return svg(Math.max(x0 + n * CM + 50, x0 + ww + vw + 24), y0 + 36, s, c);
  },
};

// ---- The Earth: parallels, meridians, poles, hemispheres ----
const R = 110;
const GC: Pt = [140, 140];
const latY = (lat: number) => GC[1] - R * Math.sin(lat * RAD);
const latX = (lat: number) => R * Math.cos(lat * RAD);
export const globeFigure = labeledFigure({
  id: "geo-globe",
  name: "The Earth: parallels and meridians",
  params: [
    { key: "degrees", label: "Their latitudes", kind: "bool", row: "g" },
    { key: "meridians", label: "Other meridians", kind: "bool", row: "g" },
  ],
  defaults: { degrees: true, meridians: true },
  w: 280,
  h: 280,
  draw: (p, c) => {
    let s = `<circle cx="${GC[0]}" cy="${GC[1]}" r="${R}" fill="#ffffff" stroke-width="2"/>`;
    // meridians: half-ellipses; Greenwich straight in the middle
    if (bool(p, "meridians")) for (const l of [30, 60]) s += `<ellipse cx="${GC[0]}" cy="${GC[1]}" rx="${r1(R * Math.sin(l * RAD))}" ry="${R}" stroke-width="0.8"/>`;
    s += `<path d="M${GC[0]} ${GC[1] - R}V${GC[1] + R}" stroke-width="1.6"/>`;
    // parallels: straight lines (the Earth seen from the side)
    for (const [lat, w, dash] of [
      [66.56, 1.1, "4 3"],
      [23.44, 1.3, "6 3"],
      [0, 2.2, ""],
      [-23.44, 1.3, "6 3"],
      [-66.56, 1.1, "4 3"],
    ] as const) {
      const y = latY(lat);
      const x = latX(lat);
      s += `<path d="M${r1(GC[0] - x)} ${r1(y)}H${r1(GC[0] + x)}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
    }
    s += `<circle cx="${GC[0]}" cy="${GC[1] - R}" r="3.5" fill="${c}" stroke="none"/><circle cx="${GC[0]}" cy="${GC[1] + R}" r="3.5" fill="${c}" stroke="none"/>`;
    if (bool(p, "degrees")) {
      for (const [lat, t] of [
        [66.56, "66°33′"],
        [23.44, "23°26′"],
        [0, "0°"],
        [-23.44, "23°26′"],
        [-66.56, "66°33′"],
      ] as const)
        s += mapText(GC[0] + 4, latY(lat) - 3, t, { size: 10, fill: c });
    }
    return s;
  },
  parts: [
    { key: "np", at: [140, 30], side: "t", fr: "Pôle Nord", ar: "القطب الشمالي" },
    { key: "arctic", at: [190, latY(66.56)], side: "r", fr: "Cercle polaire arctique", ar: "الدائرة القطبية الشمالية" },
    { key: "cancer", at: [235, latY(23.44)], side: "r", fr: "Tropique du Cancer", ar: "مدار السرطان" },
    { key: "eq", at: [248, GC[1]], side: "r", fr: "Équateur (0°)", ar: "خط الاستواء (0°)" },
    { key: "capricorn", at: [235, latY(-23.44)], side: "r", fr: "Tropique du Capricorne", ar: "مدار الجدي" },
    { key: "antarctic", at: [190, latY(-66.56)], side: "r", fr: "Cercle polaire antarctique", ar: "الدائرة القطبية الجنوبية" },
    { key: "nh", at: [70, 90], side: "l", fr: "Hémisphère Nord", ar: "نصف الكرة الشمالي" },
    { key: "greenwich", at: [140, 205], side: "l", fr: "Méridien de Greenwich (0°)", ar: "خط غرينتش (0°)" },
    { key: "sh", at: [70, 190], side: "l", fr: "Hémisphère Sud", ar: "نصف الكرة الجنوبي" },
    { key: "sp", at: [140, 250], side: "b", fr: "Pôle Sud", ar: "القطب الجنوبي" },
  ],
});

// ---- Geographic coordinates: points on a grid of parallels and meridians ----
// "A 30 -20; B -10 40": a name, its latitude (south below 0) and its longitude (west below 0).
export function parsePoints(s: string): { name: string; lat: number; lon: number }[] {
  return s
    .split(/[;\n]+/)
    .map((part) => part.trim().split(/\s+/))
    .filter((w) => w.length >= 3)
    .map(([name, lat, lon]) => ({ name, lat: parseNum(lat), lon: parseNum(lon) }))
    .filter((q) => Number.isFinite(q.lat) && Number.isFinite(q.lon) && Math.abs(q.lat) <= 90 && Math.abs(q.lon) <= 180)
    .slice(0, 12);
}
export function coordText(lat: number, lon: number, lang: Lang) {
  const f = (v: number) => String(Math.abs(Math.round(v * 10) / 10)).replace(".", ",");
  if (lang === "ar") return `${f(lat)}° ${lat > 0 ? "شمالا" : lat < 0 ? "جنوبا" : ""} ، ${f(lon)}° ${lon > 0 ? "شرقا" : lon < 0 ? "غربا" : ""}`.replace(/ +/g, " ");
  return `${f(lat)}° ${lat > 0 ? "N" : lat < 0 ? "S" : ""}, ${f(lon)}° ${lon > 0 ? "E" : lon < 0 ? "O" : ""}`.replace(/ +,/, ",").trim();
}
export const coordinatesFigure: FigureDef = {
  id: "geo-coordinates",
  name: "Geographic coordinates",
  hint: "Write each point as: name latitude longitude (south and west below 0), separated by ;",
  params: [
    { key: "points", label: "Points", kind: "text", placeholder: "A 30 -20; B -10 40" },
    { key: "step", label: "Grid every", kind: "select", options: [5, 10, 15, 20].map((v) => ({ value: String(v), label: `${v}°` })) },
    { key: "answers", label: "Their coordinates (answer)", kind: "bool" },
  ],
  defaults: () => ({ points: "A 40 -20; B 20 30; C -10 10; D 0 -30; E -30 40", step: "10", answers: false }),
  build: (p, lang) => {
    const c = ink(p);
    const pts = parsePoints(str(p, "points"));
    const step = Number(str(p, "step", "10")) || 10;
    const lats = [0, ...pts.map((q) => q.lat)];
    const lons = [0, ...pts.map((q) => q.lon)];
    const lat1 = Math.max(-90, Math.floor(Math.min(...lats) / step) * step - step);
    const lat2 = Math.min(90, Math.ceil(Math.max(...lats) / step) * step + step);
    const lon1 = Math.max(-180, Math.floor(Math.min(...lons) / step) * step - step);
    const lon2 = Math.min(180, Math.ceil(Math.max(...lons) / step) * step + step);
    const cell = clamp(380 / Math.max((lon2 - lon1) / step, (lat2 - lat1) / step), 26, 52);
    const L = 58;
    const T = 26;
    const X = (lon: number) => L + ((lon - lon1) / step) * cell;
    const Y = (lat: number) => T + ((lat2 - lat) / step) * cell;
    const W = X(lon2);
    const H = Y(lat1);
    const [N, S, E, O] = lang === "ar" ? ["ش", "ج", "ق", "غ"] : ["N", "S", "E", "O"];
    let s = "";
    for (let lat = lat1; lat <= lat2; lat += step) {
      s += `<path d="M${L} ${r1(Y(lat))}H${r1(W)}" stroke-width="${lat === 0 ? 2.2 : 0.8}"/>`;
      s += say(L - 6, Y(lat) + 4, lat === 0 ? "0°" : `${Math.abs(lat)}° ${lat > 0 ? N : S}`, { size: 11, anchor: "end", fill: c, bold: lat === 0 });
    }
    for (let lon = lon1; lon <= lon2; lon += step) {
      s += `<path d="M${r1(X(lon))} ${T}V${r1(H)}" stroke-width="${lon === 0 ? 2.2 : 0.8}"/>`;
      s += say(X(lon), T - 8, lon === 0 ? "0°" : `${Math.abs(lon)}° ${lon > 0 ? E : O}`, { size: 11, anchor: "middle", fill: c, bold: lon === 0 });
    }
    // the names of the two lines of origin
    if (lat1 < 0 && lat2 > 0) s += mapText(W + 6, Y(0) + 4, lang === "ar" ? "خط الاستواء" : "Équateur", { size: 11, fill: c, italic: true });
    if (lon1 < 0 && lon2 > 0) s += mapText(X(0) + 4, H + 16, lang === "ar" ? "خط غرينتش" : "Greenwich", { size: 11, fill: c, italic: true });
    const answers = bool(p, "answers");
    for (const q of pts) {
      const at: Pt = [X(q.lon), Y(q.lat)];
      s += `<circle cx="${r1(at[0])}" cy="${r1(at[1])}" r="4" fill="${c}" stroke="#ffffff" stroke-width="1"/>`;
      s += mapText(at[0] + 7, at[1] - 6, q.name, { size: 14, fill: c, bold: true });
      if (answers) s += mapText(at[0] + 7, at[1] + 14, `(${coordText(q.lat, q.lon, lang)})`, { size: 10.5, fill: c });
    }
    const right = lat1 < 0 && lat2 > 0 ? textWidth(lang === "ar" ? "خط الاستواء" : "Équateur", 11) + 12 : 10;
    return svg(W + Math.max(right, answers ? 90 : 10), H + 24, s, c);
  },
};

// ---- Contour lines and the topographic profile ----
// A hill: f = H·exp(−(d/ρ(θ))²), its contours are closed curves d = ρ(θ)·√ln(H/level); ρ is shorter on the steep side.
export const contoursFigure: FigureDef = {
  id: "geo-contours",
  name: "Contour lines and topographic profile",
  params: [
    { key: "summit", label: "Altitude of the summit (m)", kind: "number", min: 100, max: 4000, step: 50, row: "h" },
    { key: "interval", label: "Contour interval", kind: "select", options: ["10", "20", "50", "100", "200"].map((v) => ({ value: v, label: `${v} m` })), row: "h" },
    {
      key: "steep",
      label: "Steep side",
      kind: "select",
      options: [
        { value: "east", label: "East" },
        { value: "west", label: "West" },
      ],
    },
    {
      key: "profile",
      label: "Profile along AB",
      kind: "select",
      options: [
        { value: "drawn", label: "Drawn" },
        { value: "frame", label: "Frame to complete" },
        { value: "none", label: "None" },
      ],
    },
    { key: "values", label: "Altitudes on the lines", kind: "bool", row: "o" },
    { key: "line", label: "Line AB", kind: "bool", row: "o" },
  ],
  defaults: () => ({ summit: 650, interval: "100", steep: "east", profile: "drawn", values: true, line: true }),
  build: (p, lang) => {
    const c = ink(p);
    const iv = Number(str(p, "interval", "100")) || 100;
    const Hs = clamp(num(p, "summit", 650), iv * 1.5, 50 * iv);
    const east = str(p, "steep", "east") === "east";
    const levels: number[] = [];
    for (let v = iv; v < Hs; v += iv) levels.push(v);
    const k = 0.42;
    const phi = east ? 0 : Math.PI; // the steep side (θ = 0: east)
    const rho0 = 118 / ((1 + k) * Math.sqrt(Math.log(Hs / iv)));
    const rho = (t: number) => rho0 * (1 - k * Math.cos(t - phi)) * (1 + 0.08 * Math.sin(3 * t));
    const C: Pt = [210, 140];
    const W = 420;
    const Hm = 280;
    const f = (x: number, y: number) => {
      const d = Math.hypot(x - C[0], y - C[1]);
      const t = Math.atan2(-(y - C[1]), x - C[0]);
      return Hs * Math.exp(-((d / rho(t)) ** 2));
    };
    let s = `<rect x="0.5" y="0.5" width="${W - 1}" height="${Hm - 1}" stroke-width="1.2"/>`;
    const contour = (v: number) => {
      const m = Math.sqrt(Math.log(Hs / v));
      const pts: Pt[] = [];
      for (let i = 0; i < 120; i++) {
        const t = (i / 120) * Math.PI * 2;
        const d = rho(t) * m;
        pts.push([C[0] + d * Math.cos(t), C[1] - d * Math.sin(t)]);
      }
      return pts;
    };
    levels.forEach((v, i) => {
      const pts = contour(v);
      const major = (i + 1) % 5 === 0;
      s += `<path d="M${pts.map((q) => `${r1(q[0])} ${r1(q[1])}`).join("L")}Z" stroke-width="${major ? 1.8 : 1.1}"/>`;
    });
    // the altitudes, on the gentle side (up and down the slope)
    if (bool(p, "values"))
      levels.forEach((v, i) => {
        const t = phi + Math.PI + 0.55 * (i % 2 ? 1 : -1);
        const d = rho(t) * Math.sqrt(Math.log(Hs / v));
        const q: Pt = [C[0] + d * Math.cos(t), C[1] - d * Math.sin(t)];
        s += mapText(q[0], q[1] + 4, String(v), { size: 10, anchor: "middle", fill: c });
      });
    s += `<path d="M${C[0]} ${C[1] - 6}l5 9h-10z" fill="${c}" stroke="none"/>` + mapText(C[0] + 8, C[1] - 6, `${fmtInt(Hs)} m`, { size: 11, fill: c, bold: true });
    // the north arrow
    s += `<path d="M${W - 24} 38V14" stroke-width="1.4"/>` + head([W - 24, 10], -90, c, 9) + say(W - 24, 52, lang === "ar" ? "ش" : "N", { size: 12, anchor: "middle", fill: c, bold: true });
    const A: Pt = [24, C[1]];
    const B: Pt = [W - 24, C[1]];
    const showLine = bool(p, "line");
    if (showLine) s += `<path d="M${A[0]} ${A[1]}H${B[0]}" stroke-width="1.2" stroke-dasharray="6 3"/>` + mapText(A[0] - 2, A[1] - 6, "A", { size: 14, fill: c, bold: true, anchor: "middle" }) + mapText(B[0] + 2, B[1] - 6, "B", { size: 14, fill: c, bold: true, anchor: "middle" });
    let total = Hm;
    const profile = str(p, "profile", "drawn");
    if (profile !== "none" && showLine) {
      // the profile: same horizontal scale as the map
      const top = Hm + 30;
      const ph = 150;
      const vmax = Math.ceil(Hs / iv) * iv;
      const yOf = (v: number) => top + ph - (v / vmax) * ph;
      const n = Math.round(vmax / iv);
      const every = n > 10 ? Math.ceil(n / 10) : 1;
      let g = `<path d="M${A[0]} ${top - 6}V${top + ph}H${B[0]}" stroke-width="1.4"/>`;
      for (let i = 0; i <= n; i++) {
        const v = i * iv;
        g += `<path d="M${A[0]} ${r1(yOf(v))}H${B[0]}" stroke-width="0.5" stroke="#9e9e9e"/>`;
        if (i % every === 0) g += say(A[0] - 4, yOf(v) + 4, String(v), { size: 9.5, anchor: "end", fill: c });
      }
      g += say(A[0] + 4, top - 10, lang === "ar" ? "الارتفاع (م)" : "Altitude (m)", { size: 10.5, fill: c });
      g += say(A[0], top + ph + 16, "A", { size: 13, anchor: "middle", fill: c, bold: true }) + say(B[0], top + ph + 16, "B", { size: 13, anchor: "middle", fill: c, bold: true });
      // where AB crosses each contour: marked on the line AB (to project), and the profile through them
      const xs: { x: number; v: number }[] = [];
      for (const v of levels) {
        const m = Math.sqrt(Math.log(Hs / v));
        xs.push({ x: C[0] - rho(Math.PI) * m, v }, { x: C[0] + rho(0) * m, v });
      }
      for (const q of xs) s += `<path d="M${r1(q.x)} ${C[1] - 4}v8" stroke-width="1.3"/>`;
      if (profile === "drawn") {
        for (const q of xs) g += `<path d="M${r1(q.x)} ${Hm}V${r1(yOf(q.v))}" stroke-width="0.7" stroke-dasharray="2 3"/>`;
        const pts: Pt[] = [];
        for (let x = A[0]; x <= B[0]; x += 2) pts.push([x, yOf(f(x, C[1]))]);
        g += `<path d="M${pts.map((q) => `${r1(q[0])} ${r1(q[1])}`).join("L")}" stroke-width="2.2"/>`;
      }
      s += g;
      total = top + ph + 24;
    }
    return svg(W + 2, total, s, c);
  },
};

// ---- The conventional signs of a sketch map ----
type Sign = { fr: string; ar: string; draw: (x: number, y: number, c: string) => string };
const SIGNS: Sign[] = [
  { fr: "Capitale", ar: "العاصمة", draw: (x, y, c) => SYMBOLS.capital(x + 15, y, c) },
  { fr: "Ville", ar: "مدينة", draw: (x, y, c) => SYMBOLS.city(x + 15, y, c) },
  { fr: "Port", ar: "ميناء", draw: (x, y, c) => SYMBOLS.port(x + 15, y, c) },
  { fr: "Aéroport", ar: "مطار", draw: (x, y, c) => `<path d="M${x + 15} ${y - 8}V${y + 8}M${x + 5} ${y + 1}L${x + 15} ${y - 3}L${x + 25} ${y + 1}M${x + 10} ${y + 8}H${x + 20}" stroke-width="2" stroke="${c}"/>` },
  { fr: "Route", ar: "طريق", draw: (x, y) => `<path d="M${x} ${y - 2}H${x + 30}M${x} ${y + 2}H${x + 30}" stroke-width="1.2"/>` },
  { fr: "Voie ferrée", ar: "سكة حديدية", draw: (x, y) => `<path d="M${x} ${y}H${x + 30}" stroke-width="1.6"/><path d="M${x + 4} ${y - 4}v8M${x + 11} ${y - 4}v8M${x + 18} ${y - 4}v8M${x + 25} ${y - 4}v8" stroke-width="1.2"/>` },
  { fr: "Frontière", ar: "الحدود", draw: (x, y) => SYMBOLS.border(x, y, 30) },
  { fr: "Cours d'eau (oued)", ar: "مجرى مائي (واد)", draw: (x, y) => `<path d="M${x} ${y + 3}q7 -9 15 -3t15 -3" stroke-width="1.6"/>` },
  { fr: "Barrage", ar: "سد", draw: (x, y, c) => `<path d="M${x} ${y + 3}q5 -6 10 -2" stroke-width="1.4"/><path d="M${x + 12} ${y - 7}h5v14h-5z" fill="${c}" stroke="none"/><path d="M${x + 19} ${y + 3}q5 -6 11 -2" stroke-width="1.4"/>` },
  { fr: "Sommet", ar: "قمة", draw: (x, y, c) => `<path d="M${x + 15} ${y - 6}l6 10h-12z" fill="${c}" stroke="none"/>` },
  { fr: "Chaîne de montagnes", ar: "سلسلة جبلية", draw: (x, y) => SYMBOLS.mountains(x, y + 3, 30) },
  { fr: "Erg (dunes de sable)", ar: "عرق (كثبان رملية)", draw: (x, y) => SYMBOLS.erg(x, y + 2, 30) },
  { fr: "Gisement de pétrole", ar: "حقل نفط", draw: (x, y, c) => SYMBOLS.oil(x + 15, y + 1, c) },
  { fr: "Gisement de gaz", ar: "حقل غاز", draw: (x, y) => SYMBOLS.gas(x + 15, y + 1) },
  { fr: "Oléoduc", ar: "أنبوب النفط", draw: (x, y) => SYMBOLS.oilLine(x, y, 30) },
  { fr: "Gazoduc", ar: "أنبوب الغاز", draw: (x, y) => SYMBOLS.gasLine(x, y, 30) },
  { fr: "Mine de fer", ar: "منجم الحديد", draw: (x, y, c) => SYMBOLS.iron(x + 15, y, c) },
  { fr: "Zone industrielle", ar: "منطقة صناعية", draw: (x, y, c) => `<path d="M${x + 5} ${y + 7}V${y - 1}l6 -4v4l6 -4v4l6 -4V${y + 7}Z" fill="${c}" stroke="none"/><path d="M${x + 21} ${y - 4}V${y - 9}" stroke-width="2"/>` },
];
export const signsFigure: FigureDef = {
  id: "geo-signs",
  name: "Conventional signs (legend)",
  params: [
    {
      key: "names",
      label: "Meanings",
      kind: "select",
      options: [
        { value: "names", label: "Written" },
        { value: "lines", label: "Lines to fill" },
      ],
    },
    { key: "columns", label: "Columns", kind: "number", min: 1, max: 3 },
    { key: "frame", label: "Frame", kind: "bool" },
  ],
  defaults: () => ({ names: "names", columns: 2, frame: true }),
  build: (p, lang) => {
    const c = ink(p);
    const cols = Math.round(clamp(num(p, "columns", 2), 1, 3));
    const written = str(p, "names", "names") === "names";
    const colW = written ? Math.max(...SIGNS.map((g) => textWidth(tr(lang, g), 12))) + 64 : 160;
    const rows = Math.ceil(SIGNS.length / cols);
    const rowH = 26;
    const pad = 12;
    let s = "";
    SIGNS.forEach((g, i) => {
      const col = Math.floor(i / rows);
      const row = i % rows;
      const x = pad + col * colW;
      const y = pad + 13 + row * rowH;
      s += g.draw(x, y, c);
      s += written ? say(x + 42, y + 4, tr(lang, g), { size: 12, fill: c }) : `<path d="M${x + 42} ${y + 6}H${x + colW - 14}" stroke-width="1" stroke-dasharray="1 3"/>`;
    });
    const W = pad * 2 + cols * colW - 10;
    const H = pad * 2 + rows * rowH;
    if (bool(p, "frame")) s = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" stroke-width="1.2"/>` + s;
    return svg(W, H, s, c);
  },
};

export const TOOL_FIGURES: FigureDef[] = [compassFigure, scaleFigure, globeFigure, coordinatesFigure, contoursFigure, signsFigure];
