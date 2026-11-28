import type { Subject } from "./core/types";

// The course pictures on the lessons page, drawn like the Labs hub's tiles: thin lines in the course's colour (currentColor), at
// rest on their first frame, playing while the pointer or the keyboard is on the course (courses.css, the `ca-*` classes).

const sheet = {
  viewBox: "0 0 240 150",
  "aria-hidden": true,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  preserveAspectRatio: "xMidYMid meet",
} as const;

const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

export function CourseArt({ subject }: { subject: Subject | "other" }) {
  if (subject === "math") return <MathArt />;
  if (subject === "history") return <HistoryArt />;
  if (subject === "geography") return <GeoArt />;
  return <OtherArt />;
}

// Math: a curve with its tangent riding along it, and a radius sweeping a circle.
const CURVE = "M30 104 C 50 30, 74 30, 90 72 S 122 120, 138 46";
function MathArt() {
  return (
    <svg {...sheet}>
      <path d="M22 122H146M28 128V20" strokeOpacity="0.35" />
      <path d="M22 26l6 -6 6 6M140 116l6 6 -6 6" strokeOpacity="0.35" />
      <path d={CURVE} strokeOpacity="0.25" strokeDasharray="2 6" />
      <path className="ca-draw" pathLength={1} d={CURVE} strokeWidth="2.4" />
      <g className="ca-ride" style={{ offsetPath: `path("${CURVE}")` }}>
        <path d="M-20 0H20" strokeWidth="1.6" strokeOpacity="0.7" />
        <circle r="4.5" fill="currentColor" stroke="none" />
      </g>

      <circle cx="194" cy="74" r="30" strokeOpacity="0.2" />
      <circle className="ca-sweep" cx="194" cy="74" r="30" pathLength={1} strokeWidth="2.4" />
      <path d="M164 74H224M194 44V104" strokeOpacity="0.2" strokeWidth="1.4" />
      <g className="ca-radius">
        <path d="M194 74H224" strokeWidth="2" />
        <circle cx="224" cy="74" r="3.5" fill="currentColor" stroke="none" />
      </g>
      <circle cx="194" cy="74" r="3" fill="currentColor" stroke="none" />
    </svg>
  );
}

// History: a page of a manuscript writing itself, a temple, and a marker going down the centuries on a timeline.
function HistoryArt() {
  const lines = [44, 54, 64, 74, 84];
  const ticks = [30, 75, 120, 165, 210];
  return (
    <svg {...sheet}>
      <path d="M24 32h66a6 6 0 0 1 6 6v58a6 6 0 0 1 -6 6H24z" fill="currentColor" fillOpacity="0.1" />
      <path d="M24 32a6 6 0 0 0 0 12M24 90a6 6 0 0 0 0 12" />
      {lines.map((y, n) => (
        <path key={y} className="ca-write" style={i(n)} pathLength={1} d={`M34 ${y}H${n === 4 ? 66 : 86}`} strokeWidth="1.6" strokeOpacity="0.7" />
      ))}

      <path d="M128 50L176 26L224 50Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M128 54H224" />
      {[136, 158, 180, 202].map((x, n) => (
        <path key={x} className="ca-col" style={i(n)} d={`M${x + 6} 58V100`} strokeWidth="5" strokeOpacity="0.55" />
      ))}
      <path d="M126 104H226M120 110H232" />

      <path d="M18 130H222" strokeOpacity="0.35" />
      {ticks.map((x, n) => (
        <circle key={x} className={n === 2 ? "ca-tick ca-tick--now" : "ca-tick"} style={i(n)} cx={x} cy="130" r="3.5" fill="var(--cr-card)" />
      ))}
      <g className="ca-marker">
        <path d="M30 120v-4l-5 -6h10l-5 6" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}

// Geography: a globe turning (its continents slide behind a fixed grid), and a folded map with a route and a pin.
function GeoArt() {
  const land = (
    <>
      <path d="M32 48c10 -8 26 -6 30 4s-6 14 -2 24-8 14 -14 8-20 -4 -18 -16-4 -14 4 -20z" />
      <path d="M82 90c8 -6 20 -2 22 8s-8 18 -16 16-12 -16 -6 -24z" />
      <path d="M104 40c10 -4 24 0 26 10s-10 10 -14 18-14 2 -14 -6-6 -18 2 -22z" />
    </>
  );
  return (
    <svg {...sheet}>
      <defs>
        <clipPath id="ca-globe">
          <circle cx="68" cy="76" r="46" />
        </clipPath>
      </defs>
      <circle cx="68" cy="76" r="46" fill="currentColor" fillOpacity="0.1" stroke="none" />
      <g clipPath="url(#ca-globe)">
        <g className="ca-spin" fill="currentColor" fillOpacity="0.4" stroke="none">
          {land}
          <g transform="translate(120 0)">{land}</g>
        </g>
      </g>
      <g strokeOpacity="0.35" strokeWidth="1.4">
        <ellipse cx="68" cy="76" rx="46" ry="13" />
        <ellipse cx="68" cy="76" rx="20" ry="46" />
        <path d="M68 30V122M28 54H108M28 98H108" />
      </g>
      <circle cx="68" cy="76" r="46" />

      <path d="M136 40L166 32L196 40L226 32V108L196 116L166 108L136 116Z" fill="currentColor" fillOpacity="0.08" />
      <path d="M166 32V108M196 40V116" strokeOpacity="0.35" />
      <path d="M148 98C 160 70, 178 96, 188 72S 206 58, 212 54" strokeOpacity="0.25" strokeDasharray="2 6" />
      <path className="ca-route" pathLength={1} d="M148 98C 160 70, 178 96, 188 72S 206 58, 212 54" strokeWidth="2.2" />
      <circle cx="148" cy="98" r="3" fill="currentColor" stroke="none" />
      <g className="ca-pin">
        <path d="M212 54c-6 -7 -9 -11 -9 -16a9 9 0 0 1 18 0c0 5 -3 9 -9 16z" fill="currentColor" stroke="none" />
        <circle cx="212" cy="38" r="3.2" fill="var(--cr-card)" stroke="none" />
      </g>
    </svg>
  );
}

// Lessons with no course: a play button in front of a stack of pages.
function OtherArt() {
  return (
    <svg {...sheet}>
      <rect x="64" y="34" width="112" height="76" rx="9" strokeOpacity="0.35" transform="rotate(-5 120 72)" />
      <rect x="64" y="34" width="112" height="76" rx="9" fill="var(--cr-card)" />
      <path d="M112 58v28l22 -14z" fill="currentColor" fillOpacity="0.5" stroke="none" />
    </svg>
  );
}
