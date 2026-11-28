"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { blockMeta, blockRtl } from "@/app/_lib/blockLayout";
import { openHints, withHints } from "@/app/_lib/blocks";
import { editRegions, fieldKey, fieldValue, type EditField } from "@/app/_lib/editRegions";
import { richSessions } from "@/app/_lib/richSession";
import type { RunStyle } from "@/app/_lib/richText";
import type { Block, ExamMeta, ViewMode } from "@/app/_lib/types";
import { useT } from "@/app/_lib/uiLang";
import FormatBar from "../rich/FormatBar";
import RichEditable, { type RichHandle } from "../rich/RichEditable";

interface Props {
  block: Block;
  field: EditField;
  number: number;
  meta: ExamMeta;
  mode: ViewMode;
  zoom: number;
  top: number; // y of the block on the page stack
  left: number; // x of the block on the page stack
  onChange: (value: string) => void;
  onDone: () => void;
  onNext: (back: boolean) => void; // Tab: go to the next text of the block
  onEnter: () => void; // Enter in a list item (option, statement, part): add the next one
  selectAll: boolean; // select the starting text, so typing replaces it
}

// Fields where Enter adds a new item below (like a bullet list).
const LIST_FIELDS = ["option", "statement", "part"];

// A text box placed exactly over a text of the page, so the teacher types "on the paper".
// It sits inside the zoomed layer, so its sizes are real page pixels. A format bar floats above it
// (screen size): select words to color / resize / change their font, or style the whole text.
export default function InlineEditor({ block, field, number, meta: examMeta, mode, zoom, top, left, onChange, onDone, onNext, onEnter, selectAll }: Props) {
  const t = useT();
  // (a block written the other way round than the exam is typed in its own language)
  const meta = blockMeta(block, examMeta);
  const ref = useRef<RichHandle>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<{ style: RunStyle; range: { start: number; end: number } }>({ style: {}, range: { start: 0, end: 0 } });
  // Placed over the texts as the canvas draws them: an open question being typed in is selected, so it shows its ghost statement
  // line (one line more above its sub-questions and answers), and an empty statement is typed on that line.
  const shown = block.type === "open" ? withHints(block, meta.lang, { statement: true }) : block;
  const region = editRegions(shown, number, meta, mode).find((r) => fieldKey(r.field) === fieldKey(field));
  const value = fieldValue(block, field);
  // A text block can be written the other way round than the exam (Home → Paragraph).
  const rtl = blockRtl(block, meta);
  // The empty question or statement of an open question shows its ghost example (light grey) until the teacher types.
  const hints = block.type === "open" ? openHints(meta.lang) : null;
  const ghost = field.kind === "text" ? hints?.question : field.kind === "context" ? hints?.statement : undefined;

  // The ribbon of the right panel formats the selected words through this editor while it is open (see richSession.ts).
  const publish = (style: RunStyle, range: { start: number; end: number }) => {
    const handle = ref.current;
    if (handle) richSessions.set({ blockId: block.id, field, handle, style, hasSelection: range.start !== range.end });
  };

  // A press in the formatting panels (the ribbon) keeps the editor open: it takes the focus for a moment.
  const inFormat = useRef(false);
  useEffect(() => {
    const down = (e: MouseEvent) => {
      const target = e.target as Element | null;
      inFormat.current = !!target?.closest?.("[data-text-format]");
      // A press anywhere else on the page ends the editing, also when the text no longer has the focus.
      if (!inFormat.current && !wrap.current?.contains(target)) onDone();
    };
    const up = () => setTimeout(() => (inFormat.current = false), 0);
    document.addEventListener("mousedown", down, true);
    document.addEventListener("mouseup", up, true);
    return () => {
      document.removeEventListener("mousedown", down, true);
      document.removeEventListener("mouseup", up, true);
    };
  }, [onDone]);

  // Focus once, with the cursor at the end (or everything selected for a new block), and hand the editor to the ribbon.
  useLayoutEffect(() => {
    const handle = ref.current;
    if (!handle) return;
    handle.focus(selectAll ? "all" : "end");
    const range = handle.selection();
    richSessions.set({ blockId: block.id, field, handle, style: handle.style(), hasSelection: range.start !== range.end });
    return () => richSessions.clear(handle);
    // Only when another text starts being edited.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id, fieldKey(field)]);

  if (!region) return null;
  const { font, line } = region.spec;

  // Done when the focus leaves the text, its format bar and the formatting panels.
  const handleBlur = () =>
    setTimeout(() => {
      const active = document.activeElement;
      if (inFormat.current || wrap.current?.contains(active) || active?.closest?.("[data-text-format]")) return;
      onDone();
    }, 0);

  // sideways text (a table cell): the editor is turned about the cell's corner, its format bar above the cell
  const turn = region.turn;
  const x = left + (turn ? turn.x : region.x);
  const y = top + (turn ? turn.y : region.y);
  const barX = turn && region.hit ? left + region.hit.x : x;
  const barY = turn && region.hit ? top + region.hit.y : y;
  const barW = turn && region.hit ? region.hit.width : region.width;

  return (
    <div ref={wrap} onMouseDown={(e) => e.stopPropagation()} onBlur={handleBlur}>
      {/* Format bar just above the text, at screen size (lined up on the right in Arabic) */}
      <div className="absolute z-30 h-0" style={{ left: rtl ? barX + barW : barX, top: barY - 8 / zoom }}>
        <div className={`absolute bottom-0 ${rtl ? "right-0 origin-bottom-right" : "left-0 origin-bottom-left"}`} style={{ transform: `scale(${1 / zoom})` }}>
          <FormatBar
            style={sel.style}
            baseFont={block.font?.family ?? meta.fontFamily}
            baseSize={font.size}
            onApply={(p) => ref.current?.apply(p)}
            onToggle={(k) => ref.current?.toggle(k)}
          />
        </div>
      </div>

      <RichEditable
        ref={ref}
        value={value}
        onChange={onChange}
        onSelectionStyle={(style, range) => {
          setSel({ style, range });
          publish(style, range);
        }}
        multiline={region.multiline}
        dir={rtl ? "rtl" : "auto"}
        placeholder={region.bare ? undefined : ghost ?? (region.answer ? t("Model answer…") : t("Type here…"))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && (LIST_FIELDS.includes(field.kind) || (block.type === "table" && block.verse && field.kind === "cell"))) {
            e.preventDefault();
            onEnter();
          } else if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || (!region.multiline && !e.shiftKey)))) {
            e.preventDefault();
            onDone();
          } else if (e.key === "Tab") {
            e.preventDefault();
            onNext(e.shiftKey);
          }
        }}
        className={`absolute z-20 ${region.bare ? "outline-none" : "rounded-[3px] outline-2 outline-offset-2 outline-indigo-500"}`}
        style={{
          left: x,
          top: y,
          width: region.width,
          minHeight: line,
          fontFamily: font.family,
          fontSize: font.size,
          lineHeight: `${line}px`,
          fontWeight: font.bold ? 700 : 400,
          fontStyle: font.italic ? "italic" : undefined,
          textDecoration: [font.underline && "underline", font.strike && "line-through"].filter(Boolean).join(" ") || undefined,
          color: font.color,
          textAlign: region.align ?? "start",
          background: region.bare ? "transparent" : region.answer ? "#fbfdfb" : "#ffffff",
          ...(region.bare ? { outline: "none" } : {}),
          ...(turn ? { transformOrigin: "0 0", transform: `rotate(${turn.rot === 270 ? -90 : 90}deg) translate(${region.x}px, ${region.y}px)` } : {}),
        }}
      />
    </div>
  );
}
