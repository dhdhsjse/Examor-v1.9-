// Electricity Lab, study of parts: the cell, the DC motor, the loudspeaker and the microphone (no drawing here) — their
// models and values, and what each does: the cell's U = E − r·I on a load; the motor's speed, current and back e.m.f.
// as it starts and turns; the loudspeaker's cone moved by the current, and the microphone's voltage made by the sound.

// ---- the cell ----------------------------------------------------------------------------------------------------------
export type CellModel = "daniell" | "zinc" | "flat";
export const CELL_MODELS: CellModel[] = ["daniell", "zinc", "flat"];
/** e.m.f. (V) and internal resistance (Ω) of each */
export const CELL_EMF: Record<CellModel, { e: number; r: number }> = {
  daniell: { e: 1.1, r: 3 },
  zinc: { e: 1.5, r: 0.4 },
  flat: { e: 4.5, r: 1.2 },
};
/** the load: an open circuit, resistors, a short circuit (0) */
export const CELL_LOADS = [Infinity, 100, 47, 22, 10, 5, 2, 1, 0];

export interface CellState {
  model: CellModel;
  load: number;
}
export const cellDefaults = (): CellState => ({ model: "daniell", load: 10 });

export function solveCell(st: CellState) {
  const { e, r } = CELL_EMF[st.model];
  const i = Number.isFinite(st.load) ? e / (st.load + r) : 0;
  const u = e - r * i;
  return { e, r, i, u, pLoad: u * i, pLost: r * i * i, eff: e > 0 && i > 0 ? u / e : 1, icc: e / r, short: st.load === 0 };
}

// ---- the DC motor ------------------------------------------------------------------------------------------------------
export type MotorModel = "demo" | "toy";
export const MOTOR_MODELS: MotorModel[] = ["demo", "toy"];
export type MotorLoad = "none" | "light" | "heavy";
export const MOTOR_LOADS: MotorLoad[] = ["none", "light", "heavy"];

/** r (Ω), k (V·s/rad = N·m/A), J (kg·m²), b (N·m·s/rad), the loads' torques (N·m), the voltage range (V) */
export const MOTOR: Record<MotorModel, { r: number; k: number; j: number; b: number; load: Record<MotorLoad, number>; uMax: number }> = {
  demo: { r: 2, k: 0.05, j: 5e-4, b: 1e-5, load: { none: 0, light: 0.03, heavy: 0.08 }, uMax: 12 },
  toy: { r: 1.5, k: 0.0045, j: 2e-6, b: 1e-6, load: { none: 0, light: 0.002, heavy: 0.004 }, uMax: 6 },
};

export interface MotorState {
  model: MotorModel;
  u: number;
  on: boolean;
  load: MotorLoad;
  hold: boolean;
}
export const motorDefaults = (): MotorState => ({ model: "demo", u: 6, on: false, load: "none", hold: false });

export interface MotorPoint {
  t: number;
  w: number;
  i: number;
}

export interface MotorSnap {
  t: number;
  /** speed (rad/s), current (A), the rotor's angle (rad, slowed down for the eye) */
  w: number;
  i: number;
  angle: number;
  /** how far the electrons have gone round the coil */
  drift: number;
  hist: MotorPoint[];
  /** the speed it would reach with no load at this voltage */
  wFree: number;
}

/** one step: the current from the voltage left after the back e.m.f., then the speed from the torques */
/** the friction that is there whatever the speed (bearings, brushes): the same as k × 0.2 A, so a free motor takes 0.2 A */
const dryFriction = (k: number) => 0.2 * k;

/** one step: the current from the voltage left after the back e.m.f., then the speed from the torques — the motor's
 * (k·I) against the load, the dry friction and the friction that grows with the speed (b·ω) */
export function stepMotor(w: number, st: MotorState, dt: number): { w: number; i: number } {
  const m = MOTOR[st.model];
  const u = st.on ? st.u : 0;
  if (st.hold) return { w: 0, i: u / m.r };
  // switched off: no current, it slows down to a stop
  const i = st.on ? (u - m.k * w) / m.r : 0;
  const drive = m.k * i;
  const hold = m.load[st.load] + dryFriction(m.k);
  // standing still, it stays so until the motor's torque beats the load and the friction
  if (w <= 0 && drive <= hold) return { w: 0, i };
  const wn = Math.max(0, w + ((drive - hold - m.b * w) / m.j) * dt);
  return { w: wn, i: st.on ? (u - m.k * wn) / m.r : 0 };
}

export function createMotor() {
  let snap: MotorSnap = { t: 0, w: 0, i: 0, angle: 0, drift: 0, hist: [{ t: 0, w: 0, i: 0 }], wFree: 1 };
  let key = "";
  let lastEmit = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((f) => f());
  return {
    get: () => snap,
    subscribe(f: () => void) {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
    reset() {
      snap = { ...snap, t: 0, w: 0, i: 0, hist: [{ t: 0, w: 0, i: 0 }] };
      emit();
    },
    advance(dtScreen: number, st: MotorState, now: number) {
      const m = MOTOR[st.model];
      if (st.model !== key) {
        key = st.model;
        snap = { t: 0, w: 0, i: 0, angle: 0, drift: 0, hist: [{ t: 0, w: 0, i: 0 }], wFree: m.uMax / m.k };
      }
      const dt = Math.min(dtScreen, 0.05);
      // small steps: the toy motor's time constant is a tenth of a second
      let { w, i } = snap;
      const n = 20;
      for (let k = 0; k < n; k++) ({ w, i } = stepMotor(w, st, dt / n));
      const wFree = Math.max(1e-6, (st.on ? st.u : m.uMax) / m.k);
      // seen slowed down: at full speed with no load, about one and a half turns a second
      const angle = snap.angle + (w / (m.uMax / m.k)) * 3 * Math.PI * dt;
      // electrons go round the coil the way the commutator sends them
      const drift = snap.drift + (i / (m.uMax / m.r)) * dt * 3;
      const t = snap.t + dt;
      let hist = snap.hist;
      if (st.on || w > 0) {
        hist = [...hist, { t, w, i }];
        if (hist.length > 600) hist = hist.slice(-600);
      }
      snap = { t, w, i, angle, drift, hist, wFree };
      if (now - lastEmit > 50) {
        lastEmit = now;
        emit();
      }
    },
  };
}
export const motorStore = createMotor();

// ---- the loudspeaker and the microphone --------------------------------------------------------------------------------
export type SoundModel = "speaker" | "mic";
export const SOUND_MODELS: SoundModel[] = ["speaker", "mic"];
export const SOUND_FREQS = [50, 100, 200, 440, 1000, 2000];
export const SPEAKER_U = { min: 0, max: 5, step: 0.25 };
/** sound pressure amplitudes (Pa): a whisper, speech, a loud voice, very loud */
export const MIC_P = [0.02, 0.2, 1, 3];

export interface SoundState {
  model: SoundModel;
  f: number;
  /** loudspeaker: the signal's amplitude (V); microphone: the sound's pressure amplitude (Pa) */
  u: number;
  p: number;
}
export const soundDefaults = (): SoundState => ({ model: "speaker", f: 200, u: 2, p: 0.2 });

/** the loudspeaker: 8 Ω coil, B·ℓ = 5 T·m, moving mass 10 g on a suspension that resonates at 60 Hz */
export const SPEAKER = { r: 8, bl: 5, m: 0.01, f0: 60, q: 1 };
/** the microphone: diaphragm 5 cm², 0.2 g, well damped, resonance at 300 Hz, B·ℓ = 5 T·m: about 4 mV per pascal */
export const MIC = { s: 5e-4, m: 2e-4, f0: 300, q: 0.7, bl: 5 };

/** amplitude (m) and phase lag of a mass on a spring pushed by a force of amplitude f0N at frequency f */
function forced(force: number, m: number, f0: number, q: number, f: number) {
  const w = 2 * Math.PI * f;
  const w0 = 2 * Math.PI * f0;
  const re = w0 * w0 - w * w;
  const im = (w0 * w) / q;
  return { x: force / m / Math.hypot(re, im), phase: Math.atan2(im, re) };
}

export function solveSpeaker(st: SoundState) {
  const i = st.u / SPEAKER.r;
  const force = SPEAKER.bl * i;
  const { x, phase } = forced(force, SPEAKER.m, SPEAKER.f0, SPEAKER.q, st.f);
  return { i, force, x, phase, p: (st.u * i) / 2 };
}

export function solveMic(st: SoundState) {
  const force = st.p * MIC.s;
  const { x, phase } = forced(force, MIC.m, MIC.f0, MIC.q, st.f);
  // the coil moving in the field: e = B·ℓ·v, v = ω·x (a quarter turn ahead of x)
  const v = 2 * Math.PI * st.f * x;
  return { force, x, phase, e: MIC.bl * v };
}
