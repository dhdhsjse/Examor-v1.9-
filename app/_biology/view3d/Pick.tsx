"use client";
// Makes what it wraps clickable as one element of the lesson: hover lights it, a click selects it (the corner window),
// a double-click dives into its level. Every copy of a kind (all the mitochondria) is one element, so they light together.

import type { ThreeEvent } from "@react-three/fiber";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { deeperOf, type Lesson } from "../core/lesson";
import { useView, view } from "../core/view";

export const LessonCtx = createContext<Lesson | null>(null);
export const useLesson = () => useContext(LessonCtx)!;

const tmp = new THREE.Color();

/** lights every material under `root` by k (0 none, 1 selected) */
export function highlight(root: THREE.Object3D, k: number) {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) {
      const u = (mat as THREE.ShaderMaterial).uniforms;
      if (u?.uHi) {
        u.uHi.value = k;
        continue;
      }
      if (mat instanceof THREE.PointsMaterial) {
        const base = (mat.userData.size ??= mat.size) as number;
        mat.size = base * (1 + 0.6 * k);
        continue;
      }
      const sm = mat as THREE.MeshStandardMaterial;
      // instances carry their own colours (the material is white): brighter, not whiter
      if (sm.userData.instanced) {
        sm.color.setScalar(1 + 0.75 * k);
        continue;
      }
      if (sm.emissive) {
        const base = (sm.userData.base ??= { e: sm.emissive.clone(), i: sm.emissiveIntensity || 1 }) as { e: THREE.Color; i: number };
        sm.emissive.copy(base.e).add(tmp.copy(sm.color).multiplyScalar(0.6 * k));
        sm.emissiveIntensity = base.i;
      }
    }
  });
}

const world = new THREE.Vector3();

/** the pointer is on the shell's edge (its surface seen side-on), not on its face */
function onRim(e: ThreeEvent<PointerEvent | MouseEvent>, rim: number): boolean {
  const n = e.face?.normal;
  if (!n) return true;
  world.copy(n).transformDirection(e.object.matrixWorld);
  return Math.abs(world.dot(e.ray.direction)) < rim;
}

export function Pick({
  id,
  rim,
  children,
}: {
  id: string;
  /** a see-through shell: only its edge answers (|cos| below this), the pointer goes through its face to what is inside */
  rim?: number;
  children: ReactNode;
}) {
  const lesson = useLesson();
  const ref = useRef<THREE.Group>(null);
  const selected = useView((s) => s.selected?.id === id);
  const hovered = useView((s) => s.hovered === id);
  const k = selected ? 1 : hovered ? 0.45 : 0;
  useEffect(() => {
    if (ref.current) highlight(ref.current, k);
  });
  const ok = (e: ThreeEvent<PointerEvent | MouseEvent>) => !view.get().moving && (rim === undefined || onRim(e, rim));
  return (
    <group
      ref={ref}
      onPointerMove={(e) => {
        if (!ok(e)) {
          if (view.get().hovered === id) view.hover(null);
          return;
        }
        e.stopPropagation();
        view.hover(id);
      }}
      onPointerOut={() => {
        if (view.get().hovered === id) view.hover(null);
      }}
      onClick={(e) => {
        if (e.delta > 4 || !ok(e)) return;
        e.stopPropagation();
        view.select(id, e.point.toArray());
      }}
      onDoubleClick={(e) => {
        if (!ok(e)) return;
        e.stopPropagation();
        const deeper = deeperOf(lesson, id, view.get().level);
        if (deeper) view.dive(deeper, e.point.toArray());
      }}
    >
      {children}
    </group>
  );
}
