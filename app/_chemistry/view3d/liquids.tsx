"use client";
// What is inside a piece of glassware, in 3D (phase 3): the liquid with its meniscus (its bottom on the level, as it is
// read), one layer over another and the droplets of a shaken emulsion, the plume of what was just poured in and not mixed yet,
// a precipitate clouding the liquid and settling on the floor, its flakes falling as it forms, grains of a solid (shrinking
// while they dissolve). Drawn in the piece's own frame, mm.

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { innerR } from "../core/vessel";
import { colourOf, insideOf, liquidGeometry, meniscusGeometry } from "./geometry";
import type { Look3D } from "./materials";

/** a small seeded random generator (the same grains every time a piece is drawn) */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number that follows its target smoothly (time constant tau, s): a level rising as liquid pours in, sinking as a pipette
 *  empties. It starts where the target is (a bench opened does not fill up again). */
export function useEased(target: number, tau = 0.3): number {
  const [shown, setShown] = useState(target);
  const cur = useRef(target);
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, dt) => {
    const d = target - cur.current;
    if (Math.abs(d) < 0.03) {
      if (cur.current !== target) {
        cur.current = target;
        setShown(target);
      }
      return;
    }
    cur.current += d * (1 - Math.exp(-dt / tau));
    if (Math.abs(cur.current - shown) > 0.08) setShown(cur.current);
    invalidate();
  });
  return shown;
}

/** a liquid: its body, its colour (and how cloudy it is) turning smoothly when it changes (an indicator at the end point) */
function Liquid({
  kind,
  level,
  from,
  color,
  cloud = 0,
  meniscus,
  warmth = 0,
}: {
  kind: string;
  level: number;
  from?: number;
  color: string;
  cloud?: number;
  meniscus: boolean;
  /** warmed (to 1) or cooled (to −1) by what reacted in it: it glows a little orange or blue */
  warmth?: number;
}) {
  const lv = Math.round(level * 20) / 20;
  const fr = from === undefined ? undefined : Math.round(from * 20) / 20;
  const geo = useMemo(() => liquidGeometry(kind, lv, fr, meniscus), [kind, lv, fr, meniscus]);
  // (its surface: the curve the eye reads a level on, a little darker, seen as a line from the side)
  const top = useMemo(() => (meniscus ? meniscusGeometry(kind, lv) : null), [kind, lv, meniscus]);
  useEffect(() => () => geo?.dispose(), [geo]);
  useEffect(() => () => top?.dispose(), [top]);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const want = useMemo(() => {
    const c = colourOf(color);
    // (a cloudy liquid, a precipitate in it or milk, hides what is behind it)
    return { color: c.color, opacity: Math.max(c.opacity, 0.3 + 0.66 * cloud) };
  }, [color, cloud]);
  // (in a narrow tube, a burette or a pipette, the meniscus is seen as a dark crescent: the line a level is read on)
  const narrow = innerR(kind, level) < 10;
  // (its height: as far as the liquid climbs the glass, at most 1.2 mm)
  const band = Math.min(1.2, innerR(kind, level) * 0.3);
  const edge = useMemo(() => want.color.clone().lerp(new THREE.Color("#2a313d"), narrow ? 0.75 : 0.45), [want, narrow]);
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, dt) => {
    const m = mat.current;
    if (!m) return;
    const k = 1 - Math.exp(-dt / 0.25);
    const far =
      Math.abs(m.color.r - want.color.r) +
      Math.abs(m.color.g - want.color.g) +
      Math.abs(m.color.b - want.color.b) +
      Math.abs(m.opacity - want.opacity);
    if (far < 0.004) return;
    m.color.lerp(want.color, k);
    m.opacity += (want.opacity - m.opacity) * k;
    invalidate();
  });
  if (!geo) return null;
  return (
    <group>
      <mesh geometry={geo} renderOrder={1} castShadow>
        <meshStandardMaterial
          ref={mat}
          color={want.color}
          transparent
          // (it does not hide what is inside it, bubbles and clouds drawn after it: it lays its colour over them)
          depthWrite={false}
          opacity={want.opacity}
          roughness={0.12}
          metalness={0}
          emissive={warmth > 0 ? "#ff7a2a" : "#4aa3ff"}
          emissiveIntensity={Math.min(1, Math.abs(warmth)) * 0.35}
        />
      </mesh>
      {/* a narrow tube's meniscus seen from the side: a dark band whose lower edge is the level read */}
      {top && narrow && (
        <mesh position={[0, lv + band / 2, 0]} renderOrder={1}>
          <cylinderGeometry args={[innerR(kind, lv) - 0.12, innerR(kind, lv) - 0.12, band, 32, 1, true]} />
          <meshBasicMaterial color={edge} transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}
      {top && (
        <mesh geometry={top} renderOrder={1}>
          <meshStandardMaterial color={edge} transparent opacity={narrow ? 0.9 : 0.55} roughness={0.2} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/** droplets of each layer in the other while a shaken emulsion has not settled (fewer as it settles) */
function Emulsion({
  kind,
  from,
  mid,
  to,
  topColor,
  bottomColor,
  amount,
}: {
  kind: string;
  from: number;
  mid: number;
  to: number;
  topColor: string;
  bottomColor: string;
  amount: number;
}) {
  const n = Math.round(70 * Math.min(1, amount));
  const sets = useMemo(() => {
    const rnd = seeded(kind.length * 977 + 13);
    const place = (y0: number, y1: number) =>
      Array.from({ length: n }, () => {
        const y = y0 + (y1 - y0) * (0.1 + 0.8 * rnd());
        const R = Math.max(0.5, innerR(kind, y) - 2.5) * Math.sqrt(rnd());
        const a = rnd() * Math.PI * 2;
        return { p: new THREE.Vector3(Math.cos(a) * R, y, Math.sin(a) * R), s: 0.9 + rnd() * 1.3 };
      });
    // (the upper liquid's droplets in the lower one, and the other way round)
    return [
      { color: topColor, at: place(from, mid) },
      { color: bottomColor, at: place(mid, to) },
    ];
  }, [kind, from, mid, to, topColor, bottomColor, n]);
  if (!n) return null;
  return (
    <group>
      {sets.map((set, k) => (
        <Instances key={k} at={set.at} color={set.color} radius={1} opacity={0.85} />
      ))}
    </group>
  );
}

/** many small round things (droplets, grains): one draw */
function Instances({
  at,
  color,
  radius,
  opacity = 1,
  shape = "sphere",
  scale = 1,
}: {
  at: { p: THREE.Vector3; s: number }[];
  color: string;
  radius: number;
  opacity?: number;
  shape?: "sphere" | "grain";
  scale?: number;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const c = useMemo(() => colourOf(color).color, [color]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    at.forEach((d, i) => {
      o.position.copy(d.p);
      o.rotation.set(d.s * 3, d.s * 5, d.s * 7);
      o.scale.setScalar(d.s * scale);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [at, scale]);
  if (!at.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, at.length]} renderOrder={1} castShadow>
      {shape === "grain" ? <dodecahedronGeometry args={[radius, 0]} /> : <sphereGeometry args={[radius, 10, 8]} />}
      <meshStandardMaterial color={c} roughness={shape === "grain" ? 0.85 : 0.2} transparent={opacity < 1} opacity={opacity} />
    </instancedMesh>
  );
}

/** the plume of what was just poured in and is not mixed in yet: a cloud under the surface, as large as its share */
function Plume({ kind, level, color, share }: { kind: string; level: number; color: string; share: number }) {
  const r = innerR(kind, Math.max(1, level - 1));
  const rx = Math.max(4, r * Math.min(0.9, 0.35 + share * 6));
  const ry = Math.max(1.6, Math.min(level * 0.45, 3 + share * 60));
  const ref = useRef<THREE.Mesh>(null);
  // (a very dark plume, concentrated permanganate, keeps its hue: seen as deep purple, not grey)
  const c = useMemo(() => {
    const col = colourOf(color).color.clone();
    const hsl = { h: 0, s: 0, l: 0 };
    col.getHSL(hsl);
    if (hsl.l < 0.3) col.setHSL(hsl.h, Math.max(hsl.s, 0.55), 0.3);
    return col;
  }, [color]);
  const invalidate = useThree((s) => s.invalidate);
  // (it billows slowly)
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    m.scale.set(rx * (1 + 0.05 * Math.sin(t * 1.3)), ry * (1 + 0.07 * Math.sin(t * 1.7 + 1)), rx * (1 + 0.05 * Math.cos(t * 1.1)));
    invalidate();
  });
  return (
    // (drawn over the liquid's front, as the diagram does: a cloud of its own colour inside it)
    <mesh ref={ref} position={[r * 0.12, level - ry - 0.5, 0]} scale={[rx, ry, rx]} renderOrder={2}>
      <sphereGeometry args={[1, 24, 16]} />
      <meshStandardMaterial
        color={c}
        emissive={c}
        emissiveIntensity={0.3}
        transparent
        opacity={0.6}
        roughness={0.6}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}

/** what lies on the floor: a precipitate settled in a low heap; grains of a solid (crystals, granules, chips), shrinking and
 *  growing a little while they dissolve */
function Solids({ kind, solids }: { kind: string; solids: NonNullable<Look3D["solids"]> }) {
  const { floor } = insideOf(kind);
  const groups = useMemo(() => {
    const rnd = seeded(kind.length * 131 + 7);
    return solids.map((s, j) => {
      const n = Math.min(s.ppt ? 18 : 40, 3 + Math.round(s.g * (s.ppt ? 8 : 4)));
      const R = Math.max(1, innerR(kind, floor + 2) - 2.5);
      const heap = s.ppt ? Math.min(6, 0.6 + s.g * 14) : 0;
      const at = Array.from({ length: n }, () => {
        const u = Math.sqrt(rnd());
        const a = rnd() * Math.PI * 2;
        const y = floor + 1 + heap * (1 - u) * 0.9 + rnd() * (s.ppt ? 0.6 : 2.2);
        return { p: new THREE.Vector3(Math.cos(a) * R * u, y, Math.sin(a) * R * u), s: 0.7 + rnd() * 0.6 };
      });
      return { key: j, s, at, heap, R };
    });
  }, [kind, floor, solids]);
  return (
    <group>
      {groups.map(({ key, s, at, heap, R }) => (
        <group key={key}>
          {s.ppt && heap > 0.3 && <Heap floor={floor} R={R} h={heap} color={s.color} />}
          {s.dissolving ? <Dissolving at={at} color={s.color} /> : <Instances at={at} color={s.color} radius={1.4} shape="grain" />}
        </group>
      ))}
    </group>
  );
}

/** a precipitate settled on the floor: a low mound */
function Heap({ floor, R, h, color }: { floor: number; R: number; h: number; color: string }) {
  const geo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, floor + h),
      new THREE.Vector2(R * 0.5, floor + h * 0.75),
      new THREE.Vector2(R, floor + 0.3),
      new THREE.Vector2(R, floor),
      new THREE.Vector2(0, floor),
    ];
    return new THREE.LatheGeometry(pts, 36);
  }, [floor, R, h]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} renderOrder={1} receiveShadow>
      <meshStandardMaterial color={colourOf(color).color} roughness={1} />
    </mesh>
  );
}

/** grains dissolving: they breathe smaller and back while the liquid takes them (realistic mixing) */
function Dissolving({ at, color }: { at: { p: THREE.Vector3; s: number }[]; color: string }) {
  const ref = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    g.scale.setScalar(0.85 + 0.15 * Math.sin(clock.elapsedTime * 2.2));
    invalidate();
  });
  return (
    <group ref={ref}>
      <Instances at={at} color={color} radius={1.4} shape="grain" opacity={0.85} />
    </group>
  );
}

/** a precipitate forming: flakes appear in the upper part of the liquid and drift down to the floor, once */
function Flakes({ kind, level, color }: { kind: string; level: number; color: string }) {
  const { floor } = insideOf(kind);
  const ref = useRef<THREE.InstancedMesh>(null);
  const start = useRef<number | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  const flakes = useMemo(() => {
    const rnd = seeded(level * 1000);
    return Array.from({ length: 16 }, () => {
      const y0 = level - 1.5 - rnd() * 0.45 * (level - floor);
      const R = Math.max(1, Math.min(innerR(kind, y0), innerR(kind, floor + 1)) - 2.5) * Math.sqrt(rnd());
      const a = rnd() * Math.PI * 2;
      return { x: Math.cos(a) * R, z: Math.sin(a) * R, y0, dur: 1.5 + rnd() * 1.4, delay: rnd() * 0.9, s: 0.8 + rnd() * 0.6 };
    });
  }, [kind, level, floor]);
  const c = useMemo(() => colourOf(color).color, [color]);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    start.current ??= clock.elapsedTime;
    const t = clock.elapsedTime - start.current;
    const o = new THREE.Object3D();
    let busy = false;
    flakes.forEach((f, i) => {
      const u = Math.max(0, Math.min(1, (t - f.delay) / f.dur));
      if (u < 1) busy = true;
      o.position.set(f.x + Math.sin(u * 6 + i) * 1.2, f.y0 - (f.y0 - floor - 1) * u * u, f.z);
      o.scale.setScalar(u >= 1 ? 0.0001 : f.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    if (busy) invalidate();
  });
  if (level - floor < 4) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, flakes.length]} renderOrder={1}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial color={c} roughness={0.9} />
    </instancedMesh>
  );
}

/** everything inside a piece of glassware */
export function Contents({ kind, v }: { kind: string; v: Look3D }) {
  // (the levels shown follow the real ones smoothly: what is poured in rises, what is let out sinks)
  const lTo = useEased(v.liquid?.level ?? 0);
  const uTo = useEased(v.under?.level ?? 0);
  const L = v.liquid && { ...v.liquid, level: lTo };
  const U = v.under && { ...v.under, level: uTo };
  // (glassware tipped to pour: the liquid in it is not drawn, as in the diagram)
  if (v.tilted) return null;
  return (
    <group>
      {U && <Liquid kind={kind} level={U.level} color={U.color} cloud={U.cloud} meniscus={false} />}
      {L && <Liquid kind={kind} level={L.level} from={L.from ?? U?.level} color={L.color} cloud={L.cloud} meniscus={!L.flat} warmth={v.warmth} />}
      {L && U && (v.emulsion ?? 0) > 0.02 && (
        <Emulsion kind={kind} from={insideOf(kind).floor} mid={U.level} to={L.level} topColor={L.color} bottomColor={U.color} amount={v.emulsion!} />
      )}
      {L && v.plume && v.plume.share > 0.002 && L.level > 2 && <Plume kind={kind} level={L.level} color={v.plume.color} share={v.plume.share} />}
      {v.solids && v.solids.length > 0 && <Solids kind={kind} solids={v.solids} />}
      {L && v.forming && <Flakes key={v.forming.n} kind={kind} level={L.level} color={v.forming.color} />}
    </group>
  );
}
