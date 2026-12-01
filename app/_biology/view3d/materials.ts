"use client";
// The lab's stylised look on black: membranes are glowing see-through shells (bright at their edges, clear in front, as a
// fluorescence picture), solid parts are soft matte colours. Pictures are drawn on canvases here (nothing to fetch).

import * as THREE from "three";

// (the clipping chunks let a shell be cut open like the rest: a cell cut away)
const VERT = /* glsl */ `
#include <clipping_planes_pars_vertex>
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uPower;
uniform float uStrength;
uniform float uBase;
uniform float uHi;
uniform float uFade;
varying vec3 vN;
varying vec3 vV;
#include <clipping_planes_pars_fragment>
void main() {
  #include <clipping_planes_fragment>
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower);
  // lit, even a shell drawn with nothing (a volume such as the cytoplasm) shows a faint fill
  float a = clamp(((uBase + f * uStrength) * (1.0 + uHi * 0.9) + uHi * 0.05) * uFade, 0.0, 1.0);
  gl_FragColor = vec4(uColor * (0.55 + f * 0.9 + uHi * 0.5), a);
  #include <colorspace_fragment>
}`;

export interface GlowOptions {
  color: string;
  /** how fast it fades from the edge toward the middle (higher: a thinner rim) */
  power?: number;
  /** the edge's strength */
  strength?: number;
  /** what shows in the middle */
  base?: number;
}

/** a glowing see-through shell; `uniforms.uHi` (0…1) is the highlight, `uniforms.uFade` (0…1) fades it out */
export function glowMaterial({ color, power = 2.2, strength = 0.9, base = 0.035 }: GlowOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPower: { value: power },
      uStrength: { value: strength },
      uBase: { value: base },
      uHi: { value: 0 },
      uFade: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    clipping: true,
  });
}

let dot: THREE.CanvasTexture | null = null;

/** a soft round spot (for glowing points) */
export function dotTexture(): THREE.CanvasTexture {
  if (dot) return dot;
  const n = 64;
  const cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const g = cv.getContext("2d")!;
  const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.85)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, n, n);
  dot = new THREE.CanvasTexture(cv);
  dot.colorSpace = THREE.SRGBColorSpace;
  return dot;
}

let stripes: THREE.CanvasTexture | null = null;

/** pale folds across a dark band: the cristae seen through a mitochondrion */
export function cristaeTexture(): THREE.CanvasTexture {
  if (stripes) return stripes;
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 64;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#000000";
  g.fillRect(0, 0, 256, 64);
  g.strokeStyle = "#ffffff";
  g.lineWidth = 5;
  g.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const x = 14 + i * 28;
    const top = i % 2 === 0;
    g.beginPath();
    g.moveTo(x, top ? 2 : 62);
    g.quadraticCurveTo(x + 8, 32, x, top ? 44 : 20);
    g.stroke();
  }
  stripes = new THREE.CanvasTexture(cv);
  stripes.wrapS = THREE.RepeatWrapping;
  stripes.colorSpace = THREE.SRGBColorSpace;
  return stripes;
}

/** the app's colours on black (Apple's dark system colours) */
export const C = {
  membrane: "#64d2ff",
  nucleus: "#bf5af2",
  chromatin: "#ff6fd8",
  nucleolus: "#8e44c9",
  rer: "#40c8e0",
  ribosome: "#ffd60a",
  mrna: "#ff9f0a",
  mito: "#ff6b4a",
  golgi: "#7d7aff",
  aa: "#30d158",
  protein: "#ff375f",
  pore: "#e0b3ff",
} as const;
