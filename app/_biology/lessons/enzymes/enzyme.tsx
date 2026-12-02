"use client";
// The enzymes lesson — glucose oxidase (units: Å, stylised: one chain of the enzyme, folded, inside its surface). Its
// active site is a pocket at the surface. Glucose molecules come in one after another: each is held in the pocket for
// a moment (the enzyme–substrate complex), changed into gluconic acid, and let go; the enzyme comes out of each
// reaction unchanged, ready for the next (a catalyst, not used up). Fructose comes near but does not fit the pocket:
// it is left as it is (the enzyme is specific to its substrate).

import { useFrame } from "@react-three/fiber";
import { useMemo, useSyncExternalStore } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { Instances, MovingLabel, Pen, textMaterial } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { tertiary } from "../structure/fold";
import { KIND_COLOR } from "../structure/seq";
import { ENZYME_COLOR, FRUCTOSE_COLOR, GLUCOSE_COLOR, HEX, PENT, PRODUCT_COLOR, Rings } from "./sugars";
import { span, T_SPECIFIC, T_WORKS } from "./timing";

/** the enzyme's surface, its pocket facing the viewer (a little up) */
const R = 22;
const D = new THREE.Vector3(0, 0.3, 1).normalize();
const POCKET_COS = Math.cos(0.5);
const DEPTH = 9;
/** where a substrate sits in the pocket, and the pocket's mouth */
export const SITE = D.clone().multiplyScalar(R - DEPTH + 2.2);
const MOUTH = D.clone().multiplyScalar(R + 4);

function surfaceGeometry() {
  const g = new THREE.SphereGeometry(R, 96, 64);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const c = v.dot(D);
    const bump = 1 + 0.05 * Math.sin(v.x * 5 + 1) * Math.sin(v.y * 4) + 0.04 * Math.sin(v.z * 6 + v.x * 3);
    let r = R * bump;
    if (c > POCKET_COS) r -= DEPTH * ((c - POCKET_COS) / (1 - POCKET_COS)) ** 0.55;
    v.multiplyScalar(r);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** the chain inside: a globular fold of 150 amino acids, kept out of the pocket */
const N = 150;
const HELICES: [number, number][] = [
  [5, 18],
  [24, 40],
  [46, 58],
  [64, 80],
  [86, 98],
  [104, 120],
  [126, 140],
];
const KINDS = ["neutral", "neutral", "acidic", "neutral", "basic", "neutral", "neutral"] as const;
const CHAIN: THREE.Vector3[] = tertiary(N, HELICES).map((p) => {
  const v = new THREE.Vector3(...p).multiplyScalar(1.05);
  const n = v.clone().normalize();
  if (n.dot(D) > POCKET_COS - 0.1 && v.length() > R - DEPTH - 3) v.setLength(R - DEPTH - 3);
  if (v.length() > R - 2) v.setLength(R - 2);
  return v;
});

// ── the substrates: glucose after glucose through the site; fructose comes and goes ──
const N_GLU = 10;
const EACH = 1.5;
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 91.3 + k * 47.7) * 43758.5453;
  return x - Math.floor(x);
};
/** where molecule i waits (around the enzyme, in front) and where it goes once changed */
const WAIT: Vec3[] = Array.from({ length: N_GLU }, (_, i) => [(i % 2 ? 1 : -1) * (31 + rnd(i, 1) * 9), -18 + rnd(i, 2) * 36, 4 + rnd(i, 3) * 10]);
const AWAY: Vec3[] = Array.from({ length: N_GLU }, (_, i) => [(i % 2 ? -1 : 1) * (32 + rnd(i, 4) * 9), -20 + rnd(i, 5) * 40, 6 + rnd(i, 6) * 8]);
const N_FRU = 3;
const FRU_WAIT: Vec3[] = [
  [-34, 14, 10],
  [34, 12, 8],
  [-33, -14, 10],
];

/** molecule i at time t: where it is, and how far it is changed (0 glucose … 1 gluconic acid) */
export function glucoseAt(i: number, t: number, out: THREE.Vector3): { changed: number; held: boolean } {
  const s = T_WORKS[0] + i * EACH;
  const bob = Math.sin(t * 0.9 + i) * 1.2;
  const w = WAIT[i];
  const a = AWAY[i];
  if (t < s) {
    out.set(w[0], w[1] + bob, w[2]);
    return { changed: 0, held: false };
  }
  const u = (t - s) / EACH;
  if (u < 0.35) {
    // in: to the mouth, then into the pocket
    const k = ramp(u, 0, 0.35);
    out.set(w[0], w[1] + bob, w[2]).lerp(MOUTH, Math.min(1, k * 1.4)).lerp(SITE, ramp(k, 0.6, 1));
    return { changed: 0, held: k > 0.9 };
  }
  if (u < 0.7) {
    out.copy(SITE);
    return { changed: ramp(u, 0.4, 0.65), held: true };
  }
  const k = ramp(u, 0.7, 1.4);
  out.copy(SITE).lerp(MOUTH, Math.min(1, k * 2)).lerp(new THREE.Vector3(a[0], a[1] + bob, a[2]), ramp(k, 0.4, 1));
  return { changed: 1, held: false };
}

/** fructose j: comes to the mouth, does not go in, goes back */
export function fructoseAt(j: number, t: number, out: THREE.Vector3) {
  const s = T_SPECIFIC[0] + j * 2.3;
  const f = FRU_WAIT[j];
  const bob = Math.sin(t * 0.8 + j * 2) * 1.2;
  const k = ramp(t, s, s + 1) * (1 - ramp(t, s + 1.3, s + 2.3));
  // never closer than the mouth
  return out.set(f[0], f[1] + bob, f[2]).lerp(MOUTH.clone().add(new THREE.Vector3(0, 0, 3)), k);
}

const chain = new Pen(null);
const links = new Pen(null);
const glu = new Pen(null);
const prod = new Pen(null);
const fru = new Pen(null);
const V = new THREE.Vector3();
const PRODUCT = new THREE.Color(PRODUCT_COLOR);
const GLU = new THREE.Color(GLUCOSE_COLOR);
const MIX = new THREE.Color();

export function EnzymeScene() {
  const surface = useMemo(() => surfaceGeometry(), []);
  useFrame(() => {
    const t = clock.get().t;
    for (let i = 0; i < N; i++) {
      chain.ball(CHAIN[i], 1.1, KIND_COLOR[KINDS[i % KINDS.length]]);
      if (i > 0) links.stick(CHAIN[i - 1], CHAIN[i], 0.45, "#a1a1a6");
    }
    for (let i = 0; i < N_GLU; i++) {
      const st = glucoseAt(i, t, V);
      if (st.changed < 0.5) glu.ball(V, 2.2, `#${MIX.copy(GLU).lerp(PRODUCT, st.changed).getHexString()}`);
      else prod.ball(V, 2.2, `#${MIX.copy(GLU).lerp(PRODUCT, st.changed).getHexString()}`);
    }
    if (t >= T_SPECIFIC[0] - 1) for (let j = 0; j < N_FRU; j++) fru.ball(fructoseAt(j, t, V), 2.2, FRUCTOSE_COLOR);
    chain.done();
    links.done();
    glu.done();
    prod.done();
    fru.done();
  });
  return (
    <group>
      <Pick id="glucoseoxidase">
        <Instances kind="ball" max={N} pen={chain} emissive={0.15} />
        <Instances kind="stick" max={N} pen={links} emissive={0.15} />
        <mesh geometry={surface}>
          <meshStandardMaterial color={ENZYME_COLOR} transparent opacity={0.2} roughness={0.35} depthWrite={false} side={THREE.DoubleSide} emissive={ENZYME_COLOR} emissiveIntensity={0.12} />
        </mesh>
      </Pick>
      <Pick id="activesite">
        <mesh position={SITE}>
          <sphereGeometry args={[4.2, 24, 16]} />
          <meshStandardMaterial color="#ffd60a" transparent opacity={0.16} depthWrite={false} emissive="#ffd60a" emissiveIntensity={0.3} />
        </mesh>
      </Pick>
      <Pick id="glucose">
        <Rings geometry={HEX} max={N_GLU} pen={glu} />
      </Pick>
      <Pick id="product">
        <Rings geometry={HEX} max={N_GLU} pen={prod} />
      </Pick>
      <Pick id="fructose">
        <Rings geometry={PENT} max={N_FRU} pen={fru} />
      </Pick>
      <Counter />
      <EnzymeLabels />
    </group>
  );
}

const W: Record<string, Tx> = {
  changed: { en: "changed", fr: "transformés", ar: "حُوّلت" },
  same: { en: "The same enzyme, again and again", fr: "La même enzyme, encore et encore", ar: "نفس الإنزيم، مرة بعد مرة" },
};

const doneSnap = () => {
  const t = clock.get().t;
  let n = 0;
  for (let i = 0; i < N_GLU; i++) if (t > T_WORKS[0] + i * EACH + EACH * 0.65) n++;
  return n;
};

function Word({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

/** how many glucose molecules have been changed; the enzyme always the same */
function Counter() {
  const lang = useLang();
  const n = useSyncExternalStore(clock.subscribe, doneSnap, () => 0);
  const same = useAfter(span("unchanged").start);
  const over = useAfter(span("enzyme").end);
  if (n === 0 || over) return null;
  return (
    <group>
      <Word at={[30, 22, 0]} text={`${n} × glucose ${tx(W.changed, lang)}`} color={PRODUCT_COLOR} h={2.4} />
      {same && <Word at={[0, -28, 0]} text={tx(W.same, lang)} color="#f5f5f7" h={2.6} />}
    </group>
  );
}

const LIFT = new THREE.Vector3(0, 3.5, 0);
function EnzymeLabels() {
  const specific = useAfter(T_SPECIFIC[0]);
  const first = useAfter(T_WORKS[0] + EACH * 0.7);
  return (
    <group>
      <MovingLabel id="glucoseoxidase" where={(_t, out) => out.set(-15, 17, 6)} />
      <MovingLabel id="activesite" where={(_t, out) => out.copy(SITE).add(new THREE.Vector3(6, -4, 0))} />
      <MovingLabel
        id="glucose"
        visible={!specific}
        where={(t, out) => {
          glucoseAt(N_GLU - 1, t, out);
          return out.add(LIFT);
        }}
      />
      <MovingLabel
        id="product"
        visible={first}
        where={(t, out) => {
          glucoseAt(0, t, out);
          return out.add(LIFT);
        }}
      />
      <MovingLabel id="fructose" visible={specific} where={(t, out) => fructoseAt(0, t, out).add(LIFT)} />
    </group>
  );
}

export const ENZYME_SURFACE_R = R;
