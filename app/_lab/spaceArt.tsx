"use client";

import type { ReactNode } from "react";
import { useLab } from "./i18n";
import { SpaceDefs, drawGlobe, drawSatellite, glowPath, nameTag, orbitLine, orbitPlane, pathArrows, spaceSky } from "./space";
import type { Vec } from "./types";

// The pictures of the Space cards on the start screen, in the cinematic look of the scene: the Sun, the Earth and the Moon,
// satellites and planets on glowing orbits (illustrations, not the scene itself).

const W = 640;
const H = 360;
const SERIF = '"Cambria Math", Cambria, "Times New Roman", serif';

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="keep-ink pointer-events-none">
      <defs>
        <SpaceDefs />
      </defs>
      {spaceSky(W, H)}
      {children}
    </svg>
  );
}

const ptsOf = (c: Vec, rx: number, ry: number, a0 = 0, a1 = 2 * Math.PI, n = 72, tilt = 0): Vec[] =>
  Array.from({ length: n + 1 }, (_, k) => {
    const a = a0 + ((a1 - a0) * k) / n;
    const x = rx * Math.cos(a);
    const y = -ry * Math.sin(a);
    return { x: c.x + x * Math.cos(tilt) - y * Math.sin(tilt), y: c.y + x * Math.sin(tilt) + y * Math.cos(tilt) };
  });
const d = (pts: Vec[]) => `M${pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join("L")}`;
/** an orbit as the posters draw it: long dashes, the plane inside a closed one shaded */
const dashed = (pts: Vec[], color: string, key?: string) => {
  const closed = pts.length > 2 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 2;
  return (
    <g key={key}>
      {closed && orbitPlane(pts, color, "p")}
      {orbitLine(d(pts), color, "l")}
    </g>
  );
};

/** a vector: its line, its head, its letter with the arrow over it */
function vec(a: Vec, b: Vec, color: string, label?: string, sub?: string, side = 1): ReactNode {
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / L;
  const uy = (b.y - a.y) / L;
  const h = 13;
  const wing = (sd: number) => `${(b.x - ux * h - uy * h * 0.45 * sd).toFixed(1)},${(b.y - uy * h + ux * h * 0.45 * sd).toFixed(1)}`;
  const lx = (a.x + b.x) / 2 - uy * 18 * side;
  const ly = (a.y + b.y) / 2 + ux * 18 * side;
  return (
    <g>
      <line x1={a.x} y1={a.y} x2={b.x - ux * h * 0.7} y2={b.y - uy * h * 0.7} stroke={color} strokeWidth={3.2} strokeLinecap="round" />
      <path d={`M${wing(1)}L${b.x},${b.y}L${wing(-1)}Z`} fill={color} />
      {label && (
        <g>
          <text x={lx} y={ly + 7} textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontWeight={600} fontSize={22} fill={color} paintOrder="stroke" stroke="rgba(2,6,20,0.8)" strokeWidth={4}>
            {label}
            {sub && (
              <tspan fontSize={13} dy={5}>
                {sub}
              </tspan>
            )}
          </text>
          <path d={`M${lx - 7 - (sub ? 8 : 0)},${ly - 12}h14 m-4,-3 l4,3 l-4,3`} fill="none" stroke={color} strokeWidth={1.4} />
        </g>
      )}
    </g>
  );
}

const text = (x: number, y: number, s: string, size = 20, color = "#e2e8f0", anchor: "start" | "middle" | "end" = "start") => (
  <text x={x} y={y} textAnchor={anchor} fontFamily={SERIF} fontStyle="italic" fontSize={size} fill={color} paintOrder="stroke" stroke="rgba(2,6,20,0.8)" strokeWidth={4}>
    {s}
  </text>
);
const LEFT = { x: -0.85, y: -0.53 };
const toward = (from: Vec, to: Vec): Vec => {
  const L = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / L, y: (to.y - from.y) / L };
};
const up = (s: string) => s.toLocaleUpperCase();

/** Space: the Sun, the Earth on its orbit, the Moon on its own (after the drawing of the lunar nodes) */
export function SpaceStartArt() {
  const { t } = useLab();
  const S = { x: 150, y: 185 };
  const E = { x: 478, y: 178 };
  const M = { x: 548, y: 128 };
  const earthOrbit = ptsOf({ x: 300, y: 182 }, 220, 92, 0, 2 * Math.PI, 90, -0.05);
  const moonOrbit = ptsOf(E, 72, 42, 0, 2 * Math.PI, 60, -0.18);
  return (
    <Frame label="Space">
      {dashed(earthOrbit, "#e2e8f0")}
      {pathArrows(earthOrbit, "#e2e8f0", "ea", 200, 4)}
      {drawGlobe("sun", S, 40, { light: LEFT, time: 0 })}
      {dashed(moonOrbit, "#fbbf24")}
      {pathArrows(moonOrbit, "#fbbf24", "ma", 110, 3)}
      {drawGlobe("earth", E, 34, { light: toward(E, S) })}
      {drawGlobe("moon", M, 11, { light: toward(M, S) })}
      {nameTag(S, 44, up(t("Sun")), false, "#fde68a").node}
      {nameTag(E, 36, up(t("Earth")), true).node}
      {nameTag(M, 12, up(t("Moon"))).node}
      {text(320, 335, "F = G·M·m / d²", 22, "#e2e8f0", "middle")}
    </Frame>
  );
}

/** The geostationary satellite: the Earth (Algeria under the satellite), the orbit, v and F */
export function SatelliteCineArt() {
  const O = { x: 320, y: 196 };
  const R = 148;
  const sat = { x: O.x, y: O.y - R };
  const orbit = ptsOf(O, R, R, Math.PI / 2, Math.PI / 2 + 2 * Math.PI, 90);
  return (
    <Frame label="Geostationary satellite">
      {dashed(orbit, "#38bdf8")}
      {glowPath(d(ptsOf(O, R, R, -0.3, Math.PI / 2, 40)), "#38bdf8", "past")}
      {pathArrows(orbit, "#38bdf8", "a", 180, 5)}
      {drawGlobe("earth", O, 74, { light: LEFT, site: true })}
      <line x1={O.x} y1={O.y} x2={sat.x} y2={sat.y} stroke="#e2e8f0" strokeWidth={1.2} strokeDasharray="6 5" opacity={0.7} />
      {text(O.x + 12, O.y - 104, "r", 20)}
      {drawSatellite(sat, 90, 1.6)}
      {vec(sat, { x: sat.x - 120, y: sat.y }, "#f1f5f9", "v", undefined, 1)}
      {vec(sat, { x: sat.x, y: sat.y + 62 }, "#f97316", "F", undefined, 1)}
      {nameTag(sat, 22, "S", false, "#38bdf8").node}
      {text(600, 330, "T = 24 h", 20, "#e2e8f0", "end")}
    </Frame>
  );
}

/** Kepler's third law: satellites on circles of different radii */
export function KeplerCineArt() {
  const O = { x: 300, y: 182 };
  const sats: [number, number, string, string][] = [
    [70, 0.6, "#38bdf8", "S₁"],
    [112, 2.4, "#fbbf24", "S₂"],
    [160, 4.1, "#f472b6", "S₃"],
  ];
  return (
    <Frame label="Kepler">
      {sats.map(([r, a, col], k) => (
        <g key={k}>
          {dashed(ptsOf(O, r, r), col)}
          {glowPath(d(ptsOf(O, r, r, a - 1.1, a, 30)), col, `g${k}`)}
        </g>
      ))}
      {drawGlobe("earth", O, 40, { light: LEFT })}
      {sats.map(([r, a, col, name], k) => {
        const c = { x: O.x + r * Math.cos(a), y: O.y - r * Math.sin(a) };
        return (
          <g key={k}>
            {drawSatellite(c, (Math.atan2(O.y - c.y, O.x - c.x) * 180) / Math.PI, 1)}
            {nameTag(c, 13, name, c.x > 420, col).node}
          </g>
        );
      })}
      {text(620, 336, "T² / r³ = 4π² / G·M", 21, "#e2e8f0", "end")}
    </Frame>
  );
}

/** The ellipse: the Earth at a focus, the perigee and the apogee, two equal areas */
export function EllipseCineArt() {
  const C = { x: 330, y: 180 };
  const a = 230;
  const b = 136;
  const F = { x: C.x - Math.sqrt(a * a - b * b), y: C.y };
  const at = (th: number) => ({ x: C.x + a * Math.cos(th), y: C.y - b * Math.sin(th) });
  const sector = (t0: number, t1: number) => `M${F.x},${F.y}L${ptsOf(C, a, b, t0, t1, 16).map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join("L")}Z`;
  const orbit = ptsOf(C, a, b, Math.PI, 3 * Math.PI, 100);
  const sat = at(Math.PI + 0.5);
  return (
    <Frame label="Ellipse">
      <path d={sector(Math.PI - 0.55, Math.PI + 0.55)} fill="#fbbf24" opacity={0.45} stroke="#fde68a" strokeWidth={1} />
      <path d={sector(-0.2, 0.2)} fill="#4ade80" opacity={0.45} stroke="#bbf7d0" strokeWidth={1} />
      {dashed(orbit, "#e2e8f0")}
      {pathArrows(orbit, "#e2e8f0", "a", 190, 5)}
      {drawGlobe("earth", F, 34, { light: LEFT })}
      {drawSatellite(sat, (Math.atan2(F.y - sat.y, F.x - sat.x) * 180) / Math.PI, 1.15)}
      {text(F.x - 64, F.y + 6, "A₁", 20, "#fde68a", "middle")}
      {text(C.x + a - 50, C.y + 6, "A₂", 20, "#bbf7d0", "middle")}
      {text(C.x - a - 6, C.y - 12, "P", 20, "#e2e8f0", "end")}
      {text(C.x + a + 8, C.y - 12, "A", 20)}
      {text(620, 340, "A₁ = A₂", 21, "#e2e8f0", "end")}
    </Frame>
  );
}

/** The planets round the Sun (the heliocentric frame), their orbits seen a little from above */
export function PlanetsArt() {
  const { t } = useLab();
  const S = { x: 320, y: 172 };
  const list: [number, number, "mercury" | "venus" | "earth" | "mars", string, number][] = [
    [62, 5.2, "mercury", "Mercury", 8],
    [104, 0.4, "venus", "Venus", 12],
    [158, 3.7, "earth", "Earth", 14],
    [232, 5.75, "mars", "Mars", 11],
  ];
  const cols = ["#a8a29e", "#fbbf24", "#38bdf8", "#f97316"];
  const pos = (rx: number, a: number) => ({ x: S.x + rx * Math.cos(a), y: S.y - rx * 0.4 * Math.sin(a) });
  const back = list.filter(([, a]) => Math.sin(a) > 0);
  const front = list.filter(([, a]) => Math.sin(a) <= 0);
  const planet = ([rx, a, g, name, r]: (typeof list)[number]) => {
    const c = pos(rx, a);
    return (
      <g key={name}>
        {drawGlobe(g, c, r, { light: toward(c, S) })}
        {nameTag(c, r, up(t(name)), c.x > 470, cols[list.findIndex((l) => l[3] === name)] ?? "#e2e8f0").node}
      </g>
    );
  };
  return (
    <Frame label="Planets">
      {list.map(([rx, a], k) => (
        <g key={k}>
          {dashed(ptsOf(S, rx, rx * 0.4), cols[k])}
          {glowPath(d(ptsOf(S, rx, rx * 0.4, a - 0.9, a, 24)), cols[k], `g${k}`)}
        </g>
      ))}
      {back.map(planet)}
      {drawGlobe("sun", S, 28, { light: LEFT, time: 0 })}
      {front.map(planet)}
      {text(620, 340, "T² / r³ = 4π² / G·Mₛ", 21, "#e2e8f0", "end")}
    </Frame>
  );
}

/** The Earth and the Moon: the two forces, equal and opposite; without them the Moon would go straight on */
export function MoonArt() {
  const { t } = useLab();
  const E = { x: 220, y: 200 };
  const M = { x: 430, y: 96 };
  const orbit = ptsOf(E, 236, 236, 0, 2 * Math.PI, 120);
  const u = toward(M, E);
  const tan = { x: -u.y, y: u.x };
  return (
    <Frame label="Moon">
      {dashed(orbit, "#fbbf24")}
      {glowPath(d(ptsOf(E, 236, 236, -0.35, Math.atan2(E.y - M.y, M.x - E.x), 30)), "#fbbf24", "past")}
      <line x1={M.x} y1={M.y} x2={M.x + tan.x * 170} y2={M.y + tan.y * 170} stroke="#e2e8f0" strokeWidth={1.5} strokeDasharray="3 6" opacity={0.7} />
      {drawGlobe("earth", E, 46, { light: LEFT })}
      {drawGlobe("moon", M, 16, { light: LEFT })}
      {vec(M, { x: M.x + u.x * 82, y: M.y + u.y * 82 }, "#f97316", "F", "T/L")}
      {vec(E, { x: E.x - u.x * 82, y: E.y - u.y * 82 }, "#f97316", "F", "L/T", -1)}
      {nameTag(E, 48, up(t("Earth")), true).node}
      {nameTag(M, 17, up(t("Moon")), false, "#fde68a").node}
      {text(620, 340, "F = G·M·m / d²", 21, "#e2e8f0", "end")}
    </Frame>
  );
}

/** Gravitation and altitude: the same object at d = R, 2R, 3R, 4R, the force four, nine, sixteen times weaker */
export function GravitationArt() {
  const E = { x: 92, y: 214 };
  const R = 62;
  const dir = { x: Math.cos(-0.2), y: Math.sin(-0.2) };
  return (
    <Frame label="Gravitation">
      {drawGlobe("earth", E, R, { light: LEFT })}
      {[1, 2, 3, 4].map((k) => {
        const c = { x: E.x + dir.x * (R * k * 1.95 + (k === 1 ? 14 : 0)), y: E.y + dir.y * (R * k * 1.95 + (k === 1 ? 14 : 0)) };
        const L = 92 / (k * k);
        return (
          <g key={k}>
            {L > 14 ? vec(c, { x: c.x - dir.x * L, y: c.y - dir.y * L }, "#f97316") : <circle cx={c.x - dir.x * 7} cy={c.y - dir.y * 7} r={2} fill="#f97316" />}
            {drawSatellite(c, 180 + (-0.2 * 180) / Math.PI, 0.95)}
            {text(c.x, c.y + 42, k === 1 ? "R" : `${k}R`, 19, "#e2e8f0", "middle")}
          </g>
        );
      })}
      {text(620, 340, "F = G·M·m / d²", 21, "#e2e8f0", "end")}
    </Frame>
  );
}

/** One satellite in two frames: turning round the Earth (geocentric), still over Algeria (terrestrial) */
export function FramesArt() {
  const { t } = useLab();
  const L = { x: 165, y: 196 };
  const Rr = { x: 478, y: 196 };
  const r = 112;
  const badge = (x: number, s: string, col: string) => (
    <g>
      <rect x={x - 112} y={14} width={224} height={30} rx={15} fill="rgba(15,23,42,0.75)" stroke={col} strokeWidth={1.2} />
      <text x={x} y={34.5} textAnchor="middle" fontFamily="Segoe UI, Tahoma, sans-serif" fontWeight={600} fontSize={14} fill="#e2e8f0">
        {s}
      </text>
    </g>
  );
  const orbit = ptsOf(L, r, r, Math.PI / 2, Math.PI / 2 + 2 * Math.PI, 80);
  return (
    <Frame label="Frames">
      <line x1={320} y1={56} x2={320} y2={346} stroke="#94a3b8" strokeWidth={1} opacity={0.4} />
      {badge(165, t("Geocentric frame"), "#38bdf8")}
      {badge(478, t("Terrestrial frame"), "#4ade80")}
      {dashed(orbit, "#38bdf8")}
      {glowPath(d(ptsOf(L, r, r, -0.6, Math.PI / 2, 30)), "#38bdf8", "p")}
      {pathArrows(orbit, "#38bdf8", "a", 150, 4)}
      {drawGlobe("earth", L, 50, { light: LEFT, site: true, rot: -25 })}
      {drawSatellite({ x: L.x, y: L.y - r }, 90, 1.15)}
      {drawGlobe("earth", Rr, 50, { light: LEFT, site: true, rot: -25 })}
      <line x1={Rr.x} y1={Rr.y - 44} x2={Rr.x} y2={Rr.y - r} stroke="#4ade80" strokeWidth={1.2} strokeDasharray="4 4" opacity={0.8} />
      {drawSatellite({ x: Rr.x, y: Rr.y - r }, 90, 1.15)}
      {nameTag({ x: L.x, y: L.y - r }, 16, "S₁", false, "#38bdf8").node}
      {nameTag({ x: Rr.x, y: Rr.y - r }, 16, "S₁", false, "#4ade80").node}
      {text(Rr.x, 345, "v′ = 0", 20, "#bbf7d0", "middle")}
    </Frame>
  );
}
