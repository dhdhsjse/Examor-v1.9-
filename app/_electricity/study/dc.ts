// Electricity Lab, study of parts: the resistor, the lamp and the diode (no drawing here) — their models and values, and
// what each does on a generator: the current through it, its characteristic I(U), how hot it gets or how bright it shines.
// They answer at once (no time constant), so each is solved for the generator's voltage as it is.

import { LAMP_BLOW, LAMP_RATINGS, LED_COLORS, RESISTOR_VALUES } from "../catalog/parts";

// ---- the resistor ----------------------------------------------------------------------------------------------------
export type ResModel = "carbon" | "metal" | "wirewound";
export const RES_MODELS: ResModel[] = ["carbon", "metal", "wirewound"];
export const RES_VALUES = RESISTOR_VALUES;
/** power each model can take without overheating (W) */
export const RES_POWER: Record<ResModel, number> = { carbon: 0.25, metal: 0.6, wirewound: 5 };
export const RES_E = { min: 0, max: 12, step: 0.5 };

export interface ResState {
  model: ResModel;
  ohms: number;
  /** the generator's voltage across it */
  e: number;
}
export const resDefaults = (): ResState => ({ model: "carbon", ohms: 220, e: 6 });

/** the colours of the code, for the figures 0…9, then gold (×0.1 / ±5 %) and silver (×0.01 / ±10 %) */
export const BAND_COLORS = ["#1b1b1b", "#7a4a24", "#d23b3b", "#f08a24", "#f2d22e", "#2f9e44", "#2f6fdf", "#8a4fd8", "#8b8f96", "#f4f4f4"];
export const GOLD = "#c9a227";
export const BAND_NAMES = ["black", "brown", "red", "orange", "yellow", "green", "blue", "violet", "grey", "white"] as const;
export type BandName = (typeof BAND_NAMES)[number] | "gold";

export interface Band {
  color: string;
  name: BandName;
  /** what it says: a figure, a multiplier or a tolerance */
  says: string;
}

/** the colour bands of a value: 4 bands (2 figures, multiplier, ±5 % gold) or 5 bands (3 figures, multiplier, ±1 % brown) */
export function resistorBands(ohms: number, figures: 2 | 3): Band[] {
  const exp = Math.floor(Math.log10(ohms)) - (figures - 1);
  const digits = String(Math.round(ohms / 10 ** exp))
    .padStart(figures, "0")
    .split("")
    .map(Number);
  const band = (n: number, says: string): Band => ({ color: BAND_COLORS[n], name: BAND_NAMES[n], says });
  const mult: Band = exp >= 0 ? band(exp, `×10${sup(exp)}`) : { color: GOLD, name: "gold", says: "×0.1" };
  const tol: Band = figures === 2 ? { color: GOLD, name: "gold", says: "±5 %" } : band(1, "±1 %");
  return [...digits.map((d) => band(d, String(d))), mult, tol];
}

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number) =>
  String(n)
    .split("")
    .map((c) => SUP[Number(c)])
    .join("");

export function fmtOhm(r: number): string {
  if (r >= 1e6) return `${+(r / 1e6).toPrecision(3)} MΩ`;
  if (r >= 1e3) return `${+(r / 1e3).toPrecision(3)} kΩ`;
  return `${+r.toPrecision(3)} Ω`;
}

export function solveResistor(st: ResState) {
  const i = st.e / st.ohms;
  const p = st.e * i;
  return { u: st.e, i, p, heat: p / RES_POWER[st.model] };
}

// ---- the lamp --------------------------------------------------------------------------------------------------------
export type LampModel = "bulb" | "halogen";
export const LAMP_MODELS: LampModel[] = ["bulb", "halogen"];
export const LAMP_KEYS = Object.keys(LAMP_RATINGS);
export const LAMP_E = { min: 0, max: 15, step: 0.25 };
const T0 = 293;
/** the filament's temperature at its rated voltage (K) */
export const T_RATED = 2700;
/** tungsten's resistance grows about as T^1.2 */
const R_EXP = 1.2;
/** it burns out above LAMP_BLOW × its rated power, like on the bench (P grows about as T⁴) */
export const T_BURN = T_RATED * LAMP_BLOW ** 0.25;

export interface LampState {
  model: LampModel;
  rating: string;
  e: number;
  burnt: boolean;
}
export const lampDefaults = (): LampState => ({ model: "bulb", rating: "6V", e: 6, burnt: false });

/** the filament at a voltage: its temperature, resistance, current and power. Electric power in = power radiated out:
 * U²/R(T) = k·(T⁴ − T0⁴), with R(T) = R0·(T/T0)^1.2 and k so that the rated voltage gives 2700 K. */
export function solveLamp(rating: string, u: number) {
  const r = LAMP_RATINGS[rating] ?? LAMP_RATINGS["6V"];
  const rHot = r.u / r.i;
  const r0 = rHot / (T_RATED / T0) ** R_EXP;
  const k = (r.u * r.i) / (T_RATED ** 4 - T0 ** 4);
  const rOf = (t: number) => r0 * (t / T0) ** R_EXP;
  let lo = T0;
  let hi = 8000;
  for (let n = 0; n < 60; n++) {
    const t = (lo + hi) / 2;
    if ((u * u) / rOf(t) > k * (t ** 4 - T0 ** 4)) lo = t;
    else hi = t;
  }
  const t = (lo + hi) / 2;
  const res = rOf(t);
  const i = u / res;
  return { t, r: res, i, p: u * i, r0, rated: r, burns: t > T_BURN };
}

/** the colour a body glows at temperature T (an approximation of the black body), and how much visible light it gives */
export function glowOf(t: number): { color: string; light: number } {
  const k = t / 100;
  const red = k <= 66 ? 255 : 329.7 * (k - 60) ** -0.1332;
  const green = k <= 66 ? 99.47 * Math.log(Math.max(k, 1)) - 161.1 : 288.1 * (k - 60) ** -0.0755;
  const blue = k >= 66 ? 255 : k <= 19 ? 0 : 138.5 * Math.log(k - 10) - 305;
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v)));
  const color = `rgb(${c(red)}, ${c(green)}, ${c(blue)})`;
  // nothing shows below about 800 K; the light then grows very fast with the temperature
  const light = t < 800 ? 0 : Math.min(1.4, ((t - 800) / (T_RATED - 800)) ** 3);
  return { color, light };
}

// ---- the diode and the LED -------------------------------------------------------------------------------------------
export type DiodeModel = "junction" | "diode" | "led";
export const DIODE_MODELS: DiodeModel[] = ["junction", "diode", "led"];
export type DiodeKind = "silicon" | "schottky";
export const LED_KEYS = Object.keys(LED_COLORS);
export const DIODE_E = { min: -6, max: 12, step: 0.25 };
export const DIODE_R = [47, 100, 220, 470, 1000];
/** the built-in voltage of a silicon junction (V) */
export const V_BUILT_IN = 0.7;
/** above this current the part is destroyed (A) */
export const I_MAX: Record<DiodeModel, number> = { junction: 1, diode: 1, led: 0.05 };
/** a usual working current, for the speed of the electrons (A) */
export const I_WORK: Record<DiodeModel, number> = { junction: 0.02, diode: 0.02, led: 0.02 };

export interface DiodeState {
  model: DiodeModel;
  kind: DiodeKind;
  color: string;
  e: number;
  r: number;
  burnt: boolean;
}
export const diodeDefaults = (): DiodeState => ({ model: "junction", kind: "silicon", color: "red", e: 3, r: 220, burnt: false });

/** threshold (V at 10 mA… 20 mA) and steepness (n·Vt, V) of the part */
function diodeLaw(st: DiodeState): { vf: number; at: number; nvt: number } {
  if (st.model === "led") return { vf: (LED_COLORS[st.color] ?? LED_COLORS.red).vf, at: 0.02, nvt: 0.05 };
  return st.kind === "schottky" ? { vf: 0.3, at: 0.01, nvt: 0.03 } : { vf: 0.65, at: 0.01, nvt: 0.035 };
}

/** the current through the diode at a voltage across it (Shockley: I = Is·(e^(U/nVt) − 1)) */
export function diodeCurrent(st: DiodeState, u: number): number {
  const { vf, at, nvt } = diodeLaw(st);
  const is = at / Math.exp(vf / nvt);
  return is * (Math.exp(Math.min(u, vf + 1) / nvt) - 1);
}

/** the circuit E – R – diode: the voltage across the diode, the current, and whether it conducts */
export function solveDiode(st: DiodeState) {
  if (st.burnt) return { u: st.e, i: 0, p: 0, on: false, burns: false, vf: diodeLaw(st).vf };
  // (E − U)/R − I(U) goes down as U goes up: halve the interval between 0 and E
  let lo = Math.min(0, st.e);
  let hi = Math.max(0, st.e);
  for (let n = 0; n < 80; n++) {
    const u = (lo + hi) / 2;
    if ((st.e - u) / st.r > diodeCurrent(st, u)) lo = u;
    else hi = u;
  }
  const u = (lo + hi) / 2;
  const i = (st.e - u) / st.r;
  return { u, i, p: u * i, on: i > 1e-4, burns: i > I_MAX[st.model], vf: diodeLaw(st).vf };
}

/** how wide the depletion zone is, as a share of its width with no voltage: narrower forward, wider in reverse */
export const depletion = (u: number) => Math.sqrt(Math.max(0.04, (V_BUILT_IN - u) / V_BUILT_IN));

// ---- how far the electrons have gone, for the 3D view -----------------------------------------------------------------
export function createFlow() {
  let drift = 0;
  return {
    drift: () => drift,
    /** moves them on for `dt` seconds at `share` of a usual current (negative: the other way) */
    advance(dt: number, share: number) {
      drift += Math.max(-1.5, Math.min(1.5, share)) * Math.min(dt, 0.1) * 1.4;
    },
  };
}
export const dcFlow = createFlow();
