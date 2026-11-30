"use client";
// The 3D pieces of the chemistry bench, each drawn in its own frame in mm (its bottom's centre at the origin, y up, the
// viewer on +z), from the same specs as the diagram. Clean and stylised: clear glass with a bright rim, solid coloured
// liquids, white and grey equipment.

import { RoundedBox } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CLAMP, STAND, specOf } from "../catalog/glass";
import { stirBarLength } from "../core/depth";
import { MM, WALL, colourOf, glassGeometry, insideOf, sleeveGeometry } from "./geometry";
import { graduationTexture, labelTexture, printTexture, scaleTexture, screenTexture } from "./textures";
import { ACCENT, BLACK, CORK, DARK, GLASS, GLASS_PICKED, METAL, PLASTIC, Picked, BULB_GLASS, type Look3D } from "./materials";
import { CorkRing, Equipment, EQUIPMENT, Lcd, RecLight, Stopcock } from "./equipment";
import { Contents, useEased } from "./liquids";

export { ACCENT, type Look3D } from "./materials";

/** a piece of glassware turned from its profile, its liquid (one or two layers) and its graduations */
export function Turned({ kind, v }: { kind: string; v: Look3D }) {
  const geo = glassGeometry(kind);
  const grad = graduationTexture(kind);
  return (
    <group>
      <Contents kind={kind} v={v} />
      <mesh geometry={geo} material={v.selected ? GLASS_PICKED : GLASS} renderOrder={2} />
      {grad && (
        <mesh geometry={sleeveGeometry(kind)} renderOrder={3}>
          <meshBasicMaterial map={grad} transparent depthWrite={false} color="#f4f4f0" />
        </mesh>
      )}
    </group>
  );
}

/** the stand: its heavy base plate and its rod */
function Stand({ v }: { v: Look3D }) {
  const d = v.dir;
  const len = STAND.baseTo - STAND.baseFrom;
  return (
    <group>
      <RoundedBox
        args={[len, STAND.baseH, 150]}
        radius={4}
        smoothness={3}
        position={[(d * (STAND.baseFrom + STAND.baseTo)) / 2, STAND.baseH / 2, 0]}
        castShadow
        receiveShadow
        material={DARK}
      >
        <Picked on={v.selected} />
      </RoundedBox>
      <mesh position={[0, STAND.baseH + (STAND.rodTop - STAND.baseH) / 2, 0]} material={METAL} castShadow>
        <cylinderGeometry args={[STAND.rodR, STAND.rodR, STAND.rodTop - STAND.baseH, 20]} />
        <Picked on={v.selected} />
      </mesh>
    </group>
  );
}

/** a clamp: its boss on the rod (origin), its arm, its two padded jaws round what it holds */
function Clamp({ v }: { v: Look3D }) {
  const d = v.dir;
  const g = v.gripR ?? 8;
  const jx = d * CLAMP.reach;
  const armEnd = CLAMP.reach - g - 10;
  return (
    <group>
      <RoundedBox args={[CLAMP.bossW, CLAMP.bossH, CLAMP.bossW]} radius={3} smoothness={2} material={DARK} castShadow>
        <Picked on={v.selected} />
      </RoundedBox>
      <mesh position={[0, 0, -CLAMP.bossW / 2 - 7]} rotation-x={Math.PI / 2} material={METAL}>
        <cylinderGeometry args={[4, 4, 14, 12]} />
      </mesh>
      <mesh position={[0, 0, -CLAMP.bossW / 2 - 15]} rotation-x={Math.PI / 2} material={BLACK}>
        <cylinderGeometry args={[7, 7, 5, 16]} />
      </mesh>
      <mesh position={[(d * (CLAMP.bossW / 2 + armEnd)) / 2, 0, 0]} rotation-z={Math.PI / 2} material={METAL} castShadow>
        <cylinderGeometry args={[4, 4, armEnd - CLAMP.bossW / 2, 14]} />
        <Picked on={v.selected} />
      </mesh>
      {/* the jaws' back, then a jaw on each side of the piece, cork-lined */}
      <RoundedBox args={[6, CLAMP.jawsH, 2 * g + 16]} radius={2} smoothness={2} position={[d * armEnd, 0, 0]} material={METAL} castShadow />
      {[1, -1].map((s) => (
        <group key={s}>
          <RoundedBox
            args={[g + 12, CLAMP.jawsH, 4]}
            radius={1.5}
            smoothness={2}
            position={[d * (armEnd + (g + 12) / 2), 0, s * (g + 5)]}
            material={METAL}
            castShadow
          />
          <mesh position={[jx, 0, s * (g + 1.6)]} material={CORK}>
            <boxGeometry args={[Math.max(6, g * 1.2), CLAMP.jawsH - 4, 3]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** the burette: its tube, its stopcock (the key along the tube when open, across it when shut) */
export function Burette({ kind, v }: { kind: string; v: Look3D }) {
  return (
    <group>
      <Turned kind={kind} v={v} />
      <Stopcock y={94} open={v.open} />
    </group>
  );
}

/** a graduated cylinder stands on a foot */
function Cylinder({ kind, v }: { kind: string; v: Look3D }) {
  const s = specOf(kind);
  return (
    <group>
      <Turned kind={kind} v={v} />
      <mesh position={[0, 4, 0]} material={v.selected ? GLASS_PICKED : GLASS} renderOrder={2}>
        <cylinderGeometry args={[(s.shape?.foot ?? s.w) / 2, (s.shape?.foot ?? s.w) / 2, 8, 6]} />
      </mesh>
    </group>
  );
}

/** a white stir bar on the floor of what stands on a stirrer, turning while it is on */
function StirBar({ kind, on }: { kind: string; on: boolean }) {
  const { floor } = insideOf(kind);
  const len = stirBarLength(kind);
  const ref = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, dt) => {
    if (!on || !ref.current) return;
    ref.current.rotation.y += dt * 9;
    invalidate();
  });
  return (
    <group ref={ref} position={[0, floor + 3.2, 0]}>
      <mesh rotation-z={Math.PI / 2} material={PLASTIC}>
        <capsuleGeometry args={[3, len - 6, 6, 12]} />
      </mesh>
    </group>
  );
}

/** the magnetic stirrer (and the hot plate): a box, its top plate, its knob, its light when on */
function Stirrer({ kind, v }: { kind: string; v: Look3D }) {
  const s = specOf(kind);
  const hot = s.family === "hotPlate";
  const D = Math.min(170, s.w * 0.85);
  return (
    <group>
      <RoundedBox args={[s.w, s.h - 6, D]} radius={8} smoothness={3} position={[0, (s.h - 6) / 2, 0]} material={PLASTIC} castShadow receiveShadow>
        <Picked on={v.selected} />
      </RoundedBox>
      <RoundedBox args={[s.w * 0.82, 6, D * 0.82]} radius={3} smoothness={2} position={[0, s.h - 3, -4]} receiveShadow>
        <meshStandardMaterial
          color={hot ? (v.on ? "#5a2a24" : "#2e3036") : "#e3e5ea"}
          roughness={0.35}
          emissive={hot && v.on ? "#ff5a2a" : "#000000"}
          emissiveIntensity={0.35}
        />
      </RoundedBox>
      <mesh position={[s.w * 0.28, (s.h - 6) / 2, D / 2 + 3]} rotation-x={Math.PI / 2} material={BLACK}>
        <cylinderGeometry args={[9, 9, 8, 20]} />
      </mesh>
      <mesh position={[s.w * 0.28, (s.h - 6) / 2 + 13, D / 2 + 0.7]} raycast={() => null}>
        <planeGeometry args={[18, 6]} />
        <meshBasicMaterial map={printTexture(hot ? "°C" : "rpm", false, 288, 96)} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[-s.w * 0.3, (s.h - 6) / 2, D / 2 + 0.6]}>
        <circleGeometry args={[3, 16]} />
        <meshBasicMaterial color={v.on ? "#34c759" : "#8e8e93"} />
      </mesh>
      {/* its screen: the temperature it is set to, or its speed (as the diagram writes them) */}
      <Lcd
        lines={[hot ? (v.on ? `${Math.round(v.T ?? 60)} °C` : "—") : v.on ? "400 rpm" : "0 rpm"]}
        at={[-s.w * 0.02, (s.h - 6) / 2, D / 2 + 0.6]}
        w={s.w * 0.3}
        h={14}
        off={!v.on}
      />
    </group>
  );
}

/** a reagent bottle: clear glass, what it holds, its screw cap, its paper label */
function Bottle({ v, s }: { v: Look3D; s: ReturnType<typeof specOf> }) {
  const R = s.w / 2;
  const body = useMemo(() => {
    const p = [
      [0, 0],
      [R - 2, 0],
      [R, 3],
      [R, s.h * 0.72],
      [R * 0.86, s.h * 0.79],
      [R * 0.4, s.h * 0.84],
      [R * 0.36, s.h * 0.9],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(p, 40);
  }, [R, s.h]);
  const fill = useMemo(() => {
    const p = [
      [0, 2],
      [R - 2.2, 2],
      [R - 2.2, s.h * 0.6],
      [0, s.h * 0.6],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(p, 32);
  }, [R, s.h]);
  useEffect(
    () => () => {
      body.dispose();
      fill.dispose();
    },
    [body, fill],
  );
  const stock = colourOf(v.stock ?? "rgb(220 235 248)");
  const tex = v.label ? labelTexture(v.label) : null;
  return (
    <group>
      <mesh geometry={fill} renderOrder={1} visible={!v.tilted}>
        <meshStandardMaterial color={stock.color} transparent opacity={stock.opacity} roughness={0.15} />
      </mesh>
      <mesh geometry={body} material={v.selected ? GLASS_PICKED : GLASS} renderOrder={2} />
      <mesh position={[0, s.h * 0.95, 0]} castShadow visible={!v.tilted}>
        <cylinderGeometry args={[R * 0.44, R * 0.44, s.h * 0.1, 24]} />
        <meshStandardMaterial color="#2c5fa8" roughness={0.5} />
      </mesh>
      {tex && (
        <mesh position={[0, s.h * 0.38, 0]} renderOrder={3}>
          <cylinderGeometry args={[R + 0.4, R + 0.4, s.h * 0.34, 32, 1, true, -1.15, 2.3]} />
          <meshStandardMaterial map={tex} roughness={0.8} />
        </mesh>
      )}
    </group>
  );
}

/** an indicator's dropper bottle: brown glass, its rubber bulb */
function Dropper({ v, s }: { v: Look3D; s: ReturnType<typeof specOf> }) {
  const R = s.w / 2;
  const body = useMemo(() => {
    const p = [
      [0, 0],
      [R - 1.5, 0],
      [R, 2],
      [R, s.h * 0.6],
      [R * 0.5, s.h * 0.7],
      [R * 0.36, s.h * 0.74],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(p, 32);
  }, [R, s.h]);
  useEffect(() => () => body.dispose(), [body]);
  const tex = v.label ? labelTexture(v.label, "#ff9f0a") : null;
  return (
    <group>
      <mesh geometry={body} castShadow>
        <meshPhysicalMaterial color="#7a3d12" roughness={0.15} clearcoat={1} emissive={v.selected ? ACCENT : "#000000"} emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, s.h * 0.76, 0]} material={BLACK}>
        <cylinderGeometry args={[R * 0.42, R * 0.42, s.h * 0.06, 20]} />
      </mesh>
      <mesh position={[0, s.h * 0.88, 0]} scale={[1, 1.5, 1]} castShadow>
        <sphereGeometry args={[R * 0.4, 20, 14]} />
        <meshStandardMaterial color="#1d1d1f" roughness={0.75} />
      </mesh>
      {tex && (
        <mesh position={[0, s.h * 0.32, 0]}>
          <cylinderGeometry args={[R + 0.3, R + 0.3, s.h * 0.3, 24, 1, true, -1.1, 2.2]} />
          <meshStandardMaterial map={tex} roughness={0.8} />
        </mesh>
      )}
    </group>
  );
}

/** a probe: a black body, its sensing end (a glass bulb for pH, two plates for conductivity) */
function Probe({ kind, v }: { kind: string; v: Look3D }) {
  const s = specOf(kind);
  const r = s.w / 2;
  const ph = s.sensor === "pH";
  return (
    <group>
      <mesh position={[0, 30 + (s.h - 30) / 2, 0]} material={BLACK} castShadow>
        <cylinderGeometry args={[r, r, s.h - 30, 20]} />
        <Picked on={v.selected} />
      </mesh>
      {ph ? (
        <>
          <mesh position={[0, 17, 0]} material={GLASS} renderOrder={2}>
            <cylinderGeometry args={[r * 0.7, r * 0.7, 26, 16]} />
          </mesh>
          <mesh material={BULB_GLASS} position={[0, 5, 0]} renderOrder={2}>
            <sphereGeometry args={[r * 0.75, 18, 12]} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 15, 0]} material={DARK}>
            <cylinderGeometry args={[r, r, 30, 20, 1, true]} />
          </mesh>
          {[1, -1].map((k) => (
            <mesh key={k} position={[k * r * 0.35, 10, 0]} material={METAL}>
              <boxGeometry args={[0.8, 12, r]} />
            </mesh>
          ))}
        </>
      )}
      <mesh position={[0, s.h + 4, 0]} material={DARK}>
        <cylinderGeometry args={[r * 0.45, r * 0.6, 8, 12]} />
      </mesh>
    </group>
  );
}

/** the thermometer: a glass rod, its red column up to the reading (−10 … 110 °C along its scale) */
function Thermometer({ kind, v }: { kind: string; v: Look3D }) {
  const s = specOf(kind);
  const lo = 22;
  const hi = s.h - 25;
  // (its column rises and falls smoothly to the reading, as a real one does)
  const T = useEased(Math.max(-10, Math.min(110, v.T ?? 25)), 0.6);
  const top = lo + ((T + 10) / 120) * (hi - lo);
  return (
    <group>
      <mesh position={[0, s.h / 2, 0]} material={v.selected ? GLASS_PICKED : GLASS} renderOrder={2}>
        <cylinderGeometry args={[s.w / 2, s.w / 2, s.h, 16]} />
      </mesh>
      <mesh position={[0, 7, 0]}>
        <sphereGeometry args={[s.w / 2 - 0.6, 14, 10]} />
        <meshStandardMaterial color="#d8343a" roughness={0.3} />
      </mesh>
      <mesh position={[0, (7 + top) / 2, 0]}>
        <cylinderGeometry args={[0.9, 0.9, top - 7, 8]} />
        <meshStandardMaterial color="#d8343a" roughness={0.3} />
      </mesh>
      {/* its scale, −10 to 110 °C, along its front */}
      <mesh position={[0, (lo + hi) / 2, s.w / 2 + 0.15]} rotation-z={Math.PI / 2} raycast={() => null} renderOrder={3}>
        <planeGeometry args={[hi - lo, 5]} />
        <meshBasicMaterial map={scaleTexture(-10, 110, 10, 2, hi - lo, 5)} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

/** the data logger: a box, its screen with the readings, its four ports on its left side */
function Logger({ kind, v }: { kind: string; v: Look3D }) {
  const s = specOf(kind);
  const tex = screenTexture(v.screen?.length ? v.screen : ["---"], v.screen?.length ? "left" : "right");
  const D = 90;
  return (
    <group>
      <RoundedBox args={[s.w, s.h, D]} radius={8} smoothness={3} position={[0, s.h / 2, 0]} material={PLASTIC} castShadow receiveShadow>
        <Picked on={v.selected} />
      </RoundedBox>
      <mesh position={[8, s.h * 0.6, D / 2 + 0.5]}>
        <planeGeometry args={[s.w * 0.7, s.h * 0.48]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {[1, 2, 3, 4].map((p) => (
        <group key={p}>
          <mesh position={[-s.w / 2 - 0.5, 80 - (p - 1) * 16, 0]} rotation-z={Math.PI / 2} material={BLACK}>
            <cylinderGeometry args={[5, 5, 3, 16]} />
          </mesh>
          {/* its number, beside it on the front */}
          <mesh position={[-s.w / 2 + 7, 80 - (p - 1) * 16, D / 2 + 0.6]} raycast={() => null}>
            <planeGeometry args={[8, 8]} />
            <meshBasicMaterial map={printTexture(String(p), false, 64, 64)} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* recording: a red light blinking while it takes readings over time */}
      {v.recording && <RecLight at={[s.w / 2 - 12, s.h - 12, D / 2 + 0.6]} />}
    </group>
  );
}

const TURNED = new Set(["beaker", "erlenmeyer", "volumetric", "round", "tube", "pipetteVol", "pipetteGrad", "sepFunnel", "boat"]);

/** a piece of the bench, in mm, in its own frame */
/** a piece's model: drawn again only when what it shows changes (its look is plain data, made anew at every drawing of the
 *  bench: compared by value), so the pieces a running clock leaves as they are cost nothing */
export const Model = memo(
  function Model({ kind, v }: { kind: string; v: Look3D }) {
    const s = specOf(kind);
    const f = s.family;
    return (
      <group>
        {TURNED.has(f) && <Turned kind={kind} v={v} />}
        {f === "burette" && <Burette kind={kind} v={v} />}
        {f === "sepFunnel" && <Stopcock y={95} open={v.open} />}
        {f === "round" && <CorkRing />}
        {EQUIPMENT.has(f) && <Equipment kind={kind} v={v} />}
        {f === "cylinder" && <Cylinder kind={kind} v={v} />}
        {f === "stand" && <Stand v={v} />}
        {f === "clamp" && <Clamp v={v} />}
        {(f === "stirrer" || f === "hotPlate") && <Stirrer kind={kind} v={v} />}
        {f === "bottle" && <Bottle v={v} s={s} />}
        {f === "dropper" && <Dropper v={v} s={s} />}
        {f === "probe" && <Probe kind={kind} v={v} />}
        {f === "thermometer" && <Thermometer kind={kind} v={v} />}
        {f === "logger" && <Logger kind={kind} v={v} />}
        {v.stirBar && <StirBar kind={kind} on={!!v.on} />}
      </group>
    );
  },
  (a, b) => a.kind === b.kind && (a.v === b.v || JSON.stringify(a.v) === JSON.stringify(b.v)),
);

/** the families drawn as real models (the others: as their solid bodies, until they are modelled) */
export const MODELLED: ReadonlySet<string> = new Set([
  ...EQUIPMENT,
  ...TURNED,
  "burette",
  "cylinder",
  "stand",
  "clamp",
  "stirrer",
  "hotPlate",
  "bottle",
  "dropper",
  "probe",
  "thermometer",
  "logger",
]);

/** the glass's thickness and the world scale, for the bench */
export { MM, WALL };
