// Electricity Lab, study of parts: the coil at work in a small circuit — a generator E, a resistor R and a switch K.
// K on 1: the generator drives the current through R and the coil (it rises to E/(R+r)); K on 2: the generator is
// replaced by a wire, the current falls through R; K opened: the circuit is broken while the current flows — the coil
// keeps it going for an instant across the gap of the switch: a spark, and a very high voltage across the coil.
// Each step is solved exactly (i moves towards its end value by e^(−dt/τ), τ = L/(R+r)); time runs slowed down so that
// τ always takes the same time on screen.

import { TAU_ON_SCREEN } from "./rc";

export type KRl = "rise" | "open" | "fall";
export const K_RL: KRl[] = ["rise", "open", "fall"];
export const RL_R = [1, 10, 100, 1e3, 10e3];
/** the air gap of a switch that has just opened, while the spark lasts (Ω) */
export const R_SPARK = 10e3;
/** how long the spark is shown (s on screen) */
const SPARK_SHOW = 0.6;
const HIST_MAX = 800;

export interface RlPoint {
  t: number;
  i: number;
  /** voltage across the coil */
  u: number;
}

export interface RlSnap {
  k: KRl;
  t: number;
  i: number;
  /** voltage across the coil: r·i + L·di/dt */
  u: number;
  /** |i| as a share of E/(R+r) (0…1) */
  fill: number;
  tau: number;
  e: number;
  r: number;
  /** the winding's resistance */
  rw: number;
  l: number;
  seg: { t0: number; i0: number; k: KRl };
  hist: RlPoint[];
  running: boolean;
  /** time left showing the spark (s on screen), and the voltage the coil reached */
  spark: number;
  peak: number;
}

/** one step of dt (real s) with K on 1 or 2: the new current and the voltage across the coil */
export function stepRl(i: number, k: "rise" | "fall", e: number, r: number, rw: number, l: number, dt: number): { i: number; u: number } {
  const rt = r + rw;
  const end = k === "rise" ? e / rt : 0;
  const i2 = end + (i - end) * Math.exp((-dt * rt) / l);
  // the loop: on 1, E = R·i + u_coil; on 2, 0 = R·i + u_coil
  return { i: i2, u: (k === "rise" ? e : 0) - r * i2 };
}

function fresh(e: number, r: number, rw: number, l: number, k: KRl): RlSnap {
  return {
    k,
    t: 0,
    i: 0,
    u: k === "rise" ? e : 0,
    fill: 0,
    tau: l / (r + rw),
    e,
    r,
    rw,
    l,
    seg: { t0: 0, i0: 0, k },
    hist: [{ t: 0, i: 0, u: 0 }],
    running: k !== "open",
    spark: 0,
    peak: 0,
  };
}

export function createRl() {
  let snap = fresh(6, 10, 5, 0.1, "open");
  let key = "";
  let drift = 0;
  let lastEmit = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((f) => f());

  return {
    get: () => snap,
    drift: () => drift,
    subscribe(f: () => void) {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
    reset(k: KRl = snap.k) {
      snap = fresh(snap.e, snap.r, snap.rw, snap.l, k);
      drift = 0;
      emit();
    },
    advance(screen: number, k: KRl, e: number, r: number, rw: number, l: number, model: string, now: number) {
      if (model !== key) {
        key = model;
        snap = fresh(e, r, rw, l, k);
        drift = 0;
        emit();
        return;
      }
      const dts = Math.min(screen, 0.1);
      const tau = l / (r + rw);
      let { t, i, u, seg, running, hist, spark, peak } = snap;
      if (k !== snap.k || e !== snap.e || r !== snap.r || ((l !== snap.l || rw !== snap.rw) && k !== "open")) {
        // broken while the current flows: the coil drives it through the gap of the switch for an instant
        if (k === "open" && snap.k !== "open" && Math.abs(i) > 1e-9) {
          peak = -(r + rw + R_SPARK) * i;
          spark = SPARK_SHOW;
          hist = [...hist, { t, i, u: peak }, { t, i: 0, u: 0 }];
          i = 0;
          u = 0;
        }
        seg = { t0: t, i0: i, k };
        running = k !== "open";
      }
      spark = Math.max(0, spark - dts);
      if (running && k !== "open") {
        const dt = (dts * tau) / TAU_ON_SCREEN;
        const s = stepRl(i, k, e, r, rw, l, dt);
        i = s.i;
        u = s.u;
        t += dt;
        drift += (i / Math.max(e / (r + rw), 1e-12)) * dts * 1.4;
        if (t - seg.t0 > 7 * tau) running = false;
      } else if (k === "open") u = 0;
      const changed = running || spark > 0 || spark !== snap.spark || k !== snap.k || l !== snap.l || e !== snap.e || r !== snap.r || rw !== snap.rw;
      if (!changed) return;
      if (running) {
        hist = [...hist, { t, i, u }];
        if (hist.length > HIST_MAX) hist = hist.filter((_, n) => n % 2 === 0 || n === hist.length - 1);
      }
      snap = {
        k,
        t,
        i,
        u,
        fill: Math.min(1, Math.abs(i) / Math.max(e / (r + rw), 1e-12)),
        tau,
        e,
        r,
        rw,
        l,
        seg,
        hist,
        running,
        spark,
        peak: spark > 0 ? peak : 0,
      };
      if (now - lastEmit > 33 || !running) {
        lastEmit = now;
        emit();
      }
    },
  };
}

export const rlStore = createRl();
