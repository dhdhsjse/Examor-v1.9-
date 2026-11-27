// Electricity Lab, study of parts: the coil's models and values (no drawing here). The solenoid is the long coil whose
// turns, length, radius and core can be changed (L = μ0·μr·N²·S/ℓ); the lab coil and the ferrite inductor are real parts
// chosen from their usual values.

export type CoilModel = "solenoid" | "lab" | "ferrite";
export const COIL_MODELS: CoilModel[] = ["solenoid", "lab", "ferrite"];

export type Core = "air" | "iron";
/** relative permeability of the core (an iron rod in an open coil: about a hundred) */
export const MU_R: Record<Core, number> = { air: 1, iron: 100 };
export const MU0 = 4e-7 * Math.PI;

export const SOL_N = { min: 50, max: 1000, step: 50 };
/** length ℓ and radius in cm */
export const SOL_LEN = { min: 10, max: 40, step: 1 };
export const SOL_RAD = { min: 1, max: 4, step: 0.5 };
/** enamelled copper wire 0.5 mm across: Ω per metre */
export const WIRE_OHM_PER_M = 1.7e-8 / (Math.PI * 0.25e-3 * 0.25e-3);

export const LAB_L = [0.1, 0.5, 1];
export const LAB_R = [2, 10, 20];
/** taking the iron core out divides the lab coil's L by about this */
export const LAB_CORE_GAIN = 25;
export const FERRITE_L = [10e-6, 100e-6, 1e-3, 10e-3];
const FERRITE_R: Record<string, number> = { "0.00001": 0.05, "0.0001": 0.4, "0.001": 3, "0.01": 25 };

export interface CoilState {
  model: CoilModel;
  /** solenoid */
  n: number;
  len: number;
  rad: number;
  core: Core;
  /** lab coil: L with its core in, its winding's resistance, and the core in or out */
  labL: number;
  labR: number;
  labCore: boolean;
  /** ferrite inductor */
  ferL: number;
}

export const coilDefaults = (): CoilState => ({
  model: "solenoid",
  n: 500,
  len: 20,
  rad: 2,
  core: "air",
  labL: 1,
  labR: 10,
  labCore: true,
  ferL: 1e-3,
});

/** the solenoid's L (H): ℓ and radius in cm */
export const solenoidL = (n: number, len: number, rad: number, core: Core) => (MU0 * MU_R[core] * n * n * Math.PI * (rad / 100) ** 2) / (len / 100);
/** the solenoid's wire resistance (Ω): N turns of 2πr */
export const solenoidR = (n: number, rad: number) => n * 2 * Math.PI * (rad / 100) * WIRE_OHM_PER_M;

export function inductanceOf(st: CoilState): number {
  if (st.model === "solenoid") return solenoidL(st.n, st.len, st.rad, st.core);
  if (st.model === "lab") return st.labCore ? st.labL : st.labL / LAB_CORE_GAIN;
  return st.ferL;
}

/** the winding's own resistance r (Ω) */
export function wireROf(st: CoilState): number {
  if (st.model === "solenoid") return solenoidR(st.n, st.rad);
  if (st.model === "lab") return st.labR;
  return FERRITE_R[String(st.ferL)] ?? 1;
}

/** an inductance with the unit that keeps it between 1 and 1000 (µH, mH, H) */
export function fmtL(l: number): string {
  if (l >= 0.9995) return `${+l.toPrecision(3)} H`;
  if (l >= 0.9995e-3) return `${+(l * 1e3).toPrecision(3)} mH`;
  return `${+(l * 1e6).toPrecision(3)} µH`;
}

/** the code printed on small inductors: two figures then the number of zeros, in µH (102 = 1000 µH) */
export function inductorCode(l: number): string {
  const uh = Math.round(l / 1e-6);
  const zeros = Math.max(0, Math.floor(Math.log10(uh)) - 1);
  return `${Math.round(uh / 10 ** zeros)}${zeros}`;
}
