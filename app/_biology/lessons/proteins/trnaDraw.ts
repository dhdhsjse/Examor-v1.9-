// Drawing tRNAs (shared by the Ribosome level, the tRNA level and the small models): beads on the backbone, a stick per
// base toward its partner (stems) or into its loop, the anticodon's bases apart (their own element) with their letters.

import * as THREE from "three";
import type { Pen, Texts } from "../../view3d/inst";
import { BASE_COLOR } from "./bubble";
import { ANTICODON, CLOVER, ELL, N_TRNA, PAIRS } from "./trna";
import type { Base } from "./tx";

export const TRNA_COLOR = "#ac8eff";

export interface TrnaPens {
  ball: Pen;
  stick: Pen;
  /** the anticodon's bases */
  anti: Pen;
  /** the 3′ end (…CCA, where the amino acid is held), when it is its own element */
  end?: Pen;
}

const P = Array.from({ length: N_TRNA + 1 }, () => new THREE.Vector3());
const D = Array.from({ length: N_TRNA + 1 }, () => new THREE.Vector3());
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const N3 = new THREE.Matrix3();
const PAIRED = new Set(PAIRS.flat());
const IS_ANTI = new Set(ANTICODON);

/**
 * One tRNA: `m` places it (tRNA units → scene), `fold` 0 = the L, 1 = the cloverleaf, `seq` its sequence (the anticodon
 * set). Letters (when given) on the anticodon and, if `all`, on every base.
 */
export function drawTrna(pens: TrnaPens, m: THREE.Matrix4, seq: string, fold = 0, s = 1, texts?: Texts, all = false, lite = false) {
  N3.getNormalMatrix(m);
  const scale = m.getMaxScaleOnAxis();
  for (let i = 1; i <= N_TRNA; i++) {
    const l = ELL.p[i];
    const c = CLOVER.p[i];
    P[i].set(l[0] + (c[0] - l[0]) * fold, l[1] + (c[1] - l[1]) * fold, l[2] + (c[2] - l[2]) * fold).applyMatrix4(m);
    const dl = ELL.dir[i];
    const dc = CLOVER.dir[i];
    D[i].set(dl[0] + (dc[0] - dl[0]) * fold, dl[1] + (dc[1] - dl[1]) * fold, dl[2] + (dc[2] - dl[2]) * fold)
      .applyMatrix3(N3)
      .normalize();
  }
  for (let i = 1; i <= N_TRNA; i++) {
    const end = i >= 73 && pens.end;
    // lite (many tRNAs at once): a thinner backbone, only the anticodon's bases
    (end || pens.ball).ball(P[i], (end ? 0.46 : lite ? 0.3 : 0.36) * s * scale, end ? "#ffd60a" : TRNA_COLOR);
    if (i > 1) pens.stick.stick(P[i - 1], P[i], (lite ? 0.26 : 0.2) * s * scale, TRNA_COLOR);
    if (lite && !IS_ANTI.has(i)) continue;
    const b = seq[i - 1] as Base;
    const len = (PAIRED.has(i) ? 0.55 : IS_ANTI.has(i) ? 1.5 : 0.9) * scale;
    A.copy(P[i]).addScaledVector(D[i], len);
    const pen = IS_ANTI.has(i) ? pens.anti : pens.stick;
    pen.stick(P[i], A, (IS_ANTI.has(i) ? 0.24 : 0.17) * s * scale, BASE_COLOR[b]);
    if (texts && (all || IS_ANTI.has(i))) texts.put(b, B.copy(P[i]).addScaledVector(D[i], len * 0.62), 1.05 * scale * (all && !IS_ANTI.has(i) ? 0.8 : 1));
  }
}

/** the tRNA's points for a fold (0 the L … 1 the cloverleaf): their middle, so a morph stays in place */
export function centreOf(fold: number, out: THREE.Vector3) {
  out.set(0, 0, 0);
  for (let i = 1; i <= N_TRNA; i++) {
    const l = ELL.p[i];
    const c = CLOVER.p[i];
    out.x += l[0] + (c[0] - l[0]) * fold;
    out.y += l[1] + (c[1] - l[1]) * fold;
    out.z += l[2] + (c[2] - l[2]) * fold;
  }
  return out.multiplyScalar(1 / N_TRNA);
}

/** where a point of nucleotide i is for a fold */
export function trnaPoint(i: number, fold: number, out: THREE.Vector3) {
  const l = ELL.p[i];
  const c = CLOVER.p[i];
  return out.set(l[0] + (c[0] - l[0]) * fold, l[1] + (c[1] - l[1]) * fold, l[2] + (c[2] - l[2]) * fold);
}
