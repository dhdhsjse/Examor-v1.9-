// The oxygen-probe bench's graphs, drawn on a 2D canvas: the O₂ curve(s) against time (the bench computer's screen),
// and a speed curve (the results window, and the exam picture). Three looks: the screen (dark, glowing), the window
// (on the lab's dark glass), paper (black on white, for exams).

import { INJECT_AT, O2_START, RUN_LEN, type RunConfig, simulate } from "./exao";

export type Look = "screen" | "panel" | "paper";
const LOOK = {
  screen: { bg: "#0b1a2a", grid: "#1e3a52", axis: "#8fb3cc", text: "#cfe3f2" },
  panel: { bg: "", grid: "rgba(255,255,255,0.08)", axis: "rgba(255,255,255,0.55)", text: "rgba(255,255,255,0.85)" },
  paper: { bg: "#ffffff", grid: "#e5e5ea", axis: "#1d1d1f", text: "#1d1d1f" },
} as const;
export const RUN_COLORS = ["#30d158", "#64d2ff", "#ffd60a", "#ff9f0a", "#ff6482", "#bf5af2", "#5e5ce6"];

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function frame(g: CanvasRenderingContext2D, w: number, h: number, look: Look, k: number): Box {
  const L = LOOK[look];
  g.clearRect(0, 0, w, h);
  if (L.bg) {
    g.fillStyle = L.bg;
    g.fillRect(0, 0, w, h);
  }
  return { x0: 52 * k, y0: 18 * k, x1: w - 16 * k, y1: h - 38 * k };
}

/** axes with ticks, their names */
function axes(g: CanvasRenderingContext2D, b: Box, look: Look, k: number, x: { max: number; step: number; name: string }, y: { max: number; step: number; name: string }) {
  const L = LOOK[look];
  g.font = `${Math.round(11 * k)}px "Segoe UI", system-ui, sans-serif`;
  g.lineWidth = 1 * k;
  g.textBaseline = "middle";
  for (let v = 0; v <= y.max + 1e-6; v += y.step) {
    const py = b.y1 - (v / y.max) * (b.y1 - b.y0);
    g.strokeStyle = L.grid;
    g.beginPath();
    g.moveTo(b.x0, py);
    g.lineTo(b.x1, py);
    g.stroke();
    g.fillStyle = L.text;
    g.textAlign = "right";
    g.fillText(String(Math.round(v * 10) / 10), b.x0 - 6 * k, py);
  }
  g.textBaseline = "top";
  g.textAlign = "center";
  for (let v = 0; v <= x.max + 1e-6; v += x.step) {
    const px = b.x0 + (v / x.max) * (b.x1 - b.x0);
    g.strokeStyle = L.grid;
    g.beginPath();
    g.moveTo(px, b.y0);
    g.lineTo(px, b.y1);
    g.stroke();
    g.fillStyle = L.text;
    g.fillText(String(Math.round(v * 100) / 100), px, b.y1 + 5 * k);
  }
  g.strokeStyle = L.axis;
  g.lineWidth = 1.5 * k;
  g.beginPath();
  g.moveTo(b.x0, b.y0);
  g.lineTo(b.x0, b.y1);
  g.lineTo(b.x1, b.y1);
  g.stroke();
  g.fillStyle = L.text;
  g.font = `600 ${Math.round(11 * k)}px "Segoe UI", system-ui, sans-serif`;
  g.textAlign = "right";
  g.fillText(x.name, b.x1, b.y1 + 20 * k);
  g.save();
  g.translate(12 * k, (b.y0 + b.y1) / 2);
  g.rotate(-Math.PI / 2);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(y.name, 0, 0);
  g.restore();
}

/** the O₂ curves of runs up to run time runT; the control dashed; arrows at the injections */
export function drawO2(g: CanvasRenderingContext2D, w: number, h: number, runs: RunConfig[], control: RunConfig | null, runT: number, look: Look, injectLabel: string) {
  const k = w / 480;
  const b = frame(g, w, h, look, k);
  axes(g, b, look, k, { max: RUN_LEN, step: 30, name: "t (s)" }, { max: O2_START + 1, step: 1, name: "[O₂] (mg/L)" });
  const px = (t: number) => b.x0 + (t / RUN_LEN) * (b.x1 - b.x0);
  const py = (v: number) => b.y1 - (v / (O2_START + 1)) * (b.y1 - b.y0);
  const end = Math.max(0, Math.min(RUN_LEN, runT));
  const line = (cfg: RunConfig, color: string, dash: boolean) => {
    const o = simulate(cfg);
    g.strokeStyle = color;
    g.lineWidth = 2.4 * k;
    g.setLineDash(dash ? [6 * k, 5 * k] : []);
    g.beginPath();
    for (let t = 0; t <= end; t++) (t ? g.lineTo : g.moveTo).call(g, px(t), py(o[t]));
    g.stroke();
    g.setLineDash([]);
  };
  if (control) line(control, look === "paper" ? "#8e8e93" : "#ffd60a", true);
  runs.forEach((c, i) => line(c, runs.length > 1 ? RUN_COLORS[i % RUN_COLORS.length] : look === "paper" ? "#1d1d1f" : RUN_COLORS[0], false));
  // several runs: which colour is which concentration
  if (runs.length > 1) {
    g.font = `600 ${Math.round(10 * k)}px "Segoe UI", system-ui, sans-serif`;
    g.textAlign = "left";
    g.textBaseline = "middle";
    runs.forEach((c, i) => {
      const y = b.y0 + 10 * k + i * 15 * k;
      g.fillStyle = RUN_COLORS[i % RUN_COLORS.length];
      g.fillRect(b.x1 - 92 * k, y - 2 * k, 16 * k, 4 * k);
      g.fillStyle = LOOK[look].text;
      // what changes from one run to the next
      const what = runs[0].dose !== runs[1].dose ? `${c.dose} mmol/L` : runs[0].pH !== runs[1].pH ? `pH ${c.pH}` : `${c.temp} °C`;
      g.fillText(what, b.x1 - 70 * k, y);
    });
  }
  // the injections made so far
  const n = runs[0]?.doses ?? 1;
  g.fillStyle = LOOK[look].text;
  g.font = `600 ${Math.round(10 * k)}px "Segoe UI", system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "bottom";
  for (let i = 0; i < n; i++) {
    if (end < INJECT_AT[i]) continue;
    const x = px(INJECT_AT[i]);
    g.beginPath();
    g.moveTo(x, b.y0 + 2 * k);
    g.lineTo(x - 5 * k, b.y0 - 6 * k);
    g.lineTo(x + 5 * k, b.y0 - 6 * k);
    g.closePath();
    g.fill();
    g.fillText(injectLabel, x, b.y0 - 7 * k);
  }
}

/** a speed curve: points (x, speed) joined in order of x */
export function drawSpeed(g: CanvasRenderingContext2D, w: number, h: number, pts: { x: number; y: number }[], xName: string, xMax: number, xStep: number, look: Look) {
  const k = w / 480;
  const b = frame(g, w, h, look, k);
  const yMax = Math.max(4, Math.ceil((Math.max(0, ...pts.map((p) => p.y)) * 1.15) / 2) * 2);
  axes(g, b, look, k, { max: xMax, step: xStep, name: xName }, { max: yMax, step: yMax / 4, name: "Vi (mg/L/min)" });
  const px = (x: number) => b.x0 + (x / xMax) * (b.x1 - b.x0);
  const py = (v: number) => b.y1 - (v / yMax) * (b.y1 - b.y0);
  const sorted = [...pts].sort((a, c) => a.x - c.x);
  const ink = look === "paper" ? "#1d1d1f" : "#30d158";
  g.strokeStyle = ink;
  g.lineWidth = 2.2 * k;
  g.beginPath();
  sorted.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, px(p.x), py(p.y)));
  g.stroke();
  g.fillStyle = ink;
  for (const p of sorted) {
    g.beginPath();
    g.arc(px(p.x), py(p.y), 3.6 * k, 0, Math.PI * 2);
    g.fill();
  }
}
