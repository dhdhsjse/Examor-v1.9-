// Electricity Lab, study of parts: the capacitor's models and values (no drawing here). The plane capacitor is the school
// model whose plates and insulator can be changed (C = ε0·εr·S/d); the others are real parts chosen from their usual values.

export type CapModel = "plane" | "ceramic" | "electrolytic" | "film";
export const CAP_MODELS: CapModel[] = ["plane", "ceramic", "electrolytic", "film"];

export type Dielectric = "air" | "paper" | "plastic" | "glass";
/** relative permittivity εr of each insulator the plane capacitor can hold */
export const EPS_R: Record<Dielectric, number> = { air: 1, paper: 3.5, plastic: 2.3, glass: 6 };
export const DIELECTRICS: Dielectric[] = ["air", "paper", "plastic", "glass"];
export const EPS0 = 8.85e-12;

/** the plane capacitor's plates: area S (cm²) and gap d (mm) */
export const PLANE_S = { min: 100, max: 400, step: 25 };
export const PLANE_D = { min: 1, max: 10, step: 0.5 };

export const CERAMIC_C = [10e-12, 100e-12, 1e-9, 10e-9, 100e-9];
export const CERAMIC_U = [50, 100, 500];
export const ELECTROLYTIC_C = [1e-6, 10e-6, 100e-6, 470e-6, 1000e-6, 4700e-6];
export const ELECTROLYTIC_U = [6.3, 16, 25, 63];
export const FILM_C = [1e-9, 10e-9, 100e-9, 470e-9, 1e-6];
export const FILM_U = [63, 100, 250, 400];

export interface CapState {
  model: CapModel;
  /** plane model */
  s: number;
  d: number;
  dielectric: Dielectric;
  /** chosen value (F) and rated voltage (V) of each real model */
  c: Record<Exclude<CapModel, "plane">, number>;
  u: Record<Exclude<CapModel, "plane">, number>;
}

export const capDefaults = (): CapState => ({
  model: "plane",
  s: 225,
  d: 2,
  dielectric: "air",
  c: { ceramic: 100e-9, electrolytic: 1000e-6, film: 100e-9 },
  u: { ceramic: 50, electrolytic: 16, film: 63 },
});

/** C of the plane capacitor (F): S in cm², d in mm */
export const planeC = (s: number, d: number, eps: Dielectric) => (EPS0 * EPS_R[eps] * s * 1e-4) / (d * 1e-3);

export const capOf = (st: CapState) => (st.model === "plane" ? planeC(st.s, st.d, st.dielectric) : st.c[st.model]);
export const ratedOf = (st: CapState) => (st.model === "plane" ? null : st.u[st.model]);

export const cOptions = (m: Exclude<CapModel, "plane">) => (m === "ceramic" ? CERAMIC_C : m === "electrolytic" ? ELECTROLYTIC_C : FILM_C);
export const uOptions = (m: Exclude<CapModel, "plane">) => (m === "ceramic" ? CERAMIC_U : m === "electrolytic" ? ELECTROLYTIC_U : FILM_U);

/** a capacitance with the unit that keeps it between 1 and 1000 (pF, nF, µF, mF) */
export function fmtC(c: number): string {
  const units: [number, string][] = [
    [1e-3, "mF"],
    [1e-6, "µF"],
    [1e-9, "nF"],
    [1e-12, "pF"],
  ];
  for (const [k, u] of units) if (c >= k * 0.9995) return `${+(c / k).toPrecision(3)} ${u}`;
  return `${+(c / 1e-12).toPrecision(3)} pF`;
}

/** the three-figure code printed on ceramic capacitors: two figures then the number of zeros, in pF (104 = 100 nF) */
export function ceramicCode(c: number): string {
  const pf = Math.round(c / 1e-12);
  if (pf < 100) return String(pf);
  const zeros = Math.floor(Math.log10(pf)) - 1;
  return `${Math.round(pf / 10 ** zeros)}${zeros}`;
}

/** the value printed on a film capacitor ("100n", "1µ") */
export function filmCode(c: number): string {
  return c >= 1e-6 ? `${+(c / 1e-6).toPrecision(2)}µ` : `${+(c / 1e-9).toPrecision(3)}n`;
}

/** the electrolytic capacitor's size grows with what it stores (C·U): radius and height, in the scene's units */
export function electrolyticSize(c: number, u: number) {
  const k = Math.log10((c * u) / 1e-3); // 1000 µF·V → 0
  return { r: Math.min(2.6, Math.max(1.1, 1.55 + k * 0.32)), h: Math.min(7.5, Math.max(3.4, 4.8 + k * 0.6)) };
}
