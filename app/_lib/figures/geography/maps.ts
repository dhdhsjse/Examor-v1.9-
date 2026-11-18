// Maps of the Geography pack: the world (or Africa, the Mediterranean, Europe) with groups of countries shown by patterns
// (North and South, the Triad, the great powers, the regional blocs, BRICS, OPEC…), and Algeria with its neighbours, its
// natural regions, its cities and its hydrocarbons. The outlines are Natural Earth's (mapData.ts). Line art in the figure's
// ink; the groups are patterns, so they stay apart on a black-and-white print.
import { bool, ink, r1, str, svg, type Pt } from "../svg";
import type { FigureDef, FigureParam, Params } from "../types";
import type { Lang } from "../../types";
import { head, say, textWidth } from "../sciences/draw";
import { DZ_REGION, WORLD_ARCS, WORLD_COUNTRIES } from "./mapData";

type LonLat = [number, number];
type Two = { fr: string; ar: string };
const tr = (lang: Lang, w: Two) => (lang === "ar" ? w.ar : w.fr);

// ---- The data ----
// A line of mapData.ts (Google's polyline encoding of integer deltas) in degrees.
export function decodeLine(s: string, unit: number): LonLat[] {
  const pts: LonLat[] = [];
  let i = 0;
  let x = 0;
  let y = 0;
  const next = () => {
    let r = 0;
    let shift = 0;
    let b: number;
    do {
      b = s.charCodeAt(i++) - 63;
      r |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20 && i < s.length);
    return r & 1 ? ~(r >> 1) : r >> 1;
  };
  while (i < s.length) {
    x += next();
    y += next();
    pts.push([x * unit, y * unit]);
  }
  return pts;
}

// (decoded once, when a map is first drawn)
let worldArcs: LonLat[][] | null = null;
const arcs = () => (worldArcs ??= WORLD_ARCS.map((a) => decodeLine(a, 0.05)));
const rings = new Map<string, LonLat[][]>();
// The rings of a country (its land and its islands), in degrees.
export function countryRings(id: string): LonLat[][] {
  let out = rings.get(id);
  if (out) return out;
  const all = arcs();
  out = (WORLD_COUNTRIES[id] ?? []).flatMap((ring) => {
    const pts = ring.flatMap((i, k) => {
      const line = i >= 0 ? all[i] : [...all[~i]].reverse();
      return k ? line.slice(1) : line;
    });
    // A ring across the 180th meridian (Russia, Fiji): one piece on each side, each closed along the meridian.
    const pieces = splitAt180(pts);
    // (the first and last pieces are one, on the same side, when the ring crosses back; Antarctica crosses once)
    if (pieces.length > 1 && pieces.length % 2) pieces[0] = [...pieces.pop()!, ...pieces[0]];
    return pieces;
  });
  rings.set(id, out);
  return out;
}
// A line cut where it jumps from one side of the 180th meridian to the other.
export function splitAt180(pts: LonLat[]): LonLat[][] {
  const out: LonLat[][] = [[]];
  pts.forEach((q, i) => {
    if (i && Math.abs(q[0] - pts[i - 1][0]) > 180) out.push([]);
    out[out.length - 1].push(q);
  });
  return out;
}
const boxes = new Map<string, [number, number, number, number]>();
function countryBox(id: string) {
  let b = boxes.get(id);
  if (!b) {
    const pts = countryRings(id).flat();
    b = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
    boxes.set(id, b);
  }
  return b;
}

// ---- Groups of countries (ISO 3166 numeric codes, as in Natural Earth) ----
const EU = ["040", "056", "100", "191", "196", "203", "208", "233", "246", "250", "276", "300", "348", "372", "380", "428", "440", "442", "470", "528", "616", "620", "642", "703", "705", "724", "752"];
// The North of the Brandt line: North America, Europe and the former USSR, Japan, Australia and New Zealand.
const NORTH = [
  ...["840", "124", "304"],
  ...EU,
  ...["826", "578", "756", "352", "688", "070", "008", "807", "499", "498", "804", "112", "643", "020", "438", "492", "674"],
  ...["268", "051", "031", "398", "860", "795", "417", "762"],
  ...["392", "036", "554"],
];
const USMCA = ["840", "124", "484"];
const MERCOSUR = ["032", "076", "600", "858", "068"];
const ASEAN = ["096", "116", "360", "418", "458", "104", "608", "702", "764", "704", "626"];
const UMA = ["012", "504", "788", "434", "478"];
const BRICS_FOUNDERS = ["076", "643", "356", "156", "710"];
const BRICS_NEW = ["818", "231", "364", "784", "360"]; // members since 2024 (Indonesia: 2025)
const OPEC = ["012", "178", "226", "266", "364", "368", "414", "434", "566", "682", "784", "862"];

interface Group {
  ids: string[];
  name: Two;
}
const G = (ids: string[], fr: string, ar: string): Group => ({ ids, name: { fr, ar } });
const HIGHLIGHTS: Record<string, Group[]> = {
  none: [],
  algeria: [G(["012"], "Algérie", "الجزائر")],
  maghreb: [G(UMA, "Union du Maghreb arabe (UMA)", "اتحاد المغرب العربي")],
  north: [G(NORTH, "Pays du Nord (développés)", "دول الشمال (المتقدمة)"), G([], "Pays du Sud", "دول الجنوب")],
  triad: [G(["840", "124"], "Amérique du Nord", "أمريكا الشمالية"), G(EU, "Union européenne", "الاتحاد الأوروبي"), G(["392"], "Japon", "اليابان")],
  powers: [G(["840"], "États-Unis", "الولايات المتحدة الأمريكية"), G(EU, "Union européenne", "الاتحاد الأوروبي"), G(["156"], "Chine", "الصين"), G(["392"], "Japon", "اليابان")],
  blocs: [
    G(EU, "Union européenne", "الاتحاد الأوروبي"),
    G(USMCA, "ACEUM (ex-ALENA)", "اتفاقية أمريكا الشمالية (ألينا سابقا)"),
    G(MERCOSUR, "MERCOSUR", "ميركوسور"),
    G(ASEAN, "ASEAN", "آسيان"),
    G(UMA, "UMA", "اتحاد المغرب العربي"),
  ],
  eu: [G(EU, "Union européenne (27 pays)", "الاتحاد الأوروبي (27 دولة)")],
  brics: [G(BRICS_FOUNDERS, "BRICS : membres fondateurs", "بريكس: الأعضاء المؤسسون"), G(BRICS_NEW, "BRICS : membres depuis 2024", "بريكس: أعضاء منذ 2024")],
  opec: [G(OPEC, "OPEP (12 pays)", "أوبك (12 دولة)")],
};

// Fills of the groups, in this order: hatching, grey, dots, cross-hatching, lines. (The South of North/South stays white.)
function patternDefs(c: string) {
  const p = (id: string, size: number, body: string, turn = 0) =>
    `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${size}" height="${size}"${turn ? ` patternTransform="rotate(${turn})"` : ""}>${body}</pattern>`;
  return (
    `<defs>` +
    p("g1", 5, `<path d="M0 0V5" stroke="${c}" stroke-width="1.1"/>`, 45) +
    p("g3", 5, `<circle cx="2.5" cy="2.5" r="1" fill="${c}" stroke="none"/>`) +
    p("g4", 6, `<path d="M0 0V6M0 0H6" stroke="${c}" stroke-width="0.9"/>`, 45) +
    p("g5", 4, `<path d="M0 0H4" stroke="${c}" stroke-width="1"/>`) +
    `</defs>`
  );
}
const FILLS = ["url(#g1)", "#bdbdbd", "url(#g3)", "url(#g4)", "url(#g5)"];

// ---- Views ----
const RAD = Math.PI / 180;
// The Natural Earth projection (Šavrič, Patterson, Jenny 2015), for the whole world.
function naturalEarth([lon, lat]: LonLat): Pt {
  const l = lon * RAD;
  const p = lat * RAD;
  const p2 = p * p;
  const p4 = p2 * p2;
  return [l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))), -p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))];
}

interface View {
  box: [number, number, number, number]; // lon, lat, lon, lat
  width: number;
  world?: boolean;
  lat0?: number; // a regional map: longitude shrunk by cos(lat0)
  places: { at: LonLat; fr: string; ar: string; big?: boolean; two?: boolean }[];
  step: number; // the grid
}
const VIEWS: Record<string, View> = {
  world: {
    box: [-180, -90, 180, 90],
    width: 620,
    world: true,
    step: 30,
    places: [
      { at: [-102, 46], fr: "Amérique du Nord", ar: "أمريكا الشمالية", big: true },
      { at: [-60, -12], fr: "Amérique du Sud", ar: "أمريكا الجنوبية", big: true },
      { at: [18, 52], fr: "Europe", ar: "أوروبا", big: true },
      { at: [19, 6], fr: "Afrique", ar: "إفريقيا", big: true },
      { at: [90, 47], fr: "Asie", ar: "آسيا", big: true },
      { at: [134, -25], fr: "Océanie", ar: "أوقيانوسيا", big: true },
      { at: [20, -80], fr: "Antarctique", ar: "القارة القطبية الجنوبية", big: true },
      { at: [-38, 22], fr: "Océan Atlantique", ar: "المحيط الأطلسي" },
      { at: [-138, -5], fr: "Océan Pacifique", ar: "المحيط الهادي" },
      { at: [78, -22], fr: "Océan Indien", ar: "المحيط الهندي" },
      { at: [0, 82], fr: "Océan Arctique", ar: "المحيط المتجمد الشمالي" },
      { at: [100, -60], fr: "Océan Austral", ar: "المحيط المتجمد الجنوبي" },
    ],
  },
  africa: {
    box: [-26, -37, 62, 46],
    width: 460,
    lat0: 5,
    step: 10,
    places: [
      { at: [2.5, 28], fr: "Algérie", ar: "الجزائر", big: true },
      { at: [22, 2], fr: "Afrique", ar: "إفريقيا", big: true },
      { at: [10, 44.5], fr: "Europe", ar: "أوروبا", big: true },
      { at: [50, 36], fr: "Asie", ar: "آسيا", big: true },
      { at: [18, 34.6], fr: "Mer Méditerranée", ar: "البحر الأبيض المتوسط" },
      { at: [-16, 0], fr: "Océan Atlantique", ar: "المحيط الأطلسي" },
      { at: [66, -12], fr: "Océan Indien", ar: "المحيط الهندي" },
      { at: [38.5, 20], fr: "Mer Rouge", ar: "البحر الأحمر" },
    ],
  },
  mediterranean: {
    box: [-12, 28, 42, 48],
    width: 560,
    lat0: 38,
    step: 10,
    places: [
      { at: [2.5, 31], fr: "Algérie", ar: "الجزائر", big: true },
      { at: [11, 46.6], fr: "Europe", ar: "أوروبا", big: true },
      { at: [20, 30], fr: "Afrique", ar: "إفريقيا", big: true },
      { at: [37, 39.5], fr: "Asie", ar: "آسيا", big: true },
      { at: [18, 35], fr: "Mer Méditerranée", ar: "البحر الأبيض المتوسط" },
      { at: [-9.7, 34.8], fr: "Océan Atlantique", ar: "المحيط الأطلسي", two: true },
      { at: [34, 43.4], fr: "Mer Noire", ar: "البحر الأسود" },
    ],
  },
  europe: {
    box: [-25, 34, 45, 71],
    width: 480,
    lat0: 52,
    step: 10,
    places: [
      { at: [-16, 48], fr: "Océan Atlantique", ar: "المحيط الأطلسي" },
      { at: [3.5, 56], fr: "Mer du Nord", ar: "بحر الشمال" },
      { at: [19.6, 56], fr: "Mer Baltique", ar: "بحر البلطيق" },
      { at: [17, 35.2], fr: "Mer Méditerranée", ar: "البحر الأبيض المتوسط" },
      { at: [34, 43.3], fr: "Mer Noire", ar: "البحر الأسود" },
    ],
  },
};

// The parallels and the meridian with a name.
const LINES: { lat?: number; lon?: number; fr: string; ar: string; main: boolean }[] = [
  { lat: 66.56, fr: "Cercle polaire arctique", ar: "الدائرة القطبية الشمالية", main: false },
  { lat: 23.44, fr: "Tropique du Cancer", ar: "مدار السرطان", main: true },
  { lat: 0, fr: "Équateur", ar: "خط الاستواء", main: true },
  { lat: -23.44, fr: "Tropique du Capricorne", ar: "مدار الجدي", main: true },
  { lat: -66.56, fr: "Cercle polaire antarctique", ar: "الدائرة القطبية الجنوبية", main: false },
  { lon: 0, fr: "Méridien de Greenwich", ar: "خط غرينتش", main: true },
];

// A name on a map: a white edge round the letters, so it reads over lines and patterns.
export function mapText(x: number, y: number, s: string, o: { size?: number; anchor?: "start" | "middle" | "end"; fill: string; bold?: boolean; italic?: boolean }) {
  return say(x, y, s, o).replace('stroke="none"', 'stroke="#ffffff" stroke-width="3" paint-order="stroke" stroke-linejoin="round"');
}
// A number to find on a map (to label).
export const mapNumber = (p: Pt, n: number, c: string) =>
  `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="8" fill="#ffffff" stroke-width="1.2"/>` + say(p[0], p[1] + 4, String(n), { size: 11, anchor: "middle", fill: c, bold: true });

// The points of a line less than 0.7 px from the one before left out (they add nothing at the size of the map).
function compact(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const last = out[out.length - 1];
    if (!last || i === pts.length - 1 || Math.abs(pts[i][0] - last[0]) + Math.abs(pts[i][1] - last[1]) >= 0.7) out.push(pts[i]);
  }
  return out;
}
// The id of a map's clip path, from its shape: two pictures of one page may be drawn by the browser with each other's
// clip path when the ids are the same (and the shapes are not).
export function clipId(shape: string) {
  let h = 5381;
  for (let i = 0; i < shape.length; i++) h = ((h * 33) ^ shape.charCodeAt(i)) >>> 0;
  return `f${h.toString(36)}`;
}
// Path of rings (closed) or lines (open).
const pathOf = (lines: Pt[][], close: boolean) => lines.map((l) => (l.length < 2 ? "" : `M${l.map((p) => `${r1(p[0])} ${r1(p[1])}`).join("L")}${close ? "Z" : ""}`)).join("");

// A legend under a map: a swatch and its name for each entry, flowing on lines of at most `w`.
function legend(entries: { swatch: (x: number, y: number) => string; name: string }[], x0: number, y0: number, w: number, c: string) {
  let s = "";
  let x = x0;
  let y = y0;
  for (const e of entries) {
    const ew = 30 + textWidth(e.name, 11.5) + 18;
    if (x > x0 && x + ew > x0 + w) {
      x = x0;
      y += 22;
    }
    s += e.swatch(x, y - 8) + say(x + 28, y + 3, e.name, { size: 11.5, fill: c });
    x += ew;
  }
  return { s, h: y - y0 + 22 };
}
const box = (fill: string) => (x: number, y: number) => `<rect x="${r1(x)}" y="${r1(y)}" width="22" height="13" fill="${fill}" stroke-width="1"/>`;

export const LABELS_MAP: FigureParam = {
  key: "labels",
  label: "Labels",
  kind: "select",
  options: [
    { value: "names", label: "Names" },
    { value: "numbers", label: "Numbers" },
    { value: "none", label: "No labels" },
  ],
};

// ---- The world map ----
export const worldMapFigure: FigureDef = {
  id: "geo-world",
  name: "World map",
  hint: "Groups of countries are shown by patterns, which stay apart in black and white.",
  params: [
    {
      key: "view",
      label: "Map",
      kind: "select",
      options: [
        { value: "world", label: "World" },
        { value: "africa", label: "Africa" },
        { value: "mediterranean", label: "Mediterranean" },
        { value: "europe", label: "Europe" },
      ],
    },
    {
      key: "highlight",
      label: "Countries shown",
      kind: "select",
      options: [
        { value: "none", label: "None (blank map)" },
        { value: "algeria", label: "Algeria" },
        { value: "maghreb", label: "Arab Maghreb Union" },
        { value: "north", label: "North and South" },
        { value: "triad", label: "The Triad" },
        { value: "powers", label: "Great economic powers" },
        { value: "blocs", label: "Regional economic blocs" },
        { value: "eu", label: "European Union" },
        { value: "brics", label: "BRICS" },
        { value: "opec", label: "OPEC" },
      ],
    },
    LABELS_MAP,
    {
      key: "lines",
      label: "Lines",
      kind: "select",
      options: [
        { value: "none", label: "None" },
        { value: "main", label: "Equator, tropics, Greenwich" },
        { value: "all", label: "And the polar circles" },
      ],
    },
    { key: "grid", label: "Grid of parallels and meridians", kind: "bool" },
    { key: "legend", label: "Legend", kind: "bool", row: "o" },
    { key: "sea", label: "Sea in grey", kind: "bool", row: "o" },
  ],
  defaults: () => ({ view: "world", highlight: "none", labels: "names", lines: "main", grid: false, legend: true, sea: false }),
  build: (p, lang) => worldMap(p, lang),
};

function worldMap(p: Params, lang: Lang) {
  const c = ink(p);
  const view = VIEWS[str(p, "view", "world")] ?? VIEWS.world;
  const groups = HIGHLIGHTS[str(p, "highlight", "none")] ?? [];
  const mode = str(p, "labels", "names");
  const lines = str(p, "lines", "main");
  const [lon1, lat1, lon2, lat2] = view.box;
  // the projection, then fitted in the picture
  const k = Math.cos((view.lat0 ?? 0) * RAD);
  const raw = view.world ? naturalEarth : ([lon, lat]: LonLat): Pt => [lon * k, -lat];
  const tl = view.world ? [naturalEarth([-180, 0])[0], naturalEarth([0, 90])[1]] : raw([lon1, lat2]);
  const br = view.world ? [naturalEarth([180, 0])[0], naturalEarth([0, -90])[1]] : raw([lon2, lat1]);
  const s = view.width / (br[0] - tl[0]);
  const H = (br[1] - tl[1]) * s;
  const named = lines !== "none" && mode !== "none";
  const shown = LINES.filter((l) => (lines === "all" || l.main) && (l.lat === undefined || (l.lat > lat1 && l.lat < lat2)) && (l.lon === undefined || (l.lon > lon1 && l.lon < lon2)));
  const lineWord = (l: (typeof LINES)[number]) => (mode === "numbers" ? "" : tr(lang, l));
  const right = named && lines !== "none" ? (mode === "numbers" ? 30 : Math.max(0, ...shown.filter((l) => l.lat !== undefined).map((l) => textWidth(lineWord(l), 11.5))) + 14) : 0;
  const top = named && shown.some((l) => l.lon !== undefined) ? 24 : 6;
  const L = 6;
  const P = ([lon, lat]: LonLat): Pt => {
    const q = raw([lon, lat]);
    return [L + (q[0] - tl[0]) * s, top + (q[1] - tl[1]) * s];
  };
  const W = view.width;

  let body = patternDefs(c);
  // the frame of the map: the sphere's outline (world) or a rectangle
  const outline: Pt[] = view.world
    ? [...Array.from({ length: 37 }, (_, i) => P([180, 90 - i * 5])), ...Array.from({ length: 37 }, (_, i) => P([-180, -90 + i * 5]))]
    : [P([lon1, lat2]), P([lon2, lat2]), P([lon2, lat1]), P([lon1, lat1])];
  const frame = pathOf([outline], true);
  const clip = clipId(frame);
  body += `<clipPath id="${clip}"><path d="${frame}"/></clipPath>`;
  body += `<path d="${frame}" fill="${bool(p, "sea") ? "#e3e3e3" : "#ffffff"}" stroke="none"/>`;
  let map = "";
  // the grid
  const grid = (lat?: number, lon?: number, extra = 'stroke-width="0.5" stroke="#9e9e9e"') => {
    const pts: Pt[] = [];
    if (lat !== undefined) for (let x = lon1; x <= lon2 + 1e-9; x += 2) pts.push(P([x, lat]));
    if (lon !== undefined) for (let y = lat1; y <= lat2 + 1e-9; y += 2) pts.push(P([lon, y]));
    return `<path d="${pathOf([pts], false)}" ${extra}/>`;
  };
  if (bool(p, "grid")) {
    for (let lat = Math.ceil(lat1 / view.step) * view.step; lat <= lat2; lat += view.step) map += grid(lat);
    for (let lon = Math.ceil(lon1 / view.step) * view.step; lon <= lon2; lon += view.step) map += grid(undefined, lon);
  }
  // the countries: white land, the groups in their pattern
  // (each shape once: the land, then each group in one path; the lines once each, shared borders too)
  const margin = 2;
  const inView = (b: [number, number, number, number]) => !(b[2] < lon1 - margin || b[0] > lon2 + margin || b[3] < lat1 - margin || b[1] > lat2 + margin);
  const ids = Object.keys(WORLD_COUNTRIES).filter((id) => inView(countryBox(id)));
  const shape = (list: string[]) => pathOf(list.flatMap((id) => countryRings(id).map((r) => compact(r.map(P)))), true);
  if (bool(p, "sea")) map += `<path d="${shape(ids)}" fill="#ffffff" stroke="none" fill-rule="evenodd"/>`;
  groups.forEach((g, i) => {
    const list = g.ids.filter((id) => ids.includes(id));
    if (list.length) map += `<path d="${shape(list)}" fill="${FILLS[i]}" stroke="none" fill-rule="evenodd"/>`;
  });
  const all = arcs();
  const used = new Set(ids.flatMap((id) => (WORLD_COUNTRIES[id] ?? []).flat().map((i) => (i >= 0 ? i : ~i))));
  map += `<path d="${pathOf([...used].flatMap((i) => splitAt180(all[i]).map((l) => compact(l.map(P)))), false)}" stroke-width="${view.world ? 0.45 : 0.6}"/>`;
  // the named lines
  let lineNo = 0;
  const lineMarks: string[] = [];
  for (const l of shown) {
    map += grid(l.lat, l.lon, `stroke-width="1" stroke-dasharray="${l.lon === undefined && l.lat === 0 ? "7 3" : "3 3"}"`);
    if (!named) continue;
    lineNo++;
    if (l.lat !== undefined) {
      const end = P([lon2, l.lat]);
      lineMarks.push(mode === "numbers" ? mapNumber([end[0] + 14, end[1]], lineNo, c) : say(end[0] + 6, end[1] + 4, lineWord(l), { size: 11.5, fill: c }));
    } else {
      const end = P([l.lon!, lat2]);
      lineMarks.push(mode === "numbers" ? mapNumber([end[0], end[1] - 12], lineNo, c) : say(end[0], end[1] - 8, lineWord(l), { size: 11.5, anchor: "middle", fill: c }));
    }
  }
  body += `<g clip-path="url(#${clip})">${map}</g>`;
  body += `<path d="${frame}" stroke-width="1.4"/>`;
  body += lineMarks.join("");
  // the names of the continents and oceans (or seas)
  if (mode !== "none") {
    view.places.forEach((pl, i) => {
      const at = P(pl.at);
      const name = tr(lang, pl);
      const ocean = !pl.big;
      const o = { size: pl.big ? 12.5 : 11, anchor: "middle" as const, fill: c, bold: pl.big, italic: ocean };
      const [w1, ...rest] = name.split(" ");
      body +=
        mode === "numbers"
          ? mapNumber(at, lineNo + i + 1, c)
          : pl.two
            ? mapText(at[0], at[1], w1, o) + mapText(at[0], at[1] + 13, rest.join(" "), o)
            : mapText(at[0], at[1] + 4, name, o);
    });
  }
  // the legend
  let h = top + H + 8;
  if (bool(p, "legend") && groups.length) {
    const lg = legend(
      groups.map((g, i) => ({ swatch: box(g.ids.length ? FILLS[i] : "#ffffff"), name: tr(lang, g.name) })),
      L + 4,
      h + 12,
      W - 8,
      c,
    );
    body += lg.s;
    h += lg.h + 6;
  }
  return svg(L + W + Math.max(right, 6), h, body, c);
}

// ---- Algeria ----
// The map of Algeria is drawn in an equirectangular projection (longitude shrunk by cos 28°), 1° of latitude = SCALE px.
const DZ_BOX: [number, number, number, number] = [-13.5, 17.5, 13.5, 38.6];
const DZ_K = Math.cos(28 * RAD);
const SCALE = 21;
const DZ = ([lon, lat]: LonLat): Pt => [(lon - DZ_BOX[0]) * DZ_K * SCALE, (DZ_BOX[3] - lat) * SCALE];
const DZ_W = (DZ_BOX[2] - DZ_BOX[0]) * DZ_K * SCALE;
const DZ_H = (DZ_BOX[3] - DZ_BOX[1]) * SCALE;
const KM_PER_DEG = 111.2;

let dz: { coast: LonLat[][]; border: LonLat[][]; dzCoast: LonLat[][]; dzBorder: LonLat[][]; outline: LonLat[][] } | null = null;
const dzData = () =>
  (dz ??= {
    coast: DZ_REGION.coast.map((l) => decodeLine(l, 0.02)),
    border: DZ_REGION.border.map((l) => decodeLine(l, 0.02)),
    dzCoast: DZ_REGION.dzCoast.map((l) => decodeLine(l, 0.02)),
    dzBorder: DZ_REGION.dzBorder.map((l) => decodeLine(l, 0.02)),
    outline: DZ_REGION.dz.map((l) => decodeLine(l, 0.02)),
  });

// Great-circle distance in km.
function km(a: LonLat, b: LonLat) {
  const [l1, p1] = [a[0] * RAD, a[1] * RAD];
  const [l2, p2] = [b[0] * RAD, b[1] * RAD];
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
// The extreme points of Algeria (north, south, west, east), from its outline.
export function algeriaExtremes() {
  const pts = dzData().outline.flat();
  const by = (f: (p: LonLat) => number) => pts.reduce((a, b) => (f(b) > f(a) ? b : a));
  return { n: by((q) => q[1]), s: by((q) => -q[1]), w: by((q) => -q[0]), e: by((q) => q[0]) };
}
export function algeriaSpans() {
  const x = algeriaExtremes();
  return { ns: (x.n[1] - x.s[1]) * KM_PER_DEG, ew: km(x.w, x.e) };
}
// "≈ 2 000 km" (to the nearest hundred).
const kmText = (v: number) => `≈ ${String(Math.round(v / 100) * 100).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} km`;

interface Place {
  at: LonLat;
  fr: string;
  ar: string;
  dx?: number; // where the name goes from the point (px), and how it is anchored
  dy?: number;
  anchor?: "start" | "middle" | "end";
  two?: boolean; // its name on two lines
}
const NEIGHBOURS: Place[] = [
  { at: [-6.6, 32.4], fr: "Maroc", ar: "المغرب" },
  { at: [-11.4, 26.0], fr: "Sahara occidental", ar: "الصحراء الغربية", two: true },
  { at: [-9.0, 20.6], fr: "Mauritanie", ar: "موريتانيا" },
  { at: [-1.0, 19.3], fr: "Mali", ar: "مالي" },
  { at: [8.8, 19.0], fr: "Niger", ar: "النيجر" },
  { at: [11.8, 28.0], fr: "Libye", ar: "ليبيا" },
  { at: [9.5, 34.3], fr: "Tunisie", ar: "تونس" },
  { at: [1.4, 38.15], fr: "Mer Méditerranée", ar: "البحر الأبيض المتوسط" },
  { at: [-4.2, 37.9], fr: "Espagne", ar: "إسبانيا" },
];
const ATLANTIC: Place = { at: [-12, 31.5], fr: "Océan Atlantique", ar: "المحيط الأطلسي", two: true };

// The capital first. `main`: on the map of the main cities.
const CITIES: (Place & { main?: boolean })[] = [
  { at: [3.06, 36.75], fr: "Alger", ar: "الجزائر العاصمة", main: true, dx: -8, dy: -7, anchor: "end" },
  { at: [-0.63, 35.7], fr: "Oran", ar: "وهران", main: true, dx: -6, dy: -5, anchor: "end" },
  { at: [6.61, 36.36], fr: "Constantine", ar: "قسنطينة", main: true, dx: -2, dy: 15, anchor: "middle" },
  { at: [7.76, 36.9], fr: "Annaba", ar: "عنابة", main: true, dx: 6, dy: -5 },
  { at: [5.41, 36.19], fr: "Sétif", ar: "سطيف", main: true, dx: -6, dy: 12, anchor: "end" },
  { at: [-1.32, 34.88], fr: "Tlemcen", ar: "تلمسان", dx: -6, dy: 12, anchor: "end" },
  { at: [5.08, 36.75], fr: "Béjaïa", ar: "بجاية", dx: 0, dy: -9, anchor: "middle" },
  { at: [6.17, 35.56], fr: "Batna", ar: "باتنة", dx: 6, dy: 4 },
  { at: [3.26, 34.67], fr: "Djelfa", ar: "الجلفة", dx: 6, dy: 4 },
  { at: [5.73, 34.85], fr: "Biskra", ar: "بسكرة", dx: 6, dy: 4 },
  { at: [2.88, 33.8], fr: "Laghouat", ar: "الأغواط", dx: -6, dy: 4, anchor: "end" },
  { at: [3.67, 32.49], fr: "Ghardaïa", ar: "غرداية", main: true, dx: -6, dy: 4, anchor: "end" },
  { at: [5.33, 31.95], fr: "Ouargla", ar: "ورقلة", main: true, dx: -6, dy: 12, anchor: "end" },
  { at: [6.86, 33.37], fr: "El Oued", ar: "الوادي", dx: 6, dy: 4 },
  { at: [-2.22, 31.62], fr: "Béchar", ar: "بشار", main: true, dx: 6, dy: 4 },
  { at: [-0.29, 27.87], fr: "Adrar", ar: "أدرار", main: true, dx: 6, dy: 4 },
  { at: [-8.15, 27.67], fr: "Tindouf", ar: "تندوف", dx: 6, dy: -4 },
  { at: [2.48, 27.19], fr: "In Salah", ar: "عين صالح", dx: 6, dy: 4 },
  { at: [8.48, 26.48], fr: "Illizi", ar: "إليزي", dx: 6, dy: 4 },
  { at: [5.53, 22.79], fr: "Tamanrasset", ar: "تمنراست", main: true, dx: 6, dy: 4 },
];

// The natural regions (a sketch map): the two Atlas chains, and the names of the three regions.
const ATLAS_TELL: LonLat[] = [
  [-1.9, 34.75],
  [-0.6, 35.1],
  [0.7, 35.45],
  [1.7, 35.85],
  [3.0, 36.2],
  [4.2, 36.4],
  [5.4, 36.45],
  [6.8, 36.35],
  [8.1, 36.3],
];
const ATLAS_SAHARA: LonLat[] = [
  [-1.4, 32.45],
  [-0.4, 32.9],
  [1.0, 33.55],
  [2.4, 34.1],
  [3.6, 34.55],
  [4.9, 34.95],
  [6.2, 35.15],
  [7.4, 35.0],
  [8.25, 34.85],
];
const REGIONS: Place[] = [
  { at: [2.3, 36.4], fr: "Tell", ar: "التل" },
  { at: [0.9, 34.4], fr: "Hauts Plateaux", ar: "الهضاب العليا" },
  { at: [3.6, 27.4], fr: "Sahara", ar: "الصحراء" },
  { at: [0.3, 35.0], fr: "Atlas tellien", ar: "الأطلس التلي" },
  { at: [-1.0, 32.2], fr: "Atlas saharien", ar: "الأطلس الصحراوي" },
];
const RELIEF: Place[] = [
  { at: [5.6, 23.6], fr: "Hoggar", ar: "الهقار" },
  { at: [8.6, 25.4], fr: "Tassili n'Ajjer", ar: "الطاسيلي ناجر" },
  { at: [-0.5, 30.4], fr: "Grand Erg Occidental", ar: "العرق الغربي الكبير" },
  { at: [7.4, 30.6], fr: "Grand Erg Oriental", ar: "العرق الشرقي الكبير" },
];
// The ergs: dotted ovals (sand dunes).
const ERGS: { c: LonLat; rx: number; ry: number }[] = [
  { c: [-0.4, 30.3], rx: 2.6, ry: 1.0 },
  { c: [7.3, 30.5], rx: 2.0, ry: 1.4 },
];

// Hydrocarbons: fields, terminals, and pipelines (a sketch: the main lines, not their exact way).
const OIL: Place[] = [{ at: [6.07, 31.68], fr: "Hassi Messaoud", ar: "حاسي مسعود", dx: 8, dy: 4 }];
const GAS: Place[] = [
  { at: [3.27, 32.93], fr: "Hassi R'Mel", ar: "حاسي الرمل", dx: -8, dy: 4, anchor: "end" },
  { at: [9.55, 28.05], fr: "In Amenas", ar: "عين أمناس", dx: 8, dy: 4 },
  { at: [2.48, 27.19], fr: "In Salah", ar: "عين صالح", dx: 8, dy: 4 },
];
const PORTS: Place[] = [
  { at: [-0.31, 35.85], fr: "Arzew", ar: "أرزيو", dx: 6, dy: -6 },
  { at: [5.08, 36.75], fr: "Béjaïa", ar: "بجاية", dx: 0, dy: -9, anchor: "middle" },
  { at: [6.91, 36.88], fr: "Skikda", ar: "سكيكدة", dx: 0, dy: -9, anchor: "middle" },
];
const OIL_LINES: LonLat[][] = [
  [[6.07, 31.68], [5.3, 33.9], [5.0, 35.6], [5.08, 36.72]],
  [[6.07, 31.68], [6.4, 34.0], [6.7, 35.8], [6.91, 36.85]],
  [[6.07, 31.68], [3.27, 32.93]],
];
const GAS_LINES: LonLat[][] = [
  [[2.48, 27.19], [3.0, 30.0], [3.27, 32.93]],
  [[3.27, 32.93], [1.2, 34.5], [-0.31, 35.83]],
  // Medgaz: to Almería (Spain) by Beni Saf
  [[3.27, 32.93], [0.4, 34.3], [-1.38, 35.3], [-2.46, 36.84]],
  // Transmed: to Italy (Sicily) through Tunisia
  [[3.27, 32.93], [6.0, 33.9], [8.25, 34.65], [9.9, 35.9], [11.0, 37.0], [12.6, 37.65]],
];
const MINES: (Place & { kind: "fe" | "p" })[] = [
  { at: [8.1, 35.95], fr: "Ouenza", ar: "الونزة", kind: "fe", dx: 8, dy: 4 },
  { at: [-7.3, 26.75], fr: "Gara Djebilet", ar: "غار جبيلات", kind: "fe", dx: 8, dy: 4 },
  { at: [8.0, 34.7], fr: "Djebel Onk", ar: "جبل العنق", kind: "p", dx: -10, dy: 4, anchor: "end" },
];

// The map symbols (here and in the legend figure), centered on (x, y).
export const SYMBOLS = {
  capital: (x: number, y: number, c: string) => `<rect x="${r1(x - 4.5)}" y="${r1(y - 4.5)}" width="9" height="9" fill="${c}" stroke="none"/><rect x="${r1(x - 7)}" y="${r1(y - 7)}" width="14" height="14" fill="none" stroke-width="1.2"/>`,
  city: (x: number, y: number, c: string) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="3.6" fill="${c}" stroke="#ffffff" stroke-width="1"/>`,
  oil: (x: number, y: number, c: string) => `<path d="M${r1(x)} ${r1(y - 7)}L${r1(x + 7)} ${r1(y + 5)}H${r1(x - 7)}Z" fill="${c}" stroke="#ffffff" stroke-width="1"/>`,
  gas: (x: number, y: number) => `<path d="M${r1(x)} ${r1(y - 7)}L${r1(x + 7)} ${r1(y + 5)}H${r1(x - 7)}Z" fill="#ffffff" stroke-width="1.8"/>`,
  port: (x: number, y: number, c: string) =>
    `<circle cx="${r1(x)}" cy="${r1(y - 4)}" r="2" fill="#ffffff" stroke-width="1.3"/><path d="M${r1(x)} ${r1(y - 2)}V${r1(y + 6)}M${r1(x - 5)} ${r1(y + 1)}Q${r1(x - 5)} ${r1(y + 6)} ${r1(x)} ${r1(y + 6)}Q${r1(x + 5)} ${r1(y + 6)} ${r1(x + 5)} ${r1(y + 1)}M${r1(x - 3)} ${r1(y)}H${r1(x + 3)}" stroke="${c}" stroke-width="1.4" fill="none"/>`,
  iron: (x: number, y: number, c: string) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="7.5" fill="#ffffff" stroke-width="1.3"/>` + say(x, y + 3.5, "Fe", { size: 9, anchor: "middle", fill: c, bold: true }),
  phosphate: (x: number, y: number, c: string) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="7.5" fill="#ffffff" stroke-width="1.3"/>` + say(x, y + 3.5, "P", { size: 9, anchor: "middle", fill: c, bold: true }),
  // lines: a stretch from x to x + w at y
  oilLine: (x: number, y: number, w: number) => `<path d="M${r1(x)} ${r1(y)}H${r1(x + w)}" stroke-width="2.6"/>`,
  gasLine: (x: number, y: number, w: number) => `<path d="M${r1(x)} ${r1(y)}H${r1(x + w)}" stroke-width="2.2" stroke-dasharray="6 3"/>`,
  border: (x: number, y: number, w: number) => `<path d="M${r1(x)} ${r1(y)}H${r1(x + w)}" stroke-width="1.4" stroke-dasharray="7 2.5 1.5 2.5"/>`,
  mountains: (x: number, y: number, w: number) => mountainLine([[x, y], [x + w, y]]),
  erg: (x: number, y: number, w: number) => {
    let s = "";
    for (let i = 0; i < 4; i++) s += `<path d="M${r1(x + 2 + i * (w / 4))} ${r1(y + (i % 2 ? 2 : -1))}q3 -4 6 0" stroke-width="1.1"/>`;
    return s;
  },
};

// A mountain chain: its line and small peaks along it.
export function mountainLine(pts: Pt[]) {
  const s = `<path d="${pathOf([pts], false)}" stroke-width="1.6"/>`;
  let d = "";
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u: Pt = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (let t = 4; t + 8 <= l; t += 13) {
      const p0: Pt = [a[0] + u[0] * t, a[1] + u[1] * t];
      const p2: Pt = [p0[0] + u[0] * 8, p0[1] + u[1] * 8];
      const mid: Pt = [p0[0] + u[0] * 4 + u[1] * 6, p0[1] + u[1] * 4 - u[0] * 6];
      d += `M${r1(p0[0])} ${r1(p0[1])}L${r1(mid[0])} ${r1(mid[1])}L${r1(p2[0])} ${r1(p2[1])}`;
    }
  }
  return s + `<path d="${d}" stroke-width="1.2"/>`;
}

export const algeriaMapFigure: FigureDef = {
  id: "geo-algeria",
  name: "Map of Algeria",
  hint: "Regions, routes and pipelines are drawn as on a sketch map, not to the kilometre.",
  params: [
    LABELS_MAP,
    { key: "neighbours", label: "Neighbours and seas", kind: "bool", row: "a" },
    { key: "graticule", label: "Latitudes and longitudes", kind: "bool", row: "a" },
    {
      key: "cities",
      label: "Cities",
      kind: "select",
      options: [
        { value: "none", label: "None" },
        { value: "capital", label: "The capital" },
        { value: "main", label: "Main cities" },
        { value: "all", label: "More cities" },
      ],
    },
    { key: "regions", label: "Natural regions", kind: "bool", row: "b" },
    { key: "relief", label: "Hoggar, Tassili, ergs", kind: "bool", row: "b" },
    { key: "hydrocarbons", label: "Hydrocarbons", kind: "bool", row: "c" },
    { key: "mines", label: "Mines", kind: "bool", row: "c" },
    {
      key: "dimensions",
      label: "Dimensions",
      kind: "select",
      options: [
        { value: "none", label: "None" },
        { value: "values", label: "With the distances" },
        { value: "blank", label: "Distances to find" },
      ],
    },
    { key: "fill", label: "Algeria in grey", kind: "bool", row: "d" },
    { key: "legend", label: "Legend", kind: "bool", row: "d" },
    { key: "compass", label: "North arrow", kind: "bool", row: "e" },
    { key: "scale", label: "Scale bar", kind: "bool", row: "e" },
  ],
  defaults: () => ({ labels: "names", neighbours: true, graticule: false, cities: "capital", regions: false, relief: false, hydrocarbons: false, mines: false, dimensions: "none", fill: false, legend: true, compass: true, scale: true }),
  build: (p, lang) => algeriaMap(p, lang),
};

function algeriaMap(p: Params, lang: Lang) {
  const c = ink(p);
  const data = dzData();
  const mode = str(p, "labels", "names");
  const G = 26; // room for the degrees round the map
  const graticule = bool(p, "graticule");
  const ox = graticule ? G + 8 : 4;
  const oy = graticule ? 16 : 4;
  const at = (q: LonLat): Pt => {
    const v = DZ(q);
    return [v[0] + ox, v[1] + oy];
  };
  const lines = (ls: LonLat[][], extra: string) => `<path d="${pathOf(ls.map((l) => l.map(at)), false)}" ${extra}/>`;
  const outline = pathOf(data.outline.map((r) => r.map(at)), true);
  const frame = `M${ox} ${oy}h${r1(DZ_W)}v${r1(DZ_H)}h${r1(-DZ_W)}Z`;
  const clip = clipId(frame);
  let body = `<clipPath id="${clip}"><path d="${frame}"/></clipPath>`;
  let map = "";
  // the land of Algeria, then the coasts and borders
  map += `<path d="${outline}" fill="${bool(p, "fill") ? "#d9d9d9" : "#ffffff"}" stroke="none"/>`;
  if (graticule) {
    let d = "";
    for (let lat = 20; lat <= 35; lat += 5) d += `M${ox} ${r1(at([0, lat])[1])}h${r1(DZ_W)}`;
    for (let lon = -10; lon <= 10; lon += 5) d += `M${r1(at([lon, 0])[0])} ${oy}v${r1(DZ_H)}`;
    map += `<path d="${d}" stroke-width="0.6" stroke-dasharray="2 3"/>`;
  }
  map += lines(data.coast, `stroke-width="1"`);
  map += lines(data.border, `stroke-width="0.9" stroke-dasharray="6 2.5 1.5 2.5"`);
  map += lines(data.dzCoast, `stroke-width="2"`);
  map += lines(data.dzBorder, `stroke-width="1.8" stroke-dasharray="7 2.5 1.5 2.5"`);

  // what is drawn, and its names (or numbers), in the order they are numbered
  const names: { p: Place; style: "country" | "sea" | "region" | "chain" | "city" | "feature" }[] = [];
  const legendItems: { swatch: (x: number, y: number) => string; fr: string; ar: string }[] = [];
  if (bool(p, "neighbours")) {
    NEIGHBOURS.forEach((n) => names.push({ p: n, style: n.fr.startsWith("Mer") ? "sea" : "country" }));
    names.push({ p: ATLANTIC, style: "sea" });
  }
  if (bool(p, "regions")) {
    map += mountainLine(ATLAS_TELL.map(at)) + mountainLine(ATLAS_SAHARA.map(at));
    REGIONS.forEach((r, i) => names.push({ p: r, style: i < 3 ? "region" : "chain" }));
    legendItems.push({ swatch: (x, y) => SYMBOLS.mountains(x, y + 9, 24), fr: "Chaîne de montagnes", ar: "سلسلة جبلية" });
  }
  if (bool(p, "relief")) {
    for (const e of ERGS) {
      const ctr = at(e.c);
      const rx = e.rx * DZ_K * SCALE;
      const ry = e.ry * SCALE;
      let d = "";
      for (let y = -ry + 4; y < ry; y += 6)
        for (let x = -rx + 4; x < rx; x += 9) if ((x / rx) ** 2 + (y / ry) ** 2 < 0.85) d += `M${r1(ctr[0] + x + ((y / 6) % 2 ? 4 : 0))} ${r1(ctr[1] + y)}q2.5 -3 5 0`;
      map += `<path d="${d}" stroke-width="0.9"/>`;
    }
    // the Hoggar and the Tassili: mountain massifs
    for (const [lon, lat, r] of [
      [5.6, 23.3, 1.4],
      [8.3, 25.6, 1.1],
    ]) {
      const ctr = at([lon, lat]);
      let d = "";
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const q: Pt = [ctr[0] + Math.cos(a) * r * SCALE * 0.55, ctr[1] + Math.sin(a) * r * SCALE * 0.45];
        d += `M${r1(q[0] - 5)} ${r1(q[1] + 3)}L${r1(q[0])} ${r1(q[1] - 4)}L${r1(q[0] + 5)} ${r1(q[1] + 3)}`;
      }
      map += `<path d="${d}" stroke-width="1.3"/>`;
    }
    RELIEF.forEach((r) => names.push({ p: r, style: "feature" }));
    legendItems.push({ swatch: (x, y) => SYMBOLS.erg(x, y + 7, 24), fr: "Erg (dunes de sable)", ar: "عرق (كثبان رملية)" });
  }
  const cities = str(p, "cities", "capital");
  const shownCities = cities === "none" ? [] : CITIES.filter((ct, i) => (cities === "capital" ? i === 0 : cities === "main" ? ct.main : true));
  const hydro = bool(p, "hydrocarbons");
  if (hydro) {
    map += lines(OIL_LINES, `stroke-width="2.4"`);
    map += lines(GAS_LINES, `stroke-width="2" stroke-dasharray="6 3"`);
  }
  let marks = "";
  shownCities.forEach((ct, i) => {
    // (a city at a field or a port is that field or port; the capital stays)
    if (hydro && i > 0 && [...OIL, ...GAS, ...PORTS].some((q) => Math.hypot(q.at[0] - ct.at[0], q.at[1] - ct.at[1]) < 0.7)) return;
    const q = at(ct.at);
    marks += i === 0 ? SYMBOLS.capital(q[0], q[1], c) : SYMBOLS.city(q[0], q[1], c);
    names.push({ p: ct, style: "city" });
  });
  if (shownCities.length) {
    legendItems.push({ swatch: (x, y) => SYMBOLS.capital(x + 11, y + 6, c), fr: "Capitale", ar: "العاصمة" });
    if (shownCities.length > 1) legendItems.push({ swatch: (x, y) => SYMBOLS.city(x + 11, y + 6, c), fr: "Ville", ar: "مدينة" });
  }
  if (hydro) {
    for (const o of OIL) {
      const q = at(o.at);
      marks += SYMBOLS.oil(q[0], q[1], c);
      names.push({ p: o, style: "city" });
    }
    for (const g of GAS) {
      const q = at(g.at);
      marks += SYMBOLS.gas(q[0], q[1]);
      names.push({ p: g, style: "city" });
    }
    for (const t of PORTS) {
      const q = at(t.at);
      marks += SYMBOLS.port(q[0], q[1], c);
      names.push({ p: t, style: "city" });
    }
    legendItems.push(
      { swatch: (x, y) => SYMBOLS.oil(x + 11, y + 7, c), fr: "Gisement de pétrole", ar: "حقل نفط" },
      { swatch: (x, y) => SYMBOLS.gas(x + 11, y + 7), fr: "Gisement de gaz", ar: "حقل غاز" },
      { swatch: (x, y) => SYMBOLS.port(x + 11, y + 6, c), fr: "Port d'exportation", ar: "ميناء تصدير" },
      { swatch: (x, y) => SYMBOLS.oilLine(x, y + 6, 24), fr: "Oléoduc", ar: "أنبوب النفط" },
      { swatch: (x, y) => SYMBOLS.gasLine(x, y + 6, 24), fr: "Gazoduc", ar: "أنبوب الغاز" },
    );
  }
  if (bool(p, "mines")) {
    for (const m of MINES) {
      const q = at(m.at);
      marks += m.kind === "fe" ? SYMBOLS.iron(q[0], q[1], c) : SYMBOLS.phosphate(q[0], q[1], c);
      names.push({ p: m, style: "city" });
    }
    legendItems.push({ swatch: (x, y) => SYMBOLS.iron(x + 11, y + 6, c), fr: "Mine de fer", ar: "منجم الحديد" }, { swatch: (x, y) => SYMBOLS.phosphate(x + 11, y + 6, c), fr: "Mine de phosphate", ar: "منجم الفوسفات" });
  }
  if (bool(p, "legend")) legendItems.push({ swatch: (x, y) => SYMBOLS.border(x, y + 6, 24), fr: "Frontière", ar: "الحدود" });

  // the dimensions: from the extreme points
  const dims = str(p, "dimensions", "none");
  if (dims !== "none") {
    const x = algeriaExtremes();
    const spans = algeriaSpans();
    const ns = [at([x.s[0], x.n[1]]), at([x.s[0], x.s[1]])];
    // (west to east: between the two extreme points, which are not on one parallel)
    const ew = [at(x.w), at(x.e)];
    const ewY = (ew[0][1] + ew[1][1]) / 2;
    const arrow2 = (a: Pt, b: Pt) => {
      const deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      return `<path d="M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}" stroke-width="1.3"/>` + head(b, deg, c, 8) + head(a, deg + 180, c, 8);
    };
    marks += arrow2(ns[0], ns[1]) + arrow2(ew[0], ew[1]);
    for (const e of [x.n, x.s, x.w, x.e]) {
      const q = at(e);
      marks += `<circle cx="${r1(q[0])}" cy="${r1(q[1])}" r="2.6" fill="${c}" stroke="none"/>`;
    }
    const blank = dims === "blank";
    const nsMid: Pt = [ns[0][0] + 6, (ns[0][1] + ns[1][1]) / 2 + 30];
    marks += mapText(nsMid[0], nsMid[1], blank ? "……… km" : kmText(spans.ns), { size: 12, fill: c, bold: true });
    marks += mapText((ew[0][0] + ew[1][0]) / 2 - 50, ewY - 18, blank ? "……… km" : kmText(spans.ew), { size: 12, anchor: "middle", fill: c, bold: true });
  }

  body += `<g clip-path="url(#${clip})">${map}${marks}</g>`;
  body += `<path d="${frame}" stroke-width="1.4"/>`;

  // the names (or numbers)
  if (mode !== "none") {
    names.forEach(({ p: pl, style }, i) => {
      const q = at(pl.at);
      if (mode === "numbers") {
        body += mapNumber(style === "city" ? [q[0] + (pl.anchor === "end" ? -13 : pl.anchor === "middle" ? 0 : 13), q[1] + (pl.anchor === "middle" ? (pl.dy ?? 0) - 2 : 0)] : q, i + 1, c);
        return;
      }
      const name = tr(lang, pl);
      if (style === "city") body += mapText(q[0] + (pl.dx ?? 6), q[1] + (pl.dy ?? 4), name, { size: 10.5, anchor: pl.anchor ?? "start", fill: c });
      else if (pl.two) {
        const [w1, ...rest] = name.split(" ");
        const o = { size: 11, anchor: "middle" as const, fill: c, italic: style === "sea", bold: style === "country" };
        body += mapText(q[0], q[1], w1, o) + mapText(q[0], q[1] + 13, rest.join(" "), o);
      } else
        body += mapText(q[0], q[1] + 4, name, {
          size: style === "region" ? (pl.fr === "Tell" ? 11.5 : 13) : style === "country" ? 12 : 11,
          anchor: "middle",
          fill: c,
          bold: style === "region" || style === "country",
          italic: style === "sea" || style === "chain",
        });
    });
    // the name of Algeria, where nothing else is
    if (!bool(p, "regions")) {
      const q = at([4.6, 28.7]);
      body += mapText(q[0], q[1], lang === "ar" ? "الجزائر" : "ALGÉRIE", { size: 17, anchor: "middle", fill: c, bold: true });
    }
  }
  // the degrees, round the frame
  if (graticule) {
    const deg = (v: number, pos: string, neg: string) => (v === 0 ? "0°" : `${Math.abs(v)}° ${v > 0 ? pos : neg}`);
    const [N, E, W] = lang === "ar" ? ["ش", "ق", "غ"] : ["N", "E", "O"];
    for (let lat = 20; lat <= 35; lat += 5) body += say(ox - 4, at([0, lat])[1] + 4, deg(lat, N, N), { size: 10, anchor: "end", fill: c });
    for (let lon = -10; lon <= 10; lon += 5) body += say(at([lon, 0])[0], oy - 4, deg(lon, E, W), { size: 10, anchor: "middle", fill: c });
  }
  // the north arrow and the scale
  if (bool(p, "compass")) {
    const q: Pt = [ox + 26, oy + 30];
    body += `<path d="M${q[0]} ${q[1] - 18}L${q[0] + 7} ${q[1] + 8}L${q[0]} ${q[1] + 3}Z" fill="${c}" stroke-width="1"/><path d="M${q[0]} ${q[1] - 18}L${q[0] - 7} ${q[1] + 8}L${q[0]} ${q[1] + 3}Z" fill="#ffffff" stroke-width="1"/>`;
    body += mapText(q[0], q[1] - 22, lang === "ar" ? "ش" : "N", { size: 12, anchor: "middle", fill: c, bold: true });
  }
  if (bool(p, "scale")) {
    const pxPerKm = SCALE / KM_PER_DEG;
    const len = 500 * pxPerKm;
    const x0 = ox + 18; // (under Mauritania, where nothing else is)
    const y0 = oy + DZ_H - 18;
    body += `<rect x="${r1(x0)}" y="${y0 - 5}" width="${r1(len)}" height="5" fill="#ffffff" stroke-width="1"/><rect x="${r1(x0)}" y="${y0 - 5}" width="${r1(len / 2)}" height="5" fill="${c}" stroke-width="1"/>`;
    body += mapText(x0, y0 - 9, "0", { size: 10, anchor: "middle", fill: c }) + mapText(x0 + len / 2, y0 - 9, "250", { size: 10, anchor: "middle", fill: c }) + mapText(x0 + len, y0 - 9, "500 km", { size: 10, anchor: "middle", fill: c });
  }
  let h = oy + DZ_H + 6;
  if (bool(p, "legend") && legendItems.length > 1) {
    const lg = legend(
      legendItems.map((e) => ({ swatch: e.swatch, name: tr(lang, e) })),
      ox,
      h + 14,
      DZ_W,
      c,
    );
    body += lg.s;
    h += lg.h + 6;
  }
  return svg(ox + DZ_W + 6, h, body, c);
}

export const MAP_FIGURES: FigureDef[] = [worldMapFigure, algeriaMapFigure];
