// Electricity Lab, study of parts: pictures of the studied part for exams. The 3D view registers its canvas and camera,
// every label shown registers the two points it joins; a capture turns the background white, takes the canvas, draws
// the labels into it (with their names, with numbers, or none), and crops the picture round the part.

import { useSyncExternalStore } from "react";
import * as THREE from "three";

// ---- the 3D view and its labels ------------------------------------------------------------------------------------
const view: { canvas: HTMLCanvasElement | null; camera: THREE.Camera | null } = { canvas: null, camera: null };

export const studyCanvas = {
  register(canvas: HTMLCanvasElement, camera: THREE.Camera) {
    view.canvas = canvas;
    view.camera = camera;
  },
  unregister(canvas: HTMLCanvasElement) {
    if (view.canvas === canvas) {
      view.canvas = null;
      view.camera = null;
    }
  },
};

export interface LabelReg {
  text: string;
  /** the point named, and where its tag sits */
  at: THREE.Object3D;
  end: THREE.Object3D;
}
const labels = new Set<LabelReg>();
export const labelRegistry = {
  add: (l: LabelReg) => void labels.add(l),
  remove: (l: LabelReg) => void labels.delete(l),
};

// ---- while a picture is taken: white background, no floor shadow --------------------------------------------------
let photo = false;
const listeners = new Set<() => void>();
const setPhoto = (v: boolean) => {
  photo = v;
  listeners.forEach((f) => f());
};
export const useStudyPhoto = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
    () => photo,
    () => false,
  );

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (k: number) => (k ? requestAnimationFrame(() => step(k - 1)) : resolve());
    step(n);
  });

export type LabelMode = "names" | "numbers" | "none";

export interface StudyPicture {
  url: string;
  w: number;
  h: number;
  /** numbers mode: the key, number → name, in the order drawn */
  key: string[];
}

const visibleInScene = (o: THREE.Object3D) => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};

/** the picture of the part as it is shown, with its labels drawn the chosen way */
export async function captureStudy(mode: LabelMode, rtl: boolean): Promise<StudyPicture | null> {
  if (!view.canvas || !view.camera) return null;
  setPhoto(true);
  try {
    await frames(4);
    const src = view.canvas;
    const W = src.width;
    const H = src.height;
    const k = W / Math.max(1, src.clientWidth);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
    g.drawImage(src, 0, 0);

    // where the labels are on the picture
    const cam = view.camera;
    const toScreen = (o: THREE.Object3D) => {
      const v = o.getWorldPosition(new THREE.Vector3()).project(cam);
      return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
    };
    const shown =
      mode === "none"
        ? []
        : [...labels]
            .filter((l) => visibleInScene(l.at))
            .map((l) => ({ text: l.text, a: toScreen(l.at), b: toScreen(l.end) }))
            .sort((p, q) => p.b.y - q.b.y || p.b.x - q.b.x);
    const key = shown.map((l) => l.text);

    // the part's extent: what is not white, and the labels' tags
    const data = g.getImageData(0, 0, W, H).data;
    let x0 = W;
    let y0 = H;
    let x1 = 0;
    let y1 = 0;
    for (let y = 0; y < H; y += 2)
      for (let x = 0; x < W; x += 2) {
        const i = (y * W + x) * 4;
        if (255 - data[i] > 14 || 255 - data[i + 1] > 14 || 255 - data[i + 2] > 14) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    const font = `600 ${Math.round(13 * k)}px -apple-system, "Segoe UI", system-ui, sans-serif`;
    g.font = font;
    const tags = shown.map((l, n) => {
      const text = mode === "numbers" ? String(n + 1) : l.text;
      const tw = g.measureText(text).width;
      const w = mode === "numbers" ? Math.max(22 * k, tw + 12 * k) : tw + 20 * k;
      const h = 22 * k;
      return { ...l, text, w, h, x: l.b.x - w / 2, y: l.b.y - h / 2 };
    });
    for (const t of tags) {
      x0 = Math.min(x0, t.x);
      x1 = Math.max(x1, t.x + t.w);
      y0 = Math.min(y0, t.y);
      y1 = Math.max(y1, t.y + t.h);
    }
    if (x1 <= x0 || y1 <= y0) return null;

    // the labels: a thin line, a dot on the part, a tag
    for (const t of tags) {
      g.strokeStyle = "#6e6e73";
      g.lineWidth = 1.4 * k;
      g.beginPath();
      g.moveTo(t.a.x, t.a.y);
      g.lineTo(t.b.x, t.b.y);
      g.stroke();
      g.fillStyle = "#6e6e73";
      g.beginPath();
      g.arc(t.a.x, t.a.y, 3 * k, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffffff";
      g.strokeStyle = "#1d1d1f";
      g.lineWidth = 1.2 * k;
      g.beginPath();
      g.roundRect(t.x, t.y, t.w, t.h, t.h / 2);
      g.fill();
      g.stroke();
      g.fillStyle = "#1d1d1f";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.direction = rtl ? "rtl" : "ltr";
      g.fillText(t.text, t.x + t.w / 2, t.y + t.h / 2 + 0.5 * k);
    }

    // cropped round the part, with a margin
    const m = 24 * k;
    const cx0 = Math.max(0, Math.floor(x0 - m));
    const cy0 = Math.max(0, Math.floor(y0 - m));
    const cw = Math.min(W, Math.ceil(x1 + m)) - cx0;
    const ch = Math.min(H, Math.ceil(y1 + m)) - cy0;
    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    const o = out.getContext("2d")!;
    o.fillStyle = "#ffffff";
    o.fillRect(0, 0, cw, ch);
    o.drawImage(c, cx0, cy0, cw, ch, 0, 0, cw, ch);
    return { url: out.toDataURL("image/png"), w: cw, h: ch, key };
  } finally {
    setPhoto(false);
  }
}
