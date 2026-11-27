"use client";
// Electricity Lab: the top bar (file, title, undo/redo, view), the parts library and the My benches dialog.

import {
  ArrowLeft,
  ChartLine,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Grid3x3,
  Redo2,
  RotateCcw,
  RotateCw,
  ScanSearch,
  Search,
  Sparkles,
  Undo2,
  Workflow,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES, PARTS } from "../catalog/parts";
import { READY, READY_LEVELS } from "../catalog/ready";
import { useFileState } from "../core/labFiles";
import { L } from "../i18n/lang";
import { type BenchEntry, type VersionEntry, listBenches, listVersions, readBench, readVersion, removeBench } from "../core/library";
import { benchStore, edit, useBench } from "../core/store";
import { SymbolBody } from "../schematic/symbols";
import { S } from "../strings";
import { backToExams, backToLabs, newBench, openBench, openReady, openSaved, restoreVersion, saveBench } from "./fileActions";
import { Button, Group, IconButton, Segmented, Sheet } from "./kit";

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
  onVersions,
  onReady,
  onNotice,
  onExport,
  study,
  toggleStudy,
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
  onVersions: () => void;
  onReady: () => void;
  onNotice: (n: string) => void;
  onExport: (what: "schematicExam" | "photoExam" | "photoHiddenExam" | "schematicFile" | "photoFile") => void;
  /** the study of parts is shown instead of the bench */
  study: boolean;
  toggleStudy: () => void;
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
      className="group flex min-h-7 w-full items-center justify-between gap-6 rounded-md px-2.5 py-1 text-start text-[13px] text-(--e-ink) hover:bg-(--e-accent) hover:text-(--e-on-accent)"
    >
      {label}
      <span className="text-[12px] text-(--e-soft) group-hover:text-(--e-on-accent)">{keys}</span>
    </button>
  );

  return (
    <div className="e-toolbar relative z-20 grid h-13 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 text-(--e-ink)">
      <div className="flex min-w-0 items-center gap-1">
        <button
          type="button"
          title={S.allLabs}
          onClick={() => void backToLabs()}
          className="flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-(--e-ink) transition-colors hover:bg-(--e-hover)"
        >
          <ArrowLeft size={15} strokeWidth={2.2} className="rtl:-scale-x-100" />
          {S.allLabs}
        </button>
        <span className="mx-1 h-5 w-px shrink-0 bg-(--e-line)" />
        <div className="me-1.5 flex shrink-0 items-center gap-2 ps-1">
          <div className="e-app-icon grid h-7 w-7 place-items-center rounded-[8px] text-[#ffffff]">
            <Zap size={15} strokeWidth={2.4} fill="currentColor" />
          </div>
          <span className="text-[14px] font-semibold tracking-[-0.01em]">{S.appName}</span>
        </div>

        <div className="relative">
          <button
            onClick={() => setMenu((m) => !m)}
            className={`flex h-8 items-center gap-1 rounded-full px-3 text-[13px] font-medium hover:bg-(--e-hover) ${menu ? "bg-(--e-hover)" : ""}`}
          >
            {S.file.menu}
            <ChevronDown size={14} className="text-(--e-soft)" />
          </button>
          {menu && (
            <>
              <div className="fixed inset-0" onClick={() => setMenu(false)} />
              <div className="e-menu absolute start-0 top-10 w-80 rounded-xl p-1.5" role="menu">
                {item(S.file.new, "", () => void newBench())}
                {item(S.file.ready, "", onReady)}
                {item(S.file.open, "Ctrl+O", () => void openBench().then((ok) => !ok && onNotice(S.file.invalid)))}
                {item(S.file.save, "Ctrl+S", () => void saveBench())}
                {item(S.file.saveAs, "Ctrl+Shift+S", () => void saveBench(true))}
                <MenuLine />
                {item(S.file.myBenches, "", onMyBenches)}
                {item(S.file.versions, "", onVersions)}
                <MenuLine />
                <div className="px-2.5 pb-0.5 pt-1 text-[11px] font-semibold text-(--e-soft)">{S.file.export}</div>
                {item(S.file.schematicToExam, "", () => onExport("schematicExam"))}
                {item(S.file.photoToExam, "", () => onExport("photoExam"))}
                {item(S.file.photoHiddenToExam, "", () => onExport("photoHiddenExam"))}
                {item(S.file.schematicToFile, "", () => onExport("schematicFile"))}
                {item(S.file.photoToFile, "", () => onExport("photoFile"))}
                <MenuLine />
                {item(S.file.backToExams, "", () => void backToExams())}
              </div>
            </>
          )}
        </div>

        <div className={`flex items-center ${study ? "invisible" : ""}`}>
          <IconButton title={`${S.undo} (Ctrl+Z)`} disabled={!past.length} onClick={() => benchStore.undo()}>
            <Undo2 size={17} />
          </IconButton>
          <IconButton title={`${S.redo} (Ctrl+Y)`} disabled={!future.length} onClick={() => benchStore.redo()}>
            <Redo2 size={17} />
          </IconButton>
        </div>
      </div>

      <div className="flex min-w-0 items-center justify-center gap-2">
        {study ? (
          <span className="truncate text-[14px] font-semibold">{S.study.title}</span>
        ) : (
          <>
            <input
              key={`${doc.benchId}:${doc.title}`}
              aria-label="Title"
              spellCheck={false}
              className="field-sizing-content h-8 min-w-[120px] max-w-[340px] shrink truncate rounded-lg bg-transparent px-2.5 text-center text-[14px] font-semibold text-(--e-ink) outline-none placeholder:text-(--e-soft) hover:bg-(--e-hover) focus:bg-(--e-field)"
              placeholder={S.untitled}
              defaultValue={doc.title}
              onBlur={(e) => benchStore.change((d) => edit.setTitle(d, e.target.value.trim()))}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            />
            {file.failed ? (
              <span className="whitespace-nowrap rounded-full bg-(--e-red-soft) px-2.5 py-0.5 text-[12px] font-medium text-(--e-red-ink)">
                {S.file.saveFailed}
              </span>
            ) : (
              (dirty || file.name) && (
                <span className="truncate text-[12px] text-(--e-soft)" title={file.name ?? ""}>
                  {file.name}
                  {dirty ? " •" : ""}
                </span>
              )
            )}
          </>
        )}
      </div>

      <div className="flex items-center justify-end gap-1.5">
        <Toggle on={study} onClick={toggleStudy} icon={<ScanSearch size={15} />} label={S.study.study} testid="study-toggle" />
        <div className="mx-1 h-5 w-px bg-(--e-sep)" />
        {!study && <Toggle on={dots} onClick={() => setDots(!dots)} icon={<Sparkles size={15} />} label={S.view.current} />}
        <Segmented
          label={`${S.view.high} / ${S.view.low}`}
          size="sm"
          value={quality}
          onChange={setQuality}
          options={[
            { value: "high", label: S.view.high },
            { value: "low", label: S.view.low },
          ]}
        />
        {!study && (
          <>
            <Toggle on={false} onClick={onResetView} icon={<RotateCw size={15} />} label={S.view.resetView} />
            <div className="mx-1 h-5 w-px bg-(--e-sep)" />
            <Toggle on={dataOpen} onClick={toggleData} icon={<ChartLine size={15} />} label={S.view.data} />
            <Toggle on={schematicOpen} onClick={toggleSchematic} icon={<Workflow size={15} />} label={S.view.schematic} />
          </>
        )}
      </div>
    </div>
  );
}

function MenuLine() {
  return <div className="mx-2.5 my-1 h-px bg-(--e-sep)" />;
}

/** a toolbar button: quiet when off, tinted blue when on */
function Toggle({ on, onClick, icon, label, testid }: { on: boolean; onClick: () => void; icon: React.ReactNode; label: string; testid?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      data-testid={testid}
      className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors ${
        on ? "bg-(--e-accent-soft) text-(--e-accent-ink)" : "text-(--e-ink-2) hover:bg-(--e-hover)"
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
    <div
      className="flex w-56 shrink-0 flex-col gap-4 overflow-y-auto border-e border-(--e-sep) bg-(--e-sidebar) px-3 pb-4 pt-3"
      data-testid="library"
    >
      <label className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-(--e-field) px-2.5 text-(--e-soft)">
        <Search size={14} aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={S.library.search}
          aria-label={S.library.search}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-(--e-ink) outline-none placeholder:text-(--e-faint)"
        />
      </label>
      {CATEGORIES.map((c) => {
        const defs = Object.values(PARTS).filter((d) => d.category === c.key && (match(L(d.name)) || match(d.name)));
        if (!defs.length) return null;
        return (
          <div key={c.key} className="flex flex-col gap-1.5">
            <div className="px-1 text-[11px] font-semibold text-(--e-soft)">{L(c.label)}</div>
            <div className="grid grid-cols-2 gap-2">
              {defs.map((d) => (
                <button
                  key={d.kind}
                  title={L(d.name)}
                  onClick={() => onAdd(d.kind)}
                  className="flex flex-col items-center gap-1 rounded-xl bg-(--e-panel) px-1 pb-2 pt-2.5 text-[11px] font-medium text-(--e-ink) shadow-(--e-card-shadow) transition-[transform,box-shadow] hover:shadow-(--e-shadow) active:scale-[0.97]"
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
    <Sheet title={S.myBenches.title} onClose={onClose} width={460}>
      {list && !list.length && <div className="py-6 text-center text-[13px] text-(--e-soft)">{S.myBenches.empty}</div>}
      {!!list?.length && (
        <Group>
          {list.map((e) => (
            <div key={e.benchId} className="flex items-center gap-3 px-3 py-2">
              <span className={`h-2 w-2 shrink-0 rounded-full ${e.benchId === current ? "bg-(--e-accent)" : ""}`} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold">{e.title || S.untitled}</div>
                <div className="truncate text-[11px] text-(--e-soft)">
                  {new Date(e.savedAt).toLocaleString()} · {S.myBenches.parts(e.parts)}
                </div>
              </div>
              {e.benchId !== current && (
                <Button
                  small
                  variant="destructive"
                  onClick={async () => {
                    await removeBench(e.benchId);
                    setList(await listBenches());
                  }}
                >
                  {S.myBenches.remove}
                </Button>
              )}
              <Button
                small
                variant="tinted"
                icon={<FolderOpen size={13} />}
                onClick={async () => {
                  const b = await readBench(e.benchId);
                  if (b) await openSaved(b);
                  onClose();
                }}
              >
                {S.myBenches.open}
              </Button>
            </div>
          ))}
        </Group>
      )}
    </Sheet>
  );
}

// ---- Version history ----------------------------------------------------------------------------------------------------
export function Versions({ onClose }: { onClose: () => void }) {
  const benchId = useBench().doc.benchId;
  const [list, setList] = useState<VersionEntry[] | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    void listVersions(benchId).then((l) => alive.current && setList(l));
    return () => {
      alive.current = false;
    };
  }, [benchId]);
  return (
    <Sheet title={S.versions.title} onClose={onClose} width={480} testid="versions">
      {list && !list.length && <div className="py-6 text-center text-[13px] text-(--e-soft)">{S.versions.empty}</div>}
      {!!list?.length && (
        <Group>
          {list.map((v) => (
            <div key={v.stamp} className="flex items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold">{new Date(v.savedAt).toLocaleString()}</div>
                <div className="truncate text-[11px] text-(--e-soft)">
                  {v.why === "save" ? S.versions.save : S.versions.replaced} · {v.title || S.untitled} · {S.myBenches.parts(v.parts)}
                </div>
              </div>
              <Button
                small
                variant="tinted"
                icon={<RotateCcw size={13} />}
                onClick={async () => {
                  const b = await readVersion(benchId, v.stamp);
                  if (b) await restoreVersion(b);
                  onClose();
                }}
              >
                {S.versions.restore}
              </Button>
            </div>
          ))}
        </Group>
      )}
    </Sheet>
  );
}

// ---- Ready benches ------------------------------------------------------------------------------------------------------
export function ReadyBenches({ onClose }: { onClose: () => void }) {
  const [level, setLevel] = useState(READY_LEVELS[0]);
  return (
    <Sheet title={S.ready.title} onClose={onClose} width={480}>
      <Segmented label={S.ready.title} stretch value={level} onChange={setLevel} options={READY_LEVELS.map((l) => ({ value: l, label: l }))} />
      <div className="overflow-hidden rounded-xl bg-(--e-group)" data-testid="ready-list">
        <div className="flex flex-col divide-y divide-(--e-sep)">
          {READY.filter((r) => r.level === level).map((r) => (
            <button
              key={r.id}
              className="flex min-h-11 items-center gap-3 px-3 py-2 text-start hover:bg-(--e-hover)"
              onClick={async () => {
                await openReady(r);
                onClose();
              }}
            >
              <span className="min-w-0 flex-1 truncate text-[13px]">{L(r.title)}</span>
              <ChevronRight size={15} className="shrink-0 text-(--e-faint) rtl:rotate-180" />
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
