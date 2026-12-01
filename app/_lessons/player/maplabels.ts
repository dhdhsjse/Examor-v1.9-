// The map's text, drawn once by the browser into a picture (so Arabic letters are joined and laid out right to left as they should
// be, in the lesson's own fonts) and then drawn on the map by the graphics card as a square with that picture on it.

import type { MapGL, Tex } from "./mapgl";

export interface LabelStyle {
  /** "serif" or "sans": the lesson's fonts (the player's --ls-serif and --ls-sans) */
  family: "serif" | "sans";
  weight: number;
  italic?: boolean;
  fill: string;
  /** an outline drawn behind the letters (as SVG's paint-order: stroke), its width in ems */
  stroke?: string;
  strokeEm?: number;
  /** extra space between letters, in ems */
  spacingEm?: number;
  /** where the text sits on its point: its middle (names printed on the map), or its baseline */
  baseline: "middle" | "alphabetic";
}

/** a label on the card: its picture, its size in ems of its font, and the point of it that sits on its place (0–1) */
export interface Label {
  tex: Tex;
  w: number;
  h: number;
  anchor: [number, number];
}

/** one run of a label's text in its own colour (a point's number in yellow before its white title) */
export type Run = { text: string; fill?: string };

/**
 * Draws a label at `px` pixels an em. `runs` are drawn one after the other in reading order (right to left in `dir` "rtl").
 * `fonts`: the font families of the stage (read from its CSS), so the canvas draws with the lesson's own fonts.
 */
export function makeLabel(gl: MapGL, runs: readonly Run[], s: LabelStyle, px: number, dir: "ltr" | "rtl", fonts: Fonts): Label {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const font = `${s.italic ? "italic " : ""}${s.weight} ${px}px ${s.family === "serif" ? fonts.serif : fonts.sans}`;
  const spacing = (s.spacingEm ?? 0) * px;
  const setUp = () => {
    ctx.font = font;
    ctx.direction = dir;
    ctx.letterSpacing = `${spacing}px`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.lineJoin = "round";
  };
  setUp();
  const widths = runs.map((r) => ctx.measureText(r.text).width);
  const m = ctx.measureText(runs.map((r) => r.text).join(""));
  const ascent = m.fontBoundingBoxAscent || px * 0.9;
  const descent = m.fontBoundingBoxDescent || px * 0.3;
  const strokeW = s.stroke ? (s.strokeEm ?? 0) * px : 0;
  const pad = Math.ceil(strokeW / 2 + 2);
  const textW = widths.reduce((a, b) => a + b, 0);
  c.width = Math.ceil(textW + pad * 2);
  c.height = Math.ceil(ascent + descent + pad * 2);
  setUp(); // (resizing a canvas resets its drawing state)
  const base = pad + ascent;
  // the runs in reading order: left to right, or from the right edge leftward
  let x = dir === "rtl" ? c.width - pad : pad;
  runs.forEach((r, i) => {
    const w = widths[i];
    const left = dir === "rtl" ? x - w : x;
    const at = left; // (textAlign "left": every run is drawn rightward from its left end, whatever the direction)
    if (s.stroke && strokeW > 0) {
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = strokeW;
      ctx.strokeText(r.text, at, base);
    }
    ctx.fillStyle = r.fill ?? s.fill;
    ctx.fillText(r.text, at, base);
    x = dir === "rtl" ? left : left + w;
  });
  const mid = (pad + textW / 2) / c.width;
  const tex = gl.texture(c, c.width, c.height);
  return {
    tex,
    w: c.width / px,
    h: c.height / px,
    anchor: [mid, s.baseline === "middle" ? (pad + (ascent + descent) / 2) / c.height : base / c.height],
  };
}

export interface Fonts {
  serif: string;
  sans: string;
}

/** the lesson's fonts, as the stage's CSS names them (Arabic first on an Arabic lesson) */
export function fontsOf(el: Element): Fonts {
  const cs = getComputedStyle(el);
  return {
    serif: cs.getPropertyValue("--ls-serif").trim() || "serif",
    sans: cs.getPropertyValue("--ls-sans").trim() || "sans-serif",
  };
}

/** waits until these fonts are loaded for these texts (a label drawn before would come out in a stand-in font) */
export async function fontsReady(fonts: Fonts, texts: readonly string[]) {
  if (typeof document === "undefined" || !document.fonts) return;
  const sample = texts.join(" ").slice(0, 400) || "a";
  await Promise.all(
    ["400", "700", "800", "italic 400"].flatMap((w) => [fonts.serif, fonts.sans].map((f) => document.fonts.load(`${w} 20px ${f}`, sample).catch(() => []))),
  );
}
