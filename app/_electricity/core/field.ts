// Electricity Lab: the magnetic field on the bench (2AM, 2AS). Positions are in cm (scene units), fields in tesla.
// Sources:
//  - a magnetic pole (each end of a magnet): B = (μ0/4π)·q·r/|r|³, q in A·m;
//  - a straight piece of wire carrying I (Biot–Savart for a finite segment);
//  - a coil: inside, the uniform field μ0·N·I/L along its axis; outside, the two poles of an equal magnet (q = N·I·S/L);
//    an iron core multiplies it;
//  - a box of uniform field (the magnet of the Laplace rails, between its poles);
//  - the Earth: a weak horizontal field towards north (−z, away from the viewer).

export type V3 = [number, number, number];

export type FieldSource =
  | { kind: "pole"; at: V3; q: number }
  | { kind: "segment"; a: V3; b: V3; i: number }
  | { kind: "coil"; center: V3; axis: V3; length: number; radius: number; ni: number }
  | { kind: "box"; min: V3; max: V3; b: V3 };

export const MU0_4PI = 1e-7;
export const EARTH_FIELD: V3 = [0, 0, -2.5e-5];

const m = (cm: number) => cm / 100;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => {
  const l = len(a);
  return l > 0 ? scale(a, 1 / l) : [0, 0, 0];
};
export const magnitude = len;

/** closest distance from the source, so the field stays finite right at a pole or on a wire (cm) */
const NEAR = 0.4;

function pole(at: V3, q: number, p: V3): V3 {
  const r = scale(sub(p, at), 0.01);
  const d = Math.max(len(r), m(NEAR));
  return scale(r, (MU0_4PI * q) / (d * d * d));
}

function segment(a0: V3, b0: V3, i: number, p0: V3): V3 {
  const a = scale(a0, 0.01);
  const b = scale(b0, 0.01);
  const p = scale(p0, 0.01);
  const u = norm(sub(b, a));
  const pa = sub(a, p);
  const pb = sub(b, p);
  // from the wire's line to the point
  const rPerp = scale(sub(pa, scale(u, dot(pa, u))), -1);
  const d = Math.max(len(rPerp), m(NEAR));
  const ends = dot(pb, u) / Math.max(len(pb), 1e-9) - dot(pa, u) / Math.max(len(pa), 1e-9);
  return scale(cross(u, norm(rPerp)), ((MU0_4PI * i) / d) * ends);
}

function coil(s: Extract<FieldSource, { kind: "coil" }>, p: V3): V3 {
  const rel = sub(p, s.center);
  const along = dot(rel, s.axis);
  const radial = len(sub(rel, scale(s.axis, along)));
  if (Math.abs(along) < s.length / 2 && radial < s.radius) return scale(s.axis, (4 * Math.PI * MU0_4PI * s.ni) / m(s.length));
  const q = (s.ni * Math.PI * m(s.radius) ** 2) / m(s.length);
  const north = add(s.center, scale(s.axis, s.length / 2));
  const south = sub(s.center, scale(s.axis, s.length / 2));
  return add(pole(north, q, p), pole(south, -q, p));
}

/** The field at a point (cm), in tesla, Earth's field included. */
export function fieldAt(sources: FieldSource[], p: V3, earth = true): V3 {
  let b: V3 = earth ? [...EARTH_FIELD] : [0, 0, 0];
  for (const s of sources) {
    if (s.kind === "pole") b = add(b, pole(s.at, s.q, p));
    else if (s.kind === "segment") {
      if (s.i !== 0) b = add(b, segment(s.a, s.b, s.i, p));
    } else if (s.kind === "coil") {
      if (s.ni !== 0) b = add(b, coil(s, p));
    } else if (p.every((v, k) => v >= s.min[k] && v <= s.max[k])) b = add(b, s.b);
  }
  return b;
}

/** Every field source on the bench, from the parts that make one (and the currents through them now). */
export function benchField(
  parts: { kind: string; id: string }[],
  sourcesOf: (p: { kind: string; id: string }) => FieldSource[],
): { sources: FieldSource[]; at: (p: V3) => V3 } {
  const sources = parts.flatMap(sourcesOf);
  return { sources, at: (p: V3) => fieldAt(sources, p) };
}
