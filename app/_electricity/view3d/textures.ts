// Electricity Lab (3D prototype): textures drawn on a 2D canvas (labels, glow halo, mat grid), so nothing is
// downloaded: the desktop app works offline.
import * as THREE from "three";

const cache = new Map<string, THREE.Texture>();

function canvasTexture(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

/** Text on a transparent background, centred. Aspect of the canvas = w / h. */
export function labelTexture(text: string, color = "#2b2d31", weight = 800, w = 256, h = 128): THREE.Texture {
  return canvasTexture(`label:${text}:${color}:${weight}:${w}x${h}`, w, h, (g) => {
    g.fillStyle = color;
    g.textAlign = "center";
    g.textBaseline = "middle";
    // shrink the text until it fits the label
    let size = Math.round(h * 0.62);
    const font = (px: number) => `${weight} ${px}px Nunito, "Segoe UI", system-ui, sans-serif`;
    g.font = font(size);
    while (size > 8 && g.measureText(text).width > w * 0.94) g.font = font(--size);
    g.fillText(text, w / 2, h / 2 + h * 0.04);
  });
}

/** Soft round halo for glowing bulbs and LEDs. */
export function glowTexture(): THREE.Texture {
  return canvasTexture("glow", 128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,255,255,0.55)");
    r.addColorStop(0.6, "rgba(255,255,255,0.12)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
}

/** The bench mat: plain colour with a faint 1 cm / 5 cm grid. */
export function matTexture(): THREE.Texture {
  const t = canvasTexture("mat", 1024, 640, (g) => {
    g.fillStyle = "#d3dce8";
    g.fillRect(0, 0, 1024, 640);
    const step = 1024 / 80; // 80 cm wide mat
    for (let i = 0; i <= 80; i++) {
      g.strokeStyle = i % 5 === 0 ? "rgba(90,110,140,0.22)" : "rgba(90,110,140,0.08)";
      g.lineWidth = i % 5 === 0 ? 1.6 : 1;
      g.beginPath();
      g.moveTo(i * step, 0);
      g.lineTo(i * step, 640);
      g.stroke();
    }
    for (let j = 0; j <= 50; j++) {
      g.strokeStyle = j % 5 === 0 ? "rgba(90,110,140,0.22)" : "rgba(90,110,140,0.08)";
      g.lineWidth = j % 5 === 0 ? 1.6 : 1;
      g.beginPath();
      g.moveTo(0, j * step);
      g.lineTo(1024, j * step);
      g.stroke();
    }
  });
  return t;
}
