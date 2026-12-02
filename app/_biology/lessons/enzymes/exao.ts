// The oxygen-probe experiment (ExAO), worked out (pure, tested). A vessel of buffer saturated with O₂ (8 mg/L), with or
// without glucose oxidase, at a pH and a temperature; glucose (or fructose) injected once or twice. The enzyme uses
// one O₂ for each glucose (glucose + O₂ → gluconic acid + H₂O₂): the probe sees the O₂ go down. Its speed rises with
// the glucose concentration up to a limit (the active sites all busy: saturation), is greatest at pH 7 and near 35 °C,
// and nil once heat has destroyed the enzyme. Fructose is not a substrate: nothing happens. Values chosen to give the
// course's curves.

export type Substrate = "glucose" | "fructose";
export interface RunConfig {
  enzyme: boolean;
  substrate: Substrate;
  /** the concentration each injection gives in the vessel (mmol/L) */
  dose: number;
  doses: 1 | 2;
  pH: number;
  /** °C */
  temp: number;
}

/** a run lasts 240 s; the injections at 30 s and 130 s */
export const RUN_LEN = 240;
export const INJECT_AT = [30, 130] as const;
export const O2_START = 8;
/** the greatest speed (mg of O₂ per litre per minute, all sites busy, at the best pH and temperature) and the
 *  concentration at which it is half that */
export const VMAX = 14;
export const KM = 0.3;
/** the doses offered (mmol/L) */
export const DOSES = [0.05, 0.1, 0.2, 0.5, 1, 2, 5];
/** one mmol of O₂ weighs 32 mg */
const MG_PER_MMOL = 32;

/** the enzyme's activity at a pH (1 at pH 7): the charges of the site's amino acids are right only near pH 7 */
export const phFactor = (pH: number) => Math.exp(-(((pH - 7) / 0.67) ** 2));
const rawTemp = (T: number) => 2 ** ((T - 35) / 10) / (1 + Math.exp((T - 39.5) / 2.5));
const TEMP_PEAK = Math.max(...Array.from({ length: 81 }, (_, i) => rawTemp(i)));
/** the activity at a temperature (1 at its best, near 35 °C): faster as it warms, until heat breaks the enzyme */
export const tempFactor = (T: number) => rawTemp(T) / TEMP_PEAK;

const cache = new Map<string, Float32Array>();
/** the O₂ in the vessel (mg/L) at each second of the run, 0 … RUN_LEN */
export function simulate(c: RunConfig): Float32Array {
  const key = JSON.stringify(c);
  const hit = cache.get(key);
  if (hit) return hit;
  const out = new Float32Array(RUN_LEN + 1);
  const f = c.enzyme ? phFactor(c.pH) * tempFactor(c.temp) : 0;
  const dt = 0.1;
  let o2 = O2_START;
  let s = 0;
  let k = 0;
  out[0] = o2;
  for (let step = 1; step <= RUN_LEN / dt; step++) {
    const t = step * dt;
    if (k < c.doses && t >= INJECT_AT[k]) {
      if (c.substrate === "glucose") s += c.dose;
      k++;
    }
    const v = (VMAX / 60) * f * (s / (KM + s)) * (o2 / (0.25 + o2));
    const used = Math.min(o2, v * dt, s * MG_PER_MMOL);
    o2 -= used;
    s -= used / MG_PER_MMOL;
    if (step % 10 === 0) out[Math.round(t)] = o2;
  }
  cache.set(key, out);
  return out;
}

/** the initial speed (mg/L per minute): the O₂ used in the 15 s after the first injection */
export function initialSpeed(c: RunConfig): number {
  const o = simulate(c);
  const t0 = INJECT_AT[0];
  return Math.round(((o[t0] - o[t0 + 15]) / 15) * 60 * 10) / 10;
}

/** the O₂ at a moment of the run (between seconds) */
export function o2At(c: RunConfig, runT: number): number {
  const o = simulate(c);
  const t = Math.max(0, Math.min(RUN_LEN, runT));
  const i = Math.floor(t);
  const j = Math.min(RUN_LEN, i + 1);
  return o[i] + (o[j] - o[i]) * (t - i);
}

/** the course's experiments */
export const STANDARD: RunConfig = { enzyme: true, substrate: "glucose", dose: 5, doses: 1, pH: 7, temp: 35 };
export const EXPERIMENTS: Record<"o2" | "again" | "fructose", RunConfig> = {
  o2: STANDARD,
  again: { ...STANDARD, dose: 0.1, doses: 2 },
  fructose: { ...STANDARD, substrate: "fructose" },
};
/** without enzyme: the control */
export const CONTROL: RunConfig = { ...STANDARD, enzyme: false };
/** experiment 3: the same, at each dose */
export const SERIES: RunConfig[] = DOSES.map((dose) => ({ ...STANDARD, dose }));
/** the pH series and the temperature series (the course's curves) */
export const PH_SERIES: RunConfig[] = [4, 5, 6, 7, 8, 9, 10].map((pH) => ({ ...STANDARD, pH }));
export const T_SERIES: RunConfig[] = [10, 20, 30, 35, 40, 50, 60].map((temp) => ({ ...STANDARD, temp }));
