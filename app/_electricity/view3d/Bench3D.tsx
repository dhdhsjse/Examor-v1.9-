"use client";
// Electricity Lab: the 3D bench — table, lights, parts, cables, camera (free orbit).
import { Environment, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { defOf, propOf } from "../catalog/parts";
import { type Coupling, coupled } from "../catalog/alternating";
import { analyze, scopeTraces } from "../core/ac";
import { scopeHistory } from "../core/clock";
import { BB_COLS, BB_MAIN_ROWS, BB_PITCH, type BenchDoc, type Part, TABLE, type TerminalId, isHole, rotXZ, rowZ } from "../core/doc";
import { canPlace, terminalWorld, usedHoles } from "../core/geometry";
import { type Solution, reader } from "../core/solver";
import { benchStore, edit } from "../core/store";
import type { HouseReadings } from "../catalog/house";
import type { V3 } from "../core/field";
import { Cable, PLUG_H, PreviewCable } from "./cables3d";
import { type Focus, type Pose, type Zoom, focusPose, partBox } from "./camera";
import HouseCanvas, { afterFirstFrame } from "./House3D";
import { RHEOSTAT_TRACK } from "./instruments3d";
import { type Handlers, Part3D } from "./parts3d";
import { photoView, useBenchBackground } from "./photo";
import { labelTexture, matTexture } from "./textures";

export type Selection = { kind: "part" | "wire"; id: string } | null;

export interface BenchProps {
  doc: BenchDoc;
  /** the circuit now (average over a period for fast AC) */
  sol: Solution;
  /** effective values (same as sol for DC) */
  rms: Solution;
  /** fast alternating current on the bench: glowing follows effective values */
  acFast: boolean;
  /** bench time, on benches whose circuit follows the clock (capacitors, coils): the scope scrolls */
  clockT: number | null;
  selected: Selection;
  pending: TerminalId | null;
  dots: boolean;
  quality: "high" | "low";
  viewKey: number;
  /** a house bench: the installation, its readings and the energy counted */
  house?: { part: Part; r: HouseReadings; kwh: number };
  /** the magnetic field on the bench now */
  field: (at: V3) => V3;
  /** the part looked at closely, and from which side (null: the bench as it was before) */
  focus: Focus | null;
  /** the camera moved nearer or further (the buttons; the wheel zooms where the pointer is) */
  zoom: Zoom | null;
  onSelect: (s: Selection) => void;
  onTerminal: (t: TerminalId) => void;
  onToggleSwitch: (id: string) => void;
  onBackground: () => void;
  /** a part double-clicked: look at it closely */
  onFocusPart: (id: string) => void;
  /** the table double-clicked */
  onBackgroundDouble: () => void;
  /** the first picture is on screen (the loading screen can go) */
  onShown?: () => void;
}

const CAMERA_HOME: [number, number, number] = [-4, 43, 54];
const TARGET_HOME: [number, number, number] = [-4, 0, 0];

export default function Bench3D(props: BenchProps) {
  if (props.house) return <HouseCanvas {...props.house} quality={props.quality} viewKey={props.viewKey} onShown={props.onShown} />;
  return <TableBench {...props} />;
}

function TableBench(props: BenchProps) {
  const anyCurrent = props.doc.wires.some((w) => Math.abs(props.sol.el.get(`wire:${w.id}`)?.i ?? 0) > 1e-4);
  // turning motors and burning steel wool keep the picture moving
  const moving = props.doc.parts.some((p) => {
    const def = defOf(p.kind);
    const r = reader(props.sol, p.id);
    return !!def?.speed?.(p, r) || (p.kind === "steelwool" && (def?.glow?.(p, r) ?? 0) > 0.3);
  });
  const animate = props.pending !== null || moving || (props.dots && anyCurrent);
  const high = props.quality === "high";
  return (
    <Canvas
      shadows={high}
      dpr={high ? [1, 2] : 1}
      frameloop={animate ? "always" : "demand"}
      camera={{ position: CAMERA_HOME, fov: 34, near: 1, far: 800 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      onCreated={() => afterFirstFrame(props.onShown)}
    >
      <Scene {...props} high={high} />
    </Canvas>
  );
}

const snap = (n: number) => Math.round(n * 2) / 2;

function Scene(props: BenchProps & { high: boolean }) {
  const { doc, sol, selected, pending, onSelect } = props;
  const { parts, wires } = doc;
  const { camera, gl, get } = useThree();
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;

  /** orbit on/off while something is dragged (read from the store: hook values must not be modified) */
  const setOrbit = useCallback(
    (on: boolean) => {
      const c = get().controls as OrbitControlsImpl | null;
      if (c) c.enabled = on;
    },
    [get],
  );

  // the photo for exams reads this canvas
  useEffect(() => {
    const canvas = gl.domElement;
    photoView.register(canvas, () => get().invalidate());
    return () => photoView.unregister(canvas);
  }, [gl, get]);

  // a narrower bench (the schematic panel open) zooms out so the same width of table stays in view
  const size = useThree((s) => s.size);
  useEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.zoom = Math.min(1, size.width / Math.max(1, size.height) / 1.55);
    cam.updateProjectionMatrix();
    get().invalidate();
  }, [size, get]);

  // Focus: fly the camera to a part (seen from the side asked), back to where it was when the focus ends
  const flyTo = useRef<Pose | null>(null);
  const before = useRef<Pose | null>(null);
  const groups = useRef(new Map<string, THREE.Object3D>());
  const groupRef = useCallback(
    (id: string) => (o: THREE.Object3D | null) => {
      if (o) groups.current.set(id, o);
      else groups.current.delete(id);
    },
    [],
  );
  useEffect(() => {
    const c = get().controls as OrbitControlsImpl | null;
    const cam = get().camera as THREE.PerspectiveCamera;
    const f = props.focus;
    if (!f) {
      if (before.current) flyTo.current = before.current;
      before.current = null;
      get().invalidate();
      return;
    }
    const p = parts.find((q) => q.id === f.id);
    const obj = groups.current.get(f.id);
    const box = obj && partBox(obj);
    if (!p || !box || !c) return;
    if (!before.current) before.current = { pos: cam.position.clone(), target: c.target.clone() };
    const host = p.host ? parts.find((q) => q.id === p.host) : undefined;
    flyTo.current = focusPose(box, f.view, host ? host.rot : p.rot, cam);
    get().invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.focus]);
  // the zoom buttons: nearer to (or further from) what the camera turns around
  useEffect(() => {
    const c = get().controls as OrbitControlsImpl | null;
    if (!props.zoom || !c) return;
    const from = flyTo.current ?? { pos: get().camera.position.clone(), target: c.target.clone() };
    const off = from.pos.clone().sub(from.target);
    const len = Math.max(c.minDistance, Math.min(c.maxDistance, off.length() * props.zoom.k));
    flyTo.current = { target: from.target.clone(), pos: from.target.clone().addScaledVector(off.normalize(), len) };
    get().invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.zoom]);
  useFrame((_, dt) => {
    const f = flyTo.current;
    const c = get().controls as OrbitControlsImpl | null;
    if (!f || !c) return;
    const k = Math.min(1, dt * 6);
    get().camera.position.lerp(f.pos, k);
    c.target.lerp(f.target, k);
    c.update();
    if (get().camera.position.distanceTo(f.pos) < 0.02 && c.target.distanceTo(f.target) < 0.02) flyTo.current = null;
    get().invalidate();
  });
  // turning the camera by hand stops a flight under way
  useEffect(() => {
    const el = gl.domElement;
    const stop = () => (flyTo.current = null);
    el.addEventListener("pointerdown", stop);
    el.addEventListener("wheel", stop, { passive: true });
    return () => {
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("wheel", stop);
    };
  }, [gl]);

  useEffect(() => {
    flyTo.current = null;
    before.current = null;
    camera.position.set(...CAMERA_HOME);
    controls?.target.set(...TARGET_HOME);
    controls?.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.viewKey]);

  // Test hook (development only): where things are on screen, so e2e scripts can click them.
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const w = window as unknown as { __elec?: unknown };
    const toScreen = (x: number, y: number, z: number) => {
      const v = new THREE.Vector3(x, y, z).project(camera);
      const r = gl.domElement.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    };
    w.__elec = {
      parts: () => parts.map((p) => ({ id: p.id, kind: p.kind, label: p.label, x: p.x, z: p.z, host: p.host, col: p.col, row: p.row, state: p.state })),
      wires: () => wires.map((q) => `${q.a} -> ${q.b}`),
      project: (t: string) => {
        const at = terminalWorld(parts, t);
        if (!at) return null;
        const stack = isHole(t) ? 0 : wires.filter((q) => q.a === t || q.b === t).length;
        return toScreen(at[0], at[1] + (isHole(t) ? 0.03 : stack ? PLUG_H * stack - 0.6 : 0.4), at[2]);
      },
      projectWorld: toScreen,
      /** where the camera is and what it turns around */
      camera: () => ({ pos: camera.position.toArray(), target: (get().controls as OrbitControlsImpl | null)?.target.toArray() ?? null }),
      /** a board part's body on screen */
      projectBoardPart: (id: string) => {
        const p = parts.find((q) => q.id === id);
        const host = p && parts.find((q) => q.id === p.host);
        if (!p || !host || p.col === undefined) return null;
        const span = Math.max(...(defOf(p.kind)?.legs ?? []).map((l) => l.dc));
        const [dx, dz] = rotXZ((p.col + span / 2 - (BB_COLS - 1) / 2) * BB_PITCH, rowZ(p.row!), host.rot);
        return toScreen(host.x + dx, 1.2 + (p.kind === "led" ? 1.2 : 0.55), host.z + dz);
      },
    };
  }, [parts, wires, camera, gl, get]);

  /** a drag on the table plane at height y: calls `move` with the hit point; `onClick` when the pointer did not move */
  const drag = useCallback(
    (e: ThreeEvent<PointerEvent>, y: number, start: (hit: THREE.Vector3) => (hit: THREE.Vector3) => void, onClick: () => void) => {
      if (e.button !== 0) return;
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
      const hit = new THREE.Vector3();
      if (!e.ray.intersectPlane(plane, hit)) return;
      const move = start(hit.clone());
      const sx = e.nativeEvent.clientX;
      const sy = e.nativeEvent.clientY;
      setOrbit(false);
      const ray = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      let moved = false;
      const onMove = (ev: PointerEvent) => {
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        if (!moved) benchStore.begin();
        moved = true;
        document.body.style.cursor = "grabbing";
        const r = gl.domElement.getBoundingClientRect();
        ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        if (ray.ray.intersectPlane(plane, hit)) move(hit);
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        setOrbit(true);
        document.body.style.cursor = "";
        if (moved) benchStore.end();
        else onClick();
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [camera, gl, setOrbit],
  );

  const onPartDown = useCallback<Handlers["onPartDown"]>(
    (part, e, onClick) => {
      drag(
        e,
        0,
        (hit0) => {
          const off = { x: part.x - hit0.x, z: part.z - hit0.z };
          const lim = { x: TABLE.w / 2 - 6, z: TABLE.d / 2 - 5 };
          onSelect({ kind: "part", id: part.id });
          return (hit) =>
            benchStore.live((d) =>
              edit.movePart(d, part.id, {
                x: snap(Math.max(-lim.x, Math.min(lim.x, hit.x + off.x))),
                z: snap(Math.max(-lim.z, Math.min(lim.z, hit.z + off.z))),
              }),
            );
        },
        onClick ?? (() => onSelect({ kind: "part", id: part.id })),
      );
    },
    [drag, onSelect],
  );

  const onBoardPartDown = useCallback<Handlers["onBoardPartDown"]>(
    (part, e) => {
      const host = parts.find((p) => p.id === part.host);
      const hostDef = host && defOf(host.kind);
      if (!host || !hostDef?.plate) return;
      const span = Math.max(...(defOf(part.kind)?.legs ?? []).map((l) => l.dc));
      drag(
        e,
        hostDef.plate.h,
        () => {
          onSelect({ kind: "part", id: part.id });
          return (hit) => {
            const [lx, lz] = rotXZ(hit.x - host.x, hit.z - host.z, ((4 - host.rot) % 4) as Part["rot"]);
            const col = Math.round(lx / BB_PITCH + (BB_COLS - 1) / 2 - span / 2);
            let row = BB_MAIN_ROWS[0];
            for (const r of BB_MAIN_ROWS) if (Math.abs(rowZ(r) - lz) < Math.abs(rowZ(row) - lz)) row = r;
            const d = benchStore.get().doc;
            const me = d.parts.find((p) => p.id === part.id);
            if (me && canPlace(d.parts, d.wires, me, host.id, col, row)) benchStore.live((dd) => edit.movePart(dd, part.id, { col, row }));
          };
        },
        () => onSelect({ kind: "part", id: part.id }),
      );
    },
    [drag, onSelect, parts],
  );

  /** the rheostat's slider follows the pointer along its track */
  const onSlide = useCallback<Handlers["onSlide"]>(
    (part, e) => {
      const y = (defOf(part.kind)?.plate?.h ?? 1) + 3.8;
      drag(
        e,
        y,
        () => (hit) => {
          const [lx] = rotXZ(hit.x - part.x, hit.z - part.z, ((4 - part.rot) % 4) as Part["rot"]);
          const pos = Math.round(Math.max(0, Math.min(1, (lx - RHEOSTAT_TRACK.from) / (RHEOSTAT_TRACK.to - RHEOSTAT_TRACK.from))) * 100) / 100;
          benchStore.live((d) => edit.setProp(d, part.id, "pos", pos));
        },
        () => onSelect({ kind: "part", id: part.id }),
      );
    },
    [drag, onSelect],
  );

  const { onTerminal } = props;
  const onHole = useCallback(
    (boardId: string, hole: string) => {
      const owner = parts.find((p) => p.host === boardId && p.col !== undefined && defOf(p.kind)?.legs && usedHoles([p], [], boardId).has(hole));
      if (owner) return onSelect({ kind: "part", id: owner.id });
      if (usedHoles(parts, wires, boardId).has(hole) && pending !== `${boardId}:${hole}`) return;
      onTerminal(`${boardId}:${hole}`);
    },
    [parts, wires, pending, onSelect, onTerminal],
  );

  const handlers: Handlers = useMemo(
    () => ({ onPartDown, onBoardPartDown, onHole, onTerminal, onToggleSwitch: props.onToggleSwitch, onSlide }),
    [onPartDown, onBoardPartDown, onHole, onTerminal, props.onToggleSwitch, onSlide],
  );

  const cables = useMemo(() => {
    const count = new Map<string, number>();
    const stack = (t: string) => {
      const k = count.get(t) ?? 0;
      count.set(t, k + 1);
      return k;
    };
    return wires.flatMap((w) => {
      const a = terminalWorld(parts, w.a);
      const b = terminalWorld(parts, w.b);
      if (!a || !b) return [];
      return [{ w, a, b, sa: isHole(w.a) ? 0 : stack(w.a), sb: isHole(w.b) ? 0 : stack(w.b) }];
    });
  }, [parts, wires]);

  // oscilloscopes: their traces over their time window
  const clockT = props.clockT;
  const traces = useMemo(() => {
    const m = new Map<string, number[][]>();
    // AC coupling takes away each input's true average (over a period of the bench's alternating sources)
    let avg: Solution | null = null;
    for (const p of parts) {
      if (p.kind !== "oscilloscope") continue;
      const tdiv = Number(propOf(p, "tdiv"));
      const raw =
        clockT !== null
          ? // what the inputs did over the last ten divisions of bench time
            ["y1", "y2"].map((k) => {
              const to = Math.max(clockT, 10 * tdiv);
              return scopeHistory.window(`${p.id}:${k}`, to - 10 * tdiv, to, 240);
            })
          : scopeTraces(parts, wires, p, tdiv, ["y1", "y2"]);
      const couplings = ["c1", "c2"].map((k) => String(propOf(p, k)) as Coupling);
      if (clockT === null && couplings.includes("AC")) avg ??= analyze(parts, wires).avg;
      m.set(
        p.id,
        raw.map((tr, k) => coupled(tr, couplings[k], avg?.el.get(`${p.id}:y${k + 1}`)?.u)),
      );
    }
    return m;
  }, [parts, wires, clockT]);

  const boardUse = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const p of parts) if (p.kind === "breadboard") m.set(p.id, usedHoles(parts, wires, p.id));
    return m;
  }, [parts, wires]);

  const pendingAt = pending ? terminalWorld(parts, pending) : null;
  const pendingStack = pending ? wires.filter((w) => w.a === pending || w.b === pending).length : 0;
  const mat = useMemo(() => matTexture(), []);
  const onWireDown = useCallback((id: string) => onSelect({ kind: "wire", id }), [onSelect]);

  const backdrop = useBenchBackground();
  const background = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return; // that was a camera drag
    props.onBackground();
  };
  const { onFocusPart } = props;
  const onPartDouble = useCallback(
    (id: string) => (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onFocusPart(id);
    },
    [onFocusPart],
  );

  return (
    <>
      <color attach="background" args={[backdrop]} />
      <hemisphereLight args={["#ffffff", "#c3cbd8", 0.75]} />
      <directionalLight
        position={[34, 72, 38]}
        intensity={1.7}
        castShadow={props.high}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={50}
        shadow-camera-bottom={-50}
        shadow-camera-near={10}
        shadow-camera-far={200}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      {props.high && (
        <Environment resolution={128} frames={1}>
          <Lightformer intensity={0.8} position={[0, 40, 0]} rotation-x={Math.PI / 2} scale={[90, 90, 1]} />
          <Lightformer intensity={0.4} position={[-50, 15, 10]} rotation-y={Math.PI / 2} scale={[60, 14, 1]} />
          <Lightformer intensity={0.4} position={[50, 15, -10]} rotation-y={-Math.PI / 2} scale={[60, 14, 1]} />
        </Environment>
      )}

      <group onClick={background} onDoubleClick={() => props.onBackgroundDouble()}>
        <RoundedBox args={[TABLE.w, 3, TABLE.d]} radius={1.2} smoothness={4} position={[0, -1.5, 0]} receiveShadow>
          <meshStandardMaterial color="#f3eee6" roughness={0.85} />
        </RoundedBox>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[80, 50]} />
          <meshStandardMaterial map={mat} roughness={0.95} />
        </mesh>
        <NorthMark />
      </group>

      {parts.map((p) => {
        const def = defOf(p.kind);
        return (
          <group key={p.id} ref={groupRef(p.id)} onDoubleClick={onPartDouble(p.id)}>
            <Part3D
              part={p}
              parts={parts}
              h={handlers}
              v={{
                selected: selected?.kind === "part" && selected.id === p.id,
                pending,
                glow: def?.glow?.(p, reader(props.acFast ? props.rms : sol, p.id)) ?? 0,
                shorted: sol.shortCircuit.includes(p.id),
                used: boardUse.get(p.id),
                speed: def?.speed?.(p, reader(sol, p.id)) ?? 0,
                reading: def?.reading?.(p, reader(sol, p.id), props.field, reader(props.rms, p.id)),
                traces: traces.get(p.id),
                field: props.field,
                current: sol.el.get(p.id)?.i ?? 0,
                limited: sol.limited.includes(p.id),
                supplyCurrent: p.kind === "supply" ? -(sol.el.get(p.id)?.i ?? 0) : undefined,
              }}
            />
          </group>
        );
      })}

      {cables.map(({ w, a, b, sa, sb }) => (
        <Cable
          key={w.id}
          id={w.id}
          termA={w.a}
          termB={w.b}
          a={a}
          b={b}
          holeA={isHole(w.a)}
          holeB={isHole(w.b)}
          stackA={sa}
          stackB={sb}
          color={w.color}
          selected={selected?.kind === "wire" && selected.id === w.id}
          current={sol.el.get(`wire:${w.id}`)?.i ?? 0}
          dots={props.dots}
          onDown={onWireDown}
          onTerminal={props.onTerminal}
        />
      ))}

      {pending && pendingAt && (
        <PreviewCable
          from={isHole(pending) ? pendingAt : [pendingAt[0], pendingAt[1] + PLUG_H * pendingStack, pendingAt[2]]}
          hole={isHole(pending)}
        />
      )}

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.12}
        minDistance={3}
        zoomToCursor
        maxDistance={200}
        maxPolarAngle={Math.PI / 2 - 0.08}
        target={TARGET_HOME}
      />
    </>
  );
}

/** where north is on the bench (the Earth's field points that way): an arrow at the back of the mat */
function NorthMark() {
  const tex = useMemo(() => labelTexture("N", "#c93636", 800), []);
  return (
    <group position={[36, 0.05, -21]} raycast={() => null}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.2]}>
        <planeGeometry args={[0.5, 3]} />
        <meshBasicMaterial color="#c93636" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.9]}>
        <circleGeometry args={[0.9, 3, Math.PI / 2]} />
        <meshBasicMaterial color="#c93636" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2.8]}>
        <planeGeometry args={[3, 1.5]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}
