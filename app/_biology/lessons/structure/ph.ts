// Amino acids are amphoteric (pure, tested): each ionisable group takes or gives up an H⁺ by the pH of the medium.
// The pHi (isoelectric pH) is worked out from the real pKa of the groups; the form shown follows the course: below the
// pHi a cation, at the pHi (± 0.2) a dipolar ion, above it an anion (the two groups next to the pHi change at the pHi;
// the others at their own pKa, so lysine is +2 in a very acid medium and glutamic acid −2 in a very basic one).
// Plus the shared state of the lesson's pH window and electrophoresis bench (a pH set by hand, the lanes).

import { useSyncExternalStore } from "react";
import { clock } from "../../core/clock";
import type { Tx } from "../../core/lesson";
import { autoPh, type RunKey, runKeyAt } from "./timing";

export type AaKey = "Gly" | "Ala" | "Val" | "Ser" | "Glu" | "Asp" | "Lys" | "Arg" | "His";
export type Kind = "neutral" | "acidic" | "basic";
type GroupId = "acooh" | "anh2" | "side";
interface Group {
  id: GroupId;
  /** acid: –COOH ⇄ –COO⁻ (charge 0 or −1); base: –NH₃⁺ ⇄ –NH₂ (charge +1 or 0) */
  acid: boolean;
  pka: number;
}
export interface AaPh {
  name: Tx;
  kind: Kind;
  /** g/mol (the smaller, the faster it moves for the same charge) */
  mass: number;
  groups: Group[];
}

const g = (acooh: number, anh2: number, side?: { acid: boolean; pka: number }): Group[] => [
  { id: "acooh", acid: true, pka: acooh },
  { id: "anh2", acid: false, pka: anh2 },
  ...(side ? [{ id: "side" as const, ...side }] : []),
];

/** classic pKa values (biochemistry tables) */
export const AA_PH: Record<AaKey, AaPh> = {
  Gly: { name: { en: "Glycine", fr: "Glycine", ar: "الغليسين" }, kind: "neutral", mass: 75, groups: g(2.34, 9.6) },
  Ala: { name: { en: "Alanine", fr: "Alanine", ar: "الألانين" }, kind: "neutral", mass: 89, groups: g(2.34, 9.69) },
  Val: { name: { en: "Valine", fr: "Valine", ar: "الفالين" }, kind: "neutral", mass: 117, groups: g(2.32, 9.62) },
  Ser: { name: { en: "Serine", fr: "Sérine", ar: "السيرين" }, kind: "neutral", mass: 105, groups: g(2.21, 9.15) },
  Glu: { name: { en: "Glutamic acid", fr: "Acide glutamique", ar: "حمض الغلوتاميك" }, kind: "acidic", mass: 147, groups: g(2.19, 9.67, { acid: true, pka: 4.25 }) },
  Asp: { name: { en: "Aspartic acid", fr: "Acide aspartique", ar: "حمض الأسبارتيك" }, kind: "acidic", mass: 133, groups: g(1.88, 9.6, { acid: true, pka: 3.65 }) },
  Lys: { name: { en: "Lysine", fr: "Lysine", ar: "الليزين" }, kind: "basic", mass: 146, groups: g(2.18, 8.95, { acid: false, pka: 10.53 }) },
  Arg: { name: { en: "Arginine", fr: "Arginine", ar: "الأرجينين" }, kind: "basic", mass: 174, groups: g(2.17, 9.04, { acid: false, pka: 12.48 }) },
  His: { name: { en: "Histidine", fr: "Histidine", ar: "الهيستيدين" }, kind: "basic", mass: 155, groups: g(1.82, 9.17, { acid: false, pka: 6.0 }) },
};
export const AA_KEYS = Object.keys(AA_PH) as AaKey[];

/** the groups in the order they give up their H⁺ as the pH rises */
const byPka = (aa: AaKey) => [...AA_PH[aa].groups].sort((a, b) => a.pka - b.pka);
/** how many groups carry a + charge when every group holds its H⁺ (the bases) */
const plusAtLow = (aa: AaKey) => AA_PH[aa].groups.filter((x) => !x.acid).length;

/** the isoelectric pH: the middle of the two pKa around the form without charge */
export function pHi(aa: AaKey): number {
  const ks = byPka(aa).map((x) => x.pka);
  const k = plusAtLow(aa);
  return Math.round(((ks[k - 1] + ks[k]) / 2) * 100 + 1e-6) / 100;
}

/** the pH halfway zone where the dipolar ion is shown */
export const PHI_ZONE = 0.2;

/** which groups hold their H⁺ at this pH (course model: the two groups around the pHi change at pHi ∓ 0.2) */
export function protonated(aa: AaKey, ph: number): Record<GroupId, boolean> {
  const gs = byPka(aa);
  const k = plusAtLow(aa);
  const phi = pHi(aa);
  const out = { acooh: true, anh2: true, side: true } as Record<GroupId, boolean>;
  gs.forEach((x, i) => {
    const at = i === k - 1 ? phi - PHI_ZONE : i === k ? phi + PHI_ZONE : x.pka;
    out[x.id] = ph < at;
  });
  return out;
}

/** the overall charge at this pH */
export function chargeAt(aa: AaKey, ph: number): number {
  const p = protonated(aa, ph);
  return AA_PH[aa].groups.reduce((q, x) => q + (x.acid ? (p[x.id] ? 0 : -1) : p[x.id] ? 1 : 0), 0);
}

export type Form = "cation" | "dipolar" | "anion";
export function formAt(aa: AaKey, ph: number): Form {
  const q = chargeAt(aa, ph);
  return q > 0 ? "cation" : q < 0 ? "anion" : "dipolar";
}

/** how far it moves in the field for the same time: its charge, smaller ones faster (+: toward the cathode, −) */
export function mobility(aa: AaKey, ph: number): number {
  return chargeAt(aa, ph) * Math.sqrt(75 / AA_PH[aa].mass);
}

export const FORM_TX: Record<Form, Tx> = {
  cation: { en: "Cation", fr: "Cation", ar: "شاردة موجبة" },
  dipolar: { en: "Dipolar ion", fr: "Ion dipolaire", ar: "شاردة ثنائية القطب" },
  anion: { en: "Anion", fr: "Anion", ar: "شاردة سالبة" },
};

// ── hemoglobins on the bench (sickle cell) ──

export type HbKey = "HbA" | "HbS";
/** hemoglobin A and S: HbS has a valine for a glutamic acid on each β chain, two negative charges fewer per molecule,
 *  so a higher pHi: at pH 8.6 both are anions, HbS moves less far toward the anode */
export const HB: Record<HbKey, { name: Tx; pHi: number }> = {
  HbA: { name: { en: "Hemoglobin A", fr: "Hémoglobine A", ar: "الهيموغلوبين A" }, pHi: 6.95 },
  HbS: { name: { en: "Hemoglobin S", fr: "Hémoglobine S", ar: "الهيموغلوبين S" }, pHi: 7.2 },
};
export const isHb = (k: SpotKey): k is HbKey => k === "HbA" || k === "HbS";

/** what makes a spot on the gel */
export type SpotKey = AaKey | HbKey;
/** a well's sample: an amino acid, the mixture, a person's hemoglobin (healthy, sick, carrier), or nothing */
export type Sample = AaKey | "mix" | "HbA" | "HbS" | "HbAS" | "none";

/** how far it moves in the field (+: toward the cathode) */
export function mobilityOf(k: SpotKey, ph: number): number {
  if (!isHb(k)) return mobility(k, ph);
  return Math.max(-1.3, Math.min(1.3, -(ph - HB[k].pHi) * 0.55));
}
/** the sign of the charge (amino acids: the charge itself) */
export function chargeOf(k: SpotKey, ph: number): number {
  if (!isHb(k)) return chargeAt(k, ph);
  const d = ph - HB[k].pHi;
  return Math.abs(d) < 0.1 ? 0 : d > 0 ? -1 : 1;
}
export const pHiOf = (k: SpotKey) => (isHb(k) ? HB[k].pHi : pHi(k));

// ── the pH window and the bench ──

/** the amino acids drawn in 3D (the pH window picks one of them) */
export const SHOWN: AaKey[] = ["Gly", "Ala", "Val", "Ser", "Glu", "Lys"];
/** the mixture: one acidic, one neutral, one basic */
export const MIX: AaKey[] = ["Glu", "Gly", "Lys"];
export function samplesOf(s: Sample): SpotKey[] {
  if (s === "none") return [];
  if (s === "mix") return MIX;
  if (s === "HbAS") return ["HbA", "HbS"];
  return [s];
}
/** the samples each run offers */
export const SAMPLES: Record<RunKey, Sample[]> = {
  aa: [...AA_KEYS, "mix", "none"],
  hb: ["HbA", "HbS", "HbAS", "none"],
};

interface PhState {
  /** a pH set by hand for each run (null: the lesson's) */
  manual: Record<RunKey, number | null>;
  aa: AaKey;
  lanes: Record<RunKey, Sample[]>;
}
let state: PhState = {
  manual: { aa: null, hb: null },
  aa: "Gly",
  lanes: { aa: ["Glu", "Gly", "Lys", "mix"], hb: ["HbA", "HbS", "HbAS", "none"] },
};
const subs = new Set<() => void>();
export const phStore = {
  get: () => state,
  subscribe(f: () => void) {
    subs.add(f);
    return () => void subs.delete(f);
  },
  set(patch: Partial<PhState>) {
    state = { ...state, ...patch };
    subs.forEach((f) => f());
  },
  /** the pH by hand for the run of time t (null: back to the lesson's) */
  setPh(t: number, ph: number | null) {
    this.set({ manual: { ...state.manual, [runKeyAt(t)]: ph } });
  },
  setLane(t: number, i: number, s: Sample) {
    const k = runKeyAt(t);
    const next = [...state.lanes[k]];
    next[i] = s;
    this.set({ lanes: { ...state.lanes, [k]: next } });
  },
};

/** the medium's pH now (by hand, or the lesson's) */
export function phAt(t: number): number {
  return state.manual[runKeyAt(t)] ?? autoPh(t, pHi(state.aa));
}
/** the wells' samples at time t */
export const lanesAt = (t: number) => state.lanes[runKeyAt(t)];

export const usePhState = () => useSyncExternalStore(phStore.subscribe, phStore.get, phStore.get);

/** clock and pH window together */
function subscribeBoth(f: () => void) {
  const a = clock.subscribe(f);
  const b = phStore.subscribe(f);
  return () => {
    a();
    b();
  };
}
const phSnap = () => Math.round(phAt(clock.get().t) * 10) / 10;

/** the pH now, to a tenth (re-renders only when that changes) */
export const usePhNow = () => useSyncExternalStore(subscribeBoth, phSnap, () => 7);

const runSnap = () => runKeyAt(clock.get().t);
/** the bench's run now (amino acids or hemoglobins) */
export const useRunKey = () => useSyncExternalStore(clock.subscribe, runSnap, (): RunKey => "aa");
