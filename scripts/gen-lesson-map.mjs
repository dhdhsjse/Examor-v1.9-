// Writes the "map" of a lesson file from Natural Earth country outlines (the Geography figures' copy, app/_lib/figures/geography/
// mapData.ts, public domain), so a lesson can show real coasts and countries without the lessons section importing that code:
//   node scripts/gen-lesson-map.mjs scripts/lesson-maps/<spec>.mjs public/lesson-files/<lesson>.json
// The spec (see scripts/lesson-maps/cold-war.mjs) names regions as groups of countries (ISO 3166 numeric codes); a group is merged
// into one outline (the borders inside it dropped), simplified, and written into the lesson's map with the spec's places. The land
// (every country but Antarctica, merged) and the borders between countries are written too, for the "atlas" look.
// Germany can be cut along the inner German border (1949–1990): "276W" and "276E". A region can also be cut out of its countries by
// `clip`, a convex outline (lon, lat) drawn by hand: a province, a military zone (see scripts/lesson-maps/1-november.mjs). For a lesson
// that comes close to one country, `rings` gives that region's outlines directly (a finer coast: Natural Earth 1:10m) instead of
// `countries`.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const [specFile, lessonFile] = args;
if (args[0] !== "--countries" && (!specFile || !lessonFile)) {
  console.error("usage: node scripts/gen-lesson-map.mjs <spec.mjs> <lesson.json>\n       node scripts/gen-lesson-map.mjs --countries <out.json>");
  process.exit(1);
}
const spec = args[0] === "--countries" ? null : (await import(pathToFileURL(resolve(specFile)).href)).default;

// ---- Natural Earth, as the Geography figures keep it ----
const src = readFileSync(new URL("../app/_lib/figures/geography/mapData.ts", import.meta.url), "utf8");
const grab = (name) => {
  const m = src.match(new RegExp(`export const ${name}[^=]*=\\s*`));
  const start = m.index + m[0].length;
  const end = src.indexOf(";\n", start);
  return JSON.parse(src.slice(start, end));
};
const ARCS = grab("WORLD_ARCS");
const COUNTRIES = grab("WORLD_COUNTRIES");

// Google's polyline encoding of integer deltas (as decodeLine in maps.ts), kept in integer units of 0.05° so ends match exactly
function decode(s) {
  const pts = [];
  let i = 0, x = 0, y = 0;
  const next = () => {
    let r = 0, shift = 0, b;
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
    pts.push([x, y]);
  }
  return pts;
}
const arcs = ARCS.map(decode);
const UNIT = 0.05;
const arcPts = (i) => (i >= 0 ? arcs[i] : [...arcs[~i]].reverse());

// ---- Germany cut in two along the inner German border (north to south), for 1949–1990 ----
const INNER_BORDER = [
  [10.9, 54.05], [10.75, 53.75], [10.95, 53.45], [10.6, 53.37], [11.0, 53.25], [11.55, 53.04], [11.3, 52.88], [10.78, 52.85],
  [10.95, 52.6], [10.95, 52.3], [11.05, 52.2], [10.55, 51.9], [10.6, 51.7], [10.25, 51.5], [10.2, 51.4], [9.95, 51.3],
  [10.0, 51.15], [10.15, 50.98], [9.95, 50.9], [10.05, 50.65], [10.4, 50.45], [10.95, 50.25], [11.4, 50.4], [11.9, 50.35], [12.1, 50.3],
];
function borderLonAt(lat) {
  for (let i = 1; i < INNER_BORDER.length; i++) {
    const [x1, y1] = INNER_BORDER[i - 1], [x2, y2] = INNER_BORDER[i];
    if ((lat <= y1 && lat >= y2) || (lat >= y1 && lat <= y2)) return y1 === y2 ? Math.max(x1, x2) : x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1);
  }
  // north of the border's start: the Baltic coast east of the bay of Lübeck (Fehmarn stays in the West); south of its end: Bavaria
  return lat > INNER_BORDER[0][1] ? 11.3 : Infinity;
}
const isEast = ([lon, lat]) => lat > 50.25 && lon > borderLonAt(lat);
/** Germany's main ring cut in two: [west, east], each closed along the border (in degrees) */
function splitGermany() {
  const rings = countryRings("276").sort((a, b) => b.length - a.length);
  const ring = rings[0].slice(0, -1);
  const east = ring.map(isEast);
  const n = ring.length;
  // the longest run of eastern points (a stray point on the wrong side makes a run of its own, which is ignored)
  let s = -1, len = 0;
  for (let i = 0; i < n; i++) {
    if (!east[i] || east[(i - 1 + n) % n]) continue;
    let k = 0;
    while (k < n && east[(i + k) % n]) k++;
    if (k > len) {
      s = i;
      len = k;
    }
  }
  const run = [], rest = [];
  for (let k = 0; k < n; k++) (k < len ? run : rest).push(ring[(s + k) % n]);
  const north = INNER_BORDER[0], south = INNER_BORDER.at(-1);
  const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const along = d(run.at(-1), south) < d(run.at(-1), north) ? [...INNER_BORDER].reverse() : INNER_BORDER;
  const eastRing = [...run, ...along, run[0]];
  const westRing = [...rest, ...[...along].reverse(), rest[0]];
  return { west: [westRing, ...rings.slice(1)], east: [eastRing] };
}

// ---- rings ----
/** the rings of a country in degrees, cut at the 180th meridian (as countryRings in maps.ts) */
function countryRings(id) {
  return (COUNTRIES[id] ?? []).flatMap((ring) => splitAt180(stitch(ring).map(([x, y]) => [x * UNIT, y * UNIT])));
}
function stitch(ring) {
  return ring.flatMap((i, k) => (k ? arcPts(i).slice(1) : arcPts(i)));
}
function splitAt180(pts) {
  const out = [[]];
  pts.forEach((q, i) => {
    if (i && Math.abs(q[0] - pts[i - 1][0]) > 180) out.push([]);
    out.at(-1).push(q);
  });
  if (out.length > 1 && out.length % 2) out[0] = [...out.pop(), ...out[0]];
  return out;
}
/** a group of countries merged into one outline: the arcs two of them share are dropped, the rest joined into rings (in degrees) */
function mergeCountries(ids) {
  const uses = new Map();
  const rings = ids.flatMap((id) => COUNTRIES[id] ?? []);
  for (const ring of rings) for (const i of ring) uses.set(i < 0 ? ~i : i, (uses.get(i < 0 ? ~i : i) ?? 0) + 1);
  const outer = rings.flatMap((ring) => ring.filter((i) => uses.get(i < 0 ? ~i : i) === 1));
  // join the outer arcs end to start
  const key = ([x, y]) => `${x},${y}`;
  const byStart = new Map();
  for (const i of outer) {
    const k = key(arcPts(i)[0]);
    if (!byStart.has(k)) byStart.set(k, []);
    byStart.get(k).push(i);
  }
  const used = new Set();
  const out = [];
  for (const first of outer) {
    if (used.has(first)) continue;
    const pts = [];
    let i = first;
    while (i !== undefined && !used.has(i)) {
      used.add(i);
      const line = arcPts(i);
      pts.push(...(pts.length ? line.slice(1) : line));
      i = (byStart.get(key(line.at(-1))) ?? []).find((j) => !used.has(j));
    }
    out.push(...splitAt180(pts.map(([x, y]) => [x * UNIT, y * UNIT])));
  }
  return out;
}
/** the borders between countries (arcs used by two countries), as open lines in degrees */
function borders() {
  const uses = new Map();
  for (const [id, rings] of Object.entries(COUNTRIES)) {
    if (id === "010") continue;
    for (const ring of rings) for (const i of ring) uses.set(i < 0 ? ~i : i, (uses.get(i < 0 ? ~i : i) ?? 0) + 1);
  }
  return [...uses].filter(([, n]) => n > 1).flatMap(([i]) => splitAt180(arcs[i].map(([x, y]) => [x * UNIT, y * UNIT])));
}

// ---- clipping (Sutherland–Hodgman: any ring against a convex outline) ----
function clipConvex(ring, clip) {
  const sgn = Math.sign(clip.reduce((s, [x, y], i) => { const [x2, y2] = clip[(i + 1) % clip.length]; return s + x * y2 - x2 * y; }, 0));
  const inside = (p, a, b) => sgn * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) >= 0;
  const cross = (p, q, a, b) => {
    const [x1, y1] = p, [x2, y2] = q, [x3, y3] = a, [x4, y4] = b;
    const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d;
    return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
  };
  let out = ring;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length];
    const input = out;
    out = [];
    input.forEach((q, k) => {
      const p = input[(k - 1 + input.length) % input.length];
      if (inside(q, a, b)) {
        if (!inside(p, a, b)) out.push(cross(p, q, a, b));
        out.push(q);
      } else if (inside(p, a, b)) out.push(cross(p, q, a, b));
    });
  }
  return out.length >= 3 ? [...out, out[0]] : [];
}

// ---- simplifying ----
function simplify(pts, tol) {
  if (pts.length <= 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay;
    const L = Math.hypot(dx, dy);
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      const d = L < 1e-9 ? Math.hypot(px - ax, py - ay) : Math.abs(dx * (ay - py) - dy * (ax - px)) / L;
      if (d > best) {
        best = d;
        bi = i;
      }
    }
    if (best > tol) {
      keep[bi] = 1;
      stack.push([a, bi], [bi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
const area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [x2, y2] = r[(i + 1) % r.length]; return s + x * y2 - x2 * y; }, 0)) / 2;
const round = (p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
/** rings simplified, the tiny ones dropped, coordinates to 0.01°; a closed ring is written without its repeated last point */
function tidy(rings, tol, minArea) {
  return rings
    .map((r) => simplify(r, tol))
    .filter((r) => r.length >= 4 && area(r) >= minArea)
    .map((r) => (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1] ? r.slice(0, -1) : r).map(round));
}

// --countries <file.json>: every country's rings, unsimplified ({ id: [[lon, lat], …][] }), for painting the map's patchwork
if (args[0] === "--countries") {
  const out = {};
  for (const id of Object.keys(COUNTRIES)) if (id !== "010") out[id] = countryRings(id).map((r) => r.map(round));
  writeFileSync(args[1], JSON.stringify(out));
  console.log(`${args[1]}: ${Object.keys(out).length} countries`);
  process.exit(0);
}

// ---- the lesson's map ----
const germany = splitGermany();
const ringsOf = (ids) => {
  const plain = ids.filter((id) => id !== "276W" && id !== "276E");
  const out = plain.length ? mergeCountries(plain) : [];
  if (ids.includes("276W") && ids.includes("276E")) return [...out, ...countryRings("276")];
  if (ids.includes("276W")) out.push(...germany.west);
  if (ids.includes("276E")) out.push(...germany.east);
  return out;
};

const L = spec.land ?? {};
const allIds = Object.keys(COUNTRIES).filter((id) => id !== "010");
const map = {
  look: spec.look ?? "atlas",
  // the shared world map under everything, by name (the player reads its tiles from public/lesson-files/maps/<world>/index.json)
  ...(spec.world && { world: spec.world }),
  ...(spec.labels && { labels: spec.labels }),
  ...(spec.haze && { haze: spec.haze }),
  water: [],
  ...(!spec.world && { land: tidy(mergeCountries(allIds), L.tolerance ?? 0.2, L.minArea ?? 0.4) }),
  borders: spec.world ? [] : borders().map((b) => simplify(b, L.borderTolerance ?? 0.25).map(round)).filter((b) => b.length >= 2),
  regions: {},
  places: spec.places,
};
for (const [k, r] of Object.entries(spec.regions)) {
  const { countries, rings: given, clip, tolerance, minArea, ...rest } = r;
  const whole = given ?? ringsOf(countries);
  const rings = clip ? whole.map((ring) => clipConvex(ring, clip)).filter((ring) => ring.length) : whole;
  const shape = tidy(rings, tolerance ?? 0.12, minArea ?? 0.15);
  if (!shape.length) throw new Error(`region "${k}": no outline for ${countries?.join(", ") ?? "its rings"}`);
  map.regions[k] = { shape, ...rest };
}

const lesson = JSON.parse(readFileSync(lessonFile, "utf8"));
lesson.map = map;
// one point per line keeps the file reviewable without making it huge
const text = JSON.stringify(lesson, null, 2).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, "[$1, $2]");
writeFileSync(lessonFile, text + "\n");
const count = (rs) => rs.reduce((s, r) => s + r.length, 0);
console.log(
  `${lessonFile}: land ${map.land ? count(map.land) : "(texture)"} points, borders ${count(map.borders)}, regions ` +
    Object.entries(map.regions).map(([k, r]) => `${k} ${count(r.shape)}`).join(", ") +
    `; ${(text.length / 1024).toFixed(0)} KB`,
);
