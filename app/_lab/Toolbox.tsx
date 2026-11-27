"use client";

import { Eraser, Package, PanelRightClose, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Piece } from "./labStore";
import { useLab } from "./i18n";
import { READY_MADE, pick, type ReadyMade } from "./presets";
import { LEVELS, SCENES } from "./scenes";
import type { Experiment, SceneKind } from "./types";
import { Segmented } from "./ui";

// Left panel: only the elements the program uses for this scene type. Drag a tile onto the scene, or click it to add it in the middle.

/** An arc for the surface tiles (drawn the exam way: the line, short ticks on the solid side). Angles in degrees, y up. */
function arcIcon(cx: number, cy: number, r: number, from: number, to: number, ticks: number): ReactNode {
  const pt = (a: number, rr = r) => ({ x: cx + rr * Math.cos((a * Math.PI) / 180), y: cy - rr * Math.sin((a * Math.PI) / 180) });
  const n = 32;
  const line = Array.from({ length: n + 1 }, (_, i) => pt(from + ((to - from) * i) / n));
  let t = "";
  for (let i = 0; i < ticks; i++) {
    const a = from + ((to - from) * (i + 0.5)) / ticks;
    const p = pt(a);
    const q = pt(a + 10, r + 4);
    t += `M${p.x.toFixed(1)},${p.y.toFixed(1)} L${q.x.toFixed(1)},${q.y.toFixed(1)} `;
  }
  return (
    <g>
      <path d={"M" + line.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L")} stroke="currentColor" strokeWidth="1.8" fill="none" />
      <path d={t} stroke="currentColor" strokeWidth="1" />
    </g>
  );
}

const ICON: Record<string, ReactNode> = {
  "body:block": <rect x="6" y="11" width="20" height="12" rx="2.5" fill="#f0a83a" />,
  "body:ball": <circle cx="16" cy="16" r="8" fill="#e2574c" />,
  // a small block lying in a bowl, its underside curved like the track
  "body:slider": (
    <g>
      <path d="M5 9 A12 12 0 0 0 27 9" stroke="currentColor" strokeWidth="1.6" fill="none" />
      <path d="M9.6 16.9 A12 12 0 0 0 16 20.9 L16 14.4 A6 6 0 0 1 12.6 12.6 Z" fill="#f0a83a" />
    </g>
  ),
  "body:cart": (
    <g>
      <rect x="5" y="10" width="22" height="10" rx="2" fill="#4f86c6" />
      <circle cx="10" cy="22" r="3" fill="#374151" />
      <circle cx="22" cy="22" r="3" fill="#374151" />
    </g>
  ),
  "body:mass": (
    <g>
      <line x1="16" y1="4" x2="16" y2="10" stroke="currentColor" strokeWidth="1.5" />
      <rect x="9" y="10" width="14" height="16" rx="2" fill="#636e7e" />
    </g>
  ),
  "body:puck": (
    <g>
      <circle cx="16" cy="16" r="9" fill="#475569" />
      <circle cx="16" cy="16" r="6" fill="none" stroke="#94a3b8" strokeWidth="1.5" />
    </g>
  ),
  floor: (
    <g>
      <line x1="3" y1="15" x2="29" y2="15" stroke="currentColor" strokeWidth="2" />
      <path d="M6 16 l-3 5 M11 16 l-3 5 M16 16 l-3 5 M21 16 l-3 5 M26 16 l-3 5" stroke="currentColor" strokeWidth="1" />
    </g>
  ),
  incline: (
    <g>
      <path d="M4 24 L28 10 M28 10 V24" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" />
      <path d="M3 24 H29" stroke="currentColor" strokeWidth="1.8" />
      <path d="M7 25 l-3 4 M12 25 l-3 4 M17 25 l-3 4 M22 25 l-3 4 M27 25 l-3 4" stroke="currentColor" strokeWidth="1" />
    </g>
  ),
  circle: arcIcon(16, 15, 8, 0, 360, 10),
  semicircle: arcIcon(16, 9, 11, 180, 360, 7),
  quarter: arcIcon(26, 7, 16, 180, 270, 6),
  wall: (
    <g>
      <line x1="14" y1="4" x2="14" y2="28" stroke="currentColor" strokeWidth="2" />
      <path d="M13 7 l-4 3 M13 12 l-4 3 M13 17 l-4 3 M13 22 l-4 3" stroke="currentColor" strokeWidth="1" />
    </g>
  ),
  tank: (
    <g>
      <rect x="7" y="13" width="18" height="13" fill="#93c5fd" opacity="0.7" />
      <path d="M7 6 V26 H25 V6" stroke="#64748b" strokeWidth="1.6" fill="none" />
    </g>
  ),
  pulley: (
    <g>
      <circle cx="16" cy="13" r="7" fill="#566173" />
      <circle cx="16" cy="13" r="2" fill="#e5e9ef" />
      <line x1="16" y1="13" x2="10" y2="24" stroke="#3f4855" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  ),
  support: (
    <g>
      <rect x="7" y="6" width="18" height="5" rx="1" fill="#6b7685" />
      <line x1="16" y1="11" x2="16" y2="22" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2" />
      <circle cx="16" cy="23" r="2" fill="currentColor" />
    </g>
  ),
  planet: (
    <g>
      <circle cx="16" cy="16" r="10" fill="#2563eb" />
      <path d="M10 13 q3 -3 6 -1 t3 4 t-5 2 z" fill="#4ade80" opacity="0.8" />
    </g>
  ),
  rope: <path d="M5 24 C 12 6, 20 6, 27 24" stroke="currentColor" strokeWidth="1.6" fill="none" />,
  spring: <path d="M4 16 h4 l2 -5 l3 10 l3 -10 l3 10 l3 -10 l2 5 h4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinejoin="round" />,
  force: (
    <g>
      <circle cx="9" cy="16" r="2.5" fill="currentColor" />
      <line x1="9" y1="16" x2="24" y2="16" stroke="#8a5a2b" strokeWidth="2.2" />
      <path d="M22 11 L29 16 L22 21 Z" fill="#8a5a2b" />
    </g>
  ),
  stopwatch: (
    <g>
      <circle cx="16" cy="17" r="9" fill="#fff" stroke="#566173" strokeWidth="2.5" />
      <rect x="14" y="4" width="4" height="4" fill="#566173" />
      <line x1="16" y1="17" x2="16" y2="11" stroke="#e04e1b" strokeWidth="2" />
    </g>
  ),
  ruler: (
    <g>
      <rect x="3" y="12" width="26" height="9" fill="#f5d76e" stroke="#7a6420" strokeWidth="0.8" />
      <path d="M7 12 v3 M11 12 v4 M15 12 v3 M19 12 v4 M23 12 v3" stroke="#7a6420" strokeWidth="0.8" />
    </g>
  ),
  dynamometer: (
    <g>
      <circle cx="16" cy="5" r="2.2" fill="none" stroke="#475569" strokeWidth="1.3" />
      <rect x="11" y="7" width="10" height="17" rx="2" fill="#f8fafc" stroke="#475569" strokeWidth="1.3" />
      <path d="M13 11 h6 M14 14 h4 M13 17 h6 M14 20 h4" stroke="#475569" strokeWidth="0.8" />
      <line x1="12" y1="15.5" x2="20" y2="15.5" stroke="#e04e1b" strokeWidth="1.6" />
      <path d="M16 24 v3 a2 2 0 1 0 2 2" fill="none" stroke="#475569" strokeWidth="1.3" />
    </g>
  ),
  ground: (
    <g>
      <rect x="3" y="17" width="26" height="9" fill="#a3c585" />
      <path d="M3 17 h26" stroke="#4d7c0f" strokeWidth="2" />
      <path d="M6 16 l1 -3 M11 16 l1 -3 M17 16 l1 -3 M23 16 l1 -3" stroke="#4d7c0f" strokeWidth="1.2" />
    </g>
  ),
  road: (
    <g>
      <rect x="3" y="12" width="26" height="12" fill="#6b7280" />
      <path d="M5 18 h5 M13 18 h5 M21 18 h5" stroke="#f8fafc" strokeWidth="1.6" />
    </g>
  ),
  table: (
    <g>
      <rect x="4" y="11" width="24" height="4" rx="1" fill="#c8a06a" />
      <path d="M7 15 v12 M25 15 v12" stroke="#8b6a45" strokeWidth="2.2" />
    </g>
  ),
  "brick-wall": (
    <g>
      <rect x="10" y="5" width="12" height="22" fill="#c0643f" />
      <path d="M10 10.5 h12 M10 16 h12 M10 21.5 h12 M16 5 v5.5 M13 10.5 v5.5 M19 10.5 v5.5 M16 16 v5.5 M13 21.5 v5.5 M19 21.5 v5.5" stroke="#fde7d8" strokeWidth="0.9" />
    </g>
  ),
  building: (
    <g>
      <rect x="7" y="6" width="18" height="21" fill="#94a3b8" stroke="#475569" strokeWidth="1" />
      <path d="M10 10 h3 v3 h-3 z M19 10 h3 v3 h-3 z M10 16 h3 v3 h-3 z M19 16 h3 v3 h-3 z" fill="#e0f2fe" />
      <rect x="14" y="21" width="4" height="6" fill="#475569" />
    </g>
  ),
  cliff: (
    <g>
      <path d="M3 27 V9 l5 -2 l6 3 l4 -1 l3 3 V27 Z" fill="#a8a29e" stroke="#57534e" strokeWidth="1.1" />
      <path d="M21 12 h8" stroke="#57534e" strokeWidth="1" strokeDasharray="2 2" />
      <path d="M6 14 l4 2 M8 20 l5 -1 M14 16 l3 3" stroke="#78716c" strokeWidth="0.9" />
    </g>
  ),
  target: (
    <g>
      <line x1="3" y1="22" x2="29" y2="22" stroke="currentColor" strokeWidth="1.5" />
      <rect x="9" y="19" width="14" height="5" fill="#ef4444" opacity="0.85" />
      <path d="M16 6 v12" stroke="#ef4444" strokeWidth="1.5" />
      <path d="M16 6 l7 3 l-7 3 z" fill="#ef4444" />
    </g>
  ),
  protractor: (
    <g>
      <path d="M4 23 A12 12 0 0 1 28 23 Z" fill="#bfdbfe" stroke="#3b6ea5" strokeWidth="1.2" />
      <line x1="16" y1="23" x2="24" y2="11" stroke="#e04e1b" strokeWidth="1.5" />
      <circle cx="16" cy="23" r="1.3" fill="#3b6ea5" />
    </g>
  ),
};

const NAMES: Record<string, string> = {
  "body:block": "Block",
  "body:slider": "Slider block",
  "body:ball": "Ball",
  "body:cart": "Cart",
  "body:mass": "Hanging mass",
  "body:puck": "Puck",
  floor: "Flat",
  ground: "Ground",
  road: "Road",
  table: "Table",
  incline: "Incline",
  circle: "Circle",
  semicircle: "Semicircle",
  quarter: "Quarter circle",
  wall: "Wall",
  "brick-wall": "Brick wall",
  building: "Building",
  cliff: "Cliff",
  target: "Target zone",
  tank: "Liquid tank",
  pulley: "Pulley",
  support: "Support",
  planet: "Planet",
  rope: "Rope",
  spring: "Spring",
  force: "Applied force",
  stopwatch: "Stopwatch",
  ruler: "Ruler",
  dynamometer: "Dynamometer",
  protractor: "Protractor",
};

const GROUPS: { name: string; match: (k: string) => boolean }[] = [
  { name: "Objects", match: (k) => k.startsWith("body:") },
  { name: "Surfaces", match: (k) => ["floor", "incline", "circle", "semicircle", "quarter", "wall"].includes(k) },
  { name: "More surfaces", match: (k) => ["ground", "road", "table", "brick-wall", "building", "cliff", "target", "tank"].includes(k) },
  { name: "Supports", match: (k) => ["pulley", "support", "planet"].includes(k) },
  { name: "Links and forces", match: (k) => ["rope", "spring", "force"].includes(k) },
  { name: "Instruments", match: (k) => ["stopwatch", "ruler", "dynamometer", "protractor"].includes(k) },
];

type ToolboxProps = { scene: SceneKind; onAdd: (tool: string) => void; active: string | null; locked: boolean; pieces: Piece[]; onRemovePiece: (id: string) => void; box?: boolean };

/** `box`: the pieces inside the box over the scene (three to a row, no title, no frame of its own) */
export default function Toolbox({ scene, onAdd, active, locked, pieces, onRemovePiece, box }: ToolboxProps) {
  const { t } = useLab();
  const tools = SCENES[scene].tools as string[];
  const Wrap = box ? "div" : "aside";
  return (
    <Wrap className={box ? "flex flex-col" : "flex w-[188px] shrink-0 flex-col overflow-y-auto border-e border-line bg-surface"}>
      {!box && <div className="px-3 pt-3 pb-1 text-[13px] font-semibold text-ink">{t("Toolbox")}</div>}
      {locked && <div className="mx-3 mb-1 rounded-[10px] bg-(--lab-orange-soft) px-2.5 py-1.5 text-[12px] text-(--lab-orange)">{t("Reset the run to change the setup.")}</div>}
      {GROUPS.map((g) => {
        const list = tools.filter(g.match);
        if (!list.length) return null;
        return (
          <div key={g.name} className="px-2 pb-2">
            <div className="px-1.5 pt-1 pb-1.5 text-[12px] font-medium text-muted">{t(g.name)}</div>
            <div className={`grid ${box ? "grid-cols-3" : "grid-cols-2"} gap-1`}>
              {list.map((k) => (
                <button
                  key={k}
                  type="button"
                  draggable={!locked}
                  disabled={locked}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/lab-tool", k);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => onAdd(k)}
                  title={t(NAMES[k])}
                  className={`flex flex-col items-center gap-1 rounded-[10px] px-1 pt-1.5 pb-2 text-[11px] leading-tight text-ink transition-colors disabled:opacity-40 ${active === k ? "bg-accent-soft text-accent-strong ring-1 ring-accent/60" : "hover:bg-hover"}`}
                >
                  <svg width="32" height="32" viewBox="0 0 32 32" className="text-ink">
                    {ICON[k]}
                  </svg>
                  <span className="line-clamp-2 text-center">{t(NAMES[k])}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {pieces.some((p) => p.scene === scene) && (
        <div className="px-2 pb-2">
          <div className="px-1.5 pt-1 pb-1.5 text-[12px] font-medium text-muted">{t("My pieces")}</div>
          <div className="flex flex-col gap-0.5">
            {pieces
              .filter((p) => p.scene === scene)
              .map((p) => (
                <div
                  key={p.id}
                  draggable={!locked}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/lab-tool", `piece:${p.id}`);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  className={`group flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[12px] text-ink hover:bg-hover ${locked ? "opacity-40" : "cursor-grab"}`}
                >
                  <Package size={14} className="shrink-0 text-muted" />
                  <button type="button" disabled={locked} onClick={() => onAdd(`piece:${p.id}`)} className="flex-1 truncate text-start">
                    {p.name}
                  </button>
                  <button type="button" title={t("Delete")} onClick={() => onRemovePiece(p.id)} className="hidden h-5 w-5 place-items-center rounded text-muted group-hover:grid hover:bg-hover">
                    <X size={12} />
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}
    </Wrap>
  );
}

/** The surfaces of the Workbench: what each one is for */
const SURFACES: { value: SceneKind; label: string }[] = [
  { value: "bench", label: "Lab bench" },
  { value: "airtable", label: "Air table" },
  { value: "outdoors", label: "Outdoors" },
];

/** The box over the scene of an experiment built from scratch, while nothing is selected: the surface of the Workbench, its
 *  pieces (every piece of the ready-made experiments), and the setups of the ready-made experiments to start from */
/** `onHide`: folds the box away (a small button over the scene brings it back) */
export function BuildBox({ exp, tools, onSurface, onClear, conditions, onHide }: { exp: Experiment; tools: ToolboxProps; onSurface: (s: SceneKind) => void; onClear: () => void; conditions: ReactNode; onHide?: () => void }) {
  const { t } = useLab();
  const [tab, setTab] = useBoxTab();
  const workbench = exp.scene !== "space";
  // the scene still holds only its ground: its surface can change
  const empty = exp.elements.every((e) => e.kind === "floor" || e.kind === "planet");
  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{t(workbench ? "Workbench" : "Space")}</span>
        <div className="flex items-center gap-0.5">
          {!empty && (
            <button type="button" onClick={onClear} title={t("Take everything away (Ctrl+Z brings it back)")} className="flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-accent-strong transition-colors hover:bg-hover">
              <Eraser size={13} />
              {t("Clear the scene")}
            </button>
          )}
          {onHide && (
            <button type="button" onClick={onHide} title={t("Hide the box")} aria-label={t("Hide the box")} className="grid h-7 w-7 place-items-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-accent outline-none">
              <PanelRightClose size={14} />
            </button>
          )}
        </div>
      </div>
      {workbench && (
        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-muted">{t("Surface")}</span>
          {empty ? (
            <Segmented label={t("Surface")} value={exp.scene} options={SURFACES.map((s) => ({ value: s.value, label: t(s.label) }))} onChange={(v) => v !== exp.scene && onSurface(v)} />
          ) : (
            <span className="text-[12px] leading-snug text-faint">
              {t(SCENES[exp.scene].name)}
            </span>
          )}
        </div>
      )}
      <Segmented
        label={t("Add")}
        value={tab}
        options={[
          { value: "pieces", label: t("Pieces") },
          { value: "conditions", label: t("Conditions") },
        ]}
        onChange={setTab}
      />
      {tab === "pieces" ? (
        <div className="-mx-2">
          <Toolbox {...tools} scene={exp.scene} box />
        </div>
      ) : (
        conditions
      )}
    </div>
  );
}

/** The ready-made setups of the scene (the workbench's or space's), by level: one click puts one on the scene */
export function ReadyMadeSetups({ exp, onSetup }: { exp: Experiment; onSetup: (r: ReadyMade) => void }) {
  const { t, lang } = useLab();
  const workbench = exp.scene !== "space";
  const setups = READY_MADE.filter((r) => (workbench ? r.scene !== "space" : r.scene === "space"));
  return (
    <div className="flex flex-col gap-2">
      {LEVELS.filter((y) => setups.some((r) => r.year === y)).map((y) => (
        <div key={y} className="flex flex-col gap-0.5">
          <span className="px-2 text-[12px] font-semibold text-muted">{y}</span>
          {setups
            .filter((r) => r.year === y)
            .map((r) => (
              <button key={r.key} type="button" onClick={() => onSetup(r)} className="flex flex-col rounded-[10px] px-2 py-1.5 text-start transition-colors hover:bg-hover">
                <span className="text-[13px] font-medium text-ink">{pick(r.name, lang)}</span>
                <span className="text-[11px] text-faint">
                  {pick(r.lesson, lang)} · {t(SCENES[r.scene].name)}
                </span>
              </button>
            ))}
        </div>
      ))}
    </div>
  );
}

// the tab of the box is kept while the Lab is open
let boxTab: "pieces" | "conditions" = "pieces";
function useBoxTab(): ["pieces" | "conditions", (v: "pieces" | "conditions") => void] {
  const [v, setV] = useState(boxTab);
  return [
    v,
    (x) => {
      boxTab = x;
      setV(x);
    },
  ];
}
