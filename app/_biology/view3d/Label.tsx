"use client";
// An element's name in the scene: a dark pill on a thin stem with a dot on the element. It keeps its size on screen, is
// drawn over everything, and selects its element when clicked. Hidden with the "Labels" switch.

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { photoLabels, usePhotoTaking } from "../core/photo";
import * as THREE from "three";
import type { Vec3 } from "../core/lesson";
import { useView, view } from "../core/view";
import { tx, useLang } from "../i18n";
import { useLesson } from "./Pick";

let family = "";

/** the label font: the system's, then Inter, then Noto Sans Arabic for Arabic letters (the page's own fonts) */
function fontFamily(): string {
  if (family) return family;
  const root = document.querySelector(".bio") ?? document.body;
  const css = getComputedStyle(root);
  const inter = css.getPropertyValue("--font-inter").trim();
  const arabic = css.getPropertyValue("--font-arabic").trim();
  family = ["'Segoe UI'", "-apple-system", inter, arabic, "system-ui", "sans-serif"].filter(Boolean).join(", ");
  return family;
}

const cache = new Map<string, { tex: THREE.CanvasTexture; w: number; h: number }>();
const ARABIC = /[؀-ۿ]/;

function labelTexture(text: string, color: string, on: boolean) {
  const key = `${on ? 1 : 0}|${color}|${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const k = 3;
  const px = 12;
  const stem = 12;
  const ph = 24;
  const font = `600 ${px}px ${fontFamily()}`;
  const cv = document.createElement("canvas");
  const g = cv.getContext("2d")!;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width + 26);
  const h = ph + stem;
  cv.width = w * k;
  cv.height = h * k;
  g.scale(k, k);
  // the pill
  g.fillStyle = on ? "rgba(10,132,255,0.95)" : "rgba(28,28,30,0.86)";
  g.strokeStyle = on ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.16)";
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(0.5, 0.5, w - 1, ph - 1, ph / 2);
  g.fill();
  g.stroke();
  // the element's colour, a dot in the pill
  g.fillStyle = color;
  g.beginPath();
  const rtl = ARABIC.test(text);
  g.arc(rtl ? w - 11 : 11, ph / 2, 3, 0, Math.PI * 2);
  g.fill();
  // the name
  g.fillStyle = "#f5f5f7";
  g.font = font;
  g.textBaseline = "middle";
  g.textAlign = "center";
  g.direction = rtl ? "rtl" : "ltr";
  g.fillText(text, w / 2 + (rtl ? -4 : 4), ph / 2 + 0.5);
  // the stem and the dot on the element
  g.strokeStyle = "rgba(255,255,255,0.55)";
  g.beginPath();
  g.moveTo(w / 2, ph);
  g.lineTo(w / 2, h - 3);
  g.stroke();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(w / 2, h - 2.5, 2.2, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const out = { tex, w, h };
  cache.set(key, out);
  return out;
}

export function Label({ id, at, visible = true }: { id: string; at: Vec3; visible?: boolean }) {
  const lesson = useLesson();
  const lang = useLang();
  const shown = useView((s) => s.labels);
  const on = useView((s) => s.selected?.id === id);
  const el = lesson.elements[id];
  const H = useThree((s) => s.size.height);
  const fov = useThree((s) => (s.camera as THREE.PerspectiveCamera).fov);
  const tag = useMemo(() => (el ? labelTexture(tx(el.name, lang), el.color, on) : null), [el, lang, on]);
  const taking = usePhotoTaking();
  const place = useRef<THREE.Group>(null);
  const live = !!tag && shown && visible;
  // named on the pictures for exams (which draw the labels themselves)
  useEffect(() => {
    const g = place.current;
    if (!live || !g) return;
    const r = { id, obj: g };
    photoLabels.add(r);
    return () => photoLabels.remove(r);
  }, [live, id]);
  if (!tag || !live) return null;
  // a sprite whose size does not change with distance: its scale is a share of the screen's height
  const k = (2 * Math.tan(((fov / 2) * Math.PI) / 180)) / Math.max(H, 1);
  return (
    <group ref={place} position={at}>
    <sprite
      visible={!taking}
      scale={[tag.w * k, tag.h * k, 1]}
      center={[0.5, 0]}
      renderOrder={20}
      onClick={(e) => {
        if (e.delta > 4 || view.get().moving) return;
        e.stopPropagation();
        view.select(id, at);
      }}
    >
      <spriteMaterial map={tag.tex} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent toneMapped={false} />
    </sprite>
    </group>
  );
}
