"use client";
// The structural unity of DNA — level 2, a chromosome (units: 0.33 µm): two chromatids joined at the centromere, each a
// DNA thread coiled tight with proteins along it. A protease comes in and takes the proteins away: what is left is one
// long DNA thread, coming loose in loops all around (as in the electron picture of a chromosome treated with protease).

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp, rng, smooth, wobble } from "../../core/math";
import { Instances, Pen } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { C, dotTexture } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { T_PROTEASE_IN, T_PROTEINS_GONE, T_UNWIND } from "./timing";

export const PROTEIN_COLOR = "#7d9bc7";
export const PROTEASE_COLOR = "#ffb340";
export const DNA_COLOR = C.chromatin;

const N = 2200;
const HALF = 9;
const PROT_EVERY = 14;

/** the middle line of a chromatid (side −1 or 1), s from 0 (top) to 1 (bottom) */
function axis(side: number, s: number, out: THREE.Vector3) {
  const u = 2 * (s - 0.5);
  return out.set(side * (0.6 + 2.0 * u * u), -u * HALF, 0.25 * Math.sin(u * 3 + side));
}

/** every bead of both chromatids: its place coiled (with the proteins), its place come loose (a loop of DNA) */
const BEADS = (() => {
  const r = rng(91);
  const coiled: THREE.Vector3[] = [];
  const loose: THREE.Vector3[] = [];
  const a = new THREE.Vector3();
  const loops = 46;
  const dirs = Array.from({ length: loops * 2 }, () => {
    const th = r() * Math.PI * 2;
    return { d: new THREE.Vector3(Math.cos(th), (r() - 0.5) * 0.5, Math.sin(th)).normalize(), len: 3 + r() * 5, w: 0.6 + r() * 0.9 };
  });
  for (const side of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const s = i / (N - 1);
      axis(side, s, a);
      // coiled: a tight coil around the middle line, itself coiled again
      const turn = s * 70 * Math.PI * 2;
      const fine = s * 420 * Math.PI * 2;
      const R = 0.75 + 0.18 * Math.sin(fine);
      coiled.push(new THREE.Vector3(a.x + R * Math.cos(turn), a.y + 0.12 * Math.sin(fine * 0.5), a.z + R * Math.sin(turn)));
      // loose: loops of the thread standing out from the middle line, one after the other
      const L = Math.min(Math.floor(s * loops), loops - 1);
      const u = s * loops - L;
      const lp = dirs[L + (side > 0 ? loops : 0)];
      const out = Math.sin(Math.PI * u) * lp.len;
      const sideways = Math.sin(2 * Math.PI * u) * lp.w;
      const perp = new THREE.Vector3(-lp.d.z, 0, lp.d.x);
      loose.push(a.clone().addScaledVector(lp.d, out + 0.4).addScaledVector(perp, sideways));
    }
  }
  return { coiled, loose };
})();

const pDNA = new Pen(null);
const pProt = new Pen(null);
const P = new THREE.Vector3();
const PREV = new THREE.Vector3();

export function ChromosomeScene() {
  const enz = useRef<THREE.Points>(null);
  const enzGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(70 * 3), 3));
    return g;
  }, []);
  const enzSeeds = useMemo(() => {
    const r = rng(41);
    return Array.from({ length: 70 }, () => ({ from: [(r() - 0.5) * 30, 14 + r() * 6, (r() - 0.5) * 10] as Vec3, to: Math.floor(r() * N * 2), lag: r() * 1.5, s: r() * 9 }));
  }, []);
  const tex = useMemo(() => dotTexture(), []);
  useFrame(() => {
    const t = clock.get().t;
    const gone = ramp(t, T_PROTEINS_GONE[0], T_PROTEINS_GONE[1]);
    const unwind = ramp(t, T_UNWIND[0], T_UNWIND[1]);
    const { coiled, loose } = BEADS;
    for (let i = 0; i < coiled.length; i++) {
      // the loops come loose one after the other, from the ends to the middle
      const s = (i % N) / (N - 1);
      const lag = (0.5 - Math.abs(s - 0.5)) * 0.6;
      const k = smooth(Math.min(Math.max((unwind - lag) / (1 - 0.3), 0), 1));
      P.lerpVectors(coiled[i], loose[i], k);
      // one thread: a piece from the bead before (not across from one chromatid to the other)
      if (i % N !== 0) pDNA.stick(PREV, P, 0.075, DNA_COLOR);
      PREV.copy(P);
      if (i % PROT_EVERY === 0 && gone < 1) pProt.ball(coiled[i], 0.26 * (1 - gone), PROTEIN_COLOR);
    }
    pDNA.done();
    pProt.done();
    // the protease: in from above, onto the proteins, gone when they are
    const pts = enz.current;
    if (pts) {
      const shown = ramp(t, T_PROTEASE_IN[0], T_PROTEASE_IN[0] + 0.6) * (1 - ramp(t, T_PROTEINS_GONE[1], T_PROTEINS_GONE[1] + 1.5));
      pts.visible = shown > 0.01;
      (pts.material as THREE.PointsMaterial).opacity = shown;
      const pos = pts.geometry.attributes.position as THREE.BufferAttribute;
      enzSeeds.forEach((e, i) => {
        const tg = coiled[e.to];
        const k = ramp(t, T_PROTEASE_IN[0] + e.lag, T_PROTEASE_IN[1] + e.lag);
        pos.setXYZ(i, e.from[0] + (tg.x - e.from[0]) * k + 0.2 * wobble(t, e.s), e.from[1] + (tg.y - e.from[1]) * k, e.from[2] + (tg.z - e.from[2]) * k + 0.2 * wobble(t, e.s + 3));
      });
      pos.needsUpdate = true;
    }
  });
  const enzymes = useAfter(T_PROTEASE_IN[0] + 1.5);
  const noProteins = useAfter(T_PROTEINS_GONE[1]);
  return (
    <group>
      <Pick id="dna">
        <Instances kind="stick" max={N * 2} pen={pDNA} emissive={0.2} />
      </Pick>
      <Pick id="proteins">
        <Instances kind="ball" max={Math.ceil((N * 2) / PROT_EVERY) + 2} pen={pProt} emissive={0.12} />
      </Pick>
      <Pick id="protease">
        <points ref={enz} geometry={enzGeo} frustumCulled={false} visible={false}>
          <pointsMaterial map={tex} color={PROTEASE_COLOR} size={0.7} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </points>
      </Pick>
      <Label id="chromosome" at={[0, HALF + 1.2, 0]} visible={!noProteins} />
      <Label id="proteins" at={[-2.9, 6.5, 0.8]} visible={!noProteins} />
      <Label id="protease" at={[3.2, 9.5, 1]} visible={enzymes && !noProteins} />
      <Label id="dna" at={[-6.5, -2.5, 0]} visible={noProteins} />
    </group>
  );
}
