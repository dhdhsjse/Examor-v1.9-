// The map of public/lesson-files/1-november.json (node scripts/gen-lesson-map.mjs scripts/lesson-maps/1-november.mjs public/lesson-files/1-november.json).
// Countries are ISO 3166 numeric codes. The five zones of 1 November 1954 are cut out of Algeria by hand-drawn convex outlines
// (`clip`), after the FLN's own map of the zones (schematic: their real limits followed mountains and tribes, not straight lines).
import { readFileSync } from "node:fs";

// Algeria's coast in Natural Earth 1:10m (public domain): the lesson comes close to it (span 4), where 1:110m is visibly off
const ALGERIA = JSON.parse(readFileSync(new URL("./algeria-10m.json", import.meta.url), "utf8")).rings;

const BLUE = "#3f7fe0"; // France
const RED = "#d8392f"; // the FLN / ALN
const YELLOW = "#e7a530"; // the other peoples fighting France (Tunisia, Morocco, Indochina)
const GREEN = "#3fae6a"; // Egypt, the support from outside

// the zones share their corner points, so their edges meet without a gap
const A = [1.3, 37.6], B = [1.0, 34.5]; // west | centre
const C = [3.75, 37.6], D = [3.6, 35.3]; // centre | Kabylie
const E = [5.55, 37.6], F = [5.45, 35.8]; // Kabylie | north Constantine, and the Aurès's north-west corner
const G = [9.2, 37.6], H = [9.2, 35.85]; // the east (beyond the Tunisian border: Algeria's own outline cuts it)
const ZONES = {
  zone5: [[-2.5, 37.6], A, B, [-2.5, 33.9]],
  zone4: [A, C, D, B],
  zone3: [C, E, F, D],
  zone2: [E, G, H, F],
  zone1: [F, H, [9.2, 34.2], [5.0, 34.3], [4.9, 35.2]],
};

const spec = {
  look: "atlas",
  world: "earth",
  labels: [
    { text: "البحر المتوسط", at: [6.5, 38.6], size: 0.7, kind: "sea" },
    { text: "المحيط الأطلسي", at: [-16, 33], size: 1.6, kind: "sea" },
    { text: "الصحراء الكبرى", at: [5.5, 26], size: 1.1, kind: "land" },
    { text: "أوروبا", at: [8, 47.5], size: 1.4, kind: "land" },
    { text: "إفريقيا", at: [20, 8], size: 3, kind: "land" },
    { text: "آسيا", at: [90, 45], size: 3, kind: "land" },
  ],
  haze: "maps/haze.webp",
  regions: {
    france: { countries: ["250"], color: BLUE, from: [2.35, 48.86], label: { text: "فرنسا", at: [2.4, 46.8] } },
    // colonised: France's colour in stripes
    algeria: { rings: ALGERIA, tolerance: 0.015, minArea: 0.02, color: BLUE, hatch: true, from: [3.06, 36.75], label: { text: "الجزائر", at: [2.6, 29.5] } },
    tunisia: { countries: ["788"], color: YELLOW, hatch: true, from: [10.18, 36.8], label: { text: "تونس", at: [9.4, 34.2] } },
    morocco: { countries: ["504"], color: YELLOW, hatch: true, from: [-6.84, 34.02], label: { text: "المغرب", at: [-6.3, 31.8] } },
    indochina: { countries: ["704", "418", "116"], color: YELLOW, hatch: true, from: [103.02, 21.39], label: { text: "الهند الصينية", at: [105.5, 15.5] } },
    egypt: { countries: ["818"], color: GREEN, from: [31.24, 30.04], label: { text: "مصر", at: [29.5, 26.5] } },
    zone1: { rings: ALGERIA, clip: ZONES.zone1, color: RED, from: [6.35, 35.26], tolerance: 0.012, minArea: 0.01, label: { text: "1 · الأوراس", at: [6.9, 34.75] } },
    zone2: { rings: ALGERIA, clip: ZONES.zone2, color: RED, from: [6.61, 36.37], tolerance: 0.012, minArea: 0.01, label: { text: "2 · الشمال القسنطيني", at: [7.7, 36.1] } },
    zone3: { rings: ALGERIA, clip: ZONES.zone3, color: RED, from: [4.05, 36.71], tolerance: 0.012, minArea: 0.01, label: { text: "3 · القبائل", at: [4.5, 36.3] } },
    zone4: { rings: ALGERIA, clip: ZONES.zone4, color: RED, from: [3.06, 36.75], tolerance: 0.012, minArea: 0.01, label: { text: "4 · الوسط", at: [2.3, 35.85] } },
    zone5: { rings: ALGERIA, clip: ZONES.zone5, color: RED, from: [0.42, 36.1], tolerance: 0.012, minArea: 0.01, label: { text: "5 · الغرب", at: [-0.6, 34.9] } },
    // the French army pouring into the Aurès (November 1954): France's stripes over zone 1
    aurestroops: { rings: ALGERIA, clip: ZONES.zone1, color: BLUE, hatch: true, from: [6.17, 35.56], tolerance: 0.012, minArea: 0.01 },
    // independent Algeria (5 July 1962)
    free: { rings: ALGERIA, tolerance: 0.015, minArea: 0.02, color: RED, from: [3.06, 36.75] },
  },
  places: {
    // 8 May 1945
    setif: { name: "سطيف", at: [5.41, 36.19] },
    guelma: { name: "قالمة", at: [7.43, 36.46] },
    kherrata: { name: "خراطة", at: [5.28, 36.49] },
    // the preparation
    algiers: { name: "الجزائر العاصمة", at: [3.06, 36.75] },
    madania: { name: "المدنية", at: [3.07, 36.74] },
    raishamidou: { name: "الرايس حميدو", at: [2.98, 36.81] },
    cairo: { name: "القاهرة", at: [31.24, 30.04] },
    paris: { name: "باريس", at: [2.35, 48.86] },
    dienbienphu: { name: "ديان بيان فو", at: [103.02, 21.39] },
    tunis: { name: "تونس", at: [10.18, 36.8] },
    tebessa: { name: "تبسة", at: [8.12, 35.4] },
    oran: { name: "وهران", at: [-0.63, 35.7] },
    rabat: { name: "الرباط", at: [-6.84, 34.02] },
    // the night of 1 November: the targets, zone by zone
    dechra: { name: "دشرة أولاد موسى", at: [6.44, 35.31] },
    arris: { name: "أريس", at: [6.35, 35.26] },
    batna: { name: "باتنة", at: [6.17, 35.56] },
    khenchela: { name: "خنشلة", at: [7.14, 35.43] },
    biskra: { name: "بسكرة", at: [5.73, 34.85] },
    tkout: { name: "تكوت", at: [6.31, 35.14] },
    foumtoub: { name: "فم الطوب", at: [6.55, 35.42] },
    constantine: { name: "قسنطينة", at: [6.61, 36.37] },
    elkhroub: { name: "الخروب", at: [6.69, 36.26] },
    smendou: { name: "سمندو", at: [6.73, 36.53] },
    tiziouzou: { name: "تيزي وزو", at: [4.05, 36.71] },
    azazga: { name: "عزازقة", at: [4.37, 36.74] },
    draaelmizan: { name: "ذراع الميزان", at: [3.83, 36.53] },
    bordjmenaiel: { name: "برج منايل", at: [3.72, 36.74] },
    boufarik: { name: "بوفاريك", at: [2.91, 36.57] },
    blida: { name: "البليدة", at: [2.83, 36.47] },
    sidiali: { name: "سيدي علي", at: [0.42, 36.1] },
    mostaganem: { name: "مستغانم", at: [0.09, 35.93] },
  },
};

export default spec;
