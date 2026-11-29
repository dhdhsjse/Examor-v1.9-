"use client";

import {
  ArrowLeft,
  Box,
  Camera,
  ChartLine,
  ChevronDown,
  Eraser,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  CopyPlus,
  FileImage,
  FilePlus,
  FileText,
  FlaskConical,
  FolderOpen,
  Globe,
  History,
  Layers2,
  Library,
  Maximize,
  Moon,
  Redo2,
  Save,
  SaveAll,
  SquareDashedMousePointer,
  Sun,
  Table,
  Trash2,
  Undo2,
} from "lucide-react";
import { LEVELS, type LevelId } from "../core/levels";
import { memo } from "react";
import { labStore, type LabSnapshot } from "../core/store";
import { actions, useLab } from "../core/useLab";
import { LANGS, LANG_NAME, useI18n, type Lang } from "../i18n";
import type { StringKey } from "../strings";
import { Menu, type MenuEntry } from "./Menu";
import { panels, toggleFullscreen, useFullscreen, usePanels } from "./layout";
import { newLab, openLab, saveLab } from "./fileActions";
import { EXPORT_EVENT } from "./DataDrawer";
import { useFileState } from "../core/labFiles";
import { ui, useUi } from "./uiState";
import type { Theme } from "./theme";
import { openInOther, useMode } from "./mode";
import { quality, useQuality } from "./quality";
import { PHOTO_EVENT } from "./Bench";

type TopBarProps = { snap: LabSnapshot; theme: Theme; onTheme: () => void; onFit: () => void };

/** what the top bar shows of the bench: drawn again only when one of these changes (not at every tick of the clock) */
const sameBar = (a: TopBarProps, b: TopBarProps) => {
  const [p, q] = [a.snap, b.snap];
  const [x, y] = [p.bench, q.bench];
  return (
    a.theme === b.theme &&
    p.selection === q.selection &&
    p.canUndo === q.canUndo &&
    p.canRedo === q.canRedo &&
    p.canPaste === q.canPaste &&
    x.title === y.title &&
    x.level === y.level &&
    x.look === y.look &&
    x.labels === y.labels &&
    x.inside === y.inside &&
    x.mixing === y.mixing &&
    x.labId === y.labId &&
    !x.items.length === !y.items.length &&
    !x.spills.length === !y.spills.length
  );
};

/** Examor Lab · Chemistry, the menus, the bench's name and year, the theme and the language. */
export const TopBar = memo(function TopBar({ snap, theme, onTheme, onFit }: TopBarProps) {
  const { t, lang, setLang } = useI18n();
  const uiNow = useUi();
  const shown = usePanels();
  const full = useFullscreen();
  const { bench } = snap;
  const mode = useMode();
  const q = useQuality();

  const file: MenuEntry[] = [
    {
      id: "new",
      label: t("file.new"),
      icon: FilePlus,
      shortcut: "Ctrl+N",
      onSelect: () => void newLab(),
    },
    { id: "my-labs", label: t("file.myLabs"), icon: Library, onSelect: () => ui.set({ dialog: "labs" }) },
    { id: "ready", label: t("file.ready"), icon: FlaskConical, onSelect: () => ui.set({ dialog: "ready" }) },
    "-",
    {
      id: "open",
      label: t("file.open"),
      icon: FolderOpen,
      shortcut: "Ctrl+O",
      onSelect: () => void openLab(),
    },
    {
      id: "save",
      label: t("file.save"),
      icon: Save,
      shortcut: "Ctrl+S",
      onSelect: () => void saveLab(),
    },
    {
      id: "save-as",
      label: t("file.saveAs"),
      icon: SaveAll,
      shortcut: "Ctrl+Shift+S",
      onSelect: () => void saveLab(true),
    },
    "-",
    {
      id: "versions",
      label: t("file.versions"),
      icon: History,
      onSelect: () => ui.set({ dialog: "versions" }),
    },
  ];
  const any = snap.selection.length > 0;
  const edit: MenuEntry[] = [
    {
      id: "undo",
      label: t("action.undo"),
      icon: Undo2,
      shortcut: "Ctrl+Z",
      disabled: !snap.canUndo,
      onSelect: actions.undo,
    },
    {
      id: "redo",
      label: t("action.redo"),
      icon: Redo2,
      shortcut: "Ctrl+Y",
      disabled: !snap.canRedo,
      onSelect: actions.redo,
    },
    "-",
    {
      id: "copy",
      label: t("action.copy"),
      icon: Copy,
      shortcut: "Ctrl+C",
      disabled: !any,
      onSelect: actions.copySelected,
    },
    {
      id: "paste",
      label: t("action.paste"),
      icon: ClipboardPaste,
      shortcut: "Ctrl+V",
      disabled: !snap.canPaste,
      onSelect: actions.paste,
    },
    {
      id: "duplicate",
      label: t("action.duplicate"),
      icon: CopyPlus,
      shortcut: "Ctrl+D",
      disabled: !any,
      onSelect: actions.duplicateSelected,
    },
    {
      id: "delete",
      label: t("action.delete"),
      icon: Trash2,
      shortcut: "Del",
      disabled: !any,
      onSelect: actions.deleteSelected,
    },
    "-",
    {
      id: "select-all",
      label: t("action.selectAll"),
      icon: SquareDashedMousePointer,
      shortcut: "Ctrl+A",
      disabled: !bench.items.length,
      onSelect: () => actions.select(labStore.getSnapshot().bench.items.map((i) => i.id)),
    },
    "-",
    {
      id: "wipe",
      label: t("action.wipe"),
      icon: Eraser,
      disabled: !bench.spills.length,
      onSelect: actions.wipe,
    },
  ];
  const view: MenuEntry[] = [
    {
      id: "labels",
      label: t("view.labels"),
      checked: bench.labels,
      onSelect: () => actions.setLabels(!bench.labels),
    },
    {
      id: "inside",
      label: t("view.inside"),
      checked: bench.inside,
      onSelect: () => actions.setInside(!bench.inside),
    },
    {
      id: "mixing",
      label: t("view.mixing"),
      checked: bench.mixing === "realistic",
      onSelect: () => actions.setMixing(bench.mixing === "realistic" ? "instant" : "realistic"),
    },
    "-",
    { id: "panel-props", label: t("view.propsPanel"), checked: shown.props, onSelect: () => panels.toggle("props") },
    { id: "panel-shelf", label: t("view.shelfPanel"), checked: shown.shelf, onSelect: () => panels.toggle("shelf") },
    { id: "fullscreen", label: t("view.fullscreen"), checked: full, shortcut: "F11", onSelect: () => void toggleFullscreen() },
    "-",
    {
      id: "particles",
      label: t("particles.title"),
      checked: uiNow.particles && bench.inside,
      disabled: !bench.inside,
      onSelect: () => ui.set({ particles: !uiNow.particles }),
    },
    "-",
    // the same bench taken to the other lab (3D ⇄ 2D)
    {
      id: "open-other",
      label: t(mode === "3d" ? "view.open2d" : "view.open3d"),
      icon: mode === "3d" ? Layers2 : Box,
      onSelect: () => void openInOther(mode, labStore.getSnapshot().bench, labStore.getSnapshot().clock),
    },
    // the drawing looks: the 2D lab's diagram only
    ...(mode === "3d"
      ? []
      : ([
          "-",
          { id: "look-flat", label: t("look.flat"), checked: bench.look === "flat", onSelect: () => actions.setLook("flat") },
          { id: "look-hand", label: t("look.hand"), checked: bench.look === "hand", onSelect: () => actions.setLook("hand") },
          { id: "look-exam", label: t("look.exam"), checked: bench.look === "exam", onSelect: () => actions.setLook("exam") },
        ] as MenuEntry[])),
    "-",
    ...(mode === "3d"
      ? ([
          { id: "low-quality", label: t("view.lowQuality"), checked: q === "low", onSelect: () => quality.set(q === "low" ? "high" : "low") },
          "-",
        ] as MenuEntry[])
      : []),
    { id: "fit", label: t("view.fit"), icon: Maximize, onSelect: onFit },
  ];
  // the graph of the Data Drawer: it does the work (it knows the channel shown and the tools)
  const ask = (how: string) => () => window.dispatchEvent(new CustomEvent(EXPORT_EVENT, { detail: how }));
  const photo = (how: string) => () => window.dispatchEvent(new CustomEvent(PHOTO_EVENT, { detail: how }));
  const exp: MenuEntry[] = [
    // (the 3D lab: a photo of the bench)
    ...(mode === "3d"
      ? ([
          { id: "export-photo", label: t("export.photo"), icon: Camera, onSelect: photo("png") },
          { id: "export-photo-library", label: t("export.photoLibrary"), icon: Library, onSelect: photo("library") },
          "-",
        ] as MenuEntry[])
      : []),
    { id: "export-png", label: t("export.png"), icon: FileImage, onSelect: ask("png") },
    { id: "export-svg", label: t("export.svg"), icon: ChartLine, onSelect: ask("svg") },
    { id: "export-copy", label: t("export.copy"), icon: ClipboardCopy, onSelect: ask("copy") },
    { id: "export-csv", label: t("export.csv"), icon: Table, onSelect: ask("csv") },
    "-",
    { id: "export-library", label: t("export.library"), icon: Library, onSelect: ask("library") },
  ];

  return (
    <header
      className="relative z-40 grid h-14 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-(--c-edge) bg-(--c-panel) px-4"
      data-testid="top-bar"
    >
      <div className="flex min-w-0 items-center gap-1">
        {/* out of the lab, to the Labs hub (the bench is written when the page is left: core/autosave.ts) */}
        <button
          type="button"
          title={t("nav.labs")}
          data-testid="back-to-labs"
          onClick={() => window.location.assign(new URL("/labs", window.location.href).toString())}
          className="-ms-1.5 flex h-9 shrink-0 items-center gap-1 rounded-full px-2.5 text-sm font-semibold text-(--c-soft) transition-colors hover:bg-(--c-hover) hover:text-(--c-ink)"
        >
          <ArrowLeft size={16} strokeWidth={2.2} className="rtl:-scale-x-100" />
          {t("nav.labs")}
        </button>
        <div className="me-1 flex shrink-0 items-center gap-2.5 border-e border-(--c-edge) pe-3">
          <div className="sticker grid h-8 w-8 place-items-center rounded-xl border-[1.5px] border-(--c-line) bg-(--c-blue)">
            <FlaskConical size={16} strokeWidth={1.8} />
          </div>
          <span className="text-[15px] font-extrabold tracking-tight">{t("app.name")}</span>
          <span className="rounded-full bg-(--c-green) px-2 py-0.5 text-[11px] font-bold text-(--c-green-ink)">{t("app.chemistry")}</span>
          <span className="rounded-full border border-(--c-edge) px-2 py-0.5 text-[11px] font-bold text-(--c-soft)" data-testid="lab-mode">
            {t(mode === "3d" ? "app.mode3d" : "app.mode2d")}
          </span>
        </div>
        <Menu label={t("menu.file")} entries={file} testid="menu-file" />
        <Menu label={t("menu.edit")} entries={edit} testid="menu-edit" />
        <Menu label={t("menu.view")} entries={view} testid="menu-view" />
        <Menu label={t("menu.export")} entries={exp} testid="menu-export" />
      </div>

      <div className="flex min-w-0 items-center justify-center gap-2">
        <input
          value={bench.title}
          onChange={(e) => actions.setTitle(e.target.value)}
          placeholder={t("title.untitled")}
          aria-label={t("title.rename")}
          title={t("title.rename")}
          spellCheck={false}
          data-testid="bench-title"
          className="field-sizing-content h-9 max-w-[210px] min-w-[80px] shrink truncate rounded-full bg-transparent px-3 text-center text-[15px] font-bold text-(--c-ink) outline-none placeholder:text-(--c-ink) placeholder:opacity-70 hover:bg-(--c-hover) focus:bg-(--c-hover)"
        />
        <FileStatus />
        <PillSelect
          label={t("level.label")}
          value={bench.level}
          onChange={(v) => actions.setLevel(v as LevelId)}
          options={LEVELS.map((l) => ({
            value: l,
            label: t(`level.${l}` as StringKey),
          }))}
          testid="level"
          className="sticker border-[1.5px] border-(--c-line) bg-(--c-yellow) ps-3 font-extrabold"
        />
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onTheme}
          aria-label={theme === "light" ? t("theme.dark") : t("theme.light")}
          title={theme === "light" ? t("theme.dark") : t("theme.light")}
          data-testid="theme"
          className="grid h-9 w-9 place-items-center rounded-full border border-(--c-edge) bg-(--c-panel) text-(--c-soft) hover:text-(--c-ink)"
        >
          {theme === "light" ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <div className="relative">
          <Globe size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-(--c-soft)" />
          <PillSelect
            label={t("lang.label")}
            value={lang}
            onChange={(v) => setLang(v as Lang)}
            options={LANGS.map((l) => ({ value: l, label: LANG_NAME[l] }))}
            testid="lang"
            className="border border-(--c-edge) bg-(--c-panel) ps-8 font-bold"
          />
        </div>
      </div>
    </header>
  );
}, sameBar);

/** A native select drawn as a pill, with its chevron on the end side. */
function PillSelect({
  label,
  value,
  options,
  onChange,
  testid,
  className,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  testid: string;
  className: string;
}) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        title={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={testid}
        className={`h-9 appearance-none rounded-full pe-8 text-xs text-(--c-ink) outline-none ${className}`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2" />
    </div>
  );
}

/** the lab's file: its name, a dot while there are changes not saved in it; a failed save or a file that is not a lab */
function FileStatus() {
  const snap = useLab();
  const { t } = useI18n();
  const f = useFileState();
  const notice = useUi().notice;
  const dirty = !!f.name && f.saved !== snap.bench;
  if (f.failed || notice)
    return (
      <span className="whitespace-nowrap rounded-full bg-(--c-pink) px-3 py-1 text-xs font-bold text-(--c-red-ink)" data-testid="file-notice">
        {f.failed ? t("file.failed") : t(notice as StringKey)}
      </span>
    );
  if (!f.name) return null;
  return (
    <span
      className="relative grid h-8 w-8 place-items-center rounded-full text-(--c-soft)"
      dir="ltr"
      data-testid="file-name"
      data-name={f.name}
      title={f.path ?? f.name}
      aria-label={f.name}
    >
      <FileText size={16} />
      {dirty && <span className="absolute end-1 top-1 h-2 w-2 rounded-full bg-(--c-orange-ink)" data-testid="file-dirty" />}
    </span>
  );
}
