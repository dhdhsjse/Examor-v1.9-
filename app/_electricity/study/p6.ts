// Electricity Lab, study of parts: the fuse, the circuit breaker and the switches (no drawing here). A fuse's wire heats
// with the current (I²·R) and cools into the air: it melts when its temperature reaches the melting point. A breaker's
// bimetal strip heats the same way and trips it after a while (thermal), its coil trips it at once for a large current
// (magnetic); a residual-current device trips when the current going out and the current coming back differ by 30 mA.

// ---- heating: a first-order model, steady temperature T∞ = T0 + a·I², reached with time constant τ -----------------
const T0 = 20;

/** the temperature reached for a current, if it never melted: chosen so that `limit` × the rating just reaches `tMax` */
export const steadyTemp = (i: number, rating: number, limit: number, tMax: number) => T0 + (tMax - T0) * (i / (limit * rating)) ** 2;

/** how long a current takes to bring the temperature from T0 to tMax (Infinity if it never does) */
export function timeTo(i: number, rating: number, limit: number, tMax: number, tau: number): number {
  const tInf = steadyTemp(i, rating, limit, tMax);
  if (tInf <= tMax) return Infinity;
  return -tau * Math.log(1 - (tMax - T0) / (tInf - T0));
}

// ---- the fuse ----------------------------------------------------------------------------------------------------------
export type FuseModel = "glass" | "ceramic" | "blade";
export const FUSE_MODELS: FuseModel[] = ["glass", "ceramic", "blade"];
export const FUSE_RATINGS: Record<FuseModel, number[]> = { glass: [0.5, 1, 2, 5], ceramic: [2, 5, 10, 16], blade: [5, 10, 15, 20] };
/** it never melts below `limit` × its rating; τ: how fast it heats (s); the wire's melting point (°C) */
export const FUSE = { limit: 1.5, melt: 1000, tau: { glass: 0.5, ceramic: 2.5, blade: 1 } as Record<FuseModel, number> };
/** the colour of a car fuse's plastic, by rating */
export const BLADE_COLORS: Record<number, string> = { 5: "#d9b98a", 10: "#e5484d", 15: "#4d8dff", 20: "#ffd23d" };

export interface FuseState {
  model: FuseModel;
  rating: number;
  /** the current sent through it, as a multiple of its rating */
  k: number;
  on: boolean;
}
export const fuseDefaults = (): FuseState => ({ model: "glass", rating: 1, k: 0.8, on: false });

// ---- the circuit breaker -----------------------------------------------------------------------------------------------
export type BreakerModel = "mcb" | "rcd";
export const BREAKER_MODELS: BreakerModel[] = ["mcb", "rcd"];
export const MCB_RATINGS = [6, 10, 16, 20, 32];
/** thermal: it trips at 1.45 × its rating after a while (the bimetal bends enough at `bend` °C); magnetic (curve C):
 * at once from 8 × its rating */
export const MCB = { limit: 1.45, bend: 120, tau: 8, magnetic: 8 };
export const RCD = { idn: 0.03, load: 5 };

export interface BreakerState {
  model: BreakerModel;
  rating: number;
  /** MCB: current as a multiple of the rating; RCD: the leak to earth (A) */
  k: number;
  leak: number;
  on: boolean;
  /** time runs ×1 or ×10 (thermal trips take a while) */
  fast: boolean;
}
export const breakerDefaults = (): BreakerState => ({ model: "mcb", rating: 16, k: 1, leak: 0, on: true, fast: false });

// ---- the state of a fuse or a breaker as time goes: temperature, blown or tripped, the animation's timers ----------
export interface ProtSnap {
  key: string;
  t: number;
  /** the wire's or the bimetal's temperature (°C) */
  temp: number;
  /** blown (fuse) or tripped (breaker), and why */
  open: boolean;
  why: "" | "melt" | "thermal" | "magnetic" | "leak" | "test";
  /** when it opened (s), and time left for the flash (s on screen) */
  at: number;
  flash: number;
  /** current flowing now (A), and how far the electrons have gone */
  i: number;
  drift: number;
  hist: { t: number; temp: number }[];
}

const fresh = (key: string): ProtSnap => ({ key, t: 0, temp: T0, open: false, why: "", at: 0, flash: 0, i: 0, drift: 0, hist: [{ t: 0, temp: T0 }] });

export function createProt() {
  let snap = fresh("");
  let lastEmit = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((f) => f());
  return {
    get: () => snap,
    subscribe(f: () => void) {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
    /** a new fuse (cold), or the breaker switched back on (its bimetal still as warm as it was) */
    reset(keepTemp = false) {
      snap = { ...fresh(snap.key), temp: keepTemp ? snap.temp : T0 };
      emit();
    },
    /** opens it at once (the RCD's test button) */
    trip(why: ProtSnap["why"]) {
      snap = { ...snap, open: true, why, at: snap.t, flash: 0.6, i: 0 };
      emit();
    },
    advance(dtScreen: number, part: "fuse" | "breaker", fuse: FuseState, br: BreakerState, now: number) {
      const key = part === "fuse" ? `fuse:${fuse.model}:${fuse.rating}` : `br:${br.model}:${br.rating}`;
      if (key !== snap.key) snap = fresh(key);
      const wasOpen = snap.open;
      const dts = Math.min(dtScreen, 0.1);
      const dt = dts * (part === "breaker" && br.fast ? 10 : 1);
      let { temp, open, why, at, flash, hist } = snap;
      const t = snap.t + dt;
      flash = Math.max(0, flash - dts);
      let i = 0;
      if (part === "fuse") {
        i = !open && fuse.on ? fuse.k * fuse.rating : 0;
        const tInf = steadyTemp(i, fuse.rating, FUSE.limit, FUSE.melt);
        temp += (tInf - temp) * (1 - Math.exp(-dt / FUSE.tau[fuse.model]));
        if (!open && temp >= FUSE.melt) {
          open = true;
          why = "melt";
          at = t;
          flash = 0.7;
          i = 0;
        }
      } else if (br.model === "mcb") {
        i = !open && br.on ? br.k * br.rating : 0;
        if (!open && br.on && br.k >= MCB.magnetic) {
          open = true;
          why = "magnetic";
          at = t;
          flash = 0.7;
          i = 0;
        }
        const tInf = steadyTemp(i, br.rating, MCB.limit, MCB.bend);
        temp += (tInf - temp) * (1 - Math.exp(-dt / MCB.tau));
        if (!open && temp >= MCB.bend) {
          open = true;
          why = "thermal";
          at = t;
          flash = 0.7;
          i = 0;
        }
      } else {
        i = !open && br.on ? RCD.load : 0;
        if (!open && br.on && br.leak >= RCD.idn) {
          open = true;
          why = "leak";
          at = t;
          flash = 0.7;
          i = 0;
        }
      }
      const ref = part === "fuse" ? fuse.rating : br.model === "mcb" ? br.rating : RCD.load;
      const drift = snap.drift + Math.min(3, i / ref) * dts * 1.4;
      hist = [...hist, { t, temp }];
      if (hist.length > 400) hist = hist.slice(-400);
      snap = { key, t, temp, open, why, at, flash, i, drift, hist };
      if (now - lastEmit > 50 || open !== wasOpen) {
        lastEmit = now;
        emit();
      }
    },
  };
}
export const protStore = createProt();

// ---- the switches ------------------------------------------------------------------------------------------------------
export type SwitchModel = "knife" | "push" | "twoway";
export const SWITCH_MODELS: SwitchModel[] = ["knife", "push", "twoway"];
/** the circuit: a 4.5 V battery and a 4.5 V · 0.3 A lamp */
export const SW = { e: 4.5, lamp: 15, contact: 0.01 };

export interface SwitchState {
  model: SwitchModel;
  /** knife: closed; push: pressed; two-way: this switch on position 2 */
  closed: boolean;
  /** two-way: the other switch of the staircase circuit on position 2 */
  other: boolean;
}
export const switchDefaults = (): SwitchState => ({ model: "knife", closed: false, other: false });

/** the lamp is lit when the circuit is closed: for two two-way switches, when both are on the same position */
export function solveSwitch(st: SwitchState) {
  const lit = st.model === "twoway" ? st.closed === st.other : st.closed;
  const i = lit ? SW.e / (SW.lamp + SW.contact) : 0;
  return { lit, i, u: lit ? i * SW.contact : SW.e, p: lit ? SW.e * i : 0 };
}
