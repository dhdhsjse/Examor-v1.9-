"use client";

import { Fragment, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { Group } from "react-konva";
import { headerHeight } from "@/app/_lib/blockLayout";
import type { EditRegion } from "@/app/_lib/editRegions";
import { boxClip } from "@/app/_lib/pageBorder";
import { words } from "@/app/_lib/i18n";
import { FONT_FAMILY, measureText, type TextFont } from "@/app/_lib/measure";
import { isRich, parseRich, plainText, serializeRich } from "@/app/_lib/richText";
import type { ExamMeta, HeaderBlock, HeaderFields, TextAlign, ViewMode } from "@/app/_lib/types";
import HeaderView from "./HeaderView";
import { OneLine } from "./shared";

// The texts of the exam header on the page, found in what HeaderView draws (so the 24 styles keep a
// single description: their drawing). Each text that shows fields of the header gets a place to type
// in on the page (editRegions) and follows the alignment chosen for it (`HeaderBlock.aligns`).

type HeaderKey = Exclude<keyof HeaderFields, "outOf" | "autoOutOf">;

// Which fields a text shows: one ("Collège …"), several joined by `sep` ("Maths  ·  3e  ·  1 h"),
// after a label (`prefix`: "Durée : ").
export interface HeaderFieldRef {
  keys: HeaderKey[];
  sep: string;
  prefix: string;
}

interface Part {
  el: ReactElement;
  field: HeaderFieldRef | null;
  key?: string; // (a text) what its size is kept under (HeaderBlock.sizes)
}

type OneLineProps = Parameters<typeof OneLine>[0];

const KEYS: HeaderKey[] = ["title", "republic", "authority", "directorate", "district", "motto", "school", "subject", "level", "duration", "year", "date", "instructions"];
const SEPS = ["  ·  ", "  —  "];

// What a style draws, as a flat list (the style components are plain functions without hooks).
function flatten(node: ReactNode, out: ReactElement[]) {
  if (Array.isArray(node)) return node.forEach((n) => flatten(n, out));
  if (!isValidElement(node)) return;
  const props = node.props as { children?: ReactNode };
  if (node.type === Fragment) return flatten(props.children, out);
  if (typeof node.type === "function" && node.type !== OneLine) return flatten((node.type as (p: unknown) => ReactNode)(node.props), out);
  out.push(node);
}

// The fields a drawn text shows, or null (labels, dotted lines, "/ 20").
function fieldOf(text: string, f: HeaderFields, title: string): HeaderFieldRef | null {
  const value = (k: HeaderKey) => String(f[k] ?? "");
  const one = (keys: HeaderKey[], sep = "", prefix = ""): HeaderFieldRef => ({ keys, sep, prefix });
  if (!text.trim()) return null;
  if (text === title) return one(["title"]);
  for (const sep of SEPS) {
    const parts = text.split(sep);
    if (parts.length < 2) continue;
    const keys = parts.map((p) => KEYS.find((k) => value(k) && value(k) === p));
    if (keys.every(Boolean) && new Set(keys).size === keys.length) return one(keys as HeaderKey[], sep);
  }
  for (const k of KEYS) if (value(k) && (text === value(k) || text === value(k).toUpperCase())) return one([k]);
  for (const k of KEYS) if (value(k) && text.endsWith(` : ${value(k)}`)) return one([k], "", text.slice(0, text.length - value(k).length));
  return null;
}

// A text of the header `k` times its size (the words sized one by one too), at `y`: a bigger one hangs from its top (what is under it
// moves down, see arrange), a smaller one stays around its middle.
function scaled(p: OneLineProps, k: number, y: number): Partial<OneLineProps> {
  const size = p.size * k;
  const text = isRich(p.text) ? serializeRich(parseRich(p.text).map((r) => (r.style.size ? { ...r, style: { ...r.style, size: r.style.size * k } } : r))) : p.text;
  return { size, text, y: k < 1 ? y + (p.size - size) / 2 : y };
}

// A row of texts side by side (their tops within 3 px): how much taller it gets when its texts grow.
interface Row {
  top: number;
  bottom: number;
  grow: number;
}
// How far a point at `y` of the header moves down: the growth of every row above it.
const shiftAt = (rows: Row[], y: number) => rows.reduce((sum, r) => sum + (r.bottom <= y + 0.5 ? r.grow : 0), 0);
// (the room a line of text takes, for its size)
const LINE = 1.15;
// The size of the biggest words of a text
const tallest = (p: OneLineProps) => (isRich(p.text) ? Math.max(p.size, ...parseRich(p.text).map((r) => r.style.size ?? 0)) : p.size);

// Everything the header draws, its texts sized (HeaderBlock.textScale, sizes): what is under a text that grows moves down with it, so
// nothing runs into it, and a frame or a band around it grows. `grow`: how much taller the whole header gets.
function arrange(b: HeaderBlock, meta: ExamMeta, mode: ViewMode, totalPoints: number): { parts: Part[]; grow: number } {
  const els: ReactElement[] = [];
  flatten(HeaderView({ b, meta, mode, totalPoints }), els);
  const title = mode === "key" ? `${b.fields.title} — ${words(b.lang ?? meta.lang).key}` : b.fields.title;
  // HeaderView draws between the insets: move everything there (a Line's points move with its x).
  const dx = b.inset?.left ?? 0;
  const moved = dx ? els.map((el) => cloneElement(el as ReactElement<{ x?: number }>, { x: ((el.props as { x?: number }).x ?? 0) + dx })) : els;
  const all = b.textScale && b.textScale > 0 ? b.textScale : 1;
  // Each text's key: the field it shows (a second text of the same field: "school#2"), or "line.<n>" for the n-th that shows none.
  const used = new Set<string>();
  let lines = 0;
  const found = moved.map((el) => {
    if (el.type !== OneLine) return { el, field: null, key: undefined, k: 1 };
    const p = el.props as OneLineProps;
    const field = fieldOf(p.text, b.fields, title);
    let key = field ? field.keys[0] : `line.${lines++}`;
    for (let n = 2; used.has(key); n++) key = `${field!.keys[0]}#${n}`;
    used.add(key);
    return { el, field, key, k: all * (b.sizes?.[key] ?? 1) };
  });
  // the rows of texts, and how much each one grows
  const rows: Row[] = [];
  for (const f of found) {
    if (f.el.type !== OneLine) continue;
    const p = f.el.props as OneLineProps;
    // (as much as its biggest words grow: at the sizes it has, nothing moves)
    const grow = Math.max(0, tallest(p) * (f.k - 1) * LINE);
    const row = rows.find((r) => Math.abs(r.top - p.y) < 3);
    if (row) {
      row.bottom = Math.max(row.bottom, p.y + p.size);
      row.grow = Math.max(row.grow, grow);
    } else rows.push({ top: p.y, bottom: p.y + p.size, grow });
  }
  const shift = (y: number) => shiftAt(rows, y);
  const parts: Part[] = found.map(({ el, field, key, k }) => {
    if (el.type === OneLine) {
      const p = el.props as OneLineProps;
      const align = field && b.aligns?.[field.keys[0]];
      const y = p.y + shift(p.y);
      const changed = !!align || k !== 1 || y !== p.y;
      return { el: changed ? cloneElement(el as ReactElement<OneLineProps>, { ...(align ? { align } : {}), ...(k !== 1 ? scaled(p, k, y) : { y }) }) : el, field, key };
    }
    // shapes: each point down by the growth above it (a frame around a text that grows, grows with it)
    const props = el.props as { y?: number; height?: number; points?: number[] };
    const y0 = props.y ?? 0;
    const patch: { y?: number; height?: number; points?: number[] } = {};
    if (props.points) patch.points = props.points.map((v, i) => (i % 2 ? v + shift(y0 + v) : v));
    else if (props.y !== undefined) {
      patch.y = y0 + shift(y0);
      if (props.height !== undefined) patch.height = y0 + props.height + shift(y0 + props.height) - patch.y;
    }
    const same = (patch.y ?? y0) === y0 && (patch.height ?? props.height) === props.height && (!patch.points || patch.points.every((v, i) => v === props.points![i]));
    return { el: same ? el : cloneElement(el as ReactElement, patch), field };
  });
  return { parts, grow: shift(headerHeight(b.style)) };
}

// Everything the header draws, with the fields of each text, the chosen alignments and sizes applied.
export function headerParts(b: HeaderBlock, meta: ExamMeta, mode: ViewMode, totalPoints: number): Part[] {
  return arrange(b, meta, mode, totalPoints).parts;
}

// How much taller the header is with its texts made bigger (0 at the sizes they have).
const grown = new WeakMap<HeaderBlock, Map<string, number>>();
export function headerGrowth(b: HeaderBlock, meta: ExamMeta): number {
  const lang = b.lang ?? meta.lang;
  const known = grown.get(b)?.get(lang);
  if (known !== undefined) return known;
  const grow = arrange(b, meta, "exam", 0).grow;
  grown.set(b, (grown.get(b) ?? new Map<string, number>()).set(lang, grow));
  return grow;
}

/** The texts of the header, each with its key (HeaderBlock.sizes) and what it reads, in the order it draws them */
export function headerTexts(b: HeaderBlock, meta: ExamMeta): { key: string; text: string }[] {
  return headerParts({ ...b, textScale: undefined, sizes: undefined }, meta, "exam", 0).flatMap((p) =>
    p.key ? [{ key: p.key, text: plainText((p.el.props as OneLineProps).text).replace(/[⁦⁩]/g, "").trim() }] : [],
  ).filter((x) => x.text);
}

// The exam header on the canvas (instead of HeaderView, so the alignments apply). A page header is cut to the room it is in (the paper,
// or the inside of the page border with its corners, pageBorder.ts `borderBox`): its bands can never cover the border.
export function HeaderNode(props: { b: HeaderBlock; meta: ExamMeta; mode: ViewMode; totalPoints: number }) {
  const { b } = props;
  const parts = headerParts(b, props.meta, props.mode, props.totalPoints).map((p, k) => cloneElement(p.el, { key: k }));
  if (!b.inset) return <>{parts}</>;
  const room = { x0: 0, y0: Math.min(0, (b.frame?.top ?? 0) - b.layout.y), x1: b.layout.width, corner: b.frame?.corner ?? "square", r: b.frame?.r ?? 0 };
  const bottom = headerHeight(b.style) + headerGrowth(b, props.meta) + 40;
  return <Group clipFunc={(ctx) => boxClip(ctx as unknown as Parameters<typeof boxClip>[0], room, bottom)}>{parts}</Group>;
}

// Where each field of the header can be typed in on the page. A text with a label is typed after it.
export function headerRegions(b: HeaderBlock, meta: ExamMeta, mode: ViewMode): EditRegion[] {
  return headerParts(b, meta, mode, 0).flatMap(({ el, field }) => {
    if (!field) return [];
    const p = el.props as OneLineProps;
    const align: TextAlign = p.align ?? (p.rtl ? "right" : "left");
    const font: TextFont = { family: p.family ?? FONT_FAMILY, size: p.size, bold: !!p.bold, italic: false, underline: false, color: p.color ?? "#111827" };
    const region = { field: { kind: "header" as const, keys: field.keys, sep: field.sep }, y: p.y, height: p.size, spec: { font, line: p.size }, multiline: false };
    if (!field.prefix) return [{ ...region, x: p.x, width: p.width, align }];
    // Measure where the label ends and the field starts (right-to-left: the label is on the right).
    const total = Math.min(p.width, measureText(plainText(p.text), font));
    const label = measureText(plainText(field.prefix), font);
    const start = align === "left" ? p.x : align === "right" ? p.x + p.width - total : p.x + (p.width - total) / 2;
    const fieldLeft = p.rtl ? start : start + label;
    const fieldRight = p.rtl ? start + total - label : start + total;
    // The box grows away from the label: to the end of the line, or (right-to-left) from its start.
    const x0 = p.rtl ? (align === "left" ? start : p.x) : fieldLeft;
    const x1 = p.rtl ? fieldRight : align === "left" ? p.x + p.width : fieldRight;
    const typed: TextAlign = align === "center" ? (p.rtl ? "right" : "left") : align;
    return [{ ...region, x: x0, width: Math.max(40, x1 - x0), align: typed }];
  });
}
