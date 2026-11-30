// The pictures on the Labs hub tiles. Each one shows what its lab does, and plays it while the pointer is on the tile
// (or the tile has keyboard focus): the moving parts are classed `la-*` and animated in labArt.css. Every picture is drawn on
// the same 320 × 132 sheet so it fills the tile's band; the colour is the tile's own (currentColor, from --c).

const sheet = {
  viewBox: "0 0 320 132",
  "aria-hidden": true,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  preserveAspectRatio: "xMidYMid meet",
} as const;

const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

// Mechanics: a ball fired on its arc (with a stroboscopic trail), a block pulled up a slope by a hanging mass over a pulley,
// and the y(t) curve drawing itself, as the lab's data window does.
export function MechArt() {
  // points of the arc M40 106 Q108 -6 176 116, at t = .1 .25 .4 .55 .7 .85
  const strobe: [number, number][] = [
    [53.6, 85.9],
    [74, 64.6],
    [94.4, 53.8],
    [114.8, 53.6],
    [135.2, 63.9],
    [155.6, 84.7],
  ];
  return (
    <svg {...sheet}>
      <path d="M10 118h300" strokeOpacity="0.35" />

      {/* y(t) */}
      <path d="M16 10v30h46" strokeOpacity="0.45" strokeWidth="1.6" />
      <path className="la-draw" pathLength={1} d="M18 38 Q 37 0 58 38" strokeWidth="1.8" />

      {/* the launcher and the throw */}
      <g transform="translate(40 108) rotate(-58.7)">
        <rect x="-4" y="-5" width="20" height="10" rx="2.5" fill="currentColor" fillOpacity="0.2" />
      </g>
      <circle cx="38" cy="112" r="5" fill="var(--home-card)" />
      <path className="la-arc" d="M40 106 Q 108 -6 176 116" strokeDasharray="2 6" strokeOpacity="0.55" />
      {strobe.map(([x, y], n) => (
        <circle key={n} className="la-strobe" style={i(n)} cx={x} cy={y} r="4.2" fill="currentColor" stroke="none" />
      ))}
      <g className="la-ball">
        <circle r="5.5" fill="currentColor" stroke="none" />
        <path d="M7 0h12M15 -3.5l4 3.5-4 3.5" strokeWidth="1.6" />
      </g>

      {/* the slope, the block, the pulley and the hanging mass */}
      <path d="M186 118L292 62V118z" fill="currentColor" fillOpacity="0.1" />
      <g transform="translate(214 103.2) rotate(-27.8)">
        <path className="la-rope-slope" d="M10 -7H86" strokeWidth="1.4" />
        <g className="la-block">
          <rect x="-10" y="-14" width="20" height="14" rx="2" fill="currentColor" fillOpacity="0.85" stroke="none" />
        </g>
      </g>
      <path d="M292 62l2 -6" strokeWidth="1.6" />
      <circle cx="294" cy="56" r="6.5" fill="var(--home-card)" />
      <path className="la-spoke" d="M290 56h8M294 52v8" strokeWidth="1.4" />
      <path className="la-rope-hang" d="M300.5 56V68" strokeWidth="1.4" />
      <g className="la-mass">
        <rect x="294.5" y="68" width="12" height="14" rx="2" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}

// Electricity, 3D bench: a battery, a switch, an ammeter and a bulb on a board. The switch closes, the current runs,
// the needle swings, the bulb lights.
export function ElecArt() {
  return (
    <svg {...sheet}>
      <path d="M42 52H278L304 104H16z" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.4" />
      <path d="M16 104H304V112H16z" fill="currentColor" fillOpacity="0.16" stroke="none" />

      {/* wires */}
      <g strokeOpacity="0.5">
        <path d="M88 80L120 92" />
        <path d="M148 92H224" />
        <path d="M248 92H262V66H34V80H42" />
      </g>
      <path className="la-flow" d="M88 80L120 92H224M248 92H262V66H34V80H42" strokeWidth="3" strokeDasharray="0.1 10" />

      {/* battery: + on the right */}
      <rect x="42" y="68" width="44" height="24" rx="5" fill="var(--home-card)" />
      <rect x="42" y="68" width="44" height="24" rx="5" fill="currentColor" fillOpacity="0.18" stroke="none" />
      <path d="M86 76v8" strokeWidth="4" />
      <path d="M74 80h6M77 77v6M50 80h6" strokeWidth="1.6" />

      {/* switch */}
      <circle cx="120" cy="92" r="3" fill="currentColor" stroke="none" />
      <circle cx="148" cy="92" r="3" fill="var(--home-card)" />
      <path className="la-lever" d="M120 92H147" strokeWidth="2.6" />

      {/* ammeter on the back wire */}
      <circle cx="150" cy="66" r="12" fill="var(--home-card)" />
      <path d="M142 63a9 9 0 0 1 16 0" strokeWidth="1.2" strokeOpacity="0.5" />
      <path className="la-needle" d="M150 71V59" strokeWidth="1.6" />
      <circle cx="150" cy="71" r="1.6" fill="currentColor" stroke="none" />

      {/* bulb */}
      <circle className="la-glow" cx="236" cy="62" r="24" fill="#ffd23f" stroke="none" />
      <g className="la-rays" strokeWidth="1.8">
        <path d="M236 32v-6M258 40l4 -4M214 40l-4 -4M264 62h6M208 62h-6" />
      </g>
      <rect x="226" y="80" width="20" height="14" rx="2" fill="currentColor" fillOpacity="0.3" />
      <circle className="la-glass" cx="236" cy="64" r="14" fill="var(--home-card)" />
      <path className="la-filament" d="M231 80v-6l2 -8 3 6 3 -6 2 8v6" strokeWidth="1.5" />
    </svg>
  );
}

// Electricity, 2D: the same circuit as a schematic: cell, resistor, lamp, switch.
export function Elec2dArt() {
  return (
    <svg {...sheet}>
      <path d="M60 58V30H130M190 30H260V55M260 77V102H180M150 102H60V74" strokeOpacity="0.6" />
      <path d="M130 30l5 -7 10 14 10 -14 10 14 10 -14 10 14 5 -7" />
      <path d="M44 60h32" strokeWidth="2.4" />
      <path d="M52 70h16" strokeWidth="4.5" />
      <path
        className="la-flow"
        d="M60 58V30H130l5 -7 10 14 10 -14 10 14 10 -14 10 14 5 -7H260V55M260 77V102H180M150 102H60V74"
        strokeWidth="3"
        strokeDasharray="0.1 10"
      />
      <circle className="la-glow" cx="260" cy="66" r="18" fill="#ffd23f" stroke="none" />
      <circle cx="260" cy="66" r="11" fill="var(--home-card)" />
      <path d="M252.5 58.5l15 15M267.5 58.5l-15 15" strokeWidth="1.8" />
      <circle cx="150" cy="102" r="2.6" fill="currentColor" stroke="none" />
      <circle cx="180" cy="102" r="2.6" fill="var(--home-card)" />
      <path className="la-lever" style={{ transformOrigin: "150px 102px" }} d="M150 102H179" strokeWidth="2.4" />
    </svg>
  );
}

// Chemistry: a rack of reagents, a titration (the drops fall and the solution turns pink at the end point) and a beaker
// heated on a hot plate.
export function ChemArt() {
  const tubes = [
    { x: 30, fill: "#3b82f6" },
    { x: 50, fill: "#f59e0b" },
    { x: 70, fill: "currentColor" },
  ];
  return (
    <svg {...sheet}>
      <path d="M10 124h300" strokeOpacity="0.35" />

      {/* rack of test tubes */}
      <path d="M20 96h68M24 96v28M84 96v28M20 112h68" strokeOpacity="0.7" />
      {tubes.map((t, n) => (
        <g key={n} className="la-tube" style={i(n)}>
          <path d={`M${t.x - 6} 54v44a6 6 0 0 0 12 0V54`} fill="var(--home-card)" />
          <path d={`M${t.x - 5} 78h10v20a5 5 0 0 1 -10 0z`} fill={t.fill} fillOpacity="0.55" stroke="none" />
          <path d={`M${t.x - 8} 54h16`} />
        </g>
      ))}

      {/* stand, burette, flask */}
      <path d="M110 120h56v4h-56z" fill="currentColor" fillOpacity="0.25" stroke="none" />
      <path d="M118 120V8" />
      <path d="M118 30h28" strokeWidth="2.4" />
      <rect x="145" y="6" width="10" height="70" rx="2" fill="var(--home-card)" />
      <rect className="la-burette" x="147" y="16" width="6" height="58" fill="currentColor" fillOpacity="0.35" stroke="none" />
      <path d="M145 22h4M145 34h4M145 46h4M145 58h4" strokeWidth="1" strokeOpacity="0.6" />
      <path d="M147 76l3 8 3 -8" />
      <path d="M144 78h12" strokeWidth="2.6" />
      <circle className="la-drop" cx="150" cy="88" r="2.2" fill="currentColor" stroke="none" />
      <g className="la-swirl">
        <path d="M131 106H169L176 112a4 4 0 0 1 -3 8H127a4 4 0 0 1 -3 -8z" fill="currentColor" fillOpacity="0.18" stroke="none" />
        <path className="la-pink" d="M131 106H169L176 112a4 4 0 0 1 -3 8H127a4 4 0 0 1 -3 -8z" fill="#e0479e" stroke="none" />
        <path d="M143 88V98L124 114a4 4 0 0 0 3 6H173a4 4 0 0 0 3 -6L157 98V88" fill="none" />
      </g>

      {/* beaker on a hot plate */}
      <path className="la-steam" style={i(0)} d="M240 54c-4 -6 4 -10 0 -16" strokeWidth="1.6" strokeOpacity="0.6" />
      <path className="la-steam" style={i(1)} d="M256 54c-4 -6 4 -10 0 -16" strokeWidth="1.6" strokeOpacity="0.6" />
      <path className="la-steam" style={i(2)} d="M272 54c-4 -6 4 -10 0 -16" strokeWidth="1.6" strokeOpacity="0.6" />
      <path d="M232 82h48v20a4 4 0 0 1 -4 4h-40a4 4 0 0 1 -4 -4z" fill="currentColor" fillOpacity="0.22" stroke="none" />
      <circle className="la-bub" style={i(0)} cx="244" cy="100" r="2" fill="currentColor" stroke="none" />
      <circle className="la-bub" style={i(1)} cx="257" cy="102" r="2.6" fill="currentColor" stroke="none" />
      <circle className="la-bub" style={i(2)} cx="269" cy="100" r="1.8" fill="currentColor" stroke="none" />
      <path d="M228 60h4v42a4 4 0 0 0 4 4h40a4 4 0 0 0 4 -4V60h4" />
      <path d="M220 110h80v12h-80z" fill="currentColor" fillOpacity="0.14" />
      <path className="la-coil" d="M232 114h56" strokeWidth="2.4" strokeDasharray="6 3" />
      <circle cx="292" cy="118" r="1.8" className="la-led" fill="currentColor" stroke="none" />
    </svg>
  );
}

// Chemistry, 3D: the titration on a bench seen from a little above: the table in perspective, the stand's base, the burette
// over a flask with round rims (ellipses), its drops falling and the solution turning pink, a bottle beside it.
export function Chem3dArt() {
  return (
    <svg {...sheet}>
      {/* the table top in perspective */}
      <path d="M22 118L70 92H300L252 118Z" fill="currentColor" fillOpacity="0.08" strokeOpacity="0.45" />
      {/* the stand: its base in perspective, its rod, the clamp */}
      <path d="M96 104l14 -8h62l-14 8z" fill="currentColor" fillOpacity="0.28" stroke="none" />
      <path d="M118 100V10" />
      <path d="M118 26l26 -4" strokeWidth="2.6" />
      {/* the burette: a tube with a round top, its scale, its tap */}
      <ellipse cx="150" cy="8" rx="5" ry="1.8" fill="var(--home-card)" />
      <path d="M145 8v60M155 8v60" />
      <rect className="la-burette" x="146.5" y="14" width="7" height="52" fill="currentColor" fillOpacity="0.3" stroke="none" />
      <path d="M147 22h3M147 32h3M147 42h3M147 52h3" strokeWidth="1" strokeOpacity="0.6" />
      <path d="M145 68l5 8 5 -8" />
      <path d="M143 71h14" strokeWidth="2.6" />
      <circle className="la-drop" cx="150" cy="80" r="2.2" fill="currentColor" stroke="none" />
      {/* the flask: its neck's round mouth, its cone, its round bottom rim */}
      <g className="la-swirl">
        <path d="M128 92q22 8 44 0l-8 -12h-28z" fill="currentColor" fillOpacity="0.18" stroke="none" />
        <path className="la-pink" d="M128 92q22 8 44 0l-8 -12h-28z" fill="#e0479e" stroke="none" />
        <ellipse cx="150" cy="84" rx="5" ry="1.6" fill="var(--home-card)" />
        <path d="M145 84v6L127 92M155 84v6l18 2" />
        <path d="M127 92q23 9 46 0" />
      </g>
      {/* a bottle beside it, its cap and its label */}
      <ellipse cx="226" cy="58" rx="7" ry="2.4" fill="currentColor" fillOpacity="0.5" />
      <path d="M219 58v8l-9 6v26M233 58v8l9 6v26" />
      <path d="M210 98q16 6 32 0" />
      <path d="M212 80q14 5 28 0v12q-14 5 -28 0z" fill="currentColor" fillOpacity="0.16" stroke="none" />
      {/* a beaker in front, its round rim */}
      <ellipse cx="276" cy="78" rx="14" ry="4" fill="var(--home-card)" />
      <path d="M262 78v22q14 6 28 0V78" />
      <path d="M263 90q13 5 26 0v10q-13 5 -26 0z" fill="#3b82f6" fillOpacity="0.4" stroke="none" />
    </svg>
  );
}

// Biology: a cell with its nucleus and an mRNA leaving it; the zoom lines open on one ribosome sliding along the mRNA,
// the peptide chain growing behind it.
export function BioArt() {
  const codons = [182, 204, 226, 248, 270, 292];
  return (
    <svg {...sheet}>
      {/* the cell, its nucleus and pores, the rough reticulum around it */}
      <ellipse cx="66" cy="66" rx="54" ry="50" fill="currentColor" fillOpacity="0.06" />
      <circle cx="58" cy="64" r="20" fill="currentColor" fillOpacity="0.14" />
      <path d="M58 44v3M78 64h-3M58 84v-3" strokeWidth="1.4" strokeOpacity="0.6" />
      <path d="M84 40q12 10 12 28M90 34q16 12 16 36" strokeOpacity="0.45" strokeDasharray="1 4" />
      <path d="M38 64q4 -10 10 -4t10 -4M46 74q6 -6 12 0" strokeWidth="1.4" strokeOpacity="0.55" />
      <path d="M78 66q14 4 20 16t14 18" strokeWidth="1.6" strokeDasharray="3 3" />
      <circle cx="104" cy="92" r="2.6" fill="currentColor" stroke="none" />
      {/* the zoom lines */}
      <path d="M104 92L170 26M104 92L170 112" strokeOpacity="0.3" strokeWidth="1.2" strokeDasharray="2 4" />
      {/* the mRNA and its codons */}
      <path d="M170 92H310" strokeWidth="2.4" />
      {codons.map((x) => (
        <path key={x} d={`M${x} 92v6`} strokeWidth="1.4" strokeOpacity="0.6" />
      ))}
      {/* the ribosome sliding, the chain behind it */}
      <g className="la-ribo">
        <ellipse cx="206" cy="72" rx="20" ry="15" fill="currentColor" fillOpacity="0.85" stroke="none" />
        <ellipse cx="206" cy="96" rx="15" ry="8" fill="currentColor" fillOpacity="0.55" stroke="none" />
        <g className="la-chain">
          {[0, 1, 2, 3].map((n) => (
            <circle key={n} cx={198 - n * 7} cy={52 - n * 6} r="3.6" fill="var(--home-card)" />
          ))}
        </g>
      </g>
    </svg>
  );
}

// Video lessons: a player in front of two more lessons; the lesson's wave runs and the progress bar fills.
export function VideoArt() {
  return (
    <svg {...sheet}>
      <rect className="la-card-l" x="92" y="22" width="120" height="78" rx="9" strokeDasharray="4 5" strokeOpacity="0.45" />
      <rect className="la-card-r" x="108" y="22" width="120" height="78" rx="9" strokeDasharray="4 5" strokeOpacity="0.45" />
      <rect x="96" y="16" width="128" height="86" rx="10" fill="var(--home-card)" strokeDasharray="4 5" />
      <clipPath id="la-screen">
        <rect x="100" y="20" width="120" height="62" rx="7" />
      </clipPath>
      <g clipPath="url(#la-screen)">
        <path className="la-wave" d="M60 52q10 -16 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0" strokeOpacity="0.35" strokeWidth="1.8" />
      </g>
      <g className="la-play">
        <circle cx="160" cy="51" r="15" fill="var(--home-card)" />
        <path d="M155 43v16l13 -8z" fill="currentColor" fillOpacity="0.45" stroke="none" />
      </g>
      <path d="M108 92h104" strokeOpacity="0.25" strokeWidth="3" />
      <path className="la-progress" pathLength={1} d="M108 92h104" strokeWidth="3" />
    </svg>
  );
}

// The tile follows the pointer: --px/--py (-0.5 … 0.5) tilt the picture, --mx/--my place the light on the band.
export function follow(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  el.style.setProperty("--px", (x - 0.5).toFixed(3));
  el.style.setProperty("--py", (y - 0.5).toFixed(3));
  const band = el.querySelector(".hub-band, .hub-option-art")?.getBoundingClientRect() ?? r;
  el.style.setProperty("--mx", `${(e.clientX - band.left).toFixed(0)}px`);
  el.style.setProperty("--my", `${(e.clientY - band.top).toFixed(0)}px`);
}
export function unfollow(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  el.style.setProperty("--px", "0");
  el.style.setProperty("--py", "0");
}
