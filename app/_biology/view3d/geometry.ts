"use client";
// Shapes built from code for the lessons (nothing to download): soft irregular blobs (membranes, nucleoli), random-walk
// fibres (chromatin, mRNA), curved sheets (reticulum), stacked bowls (Golgi). Built once and kept.

import * as THREE from "three";
import { mergeVertices } from "three-stdlib";
import type { Vec3 } from "../core/lesson";
import { randDir, rng } from "../core/math";

const cache = new Map<string, THREE.BufferGeometry>();

function keep<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  const hit = cache.get(key);
  if (hit) return hit as T;
  const g = make();
  cache.set(key, g);
  return g;
}

/** how far a blob's surface is pushed out (× its amplitude) in the direction (x, y, z), a unit vector */
export function blobBump(x: number, y: number, z: number, seed: number): number {
  const a = seed * 1.7;
  return Math.sin(x * 2.1 + a) * Math.cos(y * 1.7 - a) * 0.6 + Math.sin(z * 3.3 + a * 2) * 0.25 + Math.cos(x * 4.1 - z * 2.3 + a) * 0.15;
}

/** a smooth, slightly uneven sphere (the same for the same seed) */
export function blobGeometry(r: number, amp: number, seed: number, detail = 5): THREE.BufferGeometry {
  return keep(`blob|${r}|${amp}|${seed}|${detail}`, () => {
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(r, detail);
    g.deleteAttribute("normal");
    g.deleteAttribute("uv");
    g = mergeVertices(g);
    const p = g.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = v.clone().normalize();
      v.addScaledVector(n, blobBump(n.x, n.y, n.z, seed) * amp);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** points of a random walk that stays inside a ball (radius `bound`), turning a little at each step */
export function walk(seed: number, start: Vec3, steps: number, step: number, bound: number, avoid?: { c: Vec3; r: number }): Vec3[] {
  const r = rng(seed);
  const out: Vec3[] = [start];
  const p = new THREE.Vector3(...start);
  const dir = new THREE.Vector3(...randDir(r));
  const turn = new THREE.Vector3();
  const c = avoid ? new THREE.Vector3(...avoid.c) : null;
  for (let i = 1; i < steps; i++) {
    turn.set(...randDir(r)).multiplyScalar(0.55);
    dir.add(turn).normalize();
    // pushed back inside the ball, and out of the region to avoid
    if (p.length() > bound * 0.85) dir.addScaledVector(p.clone().normalize(), -0.6).normalize();
    if (c && p.distanceTo(c) < avoid!.r * 1.15) dir.addScaledVector(p.clone().sub(c).normalize(), 0.7).normalize();
    p.addScaledVector(dir, step);
    out.push([p.x, p.y, p.z]);
  }
  return out;
}

/** a tube along smooth points */
export function tubeGeometry(key: string, pts: Vec3[], radius: number, radial = 8, perPoint = 6): THREE.TubeGeometry {
  return keep(`tube|${key}|${radius}`, () => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, Math.max(8, pts.length * perPoint), radius, radial, false);
  });
}

/** a curved sheet: part of a sphere's shell around `c`, waved (one cisterna of the rough reticulum) */
export function sheetGeometry(key: string, radius: number, theta: [number, number], phi: [number, number], wave: number, seed: number): THREE.BufferGeometry {
  return keep(`sheet|${key}`, () => {
    const nu = 40;
    const nv = 22;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const ph = phi[0] + ((phi[1] - phi[0]) * i) / nu;
        const th = theta[0] + ((theta[1] - theta[0]) * j) / nv;
        const rr = radius + wave * Math.sin(ph * 5 + seed) * Math.sin(th * 4 + seed * 2);
        pos.push(rr * Math.sin(th) * Math.cos(ph), rr * Math.cos(th), rr * Math.sin(th) * Math.sin(ph));
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i;
        idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}

/** points on a sphere spread evenly (Fibonacci), each pushed a little at random */
export function spreadOnSphere(n: number, radius: number, seed: number, jitter = 0.15): Vec3[] {
  const r = rng(seed);
  const out: Vec3[] = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const s = Math.sqrt(1 - y * y);
    const a = i * g + (r() - 0.5) * jitter * 4;
    const v = new THREE.Vector3(s * Math.cos(a), y + (r() - 0.5) * jitter * 0.5, s * Math.sin(a)).normalize().multiplyScalar(radius);
    out.push([v.x, v.y, v.z]);
  }
  return out;
}

/** a random point inside a ball shell (between rIn and rOut around the centre), away from a region */
export function pointIn(r: () => number, rIn: number, rOut: number, avoid?: { c: Vec3; r: number }[]): Vec3 {
  for (let k = 0; k < 40; k++) {
    const d = randDir(r);
    const rad = rIn + (rOut - rIn) * Math.cbrt(r());
    const p: Vec3 = [d[0] * rad, d[1] * rad, d[2] * rad];
    if (!avoid || avoid.every((a) => Math.hypot(p[0] - a.c[0], p[1] - a.c[1], p[2] - a.c[2]) > a.r)) return p;
  }
  return [rOut * 0.7, 0, 0];
}

/** the rotation turning +x toward a direction */
export function alongX(dir: THREE.Vector3, out = new THREE.Quaternion()): THREE.Quaternion {
  return out.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.clone().normalize());
}

/** the rotation turning +y toward a direction */
export function alongY(dir: Vec3): THREE.Euler {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  return new THREE.Euler().setFromQuaternion(q);
}
