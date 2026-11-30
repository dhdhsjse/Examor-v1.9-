"use client";
// The chemistry bench in 3D: the same bench as the diagram (same store, same rules), seen in depth. Every piece stands in
// one row along the table (x), as in the diagram; the camera orbits freely. Dragging moves a piece along the row and up or
// down (the plane z = 0), and it lands by the diagram's rules (on, in, held, mounted). World units are cm.

import { Environment, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { hasStopcock, specOf } from "../catalog/glass";
import { boxOf, descendants, isInverted, layout, type Drop, type Item, type Override, type Pose } from "../core/bench";
import type { Body } from "../core/bodies";
import { clashes, settleDrops, worldOf } from "../core/collide";
import { volumeOf } from "../core/contents";
import { balanceReading, formatReading, PORTS, QUANTITY, readSensor, sensorOnPort } from "../core/instruments";
import { solve } from "../core/circuit";
import { collected } from "../core/gas";
import { DEFAULT_T } from "../core/heat";
import { SOLIDS } from "../core/solids";
import { bottleLabel } from "../core/labels";
import { layersOf } from "../core/layers";
import { bulkOf } from "../core/mixing";
import { receiverOf, underTip } from "../core/pour";
import { pourFromRecipe, recipeOf } from "../core/reagents";
import { newBench, type LabSnapshot } from "../core/store";
import { actions } from "../core/useLab";
import { brimOf, holdsLiquid, innerR, levelAt } from "../core/vessel";
import { cloudinessOf, colorOf, paperColor } from "../core/measure";
import { useI18n } from "../i18n";
import { drainCount, formationCount, fresh } from "../ui/formation";
import { clouded, DROPPER_STOCK, labelOf, layerColor, liquidColor, meterText, subscript, TROUGH_WATER, type PourView, type Tool } from "../ui/Scene";
import { ui, useUi } from "../ui/uiState";
import { colourOf, MM } from "./geometry";
import { tagTexture } from "./textures";
import { ACCENT, Model, MODELLED, type Look3D } from "./models";
import { backdropTexture } from "./textures";
import { GLASS, glassFor } from "./materials";
import { bodiesBox, focusPose, levelPose } from "./camera";
import { defaultView, type Focus } from "./focus";
import { Grains, Landing, Mover, Puddles, Stream as PourStream, type Tilt } from "./pouring";
import { DeliveryTube, PendingLine, rounded, SensorCable, Wire, type P3 } from "./connections";
import { Billows, Bubbles, DropsAlong, Flash, Flying, Wisps } from "./effects";
import { flameColour, inFlame } from "../core/flame";
import { boils } from "../core/evaporation";
import { stopperIn } from "../core/gas";
import { surroundingsOf } from "../core/heat";
import { pressureInlet, stopperHoles, syringeInlet } from "../ui/draw";
import { cablesOf, plugOf as leadPlug, terminalAt as leadTerminal, wiresOf } from "./leads";
import { holesOf, isStopper } from "../core/gas";
import { depthOfBox } from "../core/bodies";

// a pipette's emptyings (drainCount counts them): when the last one began, and the colour it let out
const drains = new Map<string, { n: number; at: number; color?: string }>();
function drainSeen(id: string, n: number): { n: number; at: number; color?: string } | null {
  if (!n) return null;
  const was = drains.get(id);
  if (!was || was.n !== n) drains.set(id, { n, at: Date.now() });
  return drains.get(id)!;
}

/** the outer radius of a piece's mouth (its neck, its cap), mm: how far it reaches down past its mouth when tipped */
function neckOf(kind: string): number {
  const s = specOf(kind);
  switch (s.family) {
    case "bottle":
      return (s.w / 2) * 0.44;
    case "dropper":
      return (s.w / 2) * 0.42;
    case "washBottle":
      return 14;
    case "jar":
      return s.w / 2;
    default:
      return holdsLiquid(kind) ? innerR(kind, s.h - 1) + 1.5 : s.w / 2;
  }
}

// the splints' pops (counted in the events): when the last one was seen
let pop = { n: -1, at: 0 };
function popSeen(n: number): number | null {
  if (pop.n === -1) pop = { n, at: 0 };
  else if (n > pop.n) pop = { n, at: Date.now() };
  else pop.n = n;
  return pop.at || null;
}

/** what the bench around the 3D view asks of it */
export interface Bench3DApi {
  /** a screen point (client px) on the bench's row, mm (x along the table, y up); null off the row */
  toBench(clientX: number, clientY: number): { x: number; y: number } | null;
  /** the middle of what is looked at, mm */
  center(): { x: number; y: number };
  /** nearer (f < 1) or further (f > 1) */
  zoom(f: number): void;
  /** everything in view */
  fit(): void;
  /** a photo of the bench as it is seen (on a light background, like the Electricity Lab's), cropped round the pieces */
  photo(): Promise<{ url: string; blob: Blob; w: number; h: number } | null>;
}

export interface Bench3DProps {
  snap: LabSnapshot;
  tool: Tool;
  pour?: PourView | null;
  flowFrom?: string | null;
  dark?: boolean;
  /** Zoom to fit was asked for */
  fitTick: number;
  apiRef: MutableRefObject<Bench3DApi | null>;
  onPick?: (id: string | null) => void;
  onConnect?: (id: string | null, at: { x: number; b: number }) => void;
  /** the piece looked at closely, and from which side (null: the bench as it was before) */
  focus?: Focus | null;
  /** a piece double-clicked (looked at closely), or the table (back to the bench) */
  onFocus?: (id: string | null) => void;
  /** how finely it draws: low for weak computers (no shadows, no reflections, one pixel per pixel) */
  quality?: "high" | "low";
}

const FOV = 30;
/** the camera looks a little down on the bench, a little from the left */
const VIEW_DIR = new THREE.Vector3(-0.22, 0.3, 1).normalize();

export default function Bench3D(props: Bench3DProps) {
  const high = props.quality !== "low";
  return (
    <Canvas
      // (a new canvas when the quality changes: shadows are set up when it starts)
      key={high ? "high" : "low"}
      shadows={high}
      dpr={high ? [1, 2] : 1}
      frameloop="demand"
      camera={{ position: [0, 40, 160], fov: FOV, near: 1, far: 3000 }}
      // (low: no smoothing of edges — the costliest part on a weak graphics card; the photo copies the picture as soon as it
      // is drawn, so it need not be kept between frames)
      gl={{ antialias: high, preserveDrawingBuffer: false, powerPreference: "high-performance" }}
      onPointerMissed={(e) => {
        if (e.type !== "click") return;
        if (props.tool === "pour") props.onPick?.(null);
        else if (props.tool === "connect") props.onConnect?.(null, { x: 0, b: 0 });
        else {
          actions.select([]);
          ui.set({ cable: null, tube: null, wire: null });
        }
      }}
      data-testid="bench-3d"
    >
      <World {...props} />
    </Canvas>
  );
}

interface DragState {
  start: THREE.Vector3;
  sx: number;
  sy: number;
  moved: boolean;
  clicked: string;
  roots: { id: string; x: number; b: number; dir: 1 | -1; slideOn?: string }[];
}

function World({ snap, tool, pour, flowFrom, dark, fitTick, apiRef, onPick, onConnect, focus, onFocus, quality }: Bench3DProps) {
  const tableMat = useRef<THREE.MeshPhysicalMaterial>(null);
  const high = quality !== "low";
  const { t, lang } = useI18n();
  const { camera, gl, get, invalidate } = useThree();
  // (low quality: the glass without its clear coat)
  useEffect(() => {
    glassFor(high ? "high" : "low");
    invalidate();
  }, [high, invalidate]);
  const uiNow = useUi();
  const { bench, selection } = snap;
  const items = bench.items;
  const realistic = bench.mixing === "realistic";
  const clockPlaying = snap.clock.playing;
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const [preview, setPreview] = useState<{ overrides: Map<string, Override>; drops: Drop[]; moving: Set<string> } | null>(null);
  const poses = useMemo(() => layout(items, preview?.overrides), [items, preview]);
  // every piece's depth and solid bodies (core/bodies.ts): what is drawn is where it is for the physics
  const world = useMemo(() => worldOf(items, poses), [items, poses]);
  const zOf = (id: string) => world.depth.get(id) ?? 0;
  const drag = useRef<DragState | null>(null);
  const [pointer, setPointer] = useState<P3 | null>(null);

  // ---- the row's plane, and screen points on it ----
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const onRow = useCallback(
    (clientX: number, clientY: number): THREE.Vector3 | null => {
      const r = gl.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = new THREE.Vector3();
      return ray.ray.intersectPlane(plane, hit) ? hit : null;
    },
    [camera, gl, plane, ray],
  );

  // ---- the camera: fit everything, fly to a piece, zoom ----
  const flight = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const controls = () => get().controls as OrbitControlsImpl | null;
  const frame = useCallback(
    (x0: number, x1: number, y0: number, y1: number, dir = VIEW_DIR) => {
      const aspect = gl.domElement.clientWidth / Math.max(1, gl.domElement.clientHeight);
      const w = (x1 - x0) * MM;
      const h = (y1 - y0) * MM;
      const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const dist = Math.max(h / (2 * half), w / (2 * half * aspect)) * 1.18 + 20;
      const target = new THREE.Vector3(((x0 + x1) / 2) * MM, ((y0 + y1) / 2) * MM, 0);
      flight.current = { pos: target.clone().addScaledVector(dir, dist), target };
      invalidate();
    },
    [gl, invalidate],
  );
  const fitAll = useCallback(() => {
    const ps = layout(items);
    if (!items.length) return frame(-300, 500, 0, 400);
    const bs = items.map((i) => boxOf(i, ps.get(i.id)!));
    frame(Math.min(...bs.map((b) => b.x0)) - 30, Math.max(...bs.map((b) => b.x1)) + 30, 0, Math.max(...bs.map((b) => b.y1)) + 20);
  }, [items, frame]);
  /** a piece double-clicked: the bench asks to look at it (or it is looked at here, with no bench round) */
  const focusOn = (id: string) => (onFocus ? onFocus(id) : flyTo(id, defaultView(items, id)));
  /** the camera's pose before the first piece was looked at: it flies back there after */
  const before = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  /** the camera to a piece seen from a side, or at eye level with its liquid */
  const flyTo = (id: string, view: Focus["view"]) => {
    const it = byId.get(id);
    const p = poses.get(id);
    const box = bodiesBox(world.bodies.get(id) ?? []);
    if (!it || !p || !box) return;
    const cam = camera as THREE.PerspectiveCamera;
    const c = controls();
    if (c && !before.current) before.current = { pos: camera.position.clone(), target: c.target.clone() };
    const mL = volumeOf(it.content);
    if (view === "level" && holdsLiquid(it.kind) && mL > 0 && !p.lying) {
      const y = p.b + levelAt(it.kind, Math.min(mL, brimOf(it.kind)));
      flight.current = levelPose(p.x, y, zOf(id), cam);
    } else flight.current = focusPose(box, view === "level" ? "front" : view, cam);
    invalidate();
  };
  // the bench's focus: fly to the piece from the side asked for; ended, fly back to where the camera was
  const seenFocus = useRef<Focus | null>(null);
  useEffect(() => {
    const was = seenFocus.current;
    seenFocus.current = focus ?? null;
    if (focus && (focus.id !== was?.id || focus.view !== was?.view || focus.n !== was?.n)) flyTo(focus.id, focus.view);
    else if (!focus && was && before.current) {
      flight.current = before.current;
      before.current = null;
      invalidate();
    }
  });
  useFrame((_, dt) => {
    const f = flight.current;
    const c = controls();
    if (!f || !c) return;
    const k = 1 - Math.exp(-dt / 0.16);
    camera.position.lerp(f.pos, k);
    c.target.lerp(f.target, k);
    c.update();
    if (camera.position.distanceTo(f.pos) < 0.05 && c.target.distanceTo(f.target) < 0.05) flight.current = null;
    invalidate();
  });

  // fit once at the start, and whenever Zoom to fit is asked for
  const fitted = useRef<number | null>(null);
  useEffect(() => {
    if (fitted.current === fitTick) return;
    const first = fitted.current === null;
    fitted.current = fitTick;
    fitAll();
    // (the first view lands at once, without flying)
    const f = flight.current;
    const c = controls();
    if (f && c && first) {
      camera.position.copy(f.pos);
      c.target.copy(f.target);
      c.update();
      flight.current = null;
    }
  });

  useEffect(() => {
    apiRef.current = {
      toBench: (cx, cy) => {
        const p = onRow(cx, cy);
        return p ? { x: p.x / MM, y: p.y / MM } : null;
      },
      center: () => {
        const c = controls();
        return { x: (c?.target.x ?? 0) / MM, y: (c?.target.y ?? 0) / MM };
      },
      zoom: (f) => {
        const c = controls();
        if (!c) return;
        const pos = c.target.clone().add(camera.position.clone().sub(c.target).multiplyScalar(f));
        flight.current = { pos, target: c.target.clone() };
        invalidate();
      },
      fit: fitAll,
      photo: async () => {
        const scene = get().scene;
        const was = { bg: scene.background, fog: scene.fog };
        // (a photo is always light, whatever the bench's look, so it prints and sits on a page)
        scene.background = new THREE.Color("#ffffff");
        scene.fog = null;
        const table = tableMat.current;
        const tableWas = table?.color.clone();
        table?.color.set("#efebe4");
        // (clear glass on white would vanish on paper: a soft grey for the photo)
        const glassWas = { c: GLASS.color.clone(), o: GLASS.opacity };
        GLASS.color.set("#8f9ca4");
        GLASS.opacity = 0.2;
        gl.render(scene, camera);
        GLASS.color.copy(glassWas.c);
        GLASS.opacity = glassWas.o;
        const src = gl.domElement;
        const k = src.width / Math.max(1, src.clientWidth);
        // the part of the picture the pieces are in (their solid bodies' corners on the screen), with a margin
        let x0 = Infinity,
          y0 = Infinity,
          x1 = -Infinity,
          y1 = -Infinity;
        const v = new THREE.Vector3();
        for (const bs of world.bodies.values())
          for (const b of bs) {
            const [a0, a1, b0, b1, c0, c1] =
              b.t === "cyl" ? [b.x - b.r, b.x + b.r, b.y0, b.y1, b.z - b.r, b.z + b.r] : [b.x0, b.x1, b.y0, b.y1, b.z0, b.z1];
            for (const x of [a0, a1])
              for (const y of [b0, b1])
                for (const z of [c0, c1]) {
                  v.set(x * MM, y * MM, z * MM).project(camera);
                  const px = ((v.x + 1) / 2) * src.width;
                  const py = ((1 - v.y) / 2) * src.height;
                  x0 = Math.min(x0, px);
                  x1 = Math.max(x1, px);
                  y0 = Math.min(y0, py);
                  y1 = Math.max(y1, py);
                }
          }
        // (wide enough for the labels over the pieces at the edges)
        const m = 90 * k;
        const sx = Math.max(0, Math.floor((Number.isFinite(x0) ? x0 : 0) - m));
        const sy = Math.max(0, Math.floor((Number.isFinite(y0) ? y0 : 0) - m));
        const sw = Math.min(src.width, Math.ceil((Number.isFinite(x1) ? x1 : src.width) + m)) - sx;
        const sh = Math.min(src.height, Math.ceil((Number.isFinite(y1) ? y1 : src.height) + m)) - sy;
        const out = document.createElement("canvas");
        out.width = Math.max(1, sw);
        out.height = Math.max(1, sh);
        out.getContext("2d")!.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
        scene.background = was.bg;
        scene.fog = was.fog;
        if (table && tableWas) table.color.copy(tableWas);
        invalidate();
        const blob = await new Promise<Blob | null>((res) => out.toBlob(res, "image/png"));
        return blob ? { url: out.toDataURL("image/png"), blob, w: out.width, h: out.height } : null;
      },
    };
  });

  // a test hook: where a piece is on the screen
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    (window as unknown as { __chem3d?: unknown }).__chem3d = {
      project: (id: string, up = 0.5) => {
        const it = byId.get(id);
        const p = poses.get(id);
        if (!it || !p) return null;
        const b = boxOf(it, p);
        const v = new THREE.Vector3(((b.x0 + b.x1) / 2) * MM, (b.y0 + (b.y1 - b.y0) * up) * MM, (world.depth.get(id) ?? 0) * MM).project(camera);
        const r = gl.domElement.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      },
      camera: () => ({ pos: camera.position.toArray(), target: controls()?.target.toArray() }),
      // (what one drawing of the bench costs: draw calls, triangles, meshes, transparent ones)
      drawn: () => {
        const r = gl.info.render;
        let meshes = 0;
        let clear = 0;
        get().scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || !m.visible) return;
          meshes++;
          if ((Array.isArray(m.material) ? m.material[0] : m.material)?.transparent) clear++;
        });
        return { calls: r.calls, triangles: r.triangles, meshes, clear, programs: gl.info.programs?.length, dpr: gl.getPixelRatio() };
      },
      clashes: () => clashes(items),
      actions,
      focus: (id: string) => focusOn(id),
      // (a piece alone on an empty bench, for close-up checks)
      only: (kind: string) => (actions.load(newBench()), actions.addItem(kind, 0, 0), actions.select([])),
      items: () =>
        items.map((i) => ({
          id: i.id,
          kind: i.kind,
          rel: i.rel,
          z: world.depth.get(i.id) ?? 0,
          ...poses.get(i.id),
          fizz: i.fizz,
          steam: i.steam,
          refluxing: i.refluxing,
          T: i.content?.T,
          mL: volumeOf(i.content),
          solids: i.content?.solids,
          sample: i.sample,
        })),
    };
  });

  // ---- picking and dragging ----
  const onDown = (id: string) => (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (tool === "pour") return onPick?.(id);
    if (tool === "connect") {
      const p = onRow(e.clientX, e.clientY);
      return onConnect?.(id, { x: (p?.x ?? 0) / MM, b: (p?.y ?? 0) / MM });
    }
    if (uiNow.cable || uiNow.tube || uiNow.wire !== null) ui.set({ cable: null, tube: null, wire: null });
    if (e.shiftKey || e.ctrlKey || e.metaKey) return actions.select([id], "toggle");
    const sel = selection.includes(id) ? selection : [id];
    if (!selection.includes(id)) actions.select([id]);
    const roots = sel.filter((x) => !sel.some((o) => o !== x && descendants(items, o).includes(x)) && !byId.get(x)?.locked);
    const start = onRow(e.clientX, e.clientY);
    if (!start) return;
    drag.current = {
      start,
      sx: e.clientX,
      sy: e.clientY,
      moved: false,
      clicked: id,
      roots: roots.map((r) => {
        const p = poses.get(r)!;
        const it = byId.get(r)!;
        return { id: r, x: p.x, b: p.b, dir: p.dir, slideOn: it.rel.t === "mounted" ? it.rel.stand : undefined };
      }),
    };
    const c = controls();
    if (c) c.enabled = false;
  };

  useEffect(() => {
    const now = (d: DragState, e: PointerEvent) => {
      const p = onRow(e.clientX, e.clientY);
      if (!p) return null;
      const dx = (p.x - d.start.x) / MM;
      const db = (p.y - d.start.y) / MM;
      return d.roots.map((r) => {
        // a clamp on a rod slides along it until pulled well away
        const slide = !!r.slideOn && Math.abs(dx) <= 90;
        return { ...r, x: slide ? r.x : r.x + dx, b: r.b + db, slide };
      });
    };
    const move = (e: PointerEvent) => {
      // (a connection being made: the line follows the pointer)
      if (ui.get().connectFrom) {
        const q = onRow(e.clientX, e.clientY);
        if (q) setPointer([q.x / MM, q.y / MM, 0]);
      }
      const d = drag.current;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 3) return;
      d.moved = true;
      const n = now(d, e);
      if (n?.length)
        setPreview({
          overrides: new Map(n.map((r) => [r.id, { x: r.x, b: r.b, dir: r.dir }])),
          drops: n.map((r) => (r.slide && r.slideOn ? { id: r.id, x: r.x, b: r.b, slideOn: r.slideOn } : { id: r.id, x: r.x, b: r.b })),
          moving: new Set(n.flatMap((r) => [r.id, ...descendants(items, r.id)])),
        });
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      drag.current = null;
      const c = controls();
      if (c) c.enabled = true;
      if (!d) return;
      setPreview(null);
      if (!d.moved) {
        if (selection.length > 1 && selection.includes(d.clicked)) actions.select([d.clicked]);
        return;
      }
      const n = now(d, e);
      if (!n) return;
      const drops: Drop[] = n.map((r) => (r.slide && r.slideOn ? { id: r.id, x: r.x, b: r.b, slideOn: r.slideOn } : { id: r.id, x: r.x, b: r.b }));
      actions.drop(drops);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  });

  // where the dragged pieces would land, by the same rule as letting go (core/collide.ts): their bodies there, in blue; with
  // no room anywhere near, in red where they are held (they would go back)
  const landing = useMemo(() => {
    if (!preview) return null;
    const r = settleDrops(items, preview.drops);
    const there = worldOf(r.items);
    const out: { key: string; bodies: Body[]; ok: boolean }[] = [];
    for (const id of preview.moving) {
      const back = r.back.some((b) => b === id || descendants(items, b).includes(id));
      const bs = back ? world.bodies.get(id) : there.bodies.get(id);
      if (bs) out.push({ key: id, bodies: bs, ok: !back });
    }
    return out;
  }, [preview, items, world]);

  // ---- what each piece shows ----
  // the circuit: what the meters read
  const circuit = useMemo(() => solve(items, bench.wires), [items, bench.wires]);
  const heldIn = new Map<string, string>();
  for (const i of items) if (i.rel.t === "held") heldIn.set(i.rel.clamp, i.id);
  const stirrerOn = (it: Item) => {
    if (it.rel.t !== "on") return null;
    const under = byId.get(it.rel.target);
    return under && specOf(under.kind).family === "stirrer" ? !!under.device?.on : null;
  };
  const lookOf = (it: Item, p: Pose): Look3D => {
    const s = specOf(it.kind);
    const mL = volumeOf(it.content);
    const v: Look3D = { selected: selection.includes(it.id), dir: p.dir };
    if (mL > 0 && holdsLiquid(it.kind) && !p.lying) {
      const L = layersOf(it.content, realistic);
      if (L) {
        const [top, bottom] = clouded(
          layerColor(L.top, L.organic === "top"),
          layerColor(L.bottom, L.organic === "bottom"),
          it.content?.emulsion ?? 0,
        );
        v.under = { level: levelAt(it.kind, volumeOf(L.bottom)), color: bottom, cloud: cloudinessOf(L.bottom) };
        v.liquid = { level: levelAt(it.kind, mL), color: top, cloud: cloudinessOf(L.top) };
        v.emulsion = it.content?.emulsion ?? 0;
      } else {
        const bulk = bulkOf(it.content!);
        v.liquid = { level: levelAt(it.kind, Math.min(mL, brimOf(it.kind))), color: liquidColor(bulk), cloud: cloudinessOf(bulk) };
      }
      // (realistic mixing: what was just poured in, not mixed in yet)
      if (it.content?.plume)
        v.plume = { color: colorOf({ ...it.content.plume, solids: undefined }), share: volumeOf(it.content.plume as never) / mL };
    }
    // a tube or a cylinder upside down in the trough: full of its water, the gas it collected at its closed end
    if (isInverted(items, it)) {
      const top = levelAt(it.kind, brimOf(it.kind));
      v.liquid = { level: top, from: levelAt(it.kind, Math.min(brimOf(it.kind), collected(it))), color: TROUGH_WATER, flat: true };
      v.under = undefined;
    }
    // the solids on its floor (a trace of a precipitate, under a milligram, is not seen), and a precipitate forming
    if (holdsLiquid(it.kind) && !p.lying && !isInverted(items, it)) {
      const solids = Object.entries(it.content?.solids ?? {}).filter(([k, g]) => g > 0 && (SOLIDS[k]?.made !== "precipitate" || g >= 1e-3));
      if (solids.length)
        v.solids = solids.map(([k, g]) => ({
          color: SOLIDS[k]?.color ?? "#dddddd",
          g,
          ppt: SOLIDS[k]?.made === "precipitate",
          dissolving: realistic && !!SOLIDS[k]?.dissolves && (it.content!.liquids.H2O ?? 0) > 0,
        }));
      let g = 0;
      let main = "";
      let most = 0;
      for (const [k, grams] of Object.entries(it.content?.solids ?? {})) {
        if (SOLIDS[k]?.made !== "precipitate") continue;
        g += grams;
        if (grams > most) [main, most] = [k, grams];
      }
      const n = formationCount(it.id, g);
      if (n > 0 && g > 1e-3 && mL > 0) v.forming = { color: SOLIDS[main].color, n };
    }
    if (s.family === "clamp") {
      const held = heldIn.get(it.id);
      v.gripR = held ? (specOf(byId.get(held)!.kind).grip?.r ?? 6) : undefined;
    }
    if (hasStopcock(it.kind)) v.open = flowFrom === it.id;
    if (["stirrer", "hotPlate", "bath", "mantle", "burner"].includes(s.family)) v.on = !!it.device?.on;
    if (s.family === "burner") v.air = !!it.device?.air;
    if (s.family === "syringe") v.syringeML = collected(it);
    if (s.family === "strip" && it.paper !== undefined) v.paper = paperColor(it.paper);
    if (s.family === "splint") v.splint = it.splint ?? "lit";
    if (s.family === "electrode") v.coat = it.electrode?.coat;
    if (s.family === "stopper" && it.rel.t === "in") v.neckR = specOf(byId.get(it.rel.target)?.kind ?? "beaker-100").opening?.r;
    if (s.family === "meter") v.display = meterText(it.kind, circuit.meters[it.id] ?? 0);
    if (s.family === "supply") v.display = `${(it.device?.V ?? 0).toFixed(1)} V`;
    if (s.family === "pressure") v.display = `${formatReading("P", readSensor(items, it.id, poses))}`;
    if (s.family === "burner") v.flameTint = flameColour(inFlame(items, it.id)) ?? undefined;
    if (s.family === "loop" && it.sample?.length) {
      const burning = items.some(
        (b) => specOf(b.kind).family === "burner" && b.device?.on && inFlame(items, b.id).length && inFlame(items, b.id)[0] === it.sample![0],
      );
      if (burning) v.loopTint = flameColour(it.sample) ?? undefined;
    }
    if (s.family === "bath") v.T = it.device?.T ?? DEFAULT_T.bath;
    // (warmed or cooled by what reacted in it, not by a heater or a bath: their own pieces say so)
    if (v.liquid && it.content && !isInverted(items, it) && surroundingsOf(items, it.id).T === 25) {
      const T = it.content.T;
      v.warmth = T > 27 ? Math.min(1, (T - 27) / 15) : T < 23 ? -Math.min(1, (23 - T) / 8) : 0;
    }
    if (it.kind === "water-bath") v.display = `${Math.round(it.device?.T ?? DEFAULT_T.bath)} °C`;
    if (s.family === "balance") v.display = `${balanceReading(items, it.id).toFixed(2)} g`;
    if (s.family === "jar") {
      v.label = [subscript(SOLIDS[it.kind]?.formula ?? "")];
      v.stock = SOLIDS[it.kind]?.color;
    }
    const st = stirrerOn(it);
    if (st !== null && holdsLiquid(it.kind)) {
      v.stirBar = true;
      v.on = st && mL > 0;
    }
    if (s.family === "bottle" || s.family === "dropper") {
      const recipe = recipeOf(it.kind);
      v.label = bottleLabel(it);
      v.stock = recipe ? (DROPPER_STOCK[it.kind] ?? colorOf(pourFromRecipe(recipe, 100, it.bottle?.C))) : undefined;
    }
    if (s.family === "thermometer") v.T = readSensor(items, it.id, poses) ?? 25;
    if (s.family === "logger") {
      // one line per port with a sensor on it, as the diagram writes it: "1  pH = 4.52"
      v.screen = PORTS.flatMap((port) => {
        const probe = sensorOnPort(bench.cables, it.id, port);
        const sensor = probe ? specOf(byId.get(probe)!.kind).sensor : undefined;
        if (!probe || !sensor) return [];
        return [`${port}  ${QUANTITY[sensor].symbol} = ${formatReading(sensor, readSensor(items, probe, poses))}`];
      });
      // (recording: a channel over time with its sensor, while the clock runs)
      v.recording = clockPlaying && PORTS.some((port) => it.logger?.channels[port]?.mode === "time" && !!sensorOnPort(bench.cables, it.id, port));
    }
    if (s.family === "hotPlate") v.T = it.device?.T ?? DEFAULT_T.hotPlate;
    if (s.family === "mantle") v.T = it.device?.T ?? DEFAULT_T.mantle;
    if (s.family === "distill") v.T = readSensor(items, it.id, poses) ?? 25;
    return v;
  };

  /** the source of a pour, tilted over its target: its mouth there */
  const tiltOf = (id: string) => {
    if (!pour?.target || pour.source !== id) return null;
    const tp = poses.get(pour.target);
    const target = byId.get(pour.target);
    if (!tp || !target) return null;
    const ts = specOf(target.kind);
    // (its mouth high enough that, tipped, its neck clears the target's rim: the two never cross)
    const src = byId.get(id);
    const clear = 6 + (src ? neckOf(src.kind) : 10) * 0.95;
    return { x: tp.x - Math.min(ts.opening?.r ?? ts.w / 2, 20) * 0.4, y: tp.b + ts.h + clear };
  };

  /** the surface what falls at x lands on: the liquid in what receives it, or the table */
  const surfaceAt = (receiver: string | null): number => {
    const r = receiver ? byId.get(receiver) : null;
    const rp = r ? poses.get(r.id) : null;
    if (!r || !rp) return 0;
    return rp.b + Math.max(levelAt(r.kind, volumeOf(r.content)), 2);
  };

  /** a receiver's inner radius at its surface (rings where liquid lands stay inside it), mm */
  const rimOf = (receiver: string | null, y: number): number => {
    const r = receiver ? byId.get(receiver) : null;
    const rp = r ? poses.get(r.id) : null;
    return r && rp ? innerR(r.kind, y - rp.b) : 40;
  };
  const streams: {
    key: string;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    z: number;
    color: string;
    r: number;
    rmax: number;
    drip: boolean;
    grains: boolean;
  }[] = [];
  if (flowFrom) {
    const b = byId.get(flowFrom);
    const bp = poses.get(flowFrom);
    if (b?.content && bp && !bp.lying) {
      const under = underTip(items, b.id);
      const rec = under ? receiverOf(items, under) : null;
      const L = specOf(b.kind).family === "sepFunnel" ? layersOf(b.content, realistic) : null;
      const color = L ? layerColor(L.bottom, L.organic === "bottom") : liquidColor(b.content);
      const y1 = surfaceAt(rec);
      streams.push({
        key: `b-${b.id}`,
        x0: bp.x,
        y0: bp.b,
        x1: bp.x,
        y1,
        z: zOf(b.id),
        color,
        r: 0.7,
        rmax: rimOf(rec, y1),
        drip: uiNow.flowSlow,
        grains: false,
      });
    }
  }
  if (pour?.flowing && pour.source && pour.target) {
    const src = byId.get(pour.source);
    const m = tiltOf(pour.source);
    const tp = poses.get(pour.target);
    if (src && m && tp) {
      const recipe = recipeOf(src.kind);
      const color = recipe
        ? colorOf(pourFromRecipe(recipe, 100, src.bottle?.C))
        : src.content
          ? liquidColor(src.content)
          : specOf(src.kind).family === "jar"
            ? (SOLIDS[src.kind]?.color ?? "#dddddd")
            : "rgb(207 230 248)";
      const rec = receiverOf(items, pour.target);
      const y1 = surfaceAt(rec);
      // (it leaves the mouth sideways and lands toward the middle)
      streams.push({
        key: "pour",
        x0: m.x,
        y0: m.y,
        x1: m.x + (tp.x - m.x) * 0.7,
        y1,
        z: zOf(pour.target),
        color,
        r: 1.6,
        rmax: rimOf(rec, y1),
        drip: false,
        grains: specOf(src.kind).family === "jar",
      });
    }
  }
  // a pipette emptying with its tip over the liquid: it runs out for a moment
  for (const i of items) {
    const f = specOf(i.kind).family;
    if (f !== "pipetteVol" && f !== "pipetteGrad") continue;
    const ip = poses.get(i.id);
    const d = drainSeen(i.id, drainCount(i.id, volumeOf(i.content)).n);
    if (!ip || ip.lying || !d || !fresh(d.at, 1400)) continue;
    const rec = i.rel.t === "in" ? receiverOf(items, i.rel.target) : null;
    const y1 = surfaceAt(rec);
    if (ip.b <= y1 + 1) continue;
    streams.push({
      key: `p-${i.id}-${d.n}`,
      x0: ip.x,
      y0: ip.b,
      x1: ip.x,
      y1,
      z: zOf(i.id),
      color: d.color ?? liquidColor(i.content ?? { liquids: { H2O: 1 }, solutes: {}, T: 25 }),
      r: 0.8,
      rmax: rimOf(rec, y1),
      drip: false,
      grains: false,
    });
  }
  // a single drop let out of a stopcock: it forms at the tip and falls, once
  const drops = items
    .filter((i) => hasStopcock(i.kind))
    .flatMap((b) => {
      const n = drainCount(b.id, volumeOf(b.content)).n;
      const bp = poses.get(b.id);
      if (!n || !bp || bp.lying || flowFrom === b.id || !b.content) return [];
      const under = underTip(items, b.id);
      return [{ key: `${b.id}-${n}`, x: bp.x, y0: bp.b, y1: surfaceAt(under ? receiverOf(items, under) : null), color: liquidColor(b.content) }];
    });

  // ---- connections ----
  /** where a terminal is, mm; where a sensor's cable leaves it (view3d/leads.ts) */
  const terminalAt = (id: string, term: string): P3 | null => leadTerminal(byId, world, id, term);
  const plugOf = (id: string): P3 | null => leadPlug(byId, world, id);
  /** the tops of a stopper's holes, mm (a tube from a solid stopper being laid: its middle) */
  const holesAt = (id: string, laying = false): P3[] => {
    const st = byId.get(id);
    const p = poses.get(id);
    if (!st || !p) return [];
    const neck = st.rel.t === "in" ? specOf(byId.get(st.rel.target)!.kind).opening?.r : undefined;
    const kind = laying && !holesOf(st.kind) ? "stopper-1" : st.kind;
    return stopperHoles(kind, neck).map((dx) => [p.x + dx, p.b + specOf(st.kind).h, zOf(id)] as P3);
  };
  /** the highest top of the pieces standing on the row between two x (a tube's run passes over them), but not the ones given */
  const clearOver = (x0: number, x1: number, skip: Set<string>) => {
    let top = 0;
    for (const [id, bs] of world.bodies) {
      if (skip.has(id)) continue;
      for (const bd of bs) {
        const [a0, a1, z0, z1] = bd.t === "cyl" ? [bd.x - bd.r, bd.x + bd.r, bd.z - bd.r, bd.z + bd.r] : [bd.x0, bd.x1, bd.z0, bd.z1];
        if (a1 < Math.min(x0, x1) || a0 > Math.max(x0, x1) || z1 < -8 || z0 > 8) continue;
        top = Math.max(top, bd.y1);
      }
    }
    return top;
  };
  /** a delivery tube's path: up from its hole, across over what stands between, and into what it leads to (a side inlet,
   *  under a tube upside down in the trough, down into a liquid) */
  const tubePath = (stopper: string, a: P3, target: string): P3[] | null => {
    const t = byId.get(target);
    const tp = poses.get(target);
    if (!t || !tp) return null;
    const ts = specOf(t.kind);
    const skip = new Set([stopper, target, ...descendants(items, target)]);
    // (what the stopper is in, and what holds it, are passed through on the way up)
    for (let up = byId.get(stopper); up && up.rel.t !== "table" && up.rel.t !== "lying";) {
      const parent =
        up.rel.t === "on" || up.rel.t === "in" ? up.rel.target : up.rel.t === "held" ? up.rel.clamp : up.rel.t === "mounted" ? up.rel.stand : null;
      if (!parent) break;
      skip.add(parent);
      up = byId.get(parent);
    }
    const z = zOf(target);
    const run = (x1: number, b: number) => Math.max(a[1], b, clearOver(a[0], x1, skip)) + 25;
    let pts: P3[];
    if (ts.family === "pressure" || ts.family === "syringe") {
      const o = ts.family === "pressure" ? pressureInlet(ts) : syringeInlet(ts);
      const end: P3 = [tp.x + o.dx, tp.b + o.up, z];
      const y = run(end[0] - 18, tp.b + ts.h);
      pts = [a, [a[0], y, a[2]], [end[0] - 18, y, z], [end[0] - 18, end[1], z], end];
    } else if (isInverted(items, t) && t.rel.t === "on") {
      const trough = byId.get(t.rel.target)!;
      const tr = poses.get(trough.id)!;
      const trs = specOf(trough.kind);
      skip.add(trough.id);
      const floor = tr.b + 11;
      const side = a[0] < tp.x ? -1 : 1;
      const x = tp.x + side * 30;
      const y = run(x, Math.max(tr.b + trs.h, tp.b + ts.h * 0.5));
      pts = [a, [a[0], y, a[2]], [x, y, z], [x, floor, z], [tp.x, floor, z], [tp.x, tp.b + 7, z]];
    } else {
      const end: P3 = [tp.x + 4, tp.b + (ts.opening?.floor ?? 3) + 7, z];
      const y = run(end[0], tp.b + ts.h);
      pts = [a, [a[0], y, a[2]], [end[0], y, z], end];
    }
    return rounded(pts);
  };
  // ---- heat, gas and fire ----
  /** the surface of the liquid in a piece, mm (0: none) */
  const surfaceOf = (it: Item) => {
    const p = poses.get(it.id)!;
    const mL = volumeOf(it.content);
    return mL > 0 && holdsLiquid(it.kind) ? p.b + levelAt(it.kind, Math.min(mL, brimOf(it.kind))) : 0;
  };
  const fx: React.ReactNode[] = [];
  for (const it of clockPlaying ? items : []) {
    const p = poses.get(it.id);
    if (!p || p.lying || tiltOf(it.id)) continue;
    const s = specOf(it.kind);
    const z = zOf(it.id);
    const c = it.content;
    const fizz = it.fizz ?? 0;
    // bubbles: gas given off, or boiling
    if (holdsLiquid(it.kind) && c && volumeOf(c) > 0) {
      const inv = isInverted(items, it);
      const boiling = !inv && (it.refluxing || ((it.steam ?? 0) > 0 && boils(c)));
      if (fizz > 0 || boiling) {
        const floor = p.b + levelAt(it.kind, 0) + 1.5;
        const y0 = inv ? p.b + 3 : floor;
        const y1 = inv ? p.b + s.h - levelAt(it.kind, Math.min(brimOf(it.kind), collected(it))) : surfaceOf(it);
        if (y1 - y0 > 3) {
          const n = Math.min(24, (fizz > 0 ? Math.max(2, Math.min(14, Math.round(3 * (Math.log10(fizz) + 7)))) : 0) + (boiling ? 12 : 0));
          const r = Math.max(1.5, innerR(it.kind, (y0 + y1) / 2 - p.b) - 2.5);
          fx.push(<Bubbles key={`bub-${it.id}`} x={p.x} z={z} y0={y0} y1={y1} r={r} n={n} quick={boiling} />);
        }
      }
      // limewater turning milky: clouds of its precipitate where the gas bubbles in
      const ppt = Object.entries(c.solids ?? {}).find(([k, g]) => SOLIDS[k]?.made === "precipitate" && g > 0);
      if (fizz > 0 && ppt && items.some((st) => (st.flowing?.[it.id] ?? 0) > 0))
        fx.push(
          <Billows
            key={`bil-${it.id}`}
            x={p.x}
            z={z}
            y0={p.b + levelAt(it.kind, 0)}
            y1={surfaceOf(it)}
            r={innerR(it.kind, 10)}
            color={SOLIDS[ppt[0]].color}
          />,
        );
      // steam, or a gas escaping, from its mouth (stoppered: its vapour goes through its tube)
      const vapour = (it.steam ?? 0) > 0 && !stopperIn(items, it.id) ? Math.min(1, Math.max(0, (c.T - 40) / 55)) + (fizz > 0 ? 0.4 : 0) : 0;
      const gas = (it.escaping ?? 0) > 0 ? Math.min(1.4, Math.max(0.15, (Math.log10(it.escaping!) + 6) / 3)) : 0;
      const hot = Math.min(1.4, vapour + gas);
      if (hot > 0) {
        const st = stopperIn(items, it.id);
        const top = p.b + s.h + (st ? specOf(st.kind).h - 12 : 0) + 2;
        // (steam: white on the dark bench, a soft grey-blue on the light one, where white would not be seen)
        const color = gas > 0.15 && it.escapingGas === "Cl2" ? "#c8e66e" : gas > 0.15 && it.escapingGas === "NO2" ? "#b5652e" : "#f3f1ee";
        fx.push(<Wisps key={`wis-${it.id}`} x={p.x} y={top} z={z} r={Math.max(3, (s.opening?.r ?? s.w / 4) - 1)} strength={hot} color={color} />);
      }
    }
    // a water bath from 60 °C: bubbles in its water, steam over it; an ice bath: a cold mist
    if (s.family === "bath" && it.device?.on && it.kind === "water-bath" && (it.device.T ?? 0) >= 60) {
      const top = p.b + 6 + (s.h - 6) * 0.72;
      fx.push(<Bubbles key={`bb-${it.id}`} x={p.x} z={z} y0={p.b + 8} y1={top} r={s.w / 2 - 20} n={10} />);
      fx.push(
        <Wisps key={`bw-${it.id}`} x={p.x} y={top + 2} z={z} r={s.w / 3} strength={Math.min(1.2, ((it.device.T ?? 60) - 50) / 40)} color="#f3f1ee" />,
      );
    }
    // drops running back down a reflux condenser over a boiling liquid
    if (s.family === "condenser" && it.rel.t === "in") {
      const flask = byId.get(it.rel.target);
      if (flask?.refluxing) {
        const y1 = surfaceOf(flask) || poses.get(flask.id)!.b + 10;
        fx.push(
          <DropsAlong
            key={`ref-${it.id}`}
            pts={[
              [p.x + 5, p.b + s.h * 0.7, z],
              [p.x + 5, p.b + 10, z],
              [p.x + 3, y1, z],
            ]}
            color={liquidColor(flask.content!)}
          />,
        );
      }
    }
    // drops out of a distillation set-up's outlet into what collects them
    if (s.family === "distill" && fizz > 0) {
      const ox = p.x + 255;
      const under = items.find((r) => {
        const rp = poses.get(r.id);
        const rs = specOf(r.kind);
        return rp && !rp.lying && receiverOf(items, r.id) && Math.abs(rp.x - ox) < (rs.opening?.r ?? 0) && rp.b < p.b;
      });
      const y1 = under ? surfaceOf(under) || poses.get(under.id)!.b + 3 : 0;
      fx.push(
        <DropsAlong
          key={`dis-${it.id}`}
          pts={[
            [ox, p.b + 2, z],
            [ox, (p.b + y1) / 2, z],
            [ox, y1, z],
          ]}
          color="rgb(214 232 248)"
          n={2}
          dur={0.9}
        />,
      );
    }
  }
  // a flash where a splint popped (hydrogen), and where a stopper was blown off
  const pops = bench.events.filter((e) => e.type === "pop").length;
  const popAt = popSeen(pops);
  if (popAt && fresh(popAt, 600))
    for (const sp of items.filter((i) => specOf(i.kind).family === "splint" && i.rel.t === "in" && i.splint === "out")) {
      const p = poses.get(sp.id)!;
      fx.push(<Flash key={`pop-${sp.id}-${pops}`} x={p.x} y={p.b} z={zOf(sp.id)} at={popAt} size={26} />);
    }
  for (const st of items.filter((i) => i.popFrom && fresh(i.popFrom.at)))
    fx.push(
      <Flash key={`spop-${st.id}-${st.popFrom!.at}`} x={st.popFrom!.x} y={st.popFrom!.b + 10} z={0} at={st.popFrom!.at} color="#ffffff" size={30} />,
    );

  const tubes = items
    .filter((st) => st.tubes?.length && isStopper(st.kind))
    .flatMap((st) => {
      const starts = holesAt(st.id);
      if (!starts.length) return [];
      return st.tubes!.flatMap((to, k) => {
        const pts = tubePath(st.id, starts[Math.min(k, starts.length - 1)], to);
        return pts ? [{ key: `${st.id}|${to}`, pts, flow: clockPlaying ? (st.flowing?.[to] ?? 0) : 0 }] : [];
      });
    });
  // the wires and cables, laid among the pieces: never through them
  const leadBodies = useMemo(() => [...world.bodies.values()].flat(), [world]);
  const wires = wiresOf(bench, byId, world, leadBodies);
  const cables = cablesOf(bench, byId, world, leadBodies);
  // a connection being made: from its start to the pointer
  const pending = (() => {
    const from = uiNow.connectFrom;
    if (!from || !pointer) return null;
    if (from.includes("#")) {
      const [id, term] = from.split("#");
      const a = terminalAt(id, term);
      return a ? { a, pipe: false } : null;
    }
    const it = byId.get(from);
    if (!it) return null;
    if (isStopper(it.kind)) {
      const a = holesAt(from, true)[0];
      return a ? { a, pipe: true } : null;
    }
    const a = plugOf(from);
    return a ? { a, pipe: false } : null;
  })();

  const xs = items.map((i) => poses.get(i.id)!.x);
  const tableX = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0;

  return (
    <>
      <>
        {/* the studio: a warm grey wall darkening to its edges, as behind the photo's glassware */}
        <primitive attach="background" object={backdropTexture()} />
        <fog attach="fog" args={["#3a3733", 700, 1800]} />
        <hemisphereLight args={["#fff3e2", "#2a2622", 0.45]} />
        {!high && <ambientLight intensity={0.35} />}
        {/* the main light, warm, from above on the left; a cool rim light from behind for the glass's edges */}
        <directionalLight
          position={[-90, 200, 140]}
          intensity={2.3}
          color="#ffe9cf"
          castShadow={high}
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-150}
          shadow-camera-right={150}
          shadow-camera-top={120}
          shadow-camera-bottom={-60}
          shadow-camera-near={20}
          shadow-camera-far={600}
          shadow-bias={-0.0004}
          shadow-normalBias={0.04}
          shadow-radius={6}
        />
        <directionalLight position={[30, 140, -220]} intensity={0.9} color="#d6e6ff" />
        {high && (
          <Environment resolution={256} frames={1}>
            {/* two tall soft boxes either side: the long bright streaks down the glass, a soft one above */}
            <Lightformer intensity={2.2} position={[-140, 60, 90]} rotation-y={Math.PI / 3} scale={[30, 260, 1]} color="#fff4e4" />
            <Lightformer intensity={1.6} position={[150, 60, 60]} rotation-y={-Math.PI / 3} scale={[24, 260, 1]} color="#eef4ff" />
            <Lightformer intensity={0.6} position={[0, 160, 0]} rotation-x={Math.PI / 2} scale={[260, 160, 1]} color="#fff8ee" />
            <Lightformer intensity={0.25} position={[0, 40, 240]} scale={[300, 40, 1]} color="#ffffff" />
          </Environment>
        )}
      </>

      {/* the table */}
      <Resolution high={high} />
      {!high && <FrameCap />}
      <group position={[tableX * MM, 0, 0]} onDoubleClick={() => (focus ? onFocus?.(null) : fitAll())}>
        <RoundedBox args={[1000, 4, 70]} radius={1.5} smoothness={3} position={[0, -2, -5]} receiveShadow>
          {/* (dark charcoal, a soft sheen; a photo takes it light) */}
          <meshPhysicalMaterial
            ref={tableMat}
            color="#221f1c"
            roughness={0.62}
            clearcoat={high ? 0.18 : 0}
            clearcoatRoughness={0.5}
            envMapIntensity={0.35}
          />
        </RoundedBox>
      </group>

      {items.map((it) => {
        const p = poses.get(it.id)!;
        const s = specOf(it.kind);
        const m = tiltOf(it.id);
        const v = lookOf(it, p);
        if (m) v.tilted = true;
        if (m && pour?.flowing && s.family === "washBottle") v.squeezed = true;
        const z = zOf(it.id) * MM;
        const model = <Model kind={it.kind} v={v} />;
        // (not modelled yet: drawn as its solid bodies, exactly what the physics sees)
        const bare = !MODELLED.has(s.family);
        // tipped to pour: its mouth over the target (as in the diagram), further once the liquid runs
        const tilt: Tilt | null = m ? { mx: m.x, my: m.y, angle: THREE.MathUtils.degToRad(pour?.flowing ? -120 : -105), h: s.h } : null;
        const placed = bare ? (
          <BodyShapes bodies={world.bodies.get(it.id) ?? []} color={v.selected ? "#9cc6ff" : dark ? "#5b616d" : "#d4d8df"} opacity={1} />
        ) : isInverted(items, it) ? (
          <group position={[p.x * MM, (p.b + s.h) * MM, z]} rotation-z={Math.PI} scale={MM}>
            {model}
          </group>
        ) : p.lying && it.popFrom && fresh(it.popFrom.at, 1100) ? (
          <Flying from={{ x: it.popFrom.x, b: it.popFrom.b, z: 0 }} to={{ x: p.x - s.h / 2, b: p.b + s.w / 2, z: zOf(it.id) }} at={it.popFrom.at}>
            <group scale={MM}>{model}</group>
          </Flying>
        ) : p.lying && s.family !== "holder" ? (
          <group position={[(p.x - s.h / 2) * MM, (p.b + s.w / 2) * MM, z]} rotation-z={-Math.PI / 2} scale={MM}>
            {model}
          </group>
        ) : (
          <Mover x={p.x} b={p.b} z={zOf(it.id)} tilt={tilt}>
            <group scale={MM}>{model}</group>
          </Mover>
        );
        return (
          <group key={it.id} onPointerDown={onDown(it.id)} onDoubleClick={(e) => (e.stopPropagation(), focusOn(it.id))}>
            {placed}
          </group>
        );
      })}

      {landing?.map((l) => (
        <BodyShapes key={l.key} bodies={l.bodies} color={l.ok ? ACCENT : "#ff3b30"} opacity={0.28} ghost />
      ))}

      {tubes.map((t) => (
        <DeliveryTube
          key={t.key}
          pts={t.pts}
          flow={t.flow}
          picked={uiNow.tube === t.key}
          onPick={() => (actions.select([]), ui.set({ tube: t.key, cable: null, wire: null }))}
        />
      ))}
      {wires.map((w) => (
        <Wire
          key={w.k}
          a={w.a}
          b={w.b}
          pts={w.pts}
          red={w.red}
          picked={uiNow.wire === w.k}
          onPick={() => (actions.select([]), ui.set({ wire: w.k, tube: null, cable: null }))}
        />
      ))}
      {cables.map((c) => (
        <SensorCable
          key={c.key}
          pts={c.pts}
          picked={uiNow.cable === c.key}
          onPick={() => (actions.select([]), ui.set({ cable: c.key, tube: null, wire: null }))}
        />
      ))}
      {pending && pointer && <PendingLine from={pending.a} to={pointer} pipe={pending.pipe} />}

      {streams.map(({ key, drip, grains, ...s }) =>
        drip ? (
          <group key={key}>
            <Drips x={s.x0} y0={s.y0} y1={s.y1} color={s.color} />
            <Landing x={s.x1} y={s.y1} z={s.z} color={s.color} rmax={s.rmax} big={false} />
          </group>
        ) : grains ? (
          <Grains key={key} {...s} />
        ) : (
          <PourStream key={key} {...s} />
        ),
      )}
      {bench.labels && (
        <Labels
          paper
          dark={!!dark}
          rtl={lang === "ar"}
          tags={items.flatMap((it) => {
            const p = poses.get(it.id);
            if (!p || tiltOf(it.id)) return [];
            const b = boxOf(it, p);
            return [{ id: it.id, x: (b.x0 + b.x1) / 2, y: b.y1 + 6, z: zOf(it.id), text: labelOf(it.kind, lang, t) }];
          })}
        />
      )}
      <Puddles spills={bench.spills} />
      {fx}
      {drops.map(({ key, ...d }) => (
        <Drop key={key} {...d} />
      ))}

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.12}
        zoomToCursor
        minDistance={6}
        maxDistance={900}
        maxPolarAngle={Math.PI / 2 - 0.04}
        onChange={() => invalidate()}
      />
    </>
  );
}

/** The pieces' names (shown with Labels): pills always the same size on the screen, never hidden behind a piece, and laid
 *  out together on the screen at every frame: one that would cover another moves up just clear of it (no two overlap). */
function Labels({
  tags,
  dark,
  rtl,
  paper,
}: {
  tags: { id: string; x: number; y: number; z: number; text: string }[];
  dark: boolean;
  rtl: boolean;
  paper?: boolean;
}) {
  const height = useThree((s) => s.size.height);
  const width = useThree((s) => s.size.width);
  const camera = useThree((s) => s.camera);
  const refs = useRef(new Map<string, THREE.Sprite>());
  // (the bidi marks the diagram puts round sizes are not needed on a canvas)
  const pills = tags.map((g) => ({ ...g, tag: tagTexture(g.text.replace(/[\u2066-\u2069]/g, ""), dark, rtl, paper) }));
  // a sprite that keeps its size: its scale is a share of the view's height (fov 30°)
  const k = 2 / (height / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
  useFrame(() => {
    const v = new THREE.Vector3();
    // where each one's anchor falls on the screen (px), lowest first: they are stacked upward
    const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const on = pills
      .map((g) => {
        v.set(g.x * MM, g.y * MM, g.z * MM).project(camera);
        return { g, sx: ((v.x + 1) / 2) * width, sy: ((1 - v.y) / 2) * height, behind: v.z > 1 };
      })
      .sort((a, b) => b.sy - a.sy || a.sx - b.sx);
    for (const { g, sx, sy, behind } of on) {
      const sp = refs.current.get(g.id);
      if (!sp) continue;
      sp.visible = !behind;
      const w = g.tag.w + 4;
      const h = g.tag.h + 3;
      let lift = 0;
      // (up, a row at a time, until it is clear of the ones already placed)
      for (let n = 0; n < 12; n++) {
        const r = { x0: sx - w / 2, x1: sx + w / 2, y1: sy - lift, y0: sy - lift - h };
        if (!placed.some((o) => r.x0 < o.x1 && r.x1 > o.x0 && r.y0 < o.y1 && r.y1 > o.y0)) {
          placed.push(r);
          break;
        }
        lift += h;
      }
      // (the sprite sits on its anchor; lifted by `lift` px)
      sp.center.set(0.5, -lift / g.tag.h);
    }
  });
  return (
    <group>
      {pills.map((g) => (
        <sprite
          key={g.id}
          ref={(s) => {
            if (s) refs.current.set(g.id, s);
            else refs.current.delete(g.id);
          }}
          position={[g.x * MM, g.y * MM, g.z * MM]}
          scale={[g.tag.w * k, g.tag.h * k, 1]}
          center={[0.5, 0]}
          raycast={() => null}
          renderOrder={10}
        >
          <spriteMaterial map={g.tag.tex} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent toneMapped={false} fog={false} />
        </sprite>
      ))}
    </group>
  );
}

/** Keeps the bench smooth on a weak graphics card: while it moves (something going on, the camera turning), when frames
 *  come too slowly it is drawn with fewer pixels, and with more again once they come fast (never above the screen's). */
function Resolution({ high }: { high: boolean }) {
  const setDpr = useThree((s) => s.setDpr);
  const st = useRef({ dpr: 0, last: 0, sum: 0, n: 0 });
  useFrame(() => {
    const s = st.current;
    const top = high ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const floor = high ? 1 : 0.6;
    if (!s.dpr) s.dpr = top;
    const now = performance.now();
    const gap = now - s.last;
    s.last = now;
    // (a frame after a pause — nothing moved, or the clock's change shown later — says nothing of how fast it draws)
    if (gap > 120) return;
    s.sum += gap;
    s.n++;
    if (s.n < 30) return;
    const avg = s.sum / s.n;
    s.sum = 0;
    s.n = 0;
    const next = avg > 40 ? Math.max(floor, s.dpr * 0.8) : avg < 22 ? Math.min(top, s.dpr * 1.15) : s.dpr;
    if (Math.abs(next - s.dpr) < 0.01) return;
    s.dpr = next;
    setDpr(next);
  });
  return null;
}

/** Low quality: the bench drawn at most 30 times a second (what moves — a flame, a stir bar, the camera — still moves on
 *  time; a weak graphics card draws half as much). It takes over the drawing: a frame too soon asks for the next one. */
function FrameCap() {
  const last = useRef(0);
  useFrame(({ gl, scene, camera, invalidate }) => {
    const now = performance.now();
    if (now - last.current < 1000 / 30 - 2) return void invalidate();
    last.current = now;
    gl.render(scene, camera);
  }, 1);
  return null;
}

/** solid bodies drawn as they are (world mm): a piece not modelled yet, or a dragged piece's landing ghost */
function BodyShapes({ bodies, color, opacity, ghost }: { bodies: Body[]; color: string; opacity: number; ghost?: boolean }) {
  return (
    <group scale={MM} raycast={ghost ? () => null : undefined}>
      {bodies.map((b, k) =>
        b.t === "cyl" ? (
          <mesh
            key={k}
            position={[b.x, (b.y0 + b.y1) / 2, b.z]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            raycast={ghost ? () => null : undefined}
            renderOrder={ghost ? 5 : 0}
          >
            <cylinderGeometry args={[b.r, b.r, b.y1 - b.y0, 28, 1, !!b.ri]} />
            <meshStandardMaterial
              color={color}
              roughness={0.55}
              transparent={opacity < 1}
              opacity={opacity}
              depthWrite={!ghost}
              side={b.ri ? THREE.DoubleSide : THREE.FrontSide}
            />
          </mesh>
        ) : (
          <mesh
            key={k}
            position={[(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            raycast={ghost ? () => null : undefined}
            renderOrder={ghost ? 5 : 0}
          >
            <boxGeometry args={[b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0]} />
            <meshStandardMaterial color={color} roughness={0.55} transparent={opacity < 1} opacity={opacity} depthWrite={!ghost} />
          </mesh>
        ),
      )}
    </group>
  );
}

/** drops falling one after another (a stopcock barely open) */
function Drips({ x, y0, y1, color }: { x: number; y0: number; y1: number; color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const c = colourOf(color);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const period = 0.55;
    const u = (clock.elapsedTime % period) / period;
    const fall = Math.min(1, u * u * 1.6);
    m.position.y = (y0 - 2 - (y0 - y1) * fall) * MM;
    m.visible = fall < 1;
    invalidate();
  });
  return (
    <mesh ref={ref} position={[x * MM, y0 * MM, 0]} raycast={() => null} renderOrder={4}>
      <sphereGeometry args={[1.8 * MM, 10, 8]} />
      <meshStandardMaterial color={c.color} transparent opacity={Math.min(0.95, c.opacity + 0.3)} roughness={0.1} />
    </mesh>
  );
}

/** one drop: it forms at the tip and falls onto the surface below, then is gone */
function Drop({ x, y0, y1, color }: { x: number; y0: number; y1: number; color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  const t0 = useRef<number | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  const c = colourOf(color);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    if (t0.current === null) t0.current = clock.elapsedTime;
    const u = (clock.elapsedTime - t0.current) / 0.45;
    if (u >= 1) {
      m.visible = false;
      return;
    }
    m.position.y = (y0 - 2 - (y0 - y1) * u * u) * MM;
    invalidate();
  });
  return (
    <mesh ref={ref} position={[x * MM, (y0 - 2) * MM, 0]} raycast={() => null} renderOrder={4}>
      <sphereGeometry args={[1.8 * MM, 10, 8]} />
      <meshStandardMaterial color={c.color} transparent opacity={Math.min(0.95, c.opacity + 0.3)} roughness={0.1} />
    </mesh>
  );
}
