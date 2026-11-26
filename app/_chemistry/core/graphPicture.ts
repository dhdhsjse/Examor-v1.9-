import type { Line, Pt } from "./graphTools";

// The graph as a picture (step 12): a standalone SVG, black on white like an exam sheet's figures (the curve in one
// colour, the tools' lines in another), at a fixed size; the same axes as on screen.

export interface GraphPicture {
  svg: string;
  w: number;
  h: number;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (v: number) => String(Math.round(v * 10000) / 10000);

function niceTicks(lo: number, hi: number, n = 6): number[] {
  const span = hi - lo || 1;
  const raw = span / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.round(v / step) * step);
  return out;
}

export function graphPicture(o: {
  rows: readonly Pt[];
  line: boolean;
  xLabel: string;
  yLabel: string;
  title?: string;
  marks?: { lines?: Line[]; points?: Pt[]; hy?: number[]; vx?: number[] };
}): GraphPicture {
  const W = 720;
  const H = 440;
  const x0 = 76;
  const x1 = W - 24;
  const y0 = o.title ? 44 : 20;
  const y1 = H - 50;
  const xs = o.rows.map((r) => r.x);
  const ys = o.rows.map((r) => r.y);
  const xmin = Math.min(0, ...xs);
  const xmax = Math.max(...(xs.length ? xs : [1]), xmin + 1e-9) * (o.rows.length ? 1.05 : 1);
  const lo = ys.length ? Math.min(...ys) : 0;
  const hi = ys.length ? Math.max(...ys) : 1;
  const fit = lo > 0 && lo > hi / 2;
  const pad = fit ? Math.max((hi - lo) * 0.15, hi * 0.005) : 0;
  const ymin = fit ? lo - pad : Math.min(0, ...ys);
  const ymax = fit ? hi + pad : Math.max(...(ys.length ? ys : [1]), 1e-9) * 1.15;
  const X = (v: number) => Math.round((x0 + ((v - xmin) / (xmax - xmin || 1)) * (x1 - x0)) * 10) / 10;
  const Y = (v: number) => Math.round((y1 - ((v - ymin) / (ymax - ymin || 1)) * (y1 - y0)) * 10) / 10;
  const font = `font-family="Arial, Helvetica, sans-serif"`;
  const parts: string[] = [];
  parts.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  if (o.title)
    parts.push(`<text x="${W / 2}" y="26" text-anchor="middle" ${font} font-size="16" font-weight="700" fill="#111">${esc(o.title)}</text>`);
  for (const v of niceTicks(xmin, xmax)) {
    parts.push(`<line x1="${X(v)}" x2="${X(v)}" y1="${y0}" y2="${y1}" stroke="#d9d9d9" stroke-width="1"/>`);
    parts.push(`<text x="${X(v)}" y="${y1 + 18}" text-anchor="middle" ${font} font-size="12" fill="#333">${fmt(v)}</text>`);
  }
  for (const v of niceTicks(ymin, ymax)) {
    parts.push(`<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#d9d9d9" stroke-width="1"/>`);
    parts.push(`<text x="${x0 - 8}" y="${Y(v) + 4}" text-anchor="end" ${font} font-size="12" fill="#333">${fmt(v)}</text>`);
  }
  const axisY = Y(fit ? ymin : 0);
  parts.push(`<line x1="${x0}" x2="${x1}" y1="${axisY}" y2="${axisY}" stroke="#111" stroke-width="1.6"/>`);
  parts.push(`<line x1="${X(0)}" x2="${X(0)}" y1="${y0}" y2="${y1}" stroke="#111" stroke-width="1.6"/>`);
  parts.push(`<text x="${x1}" y="${H - 10}" text-anchor="end" ${font} font-size="14" font-weight="700" fill="#111">${esc(o.xLabel)}</text>`);
  parts.push(
    `<text x="18" y="${(y0 + y1) / 2}" transform="rotate(-90 18 ${(y0 + y1) / 2})" text-anchor="middle" ${font} font-size="14" font-weight="700" fill="#111">${esc(o.yLabel)}</text>`,
  );
  // what the tools drew
  const m = o.marks ?? {};
  parts.push(`<clipPath id="plot"><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/></clipPath><g clip-path="url(#plot)">`);
  for (const l of m.lines ?? [])
    parts.push(`<line x1="${X(xmin)}" y1="${Y(l.a * xmin + l.b)}" x2="${X(xmax)}" y2="${Y(l.a * xmax + l.b)}" stroke="#2f6fab" stroke-width="1.6"/>`);
  for (const v of m.hy ?? [])
    parts.push(`<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2f6fab" stroke-width="1.2" stroke-dasharray="5 4"/>`);
  for (const v of m.vx ?? [])
    parts.push(`<line x1="${X(v)}" x2="${X(v)}" y1="${y0}" y2="${y1}" stroke="#2f6fab" stroke-width="1.2" stroke-dasharray="5 4"/>`);
  parts.push(`</g>`);
  if (o.line && o.rows.length > 1)
    parts.push(
      `<polyline points="${o.rows.map((r) => `${X(r.x)},${Y(r.y)}`).join(" ")}" fill="none" stroke="#d2691e" stroke-width="2.4" stroke-linejoin="round"/>`,
    );
  else for (const r of o.rows) parts.push(`<circle cx="${X(r.x)}" cy="${Y(r.y)}" r="4" fill="#ffffff" stroke="#d2691e" stroke-width="2"/>`);
  for (const p of m.points ?? []) parts.push(`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="5" fill="#2f6fab" stroke="#111" stroke-width="1"/>`);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join("")}</svg>`, w: W, h: H };
}
