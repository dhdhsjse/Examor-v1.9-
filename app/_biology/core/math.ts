// Small pure helpers for animations written as functions of time.

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

/** 0 before a, 1 after b, a straight line between */
export const seg = (t: number, a: number, b: number) => (b <= a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));

/** smooth 0 → 1 (eased in and out) */
export const smooth = (x: number) => {
  const c = clamp(x);
  return c * c * (3 - 2 * c);
};

/** smooth 0 → 1 between a and b */
export const ramp = (t: number, a: number, b: number) => smooth(seg(t, a, b));

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** a seeded random generator (mulberry32): the same seed gives the same numbers, so a scene is the same every time */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** a random direction (unit vector) from a generator */
export function randDir(r: () => number): [number, number, number] {
  const u = r() * 2 - 1;
  const a = r() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  return [s * Math.cos(a), u, s * Math.sin(a)];
}

/** a smooth wobble in −1…1 (sum of sines), the same for the same seed and time */
export const wobble = (t: number, seed: number) =>
  0.6 * Math.sin(t * 0.9 + seed * 12.9898) + 0.4 * Math.sin(t * 1.7 + seed * 78.233);

/** a nice length for a scale bar: 1, 2 or 5 × 10ⁿ, the largest not above `max` */
export function niceLength(max: number): number {
  if (!(max > 0)) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(max)));
  for (const m of [5, 2, 1]) if (m * p <= max) return m * p;
  return p;
}

/** a length in metres written with its unit: "5 µm", "200 nm", "1.5 mm" */
export function fmtLength(m: number): string {
  const units: [number, string][] = [
    [1e-3, "mm"],
    [1e-6, "µm"],
    [1e-9, "nm"],
    [1e-10, "Å"],
  ];
  for (const [f, u] of units) {
    if (m >= f * 0.999) {
      const v = m / f;
      return `${Number(v.toPrecision(3))} ${u}`;
    }
  }
  return `${Number((m / 1e-10).toPrecision(2))} Å`;
}

/** seconds as m:ss */
export function fmtTime(s: number): string {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}
