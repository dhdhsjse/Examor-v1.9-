"use client";
// The structural unity of DNA — Rosalind Franklin's X-ray picture (a diagram). A beam of X-rays goes through a fibre of
// DNA; on the plate behind, the spots build up into an X (the sign of a helix), with dark arcs above and below (the
// steps of the helix, 0.34 nm apart). Then the helix that gives such a picture appears beside it.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp, rng } from "../../core/math";
import { tubeGeometry } from "../../view3d/geometry";
import { Label } from "../../view3d/Label";
import { dotTexture } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { Fade } from "../../view3d/cut";
import { DNA_COLOR } from "./chromosome";
import { T_BEAM, T_HELIX_HINT, T_RIG, T_SPOTS } from "./timing";

export const XRAY_COLOR = "#9ad7ff";
export const PLATE_COLOR = "#e5e5ea";

const SOURCE: Vec3 = [-17, 0, 0];
const FIBRE_X = -6;
const PLATE_X = 8;
/** the plate turned a little from square to the beam, toward the camera */
const PLATE_TURN = 0.3;

/** the spots of the picture, in the plate's own (u across, v up) */
const SPOTS = (() => {
  const r = rng(12);
  const out: { u: number; v: number; s: number; at: number }[] = [];
  // the X: layer lines 1, 2, 3, 5 (the 4th is missing, as in the picture), a spot on each side of each arm
  for (const n of [1, 2, 3, 5]) {
    for (const sv of [-1, 1])
      for (const su of [-1, 1]) {
        out.push({ u: su * (0.55 * n + 0.1), v: sv * 0.95 * n, s: 0.55 - n * 0.06, at: r() });
        out.push({ u: su * (0.55 * n + 0.45), v: sv * 0.95 * n, s: 0.42 - n * 0.05, at: r() });
      }
  }
  // the arcs above and below
  for (const sv of [-1, 1]) for (let k = -4; k <= 4; k++) out.push({ u: k * 0.32, v: sv * (6.3 - 0.04 * k * k), s: 0.5, at: r() });
  return out.sort((a, b) => a.at - b.at);
})();

export function XrayScene() {
  const rig = () => ramp(clock.get().t, T_RIG[0], T_RIG[1]);
  const fibres = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        const off: Vec3 = [0, Math.cos(a) * 0.55 * (i ? 1 : 0), Math.sin(a) * 0.55 * (i ? 1 : 0)];
        const pts: Vec3[] = [];
        for (let k = 0; k <= 60; k++) {
          const y = -4.5 + (9 * k) / 60;
          pts.push([FIBRE_X + off[0] + 0.12 * Math.cos(y * 4 + i), y + off[1] * 0.2, off[2] + 0.12 * Math.sin(y * 4 + i)]);
        }
        return tubeGeometry(`xrayFibre${i}`, pts, 0.07, 6, 3);
      }),
    [],
  );
  const spotRefs = useRef<(THREE.Sprite | null)[]>([]);
  const beam = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => dotTexture(), []);
  useFrame(() => {
    const t = clock.get().t;
    const b = ramp(t, T_BEAM[0], T_BEAM[1]);
    if (beam.current) {
      beam.current.scale.set(1, Math.max(b, 0.001), 1);
      beam.current.position.x = SOURCE[0] + ((FIBRE_X - SOURCE[0]) * b) / 2;
      beam.current.visible = b > 0.01;
    }
    const k = ramp(t, T_SPOTS[0], T_SPOTS[1]);
    spotRefs.current.forEach((s, i) => {
      if (!s) return;
      // each spot darkens in turn (exposure), then stays
      const a = Math.min(Math.max(k * SPOTS.length - i, 0), 1);
      s.visible = a > 0.01;
      s.scale.setScalar(SPOTS[i].s * (0.5 + 0.5 * a));
    });
  });
  const named = useAfter(T_BEAM[1]);
  const spotted = useAfter(T_SPOTS[1]);
  return (
    <group>
      {/* the rig is laid along x, then turned so the beam goes away from the viewer and the plate faces the camera */}
      <group rotation={[0, Math.PI / 2, 0]}>
      <Fade k={rig}>
        {/* the X-ray tube */}
        <Pick id="xray">
          <mesh position={SOURCE}>
            <boxGeometry args={[2.4, 1.8, 1.8]} />
            <meshStandardMaterial color="#8e8e93" roughness={0.5} transparent />
          </mesh>
          <mesh ref={beam} rotation={[0, 0, Math.PI / 2]} visible={false}>
            <cylinderGeometry args={[0.35, 0.35, FIBRE_X - SOURCE[0], 16, 1, true]} />
            <meshBasicMaterial color={XRAY_COLOR} transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </mesh>
        </Pick>
        <Pick id="fibre">
          {fibres.map((g, i) => (
            <mesh key={i} geometry={g}>
              <meshStandardMaterial color={DNA_COLOR} roughness={0.5} emissive="#5a1048" transparent />
            </mesh>
          ))}
        </Pick>
        {/* the rays scattered by the fibre, toward the plate */}
        <Scatter />
        <Pick id="plate">
          <mesh position={[PLATE_X, 0, 0]} rotation={[0, -Math.PI / 2 + PLATE_TURN, 0]}>
            <planeGeometry args={[9, 15]} />
            <meshStandardMaterial color="#1c1c1e" roughness={0.8} side={THREE.DoubleSide} transparent />
          </mesh>
          <group position={[PLATE_X - 0.05, 0, 0]} rotation={[0, -Math.PI / 2 + PLATE_TURN, 0]}>
            {SPOTS.map((s, i) => (
              <sprite key={i} ref={(e) => void (spotRefs.current[i] = e)} position={[s.u, s.v, 0.05]} visible={false} renderOrder={4}>
                {/* drawn over the plate (a sprite turned to the camera would sink into it) */}
                <spriteMaterial map={tex} color={PLATE_COLOR} transparent depthWrite={false} depthTest={false} toneMapped={false} />
              </sprite>
            ))}
          </group>
        </Pick>
      </Fade>
      <Label id="xray" at={[SOURCE[0], 1.2, 0]} visible={named} />
      <Label id="fibre" at={[FIBRE_X, 4.8, 0]} visible={named} />
      <Label id="plate" at={[PLATE_X, 7.8, 0]} visible={named} />
      <Label id="xpattern" at={[PLATE_X, 3.6, 0]} visible={spotted} />
      </group>
      <HelixHint />
    </group>
  );
}

/** a few rays leaving the fibre in the directions of the spots */
function Scatter() {
  const ref = useRef<THREE.Group>(null);
  const rays = useMemo(
    () =>
      SPOTS.filter((_, i) => i % 3 === 0).map((s) => {
        const a = new THREE.Vector3(FIBRE_X, 0, 0);
        const b = new THREE.Vector3(PLATE_X, s.v, 0).add(new THREE.Vector3(0, 0, s.u).applyAxisAngle(new THREE.Vector3(0, 1, 0), PLATE_TURN));
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const len = a.distanceTo(b);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        return { mid, len, q };
      }),
    [],
  );
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = clock.get().t;
    g.visible = t > T_SPOTS[0] && t < T_SPOTS[1] + 1.5;
  });
  return (
    <group ref={ref} visible={false}>
      {rays.map((r, i) => (
        <mesh key={i} position={r.mid} quaternion={r.q}>
          <cylinderGeometry args={[0.03, 0.03, r.len, 6, 1, true]} />
          <meshBasicMaterial color={XRAY_COLOR} transparent opacity={0.25} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** the helix that gives such a picture: two strands winding round each other */
function HelixHint() {
  const strands = useMemo(
    () =>
      [0, Math.PI * 0.8].map((ph, i) => {
        const pts: Vec3[] = [];
        for (let k = 0; k <= 120; k++) {
          const y = -6 + (12 * k) / 120;
          const a = y * 1.05 + ph;
          pts.push([12 + 1.6 * Math.cos(a), y, -9 + 1.6 * Math.sin(a)]);
        }
        return tubeGeometry(`xrayHint${i}`, pts, 0.12, 8, 3);
      }),
    [],
  );
  const k = () => ramp(clock.get().t, T_HELIX_HINT[0], T_HELIX_HINT[1]);
  const shown = useAfter(T_HELIX_HINT[1]);
  return (
    <group>
      <Fade k={k}>
        <Pick id="helixhint">
          {strands.map((g, i) => (
            <mesh key={i} geometry={g}>
              <meshStandardMaterial color={i ? "#5ac8fa" : "#ff9f0a"} roughness={0.4} transparent />
            </mesh>
          ))}
        </Pick>
      </Fade>
      <Label id="helixhint" at={[12, 6.6, -9]} visible={shown} />
    </group>
  );
}
