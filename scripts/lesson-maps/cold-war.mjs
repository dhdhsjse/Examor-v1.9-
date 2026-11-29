// The map of public/lesson-files/cold-war.json (node scripts/gen-lesson-map.mjs scripts/lesson-maps/cold-war.mjs public/lesson-files/cold-war.json).
// Countries are ISO 3166 numeric codes; "276W" / "276E" are West and East Germany.
const BLUE = "#3f7fe0";
const RED = "#d8392f";

const USSR = ["643", "804", "112", "233", "428", "440", "498", "268", "051", "031", "398", "860", "795", "417", "762"];
// the people's democracies of Eastern Europe (1945–1948)
const EAST = ["616", "276E", "203", "703", "348", "642", "100", "008"];
// countries helped by the Marshall Plan (1948–1952)
const MARSHALL = ["826", "250", "380", "276W", "528", "056", "442", "040", "208", "578", "752", "756", "620", "300", "792", "372", "352"];
const NATO = ["840", "124", "826", "250", "056", "528", "442", "578", "208", "352", "380", "620"];

const spec = {
  look: "atlas",
  // the painted world (scripts/gen-lesson-tiles.py, shared by every lesson) and drifting haze (scripts/gen-lesson-texture.py --haze);
  // paths relative to public/lesson-files/
  tiles: "maps/painted/",
  // names printed on the map itself (size: degrees of latitude)
  labels: [
    { text: "المحيط الأطلسي", at: [-38, 28], size: 2.4, kind: "sea" },
    { text: "المحيط الهادئ", at: [-140, 8], size: 2.6, kind: "sea" },
    { text: "المحيط الهندي", at: [76, -20], size: 2.4, kind: "sea" },
    { text: "البحر المتوسط", at: [18, 34.2], size: 0.9, kind: "sea" },
    { text: "إفريقيا", at: [20, 6], size: 3, kind: "land" },
    { text: "أمريكا الجنوبية", at: [-60, -14], size: 2.2, kind: "land" },
  ],
  haze: "maps/haze.webp",
  land: { tolerance: 0.2, minArea: 0.4, borderTolerance: 0.25 },
  regions: {
    usa: { countries: ["840"], color: BLUE, from: [-77, 39], label: { text: "الولايات المتحدة", at: [-101, 36] } },
    ussr: { countries: USSR, color: RED, from: [37.6, 55.75], label: { text: "الاتحاد السوفياتي", at: [75, 60] } },
    old: { countries: ["826", "250"], color: "#a89a7c", from: [0, 50] },
    east: { countries: EAST, color: RED, from: [30, 52], hatch: true, tolerance: 0.08, minArea: 0.05, label: { text: "أوروبا الشرقية", at: [21.5, 49.5] } },
    marshall: { countries: MARSHALL, color: "#6aa8f5", from: [-4, 48], tolerance: 0.08, minArea: 0.05, label: { text: "أوروبا الغربية", at: [2.5, 46.5] } },
    nato: { countries: NATO, color: BLUE, from: [-40, 45], label: { text: "الحلف الأطلسي 1949", at: [-38, 47] } },
    // the alliances show only their members in the region (the US, and Britain and France, belong to them too: said by the captions)
    anzus: { countries: ["036", "554"], color: "#1fb5a5", from: [150, -25], label: { text: "حلف الأنزوس 1951", at: [140, -19] } },
    seato: { countries: ["586", "050", "608", "764"], color: "#e7a530", from: [100, 13], label: { text: "حلف جنوب شرق آسيا 1954", at: [112, 6] } },
    baghdad: { countries: ["792", "368", "364", "586"], color: "#a070e6", from: [44.4, 33.3], label: { text: "حلف بغداد 1955", at: [52, 30] } },
  },
  places: {
    washington: { name: "واشنطن", at: [-77.04, 38.9] },
    moscow: { name: "موسكو", at: [37.62, 55.75] },
    london: { name: "لندن", at: [-0.13, 51.5] },
    paris: { name: "باريس", at: [2.35, 48.86] },
    hiroshima: { name: "هيروشيما", at: [132.45, 34.39] },
    stettin: { name: "شتيتين", at: [14.55, 53.43] },
    trieste: { name: "ترييستي", at: [13.77, 45.65] },
    berlin: { name: "برلين", at: [13.4, 52.52] },
    athens: { name: "أثينا", at: [23.73, 37.98] },
    istanbul: { name: "إسطنبول", at: [28.98, 41.01] },
    tehran: { name: "طهران", at: [51.39, 35.69] },
    beijing: { name: "بكين", at: [116.4, 39.9] },
    seoul: { name: "كوريا", at: [127, 37.5] },
    suez: { name: "السويس", at: [32.55, 29.97] },
    havana: { name: "كوبا", at: [-79.5, 21.8] },
  },
};

export default spec;
