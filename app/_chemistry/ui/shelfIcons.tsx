import {
  Beaker,
  Cable,
  FlaskConical,
  FlaskRound,
  Flame,
  Funnel,
  Gauge,
  Pipette,
  Snowflake,
  Syringe,
  TestTube,
  Thermometer,
  Timer,
  Waves,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type { ShelfIcon } from "../catalog/shelf";

// The small pictures of the shelf cards (24 × 24, drawn with the text colour). These are only the shelf's icons: on the bench
// every component is a real drawing (step 1).

const LUCIDE: Partial<Record<ShelfIcon, LucideIcon>> = {
  beaker: Beaker,
  erlenmeyer: FlaskConical,
  roundFlask: FlaskRound,
  syringe: Syringe,
  testTube: TestTube,
  funnel: Funnel,
  dropper: Pipette,
  thermometer: Thermometer,
  pressure: Gauge,
  stopwatch: Timer,
  cable: Cable,
  waterBath: Waves,
  iceBath: Snowflake,
  burner: Flame,
};

const CUSTOM: Partial<Record<ShelfIcon, ReactNode>> = {
  volumetric: (
    <>
      <path d="M10.5 2h3M11 2.5v8.3a5.2 5.2 0 1 0 2 0V2.5" />
      <path d="M10.4 6h3.2" />
    </>
  ),
  cylinder: (
    <>
      <path d="M8 3h8M9 3v16a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V3M7 21h10" />
      <path d="M9 7h2M9 10h2M9 13h2M9 16h2" />
    </>
  ),
  pipetteVol: (
    <>
      <path d="M12 2v6M12 16v5.5" />
      <ellipse cx="12" cy="12" rx="2.6" ry="4" />
      <path d="M10.6 4.6h2.8" />
    </>
  ),
  pipetteGrad: (
    <>
      <path d="M11 2h2v17l-1 2.5-1-2.5z" />
      <path d="M11 6h1.2M11 9h1.2M11 12h1.2M11 15h1.2" />
    </>
  ),
  burette: (
    <>
      <path d="M10 2h4M10.5 2v13h3V2M8.5 15h7M12 15v3M10 18.5h4M12 18.5V22" />
      <path d="M10.5 6h1.2M10.5 9h1.2M10.5 12h1.2" />
    </>
  ),
  rack: <path d="M3 9h18M3 15h18M6 6v12M10 6v12M14 6v12M18 6v12" />,
  sepFunnel: (
    <>
      <path d="M10 2h4M10.6 2v2.6C7.2 5.8 5.6 8.8 6.6 11.4L11 16.5h2l4.4-5.1c1-2.6-.6-5.6-4-6.8V2" />
      <path d="M8.5 18h7M12 16.5V22" />
    </>
  ),
  trough: (
    <>
      <path d="M3 10h18v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" />
      <path d="M5.5 13.5c2 1 4-1 6.5 0s4.5 1 6.5 0" />
    </>
  ),
  loop: (
    <>
      <path d="M17 3 9 15" />
      <circle cx="7.5" cy="17.5" r="2.5" />
    </>
  ),
  tripod: (
    <>
      <path d="M3 8h18" />
      <path d="M6 8 4 21M18 8l2 13M12 8v12" />
    </>
  ),
  condenser: (
    <>
      <rect x="8.5" y="5" width="7" height="14" rx="3" />
      <path d="M12 2v20M15.5 8H18M6 16h2.5" />
    </>
  ),
  distillation: (
    <>
      <circle cx="7" cy="15" r="4" />
      <path d="M7 11V5l13 6M15 8.7l1.2-2.4" />
    </>
  ),
  watchGlass: <path d="M3 11c4 4.5 14 4.5 18 0" />,
  rod: <path d="M6 20 18 4" />,
  bottle: (
    <>
      <path d="M10 2h4M10.5 2v3L7 8.5V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V8.5L13.5 5V2" />
      <rect x="8.8" y="12" width="6.4" height="5" rx="1" />
    </>
  ),
  jar: (
    <>
      <rect x="6" y="8" width="12" height="13" rx="2" />
      <path d="M7 4.5h10V8H7z" />
      <path d="M9.5 14h.01M12 16.5h.01M14.5 13.5h.01M10.5 18h.01M14 18.5h.01" />
    </>
  ),
  dropperBottle: (
    <>
      <path d="M11 2h2v4h-2zM9.5 6h5l1 3v11a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V9z" />
      <path d="M9 13h6" />
    </>
  ),
  paper: (
    <>
      <rect x="8" y="3" width="8" height="18" rx="1" />
      <path d="M8 15h8M8 11h8" />
    </>
  ),
  logger: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <rect x="6" y="8" width="12" height="6" rx="1.5" />
      <path d="M7.5 12.5l2-2 2 1.5 3-3M6 17h2M10 17h2" />
    </>
  ),
  condProbe: (
    <>
      <rect x="9.5" y="2" width="5" height="7" rx="1.5" />
      <path d="M12 9v9" />
      <rect x="10" y="18" width="4" height="4" rx="1" />
    </>
  ),
  condCell: (
    <>
      <path d="M5 4v12a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4V4" />
      <path d="M9.5 3v12M14.5 3v12" />
      <path d="M8 9h3M13 9h3" />
    </>
  ),
  phProbe: (
    <>
      <rect x="9.5" y="2" width="5" height="6" rx="1.5" />
      <path d="M11 8v9M13 8v9" />
      <circle cx="12" cy="19.5" r="2.5" />
    </>
  ),
  balance: (
    <>
      <rect x="3" y="14" width="18" height="7" rx="2" />
      <path d="M6 10.5h12M12 10.5V14" />
      <rect x="13.5" y="16.5" width="5" height="2" rx=".5" />
    </>
  ),
  stirrer: (
    <>
      <rect x="3" y="12" width="18" height="8" rx="2.5" />
      <path d="M5 12v-1.5h14V12M15 16h3M10 7h4" />
      <circle cx="7.5" cy="16" r="1.2" />
      <circle cx="11.5" cy="16" r="1.2" />
    </>
  ),
  acGenerator: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M7 12.5c1.3-2.6 2.7-2.6 4 0s2.7 2.6 4 0" />
    </>
  ),
  dcSupply: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M8 11h8M8 14h8" />
    </>
  ),
  voltmeter: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9 9l3 6.5L15 9" />
    </>
  ),
  ammeter: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9 15.5l3-7 3 7M10.2 13h3.6" />
    </>
  ),
  strip: (
    <>
      <rect x="9" y="3" width="6" height="18" rx="1" />
      <path d="M12 3V1.5" />
    </>
  ),
  saltBridge: <path d="M6 21V10a6 6 0 0 1 12 0v11M9 21V10a3 3 0 0 1 6 0v11" />,
  electrodes: <path d="M8 3v16M16 3v16M6.5 3h3M14.5 3h3" />,
  electrolyser: (
    <>
      <path d="M4 9h16v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <path d="M9 4v11M15 4v11" />
    </>
  ),
  stand: <path d="M4 21h11M8 21V3M8 7h9M17 5v4M20 5v4" />,
  clamp: (
    <>
      <path d="M3 12h9" />
      <path d="M12 8h6a3 3 0 0 1 0 6h-6zM12 11h6" />
    </>
  ),
  stopper0: <path d="M7 8h10l-1.5 11h-7z" />,
  stopper1: <path d="M7 8h10l-1.5 11h-7zM12 8v11" />,
  stopper2: <path d="M7 8h10l-1.5 11h-7zM10.5 8v11M13.5 8v11" />,
  deliveryTube: <path d="M5 21V9a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v5" />,
  spatula: <path d="M4 20 14.5 9.5M14.5 9.5c1-3 4.2-5.4 5.5-4.2 1.2 1.2-1.2 4.5-4.2 5.5z" />,
  weighingBoat: <path d="M3.5 11h17l-2.5 6.5H6z" />,
  washBottle: (
    <>
      <path d="M8 9h8v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z" />
      <path d="M10 9V6.5h4V9M12 6.5V3h5.5" />
    </>
  ),
  pipetteFiller: (
    <>
      <circle cx="12" cy="9" r="5.5" />
      <path d="M12 14.5V22" />
    </>
  ),
  splint: <path d="M5 19 16 8M16 8c-.2-2 .9-3.6 2.4-4.6.1 1.7.9 2.6.4 4.2-.5 1.7-2.7 1.9-2.8.4z" />,
  tongs: <path d="M5 4l9 9M8 3l8 8M14 13l5 7M16 11l3 3" />,
  hotPlate: (
    <>
      <rect x="3" y="13" width="18" height="7" rx="2" />
      <path d="M5 13v-2h14v2M8 3.5c1 1 1 2 0 3.5M12 3.5c1 1 1 2 0 3.5M16 3.5c1 1 1 2 0 3.5" />
    </>
  ),
  mantle: (
    <>
      <path d="M4 9a8 8 0 0 0 16 0z" />
      <rect x="5" y="18.5" width="14" height="2.5" rx="1" />
    </>
  ),
};

export function ShelfIconView({ icon, size = 24 }: { icon: ShelfIcon; size?: number }) {
  const L = LUCIDE[icon];
  if (L) return <L size={size} strokeWidth={1.8} aria-hidden />;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {CUSTOM[icon]}
    </svg>
  );
}

/** for the tests: every icon of the shelf has a picture */
export const hasIcon = (icon: ShelfIcon) => icon in LUCIDE || icon in CUSTOM;
