"use client";
// The structural unity of DNA — level 3, a burst bacterium (units: 0.18 µm): a bacterium 1.2 µm long, treated so that it
// bursts; its single chromosome spills out, a DNA thread spreading in loops all around, far larger than the cell (its
// real length: about 1.5 mm, more than a thousand times the bacterium).

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp, rng, smooth } from "../../core/math";
import { Instances, Pen } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { Glow } from "../proteins/parts";
import { DNA_COLOR } from "./chromosome";
import { T_BURST, T_SPREAD } from "./timing";

const N = 3200;
const ROD_R = 1.15;
const ROD_L = 3.6;

/** a smooth closed thread through the given points, sampled at n beads */
function sample(pts: Vec3[], n: number, closed: boolean): THREE.Vector3[] {
  const c = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(...p)),
    closed,
  );
  return c.getSpacedPoints(n - 1).slice(0, n);
}

const BEADS = (() => {
  // packed: folded tight in the middle of the bacterium
  const packedPts: Vec3[] = [];
  for (let i = 0; i < 240; i++) {
    const u = (i / 240) * Math.PI * 2;
    packedPts.push([1.7 * Math.cos(u) + 0.35 * Math.sin(9 * u), 0.5 * Math.sin(5 * u) + 0.2 * Math.cos(17 * u), 0.55 * Math.sin(u) + 0.3 * Math.cos(13 * u)]);
  }
  // spread: still one closed ring, now in loops all around, mostly flat (as on the grid of the microscope)
  const spreadPts: Vec3[] = [];
  for (let i = 0; i < 400; i++) {
    const u = (i / 400) * Math.PI * 2;
    spreadPts.push([
      13 * Math.cos(u) + 6.5 * Math.cos(5 * u + 1) + 3 * Math.cos(11 * u + 2),
      1.2 * Math.sin(3 * u) + 0.6 * Math.cos(7 * u),
      9 * Math.sin(u) + 6 * Math.sin(4 * u + 2) + 2.6 * Math.sin(13 * u),
    ]);
  }
  const packed = sample(packedPts, N, true);
  const spread = sample(spreadPts, N, true);
  return { packed, spread };
})();

const pen = new Pen(null);
const P = new THREE.Vector3();

export function BurstScene() {
  const rod = useMemo(() => {
    const g = new THREE.CapsuleGeometry(ROD_R, ROD_L, 12, 32);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);
  // the wall's pieces after it bursts: two halves drifting apart a little
  const halves = useRef<(THREE.Group | null)[]>([]);
  const shards = useMemo(() => {
    const r = rng(5);
    return [0, 1].map((i) => ({ dir: new THREE.Vector3(i ? 1 : -1, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4).normalize(), spin: (r() - 0.5) * 0.8 }));
  }, []);
  useFrame(() => {
    const t = clock.get().t;
    const b = ramp(t, T_BURST[0], T_BURST[1]);
    halves.current.forEach((g, i) => {
      if (!g) return;
      g.position.copy(shards[i].dir).multiplyScalar(b * 1.4);
      g.rotation.z = shards[i].spin * b;
    });
    // the thread flows out: the beads leave in turn along it
    const { packed, spread } = BEADS;
    for (let i = 0; i < N; i++) {
      const lag = (Math.abs(i / N - 0.5) * 2) * 0.55;
      const k = smooth(Math.min(Math.max((ramp(t, T_SPREAD[0], T_SPREAD[1]) - lag * 0.45) / 0.55, 0), 1));
      P.lerpVectors(packed[i], spread[i], k);
      pen.ball(P, 0.085, DNA_COLOR);
    }
    pen.done();
  });
  const burst = useAfter(T_BURST[0]);
  const spread = useAfter(T_SPREAD[0] + 4);
  return (
    <group>
      {[0, 1].map((i) => (
        <group key={i} ref={(g) => void (halves.current[i] = g)}>
          <Pick id="bacterium" rim={0.5}>
            <HalfRod geometry={rod} side={i ? 1 : -1} />
          </Pick>
        </group>
      ))}
      <Pick id="ringdna">
        <Instances kind="ball" max={N} pen={pen} emissive={0.22} />
      </Pick>
      <Label id="bacterium" at={[-2.6, ROD_R, 0]} visible={!burst} />
      <Label id="ringdna" at={[1.6, 0.4, 0.5]} visible={!spread} />
      <Label id="dna" at={[11, 1.6, 2]} visible={spread} />
    </group>
  );
}

const KEEP_RIGHT = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0)];
const KEEP_LEFT = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0)];
const XR = new THREE.Vector3(1, 0, 0);
const XL = new THREE.Vector3(-1, 0, 0);

/** one half of the bacterium's wall (a capsule clipped at its middle) */
function HalfRod({ geometry, side }: { geometry: THREE.BufferGeometry; side: number }) {
  const plane = side > 0 ? KEEP_RIGHT : KEEP_LEFT;
  const ref = useRef<THREE.Group>(null);
  // the half is kept by its own plane (in the half's frame: moved with it)
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    g.updateWorldMatrix(true, false);
    plane[0].set(side > 0 ? XR : XL, 0).applyMatrix4(g.matrixWorld);
    g.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m && m.clippingPlanes !== plane) m.clippingPlanes = plane;
    });
  });
  return (
    <group ref={ref}>
      <Glow geometry={geometry} color="#8e8cff" power={2.2} strength={0.9} base={0.04} />
    </group>
  );
}
