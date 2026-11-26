import { BF, type Sim } from "./engine";
import type { Body, Experiment, VectorKind } from "./types";

// A vector drawn on the scene can be picked like an element: its selection id is "vec:<body id>:<kind>:<n>", n counting the
// vectors of that kind on that object (T₁, T₂… for two ropes), 1 for the velocity and the acceleration, 0 for the velocity at the
// start (the launch arrow v₀).

export interface VecSel {
  body: string;
  kind: VectorKind;
  n: number;
}

export const vecId = (body: string, kind: VectorKind, n: number) => `vec:${body}:${kind}:${n}`;

export function parseVecId(id: string | null | undefined): VecSel | null {
  if (!id || !id.startsWith("vec:")) return null;
  const [, body, kind, n] = id.split(":");
  const k = Number(n);
  return body && kind ? { body, kind: kind as VectorKind, n: Number.isFinite(k) ? k : 1 } : null;
}

export interface VecNow {
  body: Body;
  bi: number;
  kind: VectorKind;
  n: number;
  /** the vector at the frame shown (N, m/s or m/s²); null when it does not act now */
  x: number;
  y: number;
  acts: boolean;
  /** what it comes from: a rope, a spring, an applied force, a surface, a liquid, a planet, "air" */
  src?: string;
}

/** The picked vector as it is at frame `frame` of the run. */
export function vecNow(exp: Experiment, sim: Sim, frame: number, sel: VecSel): VecNow | null {
  const body = exp.elements.find((e): e is Body => e.kind === "body" && e.id === sel.body);
  const bi = sim.bodyIndex(sel.body);
  if (!body || bi < 0) return null;
  // (the velocity n = 0: at the start, the launch arrow)
  const k = sel.n === 0 ? 0 : Math.max(0, Math.min(sim.n - 1, frame));
  if (sel.kind === "velocity" || sel.kind === "acceleration") {
    const x = sim.get(k, bi, sel.kind === "velocity" ? BF.vx : BF.ax);
    const y = sim.get(k, bi, sel.kind === "velocity" ? BF.vy : BF.ay);
    return { body, bi, kind: sel.kind, n: sel.n, x, y, acts: true };
  }
  const list = (sim.forcesAt(k)[bi] ?? []).filter((f) => f.kind === sel.kind);
  const f = list[sel.n - 1];
  if (f) return { body, bi, kind: sel.kind, n: sel.n, x: f.x, y: f.y, acts: true, src: f.src };
  // an applied force that does not act at this moment still belongs to its force element
  const applied = sel.kind === "applied" ? exp.elements.filter((e) => e.kind === "force" && e.body === body.id)[sel.n - 1] : undefined;
  return { body, bi, kind: sel.kind, n: sel.n, x: 0, y: 0, acts: false, src: applied?.id };
}

/** Delete on a picked vector: an applied force is removed, any other vector is hidden on its object. */
export function removeVec(exp: Experiment, now: VecNow): Experiment {
  if (now.kind === "applied" && now.src) return { ...exp, elements: exp.elements.filter((e) => e.id !== now.src) };
  return { ...exp, elements: exp.elements.map((e) => (e.id === now.body.id && e.kind === "body" ? { ...e, show: { ...e.show, [now.kind]: false } } : e)) };
}
