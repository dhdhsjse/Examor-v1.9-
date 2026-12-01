// Cloud puffs, painted once in a canvas: a soft cumulus of many round blobs, white on top and a little grey-blue under. The map scene
// (or a diorama scene over a relief) rushes them past the camera as it dives into a diorama (outro "clouds": `cloudDive`), and the diorama flies through a
// field of them (diorama/engine.ts), so the two sides of the handover are the same clouds.

import type gsap from "gsap";

const SIZE = 256;
let sheet: HTMLCanvasElement | null = null;
let urls: string[] | null = null;

/** a little random generator, the same numbers for the same seed */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function puff(g: CanvasRenderingContext2D, ox: number, oy: number, s: number, seed: number) {
  const r = rng(seed);
  g.save();
  g.translate(ox, oy);
  // the body: blobs in a flattened heap, bigger near the middle
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.3;
    const x = s / 2 + Math.cos(a) * d * s;
    const y = s * 0.55 + Math.sin(a) * d * s * 0.55 - r() * s * 0.08;
    const rad = s * (0.07 + r() * 0.12) * (1 - d * 1.2);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,0.55)");
    gr.addColorStop(0.55, "rgba(255,255,255,0.32)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  // the shade under it (only where there is cloud)
  g.globalCompositeOperation = "source-atop";
  const sh = g.createLinearGradient(0, s * 0.3, 0, s * 0.85);
  sh.addColorStop(0, "rgba(255,250,240,0)");
  sh.addColorStop(1, "rgba(150,160,182,0.55)");
  g.fillStyle = sh;
  g.fillRect(0, 0, s, s);
  g.restore();
  g.globalCompositeOperation = "source-over";
}

/** four puffs in a 2 × 2 sheet (for the diorama's clouds: one picture, each cloud picks a quarter) */
export function cloudSheet(): HTMLCanvasElement {
  if (sheet) return sheet;
  sheet = document.createElement("canvas");
  sheet.width = sheet.height = SIZE * 2;
  const g = sheet.getContext("2d")!;
  for (let i = 0; i < 4; i++) puff(g, (i % 2) * SIZE, Math.floor(i / 2) * SIZE, SIZE, 11 + i * 7);
  return sheet;
}

/** the four puffs as pictures (for CSS backgrounds) */
export function cloudUrls(): string[] {
  if (urls) return urls;
  urls = [0, 1, 2, 3].map((i) => {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    c.getContext("2d")!.drawImage(cloudSheet(), (i % 2) * SIZE, Math.floor(i / 2) * SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE);
    return c.toDataURL("image/png");
  });
  return urls;
}

/** the puffs a scene dives through as it leaves into the clouds (outro "clouds"): where each starts (% of the stage), where it flies
 * (share of the stage's width, outward), and when (seconds after the dive starts). Drawn as `.ls-cloudpuff` elements in a
 * `.ls-cloudfly` layer, with a `.ls-cloudwash` over them */
export const CLOUD_SPOTS = [
  { left: 50, top: 50, dx: 0.02, dy: 0.01, delay: 0.55 },
  { left: 38, top: 44, dx: -0.42, dy: -0.18, delay: 0.1 },
  { left: 62, top: 42, dx: 0.44, dy: -0.2, delay: 0.2 },
  { left: 42, top: 60, dx: -0.36, dy: 0.26, delay: 0.32 },
  { left: 60, top: 58, dx: 0.4, dy: 0.24, delay: 0.42 },
  { left: 50, top: 36, dx: 0.04, dy: -0.32, delay: 0.5 },
  { left: 30, top: 54, dx: -0.5, dy: 0.06, delay: 0.62 },
  { left: 70, top: 50, dx: 0.52, dy: 0.02, delay: 0.7 },
  { left: 52, top: 64, dx: 0.06, dy: 0.34, delay: 0.8 },
] as const;

/** into the clouds, from `o` (the scene moves its own camera on): puffs rush past outward, and it ends in white, out of which the
 * diorama scene after it opens */
export function cloudDive(tl: gsap.core.Timeline, stage: HTMLElement, o: number, width: () => number) {
  const u = cloudUrls();
  stage.querySelectorAll<HTMLElement>(".ls-cloudpuff").forEach((el, i) => {
    const s = CLOUD_SPOTS[i];
    el.style.backgroundImage = `url("${u[i % u.length]}")`;
    tl.fromTo(
      el,
      { autoAlpha: 0, scale: 0.3, x: 0, y: 0 },
      { autoAlpha: 1, scale: 3.4, x: () => s.dx * width(), y: () => s.dy * width(), duration: 1.25, ease: "power2.in" },
      o + s.delay,
    );
  });
  tl.to(".ls-cloudwash", { autoAlpha: 1, duration: 0.55, ease: "power1.in" }, o + 1.05);
}
