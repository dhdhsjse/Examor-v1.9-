"use client";
// Amino-acid activation, level: the molecules (1 unit = 1 Å), in the enzyme's sites. Methionine (NH₂ – C – COOH and its
// side chain R, with a sulfur), ATP (adenine, ribose, three phosphates). Activation: the amino acid's COOH is bonded to
// the first phosphate, the other two leave as pyrophosphate (P–P), which splits into two phosphates. Then the tRNA's last
// nucleotide (A of …CCA) comes: the amino acid's bond moves to its ribose (carbon 3′ side), AMP leaves. Same clock as the
// level above.

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { clock } from "../../core/clock";
import { ramp, smooth } from "../../core/math";
import { Instances, MovingLabel, Pen, TextPool, Texts } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { ATOM_COLOR, ATOM_RADIUS, type Elem, nucleotide } from "../proteins/chem";
import { aaColor } from "../proteins/code";
import { PART_COLOR } from "../proteins/nucleotides";
import { K } from "./timing";

type Group = "met" | "amp" | "pp1" | "pp2" | "a76";
interface At {
  el: Elem;
  p: THREE.Vector3;
  color: string;
  g: Group;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const MET_C = aaColor("Met");
const atoms: At[] = [];
const bonds: [number, number][] = [];
const named: Record<string, number> = {};
const add = (name: string, el: Elem, p: THREE.Vector3, g: Group, color?: string) => {
  named[name] = atoms.length;
  atoms.push({ el, p, g, color: el === "C" ? (color ?? MET_C) : ATOM_COLOR[el as Exclude<Elem, "C">] });
};
const bond = (a: string, b: string) => bonds.push([named[a], named[b]]);

// methionine: its α carbon at (−2, 0, 0)
const CA = V(-2, 0, 0);
add("N", "N", CA.clone().add(V(-1.25, 0.85, 0)), "met");
add("CA", "C", CA.clone(), "met");
add("C", "C", CA.clone().add(V(1.3, 0.75, 0)), "met");
add("O", "O", CA.clone().add(V(1.3, 1.98, 0.2)), "met");
add("OXT", "O", CA.clone().add(V(2.45, 0.1, 0)), "met");
add("CB", "C", CA.clone().add(V(0, -1.53, 0)), "met");
add("CG", "C", CA.clone().add(V(-1.3, -2.3, 0.2)), "met");
add("SD", "S", CA.clone().add(V(-1.3, -4.1, 0.3)), "met");
add("CE", "C", CA.clone().add(V(-2.85, -4.9, 0.4)), "met");
for (const [a, b] of [
  ["N", "CA"],
  ["CA", "C"],
  ["C", "O"],
  ["C", "OXT"],
  ["CA", "CB"],
  ["CB", "CG"],
  ["CG", "SD"],
  ["SD", "CE"],
])
  bond(a, b);

// ATP: AMP turned so its adenosine points right, the first phosphate next to the amino acid's OXT; then P–P going up
const PA_AT = atoms[named.OXT].p.clone().add(V(1.65, -0.3, 0));
{
  const n = nucleotide("A", "ribose", "right");
  const pa = V(...n.atoms[n.at.P].p);
  const cen = V(0, 0, 0);
  n.atoms.forEach((a) => cen.add(V(...a.p)));
  cen.multiplyScalar(1 / n.atoms.length);
  const q = new THREE.Quaternion().setFromUnitVectors(cen.clone().sub(pa).normalize(), V(1, -0.35, 0.15).normalize());
  n.atoms.forEach((a, i) => {
    if (i === n.at.OP3) return;
    const p = V(...a.p).sub(pa).applyQuaternion(q).add(PA_AT);
    add(`amp${i}`, a.el, p, "amp", PART_COLOR[a.part]);
  });
  for (const b of n.bonds) if (b.a !== n.at.OP3 && b.b !== n.at.OP3) bond(`amp${b.a}`, `amp${b.b}`);
  named.PA = named[`amp${n.at.P}`];
  // the two other phosphates (β and γ) and the oxygens between them
  const up = V(0.25, 1, 0.2).normalize();
  const s1 = V(1, 0, 0).cross(up).normalize();
  const s2 = up.clone().cross(s1).normalize();
  const O3a = PA_AT.clone().addScaledVector(up, 1.6);
  add("O3A", "O", O3a, "pp1");
  const PB = O3a.clone().addScaledVector(up, 1.6);
  add("PB", "P", PB, "pp1");
  add("O1B", "O", PB.clone().addScaledVector(s1, 1.48), "pp1");
  add("O2B", "O", PB.clone().addScaledVector(s2, 1.48), "pp1");
  const O3b = PB.clone().addScaledVector(up, 1.6);
  add("O3B", "O", O3b, "pp2");
  const PG = O3b.clone().addScaledVector(up, 1.6);
  add("PG", "P", PG, "pp2");
  add("O1G", "O", PG.clone().addScaledVector(s1, 1.48), "pp2");
  add("O2G", "O", PG.clone().addScaledVector(s2, 1.48), "pp2");
  add("O3G", "O", PG.clone().addScaledVector(up, 1.48), "pp2");
  for (const [a, b] of [
    ["O3A", "PB"],
    ["PB", "O1B"],
    ["PB", "O2B"],
    ["PB", "O3B"],
    ["O3B", "PG"],
    ["PG", "O1G"],
    ["PG", "O2G"],
    ["PG", "O3G"],
  ])
    bond(a, b);
}

// the tRNA's last nucleotide (A76), its carbon 3′ oxygen toward the amino acid's carbon
const C_AT = atoms[named.C].p;
const O3_NEAR = C_AT.clone().add(V(0.9, 1.0, 1.1));
{
  const n = nucleotide("A", "ribose", "left");
  const o3 = V(...n.atoms[n.at.O3].p);
  const cen = V(0, 0, 0);
  n.atoms.forEach((a) => cen.add(V(...a.p)));
  cen.multiplyScalar(1 / n.atoms.length);
  const q = new THREE.Quaternion().setFromUnitVectors(cen.clone().sub(o3).normalize(), V(0.25, 1, 0.45).normalize());
  n.atoms.forEach((a, i) => {
    if (i === n.at.OP3) return;
    add(`a76_${i}`, a.el, V(...a.p).sub(o3).applyQuaternion(q).add(O3_NEAR), "a76", PART_COLOR[a.part]);
  });
  for (const b of n.bonds) if (b.a !== n.at.OP3 && b.b !== n.at.OP3) bond(`a76_${b.a}`, `a76_${b.b}`);
  named.O3T = named[`a76_${n.at.O3}`];
}

// ── moves ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const r = (t: number, k: readonly [number, number]) => smooth(ramp(t, k[0], k[1]));
const FAR = { met: V(-10, 7, 5), atp: V(12, -7, 5), pp: V(7, 7, 3), amp: V(11, -9, 2), a76: V(-7, 9, 10), away: V(-14, 10, 6) };
const M = { a: V(0, 0, 0), b: V(0, 0, 0) };

/** where atom i is at time t */
function atomAt(i: number, t: number, out: THREE.Vector3) {
  const a = atoms[i];
  out.copy(a.p);
  const away = r(t, K.release);
  if (a.g === "met") {
    out.addScaledVector(FAR.met, 1 - r(t, K.aaIn));
    // after the transfer OXT goes with AMP
    if (i === named.OXT) out.addScaledVector(FAR.amp, r(t, K.ampOff)).addScaledVector(V(0.3, -0.25, 0), r(t, K.transfer));
    else out.addScaledVector(FAR.away, away);
  } else if (a.g === "amp") {
    out.addScaledVector(FAR.atp, 1 - r(t, K.atpIn)).addScaledVector(FAR.amp, r(t, K.ampOff));
  } else if (a.g === "pp1" || a.g === "pp2") {
    out.addScaledVector(FAR.atp, 1 - r(t, K.atpIn)).addScaledVector(FAR.pp, r(t, K.ppOff));
    out.addScaledVector(V(1.6, a.g === "pp1" ? -0.6 : 0.8, 0.4), (a.g === "pp1" ? -1 : 1) * r(t, K.ppSplit));
  } else {
    out.addScaledVector(FAR.a76, 1 - r(t, K.trnaIn)).addScaledVector(V(-0.2, -0.25, -0.3), r(t, K.transfer)).addScaledVector(FAR.away, away);
  }
  return out;
}

/** which element (pick) an atom belongs to at time t */
function pickOf(g: Group, t: number): keyof typeof pens {
  if (g === "met") return "aminoacid";
  if (g === "a76") return "aasite";
  const split = t >= K.bondAmp[0] + 1.5;
  if (g === "amp") return split ? "amp" : "atp";
  if (!split) return "atp";
  return t >= (K.ppSplit[0] + K.ppSplit[1]) / 2 ? "phosphates" : "pp";
}

const mk = () => ({ balls: new Pen(null), sticks: new Pen(null) });
const pens = { aminoacid: mk(), atp: mk(), amp: mk(), pp: mk(), phosphates: mk(), aasite: mk(), aabond: mk() };
const texts = new Texts();

export function MoleculeScene() {
  return (
    <group>
      {(Object.keys(pens) as (keyof typeof pens)[]).map((k) => (
        <Pick key={k} id={k}>
          <Instances kind="ball" max={60} pen={pens[k].balls} roughness={0.3} />
          <Instances kind="stick" max={70} pen={pens[k].sticks} roughness={0.4} emissive={k === "aabond" ? 0.35 : 0.12} />
        </Pick>
      ))}
      <Draw />
      <TextPool max={20} pool={texts} />
      <Labels />
    </group>
  );
}

const far = (out: THREE.Vector3) => out.set(1e4, 0, 0);

function Labels() {
  return (
    <group>
      <MovingLabel id="aminoacid" where={(t, out) => atomAt(named.N, t, out).add(V(-0.4, 1.2, 0))} />
      <MovingLabel id="atp" where={(t, out) => (pickOf("amp", t) === "atp" ? atomAt(named.PB, t, out).add(V(1.4, 0.8, 0)) : far(out))} />
      <MovingLabel id="amp" where={(t, out) => (pickOf("amp", t) === "amp" && t < K.ampOff[1] ? atomAt(named.amp0, t, out).add(V(0, -2.4, 0)) : far(out))} />
      <MovingLabel id="pp" where={(t, out) => (pickOf("pp1", t) === "pp" ? atomAt(named.PB, t, out).add(V(1.2, 1.4, 0)) : far(out))} />
      <MovingLabel id="phosphates" where={(t, out) => (pickOf("pp1", t) === "phosphates" && t < K.ppSplit[1] + 4 ? atomAt(named.PG, t, out).add(V(0.8, 1.6, 0)) : far(out))} />
      <MovingLabel id="aasite" where={(t, out) => (t < K.trnaIn[0] + 2 || t > K.release[1] ? far(out) : atomAt(named.O3T, t, out).add(V(2.6, 3.2, 0.5)))} />
      <MovingLabel
        id="aabond"
        where={(t, out) => {
          if (t < K.bondAmp[1] || t > K.release[0]) return far(out);
          const toTrna = t > K.transfer[1] - 1;
          atomAt(named.C, t, M.a);
          atomAt(toTrna ? named.O3T : named.PA, t, M.b);
          return out.copy(toTrna ? M.a : atomAt(named.OXT, t, out)).lerp(M.b, 0.5).add(V(0.4, -0.6, 0.6));
        }}
      />
    </group>
  );
}

function Draw() {
  useFrame(({ camera }) => {
    const t = clock.get().t;
    texts.toward.copy(camera.position).normalize();
    const pos = atoms.map((_, i) => atomAt(i, t, new THREE.Vector3()));
    const gone = (i: number) => {
      const a = atoms[i];
      // AMP and the phosphates fade out once well away
      if (a.g === "amp" || i === named.OXT) return ramp(t, K.ampOff[1], K.ampOff[1] + 3);
      if (a.g === "pp1" || a.g === "pp2") return ramp(t, K.ppSplit[1] + 3, K.ppSplit[1] + 6);
      if (a.g === "met" || a.g === "a76") return ramp(t, K.release[1], K.release[1] + 3);
      return 0;
    };
    const show = atoms.map((a, i) => (a.g === "a76" ? ramp(t, K.trnaIn[0] - 3, K.trnaIn[0] - 1.5) : 1) * (1 - gone(i)));
    const owner = (i: number) => {
      const a = atoms[i];
      if (i === named.OXT && t >= K.transfer[0] + 1) return pickOf("amp", t);
      return pickOf(a.g, t);
    };
    atoms.forEach((a, i) => {
      if (show[i] <= 0.01) return;
      pens[owner(i)].balls.ball(pos[i], ATOM_RADIUS[a.el] * show[i], a.color);
    });
    for (const [x, y] of bonds) {
      // the bridge between the first two phosphates breaks at activation; the amino acid's C–OXT bond at the transfer
      if ((atoms[x].g === "amp" && atoms[y].g === "pp1") || (atoms[y].g === "amp" && atoms[x].g === "pp1")) continue;
      const isCOXT = (x === named.C && y === named.OXT) || (y === named.C && x === named.OXT);
      if (isCOXT && t >= K.transfer[0] + 1) continue;
      const k = Math.min(show[x], show[y]);
      if (k <= 0.01) continue;
      pens[owner(x)].sticks.stick(pos[x], pos[y], 0.12 * k, atoms[x].color);
    }
    // the bond of the amino acid: to the first phosphate (activation), then to the tRNA's end (the transfer)
    const toAmp = r(t, K.bondAmp) * (1 - ramp(t, K.transfer[0], K.transfer[0] + 1));
    if (toAmp > 0.02) pens.aabond.sticks.stick(pos[named.OXT], M.a.copy(pos[named.OXT]).lerp(pos[named.PA], toAmp), 0.17, "#ffd60a");
    const pa = PA_LINK(t);
    if (pa > 0.02) pens.atp.sticks.stick(pos[named.PA], pos[named.O3A], 0.12, "#ff453a");
    const toTrna = ramp(t, K.transfer[0] + 1, K.transfer[1]) * (1 - ramp(t, K.release[1], K.release[1] + 3));
    if (toTrna > 0.02) pens.aabond.sticks.stick(pos[named.C], M.a.copy(pos[named.C]).lerp(pos[named.O3T], toTrna), 0.17, "#ffd60a");
    // the groups' names
    const metShow = show[named.CA];
    if (metShow > 0.3) {
      texts.put("NH₂", M.b.copy(pos[named.N]).add(V(-1.1, 0.4, 0)), 0.9, "#ffffff", 1);
      if (t < K.transfer[0]) texts.put("COOH", M.b.copy(pos[named.O]).add(V(0, 1, 0)), 0.9, "#ffffff", 1);
      texts.put("R", M.b.copy(pos[named.SD]).add(V(-1.2, 0, 0)), 1.0, "#ffffff", 1);
    }
    for (const p of Object.values(pens)) {
      p.balls.done();
      p.sticks.done();
    }
    texts.done();
  });
  return null;
}

/** the α–β phosphate bridge: whole until activation breaks it */
const PA_LINK = (t: number) => (t < K.bondAmp[0] + 1.5 ? 1 : 0);
