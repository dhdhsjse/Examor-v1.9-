"use client";

import { ArrowDown, ArrowUp, ChevronDown, X } from "lucide-react";
import type { ReactNode } from "react";
import { DEFAULT_SIZE, blockLang, blockMeta } from "@/app/_lib/blockLayout";
import { BLOCK_TYPE_NAMES, type BlockPreset } from "@/app/_lib/blocks";
import type { BlockOrder } from "@/app/_lib/blockOrder";
import { DEFAULT_FONT } from "@/app/_lib/fonts";
import { EXAM_LANGS } from "@/app/_lib/i18n";
import type { SheetFix, SheetReport } from "@/app/_lib/sheet/links";
import type { SheetScores } from "@/app/_lib/sheet/marks";
import type { SheetConfig } from "@/app/_lib/sheet/model";
import type { Block, BlockType, ExamMeta } from "@/app/_lib/types";
import { useT } from "@/app/_lib/uiLang";
import type { BlockPatch } from "@/app/_lib/useExam";
import { BookmarkIcon, CopyIcon, TrashIcon } from "../icons";
import BlockPosition from "./BlockPosition";
import { ContentEditorSwitch } from "./ContentEditorSwitch";
import SheetSettings from "./SheetSettings";
import { FontSelect } from "../rich/FormatBar";
import { BlockFontControls, hasFontControls } from "./FontControls";
import { iconBtn } from "@/app/_features/core/ui";
import { Group, MenuSelect, Row, Segmented, SmallButton, Stepper, Toggle, inputCls } from "./fields";

interface Props {
  block: Block | undefined;
  meta: ExamMeta;
  stats: { questions: number; points: number; pages: number; full?: number };
  // The correction sheet while it is the document shown: its paper and marks (nothing selected: its settings are shown instead of the exam's)
  sheet?: { config: SheetConfig; scores: SheetScores } | null;
  onSheet?: (patch: Partial<SheetConfig>, key?: string) => void;
  onDeleteSheet?: () => void;
  onRemakeSheet?: () => void; // the wizard again, to make the sheet anew from the exam
  sheetReport?: SheetReport | null; // the sheet against the exam it was made from
  sheetFix: SheetFix;
  hasSheet: boolean; // the exam has a correction sheet
  onOpenCorrection: () => void; // the Correction tab (the exam's settings have a button for it)
  fullMark: number; // what the exam is graded out of
  onFullMark: (value: number) => void;
  onGoTo: (id: string) => void; // select a block on the page and show it
  onChange: (id: string, patch: BlockPatch, field: string) => void;
  onLatex: (block: Block, latex: string) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onOrder: (id: string, order: BlockOrder) => void;
  onSaveToLibrary: (block: Block) => void;
  onReplaceImage: (id: string) => void;
  onOpenTableStudio: (shape?: string) => void; // a table: back to the Table Studio on it
  onOpenChartStudio: () => void; // a chart: the Chart Studio on it
  onOpenImageStudio: () => void; // a picture: the Image Studio on it (draw on it, crop it)
  onMeta: (patch: Partial<ExamMeta>, key?: string) => void;
  onChangeTemplate: () => void;
  keyboardOpen: boolean;
  onToggleKeyboard: () => void;
  onInsertBelow: (sourceId: string, type: BlockType, preset: BlockPreset) => void;
  inBox?: { up: boolean; down: boolean }; // the block sits in a text box's text: can it go up / down among the box's blocks?
  onStepInBox: (dir: -1 | 1) => void;
  onClose: () => void; // leave the selected block's properties: back to the general properties of the page
}

// Right panel "Properties": edits the selected block, or the exam settings if nothing is selected.
export default function Inspector(props: Props) {
  const t = useT();
  const { block } = props;

  if (!block && props.sheet && props.onSheet && props.onDeleteSheet) {
    return (
      <SheetSettings
        sheet={props.sheet.config}
        scores={props.sheet.scores}
        full={props.stats.full ?? 20}
        onFullMark={props.onFullMark}
        onGoTo={props.onGoTo}
        meta={props.meta}
        report={props.sheetReport ?? null}
        fix={props.sheetFix}
        onChange={props.onSheet}
        onMeta={props.onMeta}
        onRemake={props.onRemakeSheet ?? (() => {})}
        onDelete={props.onDeleteSheet}
      />
    );
  }
  if (!block) return <ExamSettings {...props} />;

  return (
    <div className="flex flex-col">
      <div className="flex h-9 items-center justify-between gap-2 border-b border-line ps-3 pe-1">
        <h2 className="truncate text-xs font-semibold text-ink">{t(BLOCK_TYPE_NAMES[block.type])}</h2>
        <div className="flex">
          {props.inBox && (
            <>
              <HeaderButton label={t("Move up in the text box")} disabled={!props.inBox.up} onClick={() => props.onStepInBox(-1)}>
                <ArrowUp size={15} strokeWidth={1.8} />
              </HeaderButton>
              <HeaderButton label={t("Move down in the text box")} disabled={!props.inBox.down} onClick={() => props.onStepInBox(1)}>
                <ArrowDown size={15} strokeWidth={1.8} />
              </HeaderButton>
            </>
          )}
          <HeaderButton label={t("Save to my library (reuse it in other exams)")} onClick={() => props.onSaveToLibrary(block)}>
            <BookmarkIcon />
          </HeaderButton>
          <HeaderButton label={`${t("Duplicate")} (Ctrl+D)`} onClick={() => props.onDuplicate(block.id)}>
            <CopyIcon />
          </HeaderButton>
          <HeaderButton danger label={`${t("Delete")} (Del)`} onClick={() => props.onDelete(block.id)}>
            <TrashIcon />
          </HeaderButton>
          <HeaderButton label={t("Close")} onClick={props.onClose}>
            <X size={15} strokeWidth={1.8} aria-hidden />
          </HeaderButton>
        </div>
      </div>
      {/* The panel grid (fields.tsx): fields 8px apart, groups set off by a hairline */}
      <div className="flex min-w-0 flex-col gap-2 px-3 pt-2.5 pb-3">
      <ContentEditorSwitch
        key={block.id}
        block={block}
        lang={blockLang(block, props.meta)}
        totalPoints={props.stats.points}
        keyboardOpen={props.keyboardOpen}
        onToggleKeyboard={props.onToggleKeyboard}
        onInsertBelow={(type, preset) => props.onInsertBelow(block.id, type, preset)}
        onChange={(patch, field) => props.onChange(block.id, patch, field)}
        onLatex={(latex) => props.onLatex(block, latex)}
        onReplaceImage={() => props.onReplaceImage(block.id)}
        examFont={props.meta.fontFamily}
        meta={blockMeta(block, props.meta)}
        onOpenTableStudio={props.onOpenTableStudio}
        onOpenChartStudio={props.onOpenChartStudio}
        onOpenImageStudio={props.onOpenImageStudio}
        sheet={props.sheet}
      />
      {/* An Arabic question or title on an exam in French (or a French one on an Arabic exam). Auto = the exam's direction. */}
      {WRITTEN.includes(block.type) && (
        <Group title={t("Writing direction")}>
          <Segmented
            value={block.dir ?? "auto"}
            onChange={(dir) => props.onChange(block.id, { dir: dir === "auto" ? undefined : dir }, "dir")}
            options={[
              { value: "auto", label: t("Auto") },
              // (by the language they are written in, as in Exam language: right to left is Arabic, with its words: صحيح / خطأ, أ ب ج, ن)
              { value: "rtl", label: "العربية" },
              { value: "ltr", label: "Français" },
            ]}
          />
        </Group>
      )}
      {/* (the text style is changed more often than the position: it comes first) */}
      {hasFontControls(block) && <BlockFontControls b={block} meta={props.meta} onChange={(patch, field) => props.onChange(block.id, patch, field)} />}
      {/* (not for a block in a text box's text: it is drawn with its box) */}
      {block.type !== "header" && block.type !== "mark" && block.type !== "rule" && !props.inBox && (
        <Group label={t("Position")}>
          <BlockPosition behind={!!block.behind} onChange={(behind) => props.onOrder(block.id, behind ? "back" : "front")} />
        </Group>
      )}
      </div>
    </div>
  );
}

// The blocks that are written, so can be written right to left or left to right (a writing direction of their own).
const WRITTEN: Block["type"][] = ["mcq", "truefalse", "blank", "open", "match", "order", "classify", "text", "textbox", "table", "image"];

// An icon button of the panel header (Save to library, Duplicate, Delete).
function HeaderButton({ label, danger, disabled, onClick, children }: { label: string; danger?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick} className={`${danger ? `${iconBtn} hover:bg-red-50! hover:text-red-700!` : iconBtn} disabled:pointer-events-none disabled:opacity-35`}>
      {children}
    </button>
  );
}

// Nothing selected: settings of the whole exam. (The exam's name is edited in the top bar; the question,
// point and page counts are in the toolbox's status bar.) No title bar: the Properties tab already names
// the panel. Everyday settings first; the correction sheet, shortcuts and templates are folded below.
function ExamSettings({ meta, fullMark, onFullMark, hasSheet, onMeta, onChangeTemplate, onOpenCorrection }: Props) {
  const t = useT();
  return (
    <div className="flex flex-col gap-0.5 pb-2">
      <Section title={t("Exam settings")}>
        <Row label={t("Exam language")} hint={t("Arabic flips the page right-to-left and translates the printed labels. The app's own language is in the File menu.")}>
          <MenuSelect label={t("Exam language")} value={meta.lang} options={EXAM_LANGS} onChange={(lang) => onMeta({ lang })} />
        </Row>
      </Section>

      <Section title={t("Paper font")}>
        <FontSelect value={meta.fontFamily} onChange={(fontFamily) => onMeta({ fontFamily })} defaultLabel={DEFAULT_FONT} className={inputCls} />
        <Row label={t("Question text size")}>
          <Stepper value={meta.fontSize ?? DEFAULT_SIZE} min={9} max={24} onChange={(fontSize) => onMeta({ fontSize }, "fontSize")} />
        </Row>
      </Section>

      <Section title={t("Points")}>
        <Row label={t("Full mark")}>
          <Stepper value={fullMark} min={1} max={200} onChange={onFullMark} />
        </Row>
        <Toggle checked={!!meta.hidePoints} onChange={(hidePoints) => onMeta({ hidePoints })} label={t("Hide the points on the paper")} />
      </Section>

      {/* (the color and size of the answers are set on the sheet itself: its settings, Look) */}
      <Section title={t("Correction sheet")}>
        <SmallButton onClick={onOpenCorrection}>{hasSheet ? t("Open the correction sheet") : t("Make the correction sheet…")}</SmallButton>
      </Section>

      {/* A reference, not a setting */}
      <Disclosure title={t("Shortcuts")}>
        <div className="flex flex-col gap-0.5 text-xs leading-snug text-muted">
          <p>{t("Del — delete · Ctrl+D — duplicate")}</p>
          <p>{t("Ctrl+Z / Ctrl+Y — undo / redo")}</p>
          <p>{t("Ctrl+S — save · Ctrl+P — print preview")}</p>
          <p>{t("Ctrl+wheel or Ctrl +/− — zoom · Ctrl+0 — fit")}</p>
          <p>{t("Space + drag — move around the page")}</p>
          <p>{t("Click a selected block's text — type there")}</p>
          <p>{t("Alt+click — select the block underneath")}</p>
          <p>{t("T — text tool · V — select tool")}</p>
          <p>{t("B — draw a text box · Esc — stop")}</p>
        </div>
      </Disclosure>

      <div className="px-3 pt-1.5">
        <button
          type="button"
          onClick={onChangeTemplate}
          className="h-7 rounded-[8px] px-1.5 text-xs font-medium text-accent-strong outline-none transition hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-accent"
        >
          {t("Start from a template…")}
        </button>
      </div>
    </div>
  );
}

// A group of settings: its title, then its rows in a rounded grey group (the Labs' grouped rows, fields white inside).
function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1 px-3 pt-2">
      {title && <h3 className="flex h-5 items-center px-1 text-xs font-semibold text-ink">{title}</h3>}
      <div className="ui-group flex flex-col gap-1.5 rounded-[12px] bg-subtle p-2">{children}</div>
    </section>
  );
}

// A section folded by default, for settings used rarely.
function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group/more mx-3 mt-2 rounded-[12px] bg-subtle px-2.5 py-1.5">
      <summary className="flex h-6 cursor-pointer list-none items-center justify-between rounded-[6px] text-xs font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown size={12} strokeWidth={2} aria-hidden className="text-muted transition-transform duration-200 group-open/more:rotate-180" />
      </summary>
      <div className="ui-panel-in flex flex-col gap-1.5 pt-1 pb-1">{children}</div>
    </details>
  );
}
