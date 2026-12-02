"use client";
// The enzymes lesson — glucose oxidase's active site, atom by atom (units: Å, drawn flat as in the course's models).
// The pocket's binding amino acids (Arg, Asn, Glu, Tyr) are placed where glucose's OH groups come: each holds one by a
// hydrogen bond (complementary shapes: the enzyme–substrate complex). The catalytic ones (two histidines, with the FAD
// beside them) then take two hydrogens off glucose's carbon 1 and its OH: glucose becomes gluconolactone (gluconic
// acid in water). O₂ takes the two hydrogens from the FAD: H₂O₂ leaves; the product leaves; the site is as before.
// Fructose has its OH groups elsewhere: no bonds, no complex: it leaves unchanged.
// The pH: far from 7 the charges of the site's side chains change (Glu's –COO⁻ takes an H⁺ in acid, Tyr's –OH loses
// one in base), the site shifts a little: glucose is no longer held; back at pH 7 it is again. The temperature: cold,
// everything moves slowly (glucose comes late but is held); hot, the weak bonds of the enzyme's fold break, the site's
// amino acids move apart: the site has lost its shape, and cooled again it does not get it back (denatured).

import { useFrame } from "@react-three/fiber";
import { useMemo, useSyncExternalStore } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { Instances, MovingLabel, Pen, textMaterial, TextPool, Texts } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { ATOM_COLOR, ATOM_R, type Atom, ENZYME_COLOR, fructoseAtoms, glucoseAtoms } from "./sugars";
import { type SiteCondition, siteCondition, span, T_FRU_IN, T_FRU_OUT, T_HBONDS, T_IN, T_O2_IN, T_OUT, T_TAKE_H } from "./timing";

export const BINDING_COLOR = "#5e9cff";
export const CATALYTIC_COLOR = "#ff9f0a";
export const FAD_COLOR = "#ffd60a";

const GLU = glucoseAtoms();
const FRU = fructoseAtoms();
const idx = (role: Atom["role"]) => GLU.atoms.findIndex((a) => a.role === role);
const C1 = idx("c1");
const H1 = idx("h1");
const HO1 = idx("ho1");
const O1 = HO1 - 1;
const BIND = GLU.atoms.map((a, i) => (a.role === "bind" ? i : -1)).filter((i) => i >= 0);

const unit = (p: Vec3) => new THREE.Vector3(...p).setZ(0).normalize();
/** the binding amino acids: one facing each OH glucose offers, a hydrogen bond's length away */
const BINDERS = BIND.map((i, k) => {
  const p = new THREE.Vector3(...GLU.atoms[i].p);
  const out = unit(GLU.atoms[i].p);
  const tip = p.clone().addScaledVector(out, 2.8);
  return { glu: i, name: ["Arg", "Asn", "Glu", "Tyr"][k], el: (["N", "N", "O", "O"] as const)[k], tip, c1: tip.clone().addScaledVector(out, 1.45), c2: tip.clone().addScaledVector(out, 2.9).add(new THREE.Vector3(0, 0, -0.6)) };
});
/** the catalytic ones near carbon 1, and the FAD */
const C1P = new THREE.Vector3(...GLU.atoms[C1].p);
const dirC1 = unit(GLU.atoms[C1].p);
const side = new THREE.Vector3(-dirC1.y, dirC1.x, 0);
const HIS1 = C1P.clone().addScaledVector(dirC1, 3.6).addScaledVector(side, -1.8).setZ(1.2);
const HIS2 = new THREE.Vector3(...GLU.atoms[O1].p).addScaledVector(dirC1, 2.6).addScaledVector(side, 1.6);
const FAD = C1P.clone().addScaledVector(dirC1, 5.4).addScaledVector(side, 3.4).setZ(0.6);
const O2_FROM = FAD.clone().add(new THREE.Vector3(13, 1, 6));
const PRODUCT_TO = new THREE.Vector3(-4, 6, 24);
const H2O2_TO = FAD.clone().add(new THREE.Vector3(15, -2, 10));
const START = new THREE.Vector3(0, 2, 26);
const SITE_START = span("site").start;

const atoms = new Pen(null);
const prodAtoms = new Pen(null);
const fruAtoms = new Pen(null);
const bonds = new Pen(null);
const binders = new Pen(null);
const catalytic = new Pen(null);
const fad = new Pen(null);
const hb = new Pen(null);
const o2 = new Pen(null);
const letters = new Texts();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const P = new THREE.Vector3();

/** a ring of n at c (flat), radius r: the histidine's ring, the FAD's rings */
function ringAt(pen: Pen, c: THREE.Vector3, n: number, r: number, color: string, a0 = 0) {
  for (let i = 0; i < n; i++) {
    const a = a0 + (i * 2 * Math.PI) / n;
    const b = a0 + ((i + 1) * 2 * Math.PI) / n;
    A.set(c.x + r * Math.cos(a), c.y + r * Math.sin(a), c.z);
    B.set(c.x + r * Math.cos(b), c.y + r * Math.sin(b), c.z);
    pen.ball(A, 0.38, color);
    bonds.stick(A, B, 0.12, "#d1d1d6");
  }
}

/** a sugar (its atoms placed at `at`), atoms in `skip` left out; `pen` decides what it is when clicked */
function sugar(m: { atoms: Atom[]; bonds: [number, number][] }, at: THREE.Vector3, pen: Pen, skip: Set<number>, double = false) {
  m.atoms.forEach((a, i) => {
    if (skip.has(i)) return;
    P.set(at.x + a.p[0], at.y + a.p[1], at.z + a.p[2]);
    pen.ball(P, ATOM_R[a.el], ATOM_COLOR[a.el]);
    letters.put(a.el, P, 0.5, "#ffffff", 0.5);
  });
  for (const [i, j] of m.bonds) {
    if (skip.has(i) || skip.has(j)) continue;
    A.set(at.x + m.atoms[i].p[0], at.y + m.atoms[i].p[1], at.z + m.atoms[i].p[2]);
    B.set(at.x + m.atoms[j].p[0], at.y + m.atoms[j].p[1], at.z + m.atoms[j].p[2]);
    bonds.stick(A, B, 0.11, "#d1d1d6");
    // carbon 1 = oxygen: the lactone's double bond
    if (double && ((i === C1 && j === O1) || (i === O1 && j === C1))) bonds.stick(A.add(new THREE.Vector3(0, 0, 0.28)), B.add(new THREE.Vector3(0, 0, 0.28)), 0.09, "#d1d1d6");
  }
}

// ── the site under another pH, another temperature ──
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 73.1 + k * 19.7) * 43758.5453;
  return x - Math.floor(x) - 0.5;
};
/** where a part of the site (i: which one) is moved to by the conditions: a little out at a wrong pH; apart and
 *  shaking when the heat breaks the fold */
function moved(v: THREE.Vector3, i: number, c: SiteCondition | null, t: number, out: THREE.Vector3) {
  out.copy(v);
  if (!c) return out;
  if (c.pH !== 7) out.addScaledVector(new THREE.Vector3(v.x, v.y, 0).normalize(), 0.8);
  const hot = c.temp >= 50 ? 1 : 0;
  out.x += c.broken * 4.5 * rnd(i, 1) + hot * 0.35 * Math.sin(t * 31 + i * 2.1);
  out.y += c.broken * 4.5 * rnd(i, 2) + hot * 0.35 * Math.cos(t * 27 + i * 1.3);
  out.z += c.broken * 3 * rnd(i, 3);
  return out;
}
/** the charge each binding amino acid carries at this pH (Arg, Asn, Glu, Tyr) */
function charge(name: string, pH: number): "+" | "−" | "" {
  if (name === "Arg") return "+";
  if (name === "Glu") return pH < 4.3 ? "" : "−";
  if (name === "Tyr") return pH >= 10 ? "−" : "";
  return "";
}
/** a glucose's try at time t: where it is (null once it has gone), and how held it is (the hydrogen bonds' strength);
 *  it comes from the side, not from in front of the viewer */
const TRY_FROM = new THREE.Vector3(-14, -1, 6);
const TRY_TO = new THREE.Vector3(13, -6, 6);
function tryPlace(c: SiteCondition, t: number, out: THREE.Vector3): { hold: number; gone: boolean } {
  const u = (t - c.tryStart) / c.slow;
  const near = c.held ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(0.3, 0.4, 2.6);
  out.copy(TRY_FROM).lerp(near, ramp(u, 0, 2.4));
  if (!c.held) {
    out.lerp(TRY_TO, ramp(u, 3.2, 4.6));
    return { hold: 0, gone: u > 4.6 };
  }
  out.lerp(TRY_TO, ramp(u, 4.2, 5.4));
  return { hold: ramp(u, 2.4, 2.8) * (1 - ramp(u, 4.1, 4.4)), gone: u > 5.4 };
}

/** where glucose (then the product) is at time t */
function glucosePlace(t: number, out: THREE.Vector3) {
  // before its phase (the site visited at another moment): glucose in its place
  if (t < SITE_START) return out.set(0, 0, 0);
  const k = ramp(t, T_IN[0], T_IN[1]);
  out.copy(START).lerp(new THREE.Vector3(0, 0, 0), k);
  const away = ramp(t, T_OUT[0], T_OUT[1]);
  return out.lerp(PRODUCT_TO, away);
}

export function SiteScene() {
  useFrame(({ camera }) => {
    const t = clock.get().t;
    letters.toward.copy(camera.position).normalize();
    const cond = siteCondition(t);
    // the site: binding and catalytic amino acids, the FAD (moved by a wrong pH or by heat)
    const tips: THREE.Vector3[] = [];
    BINDERS.forEach((b, i) => {
      const tip = moved(b.tip, i, cond, t, new THREE.Vector3());
      const c1 = moved(b.c1, i, cond, t, new THREE.Vector3());
      const c2 = moved(b.c2, i, cond, t, new THREE.Vector3());
      tips.push(tip);
      binders.ball(tip, 0.42, b.el === "N" ? "#5e9cff" : ATOM_COLOR.O);
      binders.ball(c1, 0.42, ATOM_COLOR.C);
      binders.ball(c2, 0.75, BINDING_COLOR);
      bonds.stick(tip, c1, 0.12, "#d1d1d6");
      bonds.stick(c1, c2, 0.18, BINDING_COLOR);
      letters.put(b.el, tip, 0.5, "#ffffff", 0.5);
      // its charge at this pH
      if (cond) {
        const q = charge(b.name, cond.pH);
        if (q) letters.put(q, P.copy(tip).add(new THREE.Vector3(0.7, 0.7, 0.4)), 1, q === "+" ? "#bf5af2" : "#ff453a", 0.6);
      }
    });
    ringAt(catalytic, moved(HIS1, 7, cond, t, new THREE.Vector3()), 5, 1.1, "#5e9cff", 0.3);
    ringAt(catalytic, moved(HIS2, 8, cond, t, new THREE.Vector3()), 5, 1.1, "#5e9cff", 1.2);
    if (cond && cond.pH < 6) letters.put("+", moved(HIS1, 7, cond, t, new THREE.Vector3()).add(new THREE.Vector3(1.2, 1.2, 0.4)), 1, "#bf5af2", 0.6);
    const fadReduced = ramp(t, T_TAKE_H[1] - 0.3, T_TAKE_H[1]) * (1 - ramp(t, T_O2_IN[1] - 0.6, T_O2_IN[1]));
    const fadColor = fadReduced > 0.5 ? "#f2e8b0" : FAD_COLOR;
    for (let r = 0; r < 3; r++) ringAt(fad, FAD.clone().add(new THREE.Vector3((r - 1) * 2.4, 0, 0)), 6, 1.4, fadColor, Math.PI / 6);

    // under another pH or temperature: a glucose tries the site
    if (cond) {
      const g2 = new THREE.Vector3();
      const { hold, gone } = tryPlace(cond, t, g2);
      if (t >= cond.tryStart && !gone) sugar(GLU, g2, atoms, new Set());
      if (hold > 0.02)
        BINDERS.forEach((b, i) => {
          const o = new THREE.Vector3(...GLU.atoms[b.glu].p).add(g2);
          for (let d = 0; d < 4; d++) {
            A.copy(o).lerp(tips[i], 0.16 + d * 0.2);
            B.copy(o).lerp(tips[i], 0.26 + d * 0.2);
            hb.stick(A, B, 0.07 * hold, "#f2f2f7");
          }
        });
    }
    // glucose: comes in, held, changed, leaves (in the active-site phase only)
    const g = glucosePlace(t, new THREE.Vector3());
    const mine = t < T_OUT[1] + 0.2;
    const taken = ramp(t, T_TAKE_H[0], T_TAKE_H[1]);
    const changed = taken > 0.98;
    const skip = new Set<number>(taken > 0.02 ? [H1, HO1] : []);
    if (mine) sugar(GLU, g, changed ? prodAtoms : atoms, skip, changed);
    // the two hydrogens taken: one to the FAD (from carbon 1), one to a histidine (from the OH), then both on to O₂
    const o2k = ramp(t, T_O2_IN[0], T_O2_IN[1]);
    const leave = ramp(t, T_OUT[0], T_OUT[1]);
    const o2Pos = new THREE.Vector3().copy(O2_FROM).lerp(FAD.clone().add(new THREE.Vector3(0, 2.4, 1.5)), o2k).lerp(H2O2_TO, leave);
    if (taken > 0.02 && mine) {
      const h1 = new THREE.Vector3(...GLU.atoms[H1].p).add(g).lerp(FAD.clone().add(new THREE.Vector3(0, 1.2, 0.8)), taken);
      const ho1 = new THREE.Vector3(...GLU.atoms[HO1].p).add(g).lerp(HIS2.clone().add(new THREE.Vector3(0, 0, 0.9)), taken);
      const into = ramp(o2k, 0.8, 1);
      if (into > 0) {
        h1.lerp(o2Pos.clone().add(new THREE.Vector3(-0.9, 0.6, 0)), into);
        ho1.lerp(o2Pos.clone().add(new THREE.Vector3(1.9, 0.6, 0)), into);
      }
      o2.ball(h1, ATOM_R.H, ATOM_COLOR.H);
      o2.ball(ho1, ATOM_R.H, ATOM_COLOR.H);
      letters.put("H", h1, 0.5, "#ffffff", 0.5);
      letters.put("H", ho1, 0.5, "#ffffff", 0.5);
    }
    if (o2k > 0.01 && leave < 0.99 && mine) {
      o2.ball(o2Pos, 0.42, ATOM_COLOR.O);
      o2.ball(A.copy(o2Pos).add(new THREE.Vector3(1.2, 0, 0)), 0.42, ATOM_COLOR.O);
      bonds.stick(o2Pos, A, 0.12, "#d1d1d6");
      letters.put("O", o2Pos, 0.5, "#ffffff", 0.5);
      letters.put("O", A, 0.5, "#ffffff", 0.5);
    }
    // the hydrogen bonds holding glucose (dashes), while it is held
    const held = ramp(t, T_HBONDS[0], T_HBONDS[1]) * (1 - ramp(t, T_OUT[0], T_OUT[0] + 0.6));
    if (held > 0.02 && mine)
      for (const b of BINDERS) {
        const o = new THREE.Vector3(...GLU.atoms[b.glu].p).add(g);
        for (let d = 0; d < 4; d++) {
          A.copy(o).lerp(b.tip, 0.16 + d * 0.2);
          B.copy(o).lerp(b.tip, 0.26 + d * 0.2);
          hb.stick(A, B, 0.07 * held, "#f2f2f7");
        }
      }
    // fructose: comes in, finds no partner for its OH groups, leaves
    const fin = ramp(t, T_FRU_IN[0], T_FRU_IN[1]);
    const fout = ramp(t, T_FRU_OUT[0], T_FRU_OUT[1]);
    if (fin > 0.01 && fout < 0.99) {
      const f = new THREE.Vector3().copy(START).lerp(new THREE.Vector3(0.2, 0.3, 1.2), fin).lerp(START.clone().add(new THREE.Vector3(6, 0, 0)), fout);
      sugar(FRU, f, fruAtoms, new Set());
    }
    for (const p of [atoms, prodAtoms, fruAtoms, bonds, binders, catalytic, fad, hb, o2]) p.done();
    letters.done();
  });
  return (
    <group>
      <Pocket />
      <Pick id="glucose">
        <Instances kind="ball" max={30} pen={atoms} emissive={0.15} />
      </Pick>
      <Pick id="product">
        <Instances kind="ball" max={30} pen={prodAtoms} emissive={0.15} />
      </Pick>
      <Pick id="fructose">
        <Instances kind="ball" max={30} pen={fruAtoms} emissive={0.15} />
      </Pick>
      <Instances kind="stick" max={120} pen={bonds} emissive={0.12} />
      <Pick id="binding">
        <Instances kind="ball" max={16} pen={binders} emissive={0.2} />
      </Pick>
      <Pick id="catalytic">
        <Instances kind="ball" max={12} pen={catalytic} emissive={0.25} />
      </Pick>
      <Pick id="fad">
        <Instances kind="ball" max={20} pen={fad} emissive={0.4} />
      </Pick>
      <Pick id="hbond">
        <Instances kind="stick" max={20} pen={hb} emissive={0.5} />
      </Pick>
      <Pick id="o2">
        <Instances kind="ball" max={6} pen={o2} emissive={0.25} />
      </Pick>
      <TextPool max={80} pool={letters} />
      <Names />
      <ConditionWords />
      <SiteLabels />
    </group>
  );
}

/** the pocket's wall behind (part of the enzyme) */
function Pocket() {
  const g = useMemo(() => {
    const s = new THREE.SphereGeometry(13, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.42);
    s.rotateX(-Math.PI / 2);
    return s;
  }, []);
  return (
    <Pick id="activesite" rim={0.5}>
      <mesh geometry={g} position={[0, 0, 9.5]}>
        <meshStandardMaterial color={ENZYME_COLOR} transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} emissive={ENZYME_COLOR} emissiveIntensity={0.12} />
      </mesh>
    </Pick>
  );
}

const W: Record<string, Tx> = {
  nofit: { en: "No fit: no complex", fr: "Pas d'ajustement : pas de complexe", ar: "لا تكامل: لا يتشكل المعقد" },
};

function Word({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

/** the amino acids' names by them */
function Names() {
  const lang = useLang();
  const tried = useAfter(T_FRU_IN[1]);
  const gone = useAfter(T_FRU_OUT[0] + 0.5);
  return (
    <group>
      {BINDERS.map((b) => (
        <Word key={b.name} at={b.c2.clone().add(unit([b.c2.x, b.c2.y, 0]).multiplyScalar(2.6)).toArray() as Vec3} text={b.name} color={BINDING_COLOR} h={0.9} />
      ))}
      <Word at={[HIS1.x + 1.6, HIS1.y - 1.4, HIS1.z]} text="His" color={CATALYTIC_COLOR} h={0.9} />
      <Word at={[HIS2.x + 1.8, HIS2.y + 0.4, HIS2.z]} text="His" color={CATALYTIC_COLOR} h={0.9} />
      {tried && !gone && <Word at={[0, -8.5, 2]} text={tx(W.nofit, lang)} color="#ff453a" h={1.3} />}
    </group>
  );
}

function SiteLabels() {
  const inside = useAfter(T_HBONDS[1]);
  const changed = useAfter(T_TAKE_H[1]);
  const left = useAfter(T_OUT[1]);
  const o2In = useAfter(T_O2_IN[0]);
  const fru = useAfter(T_FRU_IN[0]);
  const fruGone = useAfter(T_FRU_OUT[1]);
  return (
    <group>
      <MovingLabel id="binding" where={(_t, out) => out.copy(BINDERS[2].c2).add(new THREE.Vector3(0, 1.2, 0))} />
      <MovingLabel id="catalytic" where={(_t, out) => out.copy(HIS1).add(new THREE.Vector3(0, 1.6, 0))} />
      <MovingLabel id="fad" where={(_t, out) => out.copy(FAD).add(new THREE.Vector3(2.4, 1.6, 0))} />
      <MovingLabel id="complex" visible={inside && !changed} where={(t, out) => glucosePlace(t, out).add(new THREE.Vector3(-1.4, 1.8, 1))} />
      <MovingLabel id="glucose" visible={!inside} where={(t, out) => glucosePlace(t, out).add(new THREE.Vector3(0, 3.6, 0))} />
      <MovingLabel id="product" visible={changed && !left} where={(t, out) => glucosePlace(t, out).add(new THREE.Vector3(-1.4, 1.8, 1))} />
      <MovingLabel id="o2" visible={o2In && !left} where={(t, out) => out.copy(O2_FROM).lerp(FAD.clone().add(new THREE.Vector3(0, 2.4, 1.5)), ramp(t, T_O2_IN[0], T_O2_IN[1])).lerp(H2O2_TO, ramp(t, T_OUT[0], T_OUT[1])).add(new THREE.Vector3(0.6, 1, 0))} />
      <MovingLabel id="fructose" visible={fru && !fruGone} where={(t, out) => out.copy(START).lerp(new THREE.Vector3(0.2, 0.3, 1.2), ramp(t, T_FRU_IN[0], T_FRU_IN[1])).lerp(START.clone().add(new THREE.Vector3(6, 0, 0)), ramp(t, T_FRU_OUT[0], T_FRU_OUT[1])).add(new THREE.Vector3(0, 3.2, 0))} />
    </group>
  );
}

const COND_W: Record<string, Tx> = {
  held: { en: "Held: the complex forms", fr: "Retenu : le complexe se forme", ar: "يتثبت: يتشكل المعقد" },
  notHeld: { en: "Not held: no complex", fr: "Pas retenu : pas de complexe", ar: "لا يتثبت: لا يتشكل المعقد" },
  slow: { en: "Cold: everything slower", fr: "Froid : tout est ralenti", ar: "البرودة: يتباطأ كل شيء" },
  broken: { en: "Cooled again: still broken (denatured)", fr: "Refroidi : toujours détruit (dénaturé)", ar: "بعد التبريد: يبقى متخربا (متمسخا)" },
};
const condSnap = () => {
  const c = siteCondition(clock.get().t);
  return c ? `${c.pH}|${c.temp}|${c.held ? 1 : 0}|${c.broken > 0.99 && c.temp < 50 ? 1 : 0}|${c.slow > 1 ? 1 : 0}` : "";
};
/** the conditions now (pH, temperature) and what happens to glucose */
function ConditionWords() {
  const lang = useLang();
  const key = useSyncExternalStore(clock.subscribe, condSnap, () => "");
  if (!key) return null;
  const [pH, temp, held, broken, slow] = key.split("|");
  const note = broken === "1" ? COND_W.broken : slow === "1" ? COND_W.slow : held === "1" ? COND_W.held : COND_W.notHeld;
  const ok = held === "1";
  return (
    <group>
      <Word at={[-9, 9.5, 0]} text={`pH ${pH} · ${temp} °C`} color={Number(temp) >= 50 ? "#ff453a" : Number(temp) < 20 ? "#64d2ff" : "#f5f5f7"} h={1.6} />
      <Word at={[0, -10.5, 2]} text={tx(note, lang)} color={ok ? "#30d158" : "#ff453a"} h={1.2} />
    </group>
  );
}
