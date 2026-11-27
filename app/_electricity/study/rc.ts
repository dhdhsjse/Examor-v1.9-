// Electricity Lab, study of parts: the capacitor at work in a small circuit — a generator E, a resistor R and a two-way
// switch K (1: the generator charges the capacitor through R; 2: the capacitor discharges through R; or open). The
// capacitor holds a charge q (u = q/C); each step is solved exactly: q moves towards its end value by e^(−dt/τ).
// Time runs slowed down so that τ always takes the same time on screen; the readings stay in real units.

export type KPos = "charge" | "open" | "discharge";
export const K_POS: KPos[] = ["charge", "open", "discharge"];

export const RC_R = [100, 1e3, 10e3, 100e3, 1e6, 10e6];
export const RC_E = { min: 1, max: 12, step: 0.5 };

/** seconds on screen for one τ */
export const TAU_ON_SCREEN = 1.6;
const HIST_MAX = 800;

export interface RcPoint {
  t: number;
  u: number;
  i: number;
}

export interface RcSnap {
  k: KPos;
  /** time since the capacitor was emptied (s, real) */
  t: number;
  q: number;
  u: number;
  /** current into the + plate (A) */
  i: number;
  /** |i| as a share of E/R (0…1) */
  flow: number;
  /** how full the capacitor is, u/E (0…1) */
  fill: number;
  tau: number;
  e: number;
  r: number;
  c: number;
  /** where the switch was last moved: the start of the curve the τ mark is drawn on */
  seg: { t0: number; u0: number; k: KPos };
  hist: RcPoint[];
  running: boolean;
}

/** the end value of u for a switch position */
const target = (k: KPos, e: number) => (k === "charge" ? e : 0);

/** one step of dt (real seconds): returns the new charge and current */
export function stepRc(q: number, k: KPos, e: number, r: number, c: number, dt: number): { q: number; i: number } {
  if (k === "open") return { q, i: 0 };
  const tau = r * c;
  const qEnd = c * target(k, e);
  const q2 = qEnd + (q - qEnd) * Math.exp(-dt / tau);
  return { q: q2, i: (target(k, e) - q2 / c) / r };
}

function fresh(e: number, r: number, c: number, k: KPos): RcSnap {
  return {
    k,
    t: 0,
    q: 0,
    u: 0,
    i: 0,
    flow: 0,
    fill: 0,
    tau: r * c,
    e,
    r,
    c,
    seg: { t0: 0, u0: 0, k },
    hist: [{ t: 0, u: 0, i: 0 }],
    running: k !== "open",
  };
}

/** the circuit's state, read by the 3D view every frame and by the panel through useSyncExternalStore */
export function createRc() {
  let snap = fresh(6, 1e3, 1e-3, "open");
  let key = "";
  /** where electrons along the leads have got to (grows with the charge that went through) */
  let drift = 0;
  let lastEmit = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  return {
    get: () => snap,
    drift: () => drift,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    /** empties the capacitor and starts the time again */
    reset(k: KPos = snap.k) {
      snap = fresh(snap.e, snap.r, snap.c, k);
      drift = 0;
      emit();
    },
    /** moves the clock on by `screen` seconds; `model` changing (another capacitor) empties it */
    advance(screen: number, k: KPos, e: number, r: number, c: number, model: string, now: number) {
      if (model !== key) {
        key = model;
        snap = fresh(e, r, c, k);
        drift = 0;
        emit();
        return;
      }
      const tau = r * c;
      let { t, q, seg, running, hist } = snap;
      // the switch moved, or E, R or (switch closed) C changed: a new curve starts here
      if (k !== snap.k || e !== snap.e || r !== snap.r || (c !== snap.c && k !== "open")) {
        seg = { t0: t, u0: q / c, k };
        running = k !== "open";
      }
      // u = q/C: changing C with the switch open keeps the charge and changes the voltage
      let i = 0;
      if (running) {
        const dt = (Math.min(screen, 0.1) * tau) / TAU_ON_SCREEN;
        const s = stepRc(q, k, e, r, c, dt);
        q = s.q;
        i = s.i;
        t += dt;
        drift += ((i * r) / Math.max(e, 1e-9)) * Math.min(screen, 0.1) * 1.4;
        // settled: nothing changes any more
        if (t - seg.t0 > 7 * tau) running = false;
      }
      const u = q / c;
      const changed = running || u !== snap.u || k !== snap.k || c !== snap.c || e !== snap.e || r !== snap.r;
      if (!changed) return;
      if (running || u !== snap.u) {
        hist = [...hist, { t, u, i }];
        if (hist.length > HIST_MAX) hist = hist.filter((_, n) => n % 2 === 0 || n === hist.length - 1);
      }
      snap = {
        k,
        t,
        q,
        u,
        i,
        flow: Math.min(1, Math.abs(i * r) / Math.max(e, 1e-9)),
        fill: Math.min(1, Math.max(0, u / Math.max(e, 1e-9))),
        tau,
        e,
        r,
        c,
        seg,
        hist,
        running,
      };
      if (now - lastEmit > 33 || !running) {
        lastEmit = now;
        emit();
      }
    },
  };
}

export const rcStore = createRc();

/** a value with an SI prefix: 0.00379 A → "3.79 mA" */
export function fmtSI(v: number, unit: string, digits = 3): string {
  const a = Math.abs(v);
  if (a < 1e-15) return `0 ${unit}`;
  const steps: [number, string][] = [
    [1e6, "M"],
    [1e3, "k"],
    [1, ""],
    [1e-3, "m"],
    [1e-6, "µ"],
    [1e-9, "n"],
    [1e-12, "p"],
    [1e-15, "f"],
  ];
  for (const [k, p] of steps) if (a >= k * 0.9995) return `${+(v / k).toPrecision(digits)} ${p}${unit}`;
  return `${+(v / 1e-15).toPrecision(digits)} f${unit}`;
}
