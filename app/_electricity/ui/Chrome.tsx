"use client";
// Electricity Lab: the top bar (file, title, undo/redo, view), the parts library and the My benches dialog.

import { ChartLine, ChevronDown, FolderOpen, Grid3x3, Redo2, RotateCw, Sparkles, Undo2, Video, Workflow, X, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES, PARTS } from "../catalog/parts";
import { READY, READY_LEVELS } from "../catalog/ready";
import { useFileState } from "../core/labFiles";
import { L } from "../i18n/lang";
import { type BenchEntry, listBenches, readBench, removeBench } from "../core/library";
import { benchStore, edit, useBench } from "../core/store";
import { SymbolBody } from "../schematic/symbols";
import { S } from "../strings";
import { newBench, openBench, openReady, openSaved, saveBench } from "./fileActions";

// ---- Top bar ------------------------------------------------------------------------------------------------------
export function TopBar({
  dots,
  setDots,
  quality,
  setQuality,
  onResetView,
  schematicOpen,
  toggleSchematic,
  dataOpen,
  toggleData,
  onMyBenches,
  onReady,
  onNotice,
  onExport,
}: {
  dots: boolean;
  setDots: (v: boolean) => void;
  quality: "high" | "low";
  setQuality: (q: "high" | "low") => void;
  onResetView: () => void;
  schematicOpen: boolean;
  toggleSchematic: () => void;
  dataOpen: boolean;
  toggleData: () => void;
  onMyBenches: () => void;
  onReady: () => void;
  onNotice: (n: string) => void;
  onExport: (what: "schematicExam" | "photoExam" | "photoHiddenExam" | "schematicFile" | "photoFile") => void;
}) {
  const { doc, past, future } = useBench();
  const file = useFileState();
  const [menu, setMenu] = useState(false);
  const dirty = !!file.name && file.saved !== doc;

  const item = (label: string, keys: string, run: () => void) => (
    <button
      key={label}
      onClick={() => {
        setMenu(false);
        run();
      }}
      className="flex w-full items-center justify-between gap-6 rounded-lg px-3 py-1.5 text-left text-[13px] font-semibold hover:bg-(--e-hover)"
    >
      {label}
      <span className="text-[11px] text-(--e-soft)">{keys}</span>
    </button>
  );

  return (
    <div className="relative z-20 grid h-14 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-(--e-edge) bg-(--e-panel) px-4 text-(--e-ink)">
      <div className="flex min-w-0 items-center gap-1">
        <div className="me-1 flex shrink-0 items-center gap-2.5 border-e border-(--e-edge) pe-3">
          <div className="sticker grid h-8 w-8 place-items-center rounded-xl border-[1.5px] border-(--e-line) bg-(--e-yellow)">
            <Zap size={16} strokeWidth={2} />
          </div>
          <span className="text-[15px] font-extrabold tracking-tight">{S.appName}</span>
        </div>

        <div className="relative">
          <button
            onClick={() => setMenu((m) => !m)}
            className={`flex h-9 items-center gap-1 rounded-full px-3 text-[14px] font-bold hover:bg-(--e-hover) ${menu ? "bg-(--e-hover)" : ""}`}
          >
            {S.file.menu}
            <ChevronDown size={15} />
          </button>
          {menu && (
            <>
              <div className="fixed inset-0" onClick={() => setMenu(false)} />
              <div className="absolute left-0 top-11 w-80 rounded-xl border border-(--e-edge) bg-(--e-panel) p-1.5 shadow-(--e-shadow-lg)" role="menu">
                {item(S.file.new, "", () => void newBench())}
                {item(S.file.ready, "", onReady)}
                {item(S.file.open, "Ctrl+O", () => void openBench().then((ok) => !ok && onNotice(S.file.invalid)))}
                {item(S.file.save, "Ctrl+S", () => void saveBench())}
                {item(S.file.saveAs, "Ctrl+Shift+S", () => void saveBench(true))}
                <div className="my-1 h-px bg-(--e-edge-soft)" />
                {item(S.file.myBenches, "", onMyBenches)}
                <div className="my-1 h-px bg-(--e-edge-soft)" />
                <div className="px-3 pb-1 pt-1.5 text-[11px] font-extrabold uppercase tracking-wide text-(--e-soft)">{S.file.export}</div>
                {item(S.file.schematicToExam, "", () => onExport("schematicExam"))}
                {item(S.file.photoToExam, "", () => onExport("photoExam"))}
                {item(S.file.photoHiddenToExam, "", () => onExport("photoHiddenExam"))}
                {item(S.file.schematicToFile, "", () => onExport("schematicFile"))}
                {item(S.file.photoToFile, "", () => onExport("photoFile"))}
              </div>
            </>
          )}
        </div>

        <div className="ms-1 flex items-center">
          <Icon title={`${S.undo} (Ctrl+Z)`} disabled={!past.length} onClick={() => benchStore.undo()}>
            <Undo2 size={17} />
          </Icon>
          <Icon title={`${S.redo} (Ctrl+Y)`} disabled={!future.length} onClick={() => benchStore.redo()}>
            <Redo2 size={17} />
          </Icon>
        </div>
      </div>

      <div className="flex min-w-0 items-center justify-center gap-2">
        <input
          key={`${doc.benchId}:${doc.title}`}
          aria-label="Title"
          spellCheck={false}
          className="field-sizing-content h-9 min-w-[120px] max-w-[340px] shrink truncate rounded-full bg-transparent px-3 text-center text-[15px] font-bold text-(--e-ink) outline-none placeholder:text-(--e-soft) hover:bg-(--e-hover) focus:bg-(--e-field)"
          placeholder={S.untitled}
          defaultValue={doc.title}
          onBlur={(e) => benchStore.change((d) => edit.setTitle(d, e.target.value.trim()))}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
        {file.failed ? (
          <span className="whitespace-nowrap rounded-full bg-(--e-red-soft) px-3 py-1 text-[12px] font-bold text-(--e-red-ink)">{S.file.saveFailed}</span>
        ) : (
          (dirty || file.name) && (
            <span className="truncate text-[12px] font-semibold text-(--e-soft)" title={file.name ?? ""}>
              {file.name}
              {dirty ? " •" : ""}
            </span>
          )
        )}
      </div>

      <div className="flex items-center justify-end gap-2">
        <Toggle on={dots} onClick={() => setDots(!dots)} icon={<Sparkles size={15} />} label={S.view.current} />
        <Toggle on={quality === "high"} onClick={() => setQuality(quality === "high" ? "low" : "high")} icon={<Video size={15} />} label={quality === "high" ? S.view.high : S.view.low} />
        <Toggle on={false} onClick={onResetView} icon={<RotateCw size={15} />} label={S.view.resetView} />
        <div className="mx-0.5 h-6 w-px bg-(--e-edge)" />
        <Toggle on={dataOpen} onClick={toggleData} icon={<ChartLine size={15} />} label={S.view.data} />
        <Toggle on={schematicOpen} onClick={toggleSchematic} icon={<Workflow size={15} />} label={S.view.schematic} />
      </div>
    </div>
  );
}

function Icon({ title, disabled, onClick, children }: { title: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-full text-(--e-ink) hover:bg-(--e-hover) disabled:text-(--e-faint) disabled:opacity-60 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

/** a view button: outlined when off, a blue sticker when on */
function Toggle({ on, onClick, icon, label }: { on: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold text-(--e-ink) transition ${
        on ? "sticker border-[1.5px] border-(--e-line) bg-(--e-blue)" : "border border-(--e-edge) bg-(--e-panel) hover:bg-(--e-hover)"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

// ---- Parts library -------------------------------------------------------------------------------------------------
export function Library({ onAdd }: { onAdd: (kind: string) => void }) {
  const [q, setQ] = useState("");
  const match = (name: string) => name.toLowerCase().includes(q.trim().toLowerCase());
  return (
    <div className="flex w-52 shrink-0 flex-col gap-4 overflow-y-auto border-r border-(--e-edge) bg-(--e-panel) p-3" data-testid="library">
      <div className="text-[11px] font-extrabold uppercase tracking-wide text-(--e-soft)">{S.library.title}</div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={S.library.search}
        aria-label={S.library.search}
        className="-mt-2 rounded-lg bg-(--e-field) px-2.5 py-1.5 text-[12px] font-semibold outline-none placeholder:text-(--e-faint) focus:bg-(--e-field)"
      />
      {CATEGORIES.map((c) => {
        const defs = Object.values(PARTS).filter((d) => d.category === c.key && (match(L(d.name)) || match(d.name)));
        if (!defs.length) return null;
        return (
          <div key={c.key} className="flex flex-col gap-1.5">
            <div className="text-[12px] font-bold text-(--e-ink-2)">{L(c.label)}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {defs.map((d) => (
                <button
                  key={d.kind}
                  title={L(d.name)}
                  onClick={() => onAdd(d.kind)}
                  className="flex flex-col items-center gap-1 rounded-xl bg-(--e-hover) px-1 py-2 text-[11px] font-bold text-(--e-ink) hover:bg-(--e-field-hover)"
                >
                  {d.symbol || d.icon ? (
                    <svg viewBox="-34 -22 68 44" width={46} height={30} className="text-(--e-ink)">
                      <SymbolBody kind={(d.symbol?.kind ?? d.icon)!} />
                    </svg>
                  ) : (
                    <Grid3x3 size={24} className="my-[3px] text-(--e-ink-2)" />
                  )}
                  <span className="leading-tight">{L(d.name)}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---- My benches -------------------------------------------------------------------------------------------------------
export function MyBenches({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<BenchEntry[] | null>(null);
  const current = useBench().doc.benchId;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    void listBenches().then((l) => alive.current && setList(l));
    return () => {
      alive.current = false;
    };
  }, []);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-(--e-overlay)" onClick={onClose}>
      <div className="flex max-h-[70vh] w-[440px] flex-col gap-3 rounded-2xl bg-(--e-panel) p-5 shadow-(--e-shadow-lg)" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center">
          <div className="text-[15px] font-extrabold">{S.myBenches.title}</div>
          <button className="ml-auto rounded-lg p-1 hover:bg-(--e-hover)" onClick={onClose} title={S.close}>
            <X size={16} />
          </button>
        </div>
        <div className="flex flex-col gap-1 overflow-y-auto">
          {list && !list.length && <div className="py-6 text-center text-[13px] text-(--e-soft)">{S.myBenches.empty}</div>}
          {list?.map((e) => (
            <div key={e.benchId} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${e.benchId === current ? "bg-(--e-accent-soft)" : "hover:bg-(--e-hover)"}`}>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-bold">{e.title || S.untitled}</div>
                <div className="text-[11px] text-(--e-soft)">
                  {new Date(e.savedAt).toLocaleString()} · {S.myBenches.parts(e.parts)}
                </div>
              </div>
              <button
                className="flex items-center gap-1 rounded-full bg-(--e-field) px-3 py-1 text-[12px] font-bold hover:bg-(--e-field-hover)"
                onClick={async () => {
                  const b = await readBench(e.benchId);
                  if (b) await openSaved(b);
                  onClose();
                }}
              >
                <FolderOpen size={13} />
                {S.myBenches.open}
              </button>
              {e.benchId !== current && (
                <button
                  className="rounded-full bg-(--e-red-soft) px-3 py-1 text-[12px] font-bold text-(--e-red-ink) hover:bg-(--e-red-soft-hover)"
                  onClick={async () => {
                    await removeBench(e.benchId);
                    setList(await listBenches());
                  }}
                >
                  {S.myBenches.remove}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---- Ready benches ------------------------------------------------------------------------------------------------------
export function ReadyBenches({ onClose }: { onClose: () => void }) {
  const [level, setLevel] = useState(READY_LEVELS[0]);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-(--e-overlay)" onClick={onClose}>
      <div className="flex max-h-[70vh] w-[460px] flex-col gap-3 rounded-2xl bg-(--e-panel) p-5 shadow-(--e-shadow-lg)" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 truncate text-[15px] font-extrabold">{S.ready.title}</div>
          <button className="shrink-0 rounded-lg p-1 hover:bg-(--e-hover)" onClick={onClose} title={S.close}>
            <X size={16} />
          </button>
        </div>
        <div className="flex rounded-full bg-(--e-field) p-0.5 text-[12px] font-bold" role="tablist">
          {READY_LEVELS.map((l) => (
            <button
              key={l}
              role="tab"
              aria-selected={level === l}
              onClick={() => setLevel(l)}
              className={`min-w-0 flex-1 rounded-full py-1 ${level === l ? "bg-(--e-panel) text-(--e-ink) shadow-sm" : "text-(--e-soft) hover:text-(--e-ink)"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1 overflow-y-auto" data-testid="ready-list">
          {READY.filter((r) => r.level === level).map((r) => (
            <button
              key={r.id}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-(--e-hover)"
              onClick={async () => {
                await openReady(r);
                onClose();
              }}
            >
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{L(r.title)}</span>
              <FolderOpen size={14} className="text-(--e-soft)" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
