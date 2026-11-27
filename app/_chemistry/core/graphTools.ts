// The graph tools of the Data Drawer (step 8), on a series of points (x rising): what the lesson draws by hand.
//   the derivative dy/dx (the equivalence of a pH-metric titration is its peak); the tangent at a point (a rate); the two
//   straight lines of a conductimetric titration and where they meet; the method of the parallel tangents; t½ (y half-way to
//   its final value); and a computed column from a formula the student types (x and y, numbers, + − × ÷ ^, functions).

export interface Pt {
  x: number;
  y: number;
}
export interface Line {
  /** y = a·x + b */
  a: number;
  b: number;
}

const sorted = (rows: readonly Pt[]) => [...rows].sort((p, q) => p.x - q.x);

/** dy/dx between neighbours, at their middle */
export function derivative(rows: readonly Pt[]): Pt[] {
  const r = sorted(rows);
  const out: Pt[] = [];
  for (let i = 1; i < r.length; i++) {
    const dx = r[i].x - r[i - 1].x;
    if (dx > 0) out.push({ x: (r[i].x + r[i - 1].x) / 2, y: (r[i].y - r[i - 1].y) / dx });
  }
  return out;
}

/** the least-squares line through points */
export function fit(rows: readonly Pt[]): Line | null {
  const n = rows.length;
  if (n < 2) return null;
  const mx = rows.reduce((a, p) => a + p.x, 0) / n;
  const my = rows.reduce((a, p) => a + p.y, 0) / n;
  let sxx = 0;
  let sxy = 0;
  for (const p of rows) {
    sxx += (p.x - mx) ** 2;
    sxy += (p.x - mx) * (p.y - my);
  }
  if (sxx <= 0) return null;
  const a = sxy / sxx;
  return { a, b: my - a * mx };
}

/** y on the curve at x (straight between points) */
export function at(rows: readonly Pt[], x: number): number | null {
  const r = sorted(rows);
  for (let i = 1; i < r.length; i++)
    if (x >= r[i - 1].x && x <= r[i].x) {
      const k = r[i].x === r[i - 1].x ? 0 : (x - r[i - 1].x) / (r[i].x - r[i - 1].x);
      return r[i - 1].y + k * (r[i].y - r[i - 1].y);
    }
  return null;
}

/** the tangent at x: the slope of the points round it (a short least-squares fit), through the curve's point */
export function tangentAt(rows: readonly Pt[], x: number): Line | null {
  const r = sorted(rows);
  if (r.length < 3) return null;
  const y = at(r, x);
  if (y === null) return null;
  const i = r.findIndex((p) => p.x >= x);
  const near = r.slice(Math.max(0, i - 2), Math.min(r.length, i + 3));
  const l = fit(near.length >= 2 ? near : r);
  return l && { a: l.a, b: y - l.a * x };
}

/** the two straight lines of a V-shaped (or broken) curve, split where they fit best, and where they meet */
export function twoLines(rows: readonly Pt[]): { l1: Line; l2: Line; x: number; y: number } | null {
  const r = sorted(rows);
  if (r.length < 5) return null;
  let best: { l1: Line; l2: Line; e: number } | null = null;
  for (let k = 2; k <= r.length - 2; k++) {
    const a = r.slice(0, k);
    const b = r.slice(k);
    const l1 = fit(a);
    const l2 = fit(b);
    if (!l1 || !l2) continue;
    const e = [...a.map((p) => (p.y - l1.a * p.x - l1.b) ** 2), ...b.map((p) => (p.y - l2.a * p.x - l2.b) ** 2)].reduce((s, v) => s + v, 0);
    if (!best || e < best.e) best = { l1, l2, e };
  }
  if (!best || Math.abs(best.l1.a - best.l2.a) < 1e-12) return null;
  const x = (best.l2.b - best.l1.b) / (best.l1.a - best.l2.a);
  return { l1: best.l1, l2: best.l2, x, y: best.l1.a * x + best.l1.b };
}

/** the method of the parallel tangents: two tangents of the same slope on either side of the jump, the line half-way
 *  between them, and where it cuts the curve (the equivalence point) */
export function parallelTangents(rows: readonly Pt[]): { t1: Line; t2: Line; mid: Line; x: number; y: number } | null {
  const r = sorted(rows);
  const d = derivative(r);
  if (d.length < 5) return null;
  let top = 0;
  for (let i = 1; i < d.length; i++) if (Math.abs(d[i].y) > Math.abs(d[top].y)) top = i;
  const peak = Math.abs(d[top].y);
  // where the curve bends: the slope back down to a quarter of the jump's, on each side
  let i1 = top;
  while (i1 > 0 && Math.abs(d[i1].y) > peak / 4) i1--;
  let i2 = top;
  while (i2 < d.length - 1 && Math.abs(d[i2].y) > peak / 4) i2++;
  if (i1 === top || i2 === top) return null;
  const a = (d[i1].y + d[i2].y) / 2;
  const p1 = { x: d[i1].x, y: at(r, d[i1].x)! };
  const p2 = { x: d[i2].x, y: at(r, d[i2].x)! };
  const t1 = { a, b: p1.y - a * p1.x };
  const t2 = { a, b: p2.y - a * p2.x };
  const mid = { a, b: (t1.b + t2.b) / 2 };
  // where the curve crosses the middle line, inside the jump
  for (let i = 1; i < r.length; i++) {
    const f0 = r[i - 1].y - (mid.a * r[i - 1].x + mid.b);
    const f1 = r[i].y - (mid.a * r[i].x + mid.b);
    if (r[i].x < p1.x || r[i - 1].x > p2.x || f0 * f1 > 0 || f0 === f1) continue;
    const x = r[i - 1].x + ((r[i].x - r[i - 1].x) * f0) / (f0 - f1);
    return { t1, t2, mid, x, y: mid.a * x + mid.b };
  }
  return null;
}

/** t½: when y is half-way from its first value to its last one (the reaction's final state) */
export function halfTime(rows: readonly Pt[]): { x: number; y: number } | null {
  const r = sorted(rows);
  if (r.length < 3) return null;
  const y = (r[0].y + r[r.length - 1].y) / 2;
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1].y - y;
    const b = r[i].y - y;
    if (a === 0) return { x: r[i - 1].x, y };
    if (a * b < 0 || b === 0) return { x: r[i - 1].x + ((r[i].x - r[i - 1].x) * a) / (a - b), y };
  }
  return null;
}

// ---- A formula typed by the student ----

type Tok = { t: "num"; v: number } | { t: "id"; v: string } | { t: "op"; v: string };
const FUNCS: Readonly<Record<string, (v: number) => number>> = {
  sqrt: Math.sqrt,
  log: Math.log10,
  ln: Math.log,
  exp: Math.exp,
  abs: Math.abs,
};

function tokens(s: string): Tok[] | null {
  const out: Tok[] = [];
  const src = s.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/,/g, ".");
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(src.slice(i));
    if (num) {
      out.push({ t: "num", v: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    const id = /^[a-z]+/i.exec(src.slice(i));
    if (id) {
      out.push({ t: "id", v: id[0].toLowerCase() });
      i += id[0].length;
      continue;
    }
    if ("+-*/^()".includes(ch)) {
      out.push({ t: "op", v: ch });
      i++;
      continue;
    }
    return null;
  }
  return out;
}

/** a formula of x and y, read once (null: it cannot be read); the result evaluates it */
export function compile(expr: string): ((x: number, y: number) => number) | null {
  const toks = tokens(expr);
  if (!toks || !toks.length) return null;
  let i = 0;
  type Node = (x: number, y: number) => number;
  const peek = () => toks[i];
  const isOp = (v: string) => peek()?.t === "op" && peek()!.v === v;
  const sum = (): Node | null => {
    let left = product();
    while (left && (isOp("+") || isOp("-"))) {
      const op = toks[i++].v;
      const right = product();
      if (!right) return null;
      const l = left;
      left = op === "+" ? (x, y) => l(x, y) + right(x, y) : (x, y) => l(x, y) - right(x, y);
    }
    return left;
  };
  const product = (): Node | null => {
    let left = power();
    while (left && (isOp("*") || isOp("/"))) {
      const op = toks[i++].v;
      const right = power();
      if (!right) return null;
      const l = left;
      left = op === "*" ? (x, y) => l(x, y) * right(x, y) : (x, y) => l(x, y) / right(x, y);
    }
    return left;
  };
  const power = (): Node | null => {
    const base = unary();
    if (base && isOp("^")) {
      i++;
      const exp = power();
      if (!exp) return null;
      return (x, y) => base(x, y) ** exp(x, y);
    }
    return base;
  };
  const unary = (): Node | null => {
    if (isOp("-")) {
      i++;
      const v = unary();
      return v && ((x, y) => -v(x, y));
    }
    if (isOp("+")) {
      i++;
      return unary();
    }
    return atom();
  };
  const atom = (): Node | null => {
    const t = toks[i++];
    if (!t) return null;
    if (t.t === "num") return () => t.v;
    if (t.t === "op" && t.v === "(") {
      const v = sum();
      if (!v || !isOp(")")) return null;
      i++;
      return v;
    }
    if (t.t === "id") {
      if (t.v === "x") return (x) => x;
      if (t.v === "y") return (_x, y) => y;
      if (t.v === "pi") return () => Math.PI;
      const f = FUNCS[t.v];
      if (f && isOp("(")) {
        i++;
        const v = sum();
        if (!v || !isOp(")")) return null;
        i++;
        return (x, y) => f(v(x, y));
      }
    }
    return null;
  };
  const node = sum();
  return node && i === toks.length ? node : null;
}
