// Reads lh/<page>-<run>.json and prints the median of each metric per page.
// Usage: node summarize.mjs <lhDir>
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
const byPage = {};
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const page = f.replace(/-\d+\.json$/, "");
  let r;
  try { r = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); } catch { continue; }
  if (r.runtimeError) { console.error(f, "runtimeError", r.runtimeError.code); continue; }
  const a = r.audits;
  const items = a["resource-summary"]?.details?.items ?? [];
  const rs = (t) => items.find((i) => i.resourceType === t) ?? { transferSize: 0, requestCount: 0 };
  const row = {
    perf: Math.round((r.categories.performance.score ?? 0) * 100),
    fcp: a["first-contentful-paint"].numericValue,
    lcp: a["largest-contentful-paint"].numericValue,
    cls: a["cumulative-layout-shift"].numericValue,
    tbt: a["total-blocking-time"].numericValue,
    si: a["speed-index"].numericValue,
    tti: a["interactive"]?.numericValue,
    jsKB: rs("script").transferSize / 1024,
    jsReq: rs("script").requestCount,
    imgKB: rs("image").transferSize / 1024,
    fontKB: rs("font").transferSize / 1024,
    totalKB: a["total-byte-weight"].numericValue / 1024,
    requests: rs("total").requestCount,
    lcpEl: a["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node?.snippet ?? "",
    warnings: r.runWarnings ?? [],
    lh: r.lighthouseVersion,
    ua: r.environment?.hostUserAgent,
  };
  (byPage[page] ??= []).push(row);
}
const med = (xs) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const out = {};
for (const [page, rows] of Object.entries(byPage)) {
  const m = { runs: rows.length };
  for (const k of ["perf", "fcp", "lcp", "cls", "tbt", "si", "tti", "jsKB", "jsReq", "imgKB", "fontKB", "totalKB", "requests"]) {
    m[k] = med(rows.map((r) => r[k]));
    m[k + "_range"] = [Math.min(...rows.map((r) => r[k] ?? Infinity)), Math.max(...rows.map((r) => r[k] ?? -Infinity))];
  }
  m.lcpEl = rows.map((r) => r.lcpEl.slice(0, 140));
  m.warnings = [...new Set(rows.flatMap((r) => r.warnings))];
  m.lh = rows[0].lh; m.ua = rows[0].ua;
  out[page] = m;
}
console.log(JSON.stringify(out, null, 2));
