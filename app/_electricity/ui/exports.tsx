"use client";
// Electricity Lab: pictures for exams — the schematic (drawn by itself, without the panel's grid and handles), the bench
// photo, the data graph and table. Each goes to the exam editor's library or to a PNG file.

import { renderToStaticMarkup } from "react-dom/server";
import type { BenchDoc } from "../core/doc";
import { type ExamImage, saveToExamLibrary } from "@/app/_labkit/examLibrary";
import { savePicture } from "../core/labFiles";
import { placeSymbols, routeNets } from "../schematic/layout";
import { PlacedSymbol } from "../schematic/symbols";
import { S } from "../strings";

/** the schematic as a standalone SVG (null when there is nothing to draw) */
export function schematicSvg(doc: BenchDoc): { svg: string; w: number; h: number } | null {
  const placed = placeSymbols(doc);
  if (!placed.length) return null;
  const nets = routeNets(doc, placed);
  const xs = placed.map((s) => s.x);
  const ys = placed.map((s) => s.y);
  const pad = 50;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  const w = Math.max(...xs) + pad - minX;
  const h = Math.max(...ys) + pad - minY;
  const body = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`${minX} ${minY} ${w} ${h}`} width={w} height={h} fontFamily="Segoe UI, Arial, sans-serif">
      <rect x={minX} y={minY} width={w} height={h} fill="#ffffff" />
      {nets.map((n) => (
        <g key={n.id}>
          {n.paths.map((p, i) => (
            <polyline key={i} points={p.map((q) => `${q.x},${q.y}`).join(" ")} fill="none" stroke="#000000" strokeWidth={2} strokeLinejoin="round" />
          ))}
          {n.dots.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={3.5} fill="#000000" />
          ))}
        </g>
      ))}
      {placed.map((s) => (
        <PlacedSymbol key={s.id} kind={s.kind} x={s.x} y={s.y} rot={s.rot} label={s.label} closed={s.closed} color="#000000" />
      ))}
    </svg>,
  );
  return { svg: body, w, h };
}

/** an SVG drawn into a PNG (scale ×2 for print), on white */
export async function svgToPng(svg: string, w: number, h: number, scale = 2): Promise<string> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** an SVG element on the page (the data graph) as a standalone SVG string */
export function elementSvg(el: SVGSVGElement): { svg: string; w: number; h: number } {
  const vb = el.viewBox.baseVal;
  const clone = el.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(vb.width));
  clone.setAttribute("height", String(vb.height));
  clone.setAttribute("font-family", "Segoe UI, Arial, sans-serif");
  const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bg.setAttribute("x", String(vb.x));
  bg.setAttribute("y", String(vb.y));
  bg.setAttribute("width", String(vb.width));
  bg.setAttribute("height", String(vb.height));
  bg.setAttribute("fill", "#ffffff");
  clone.insertBefore(bg, clone.firstChild);
  return { svg: new XMLSerializer().serializeToString(clone), w: vb.width, h: vb.height };
}

/** a table of values drawn as a picture */
export function tablePng(head: string[], rows: string[][]): { url: string; w: number; h: number } {
  const colW = Math.max(110, ...head.map((x) => x.length * 9 + 24));
  const rowH = 30;
  const w = colW * head.length + 2;
  const h = rowH * (rows.length + 1) + 2;
  const scale = 2;
  const c = document.createElement("canvas");
  c.width = w * scale;
  c.height = h * scale;
  const g = c.getContext("2d")!;
  g.scale(scale, scale);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#000000";
  g.lineWidth = 1;
  g.textAlign = "center";
  g.textBaseline = "middle";
  [head, ...rows].forEach((row, r) => {
    g.font = `${r === 0 ? "700" : "400"} 14px Segoe UI, Arial, sans-serif`;
    row.forEach((cell, k) => {
      g.strokeRect(1 + k * colW, 1 + r * rowH, colW, rowH);
      g.fillStyle = "#000000";
      g.fillText(cell, 1 + k * colW + colW / 2, 1 + r * rowH + rowH / 2);
    });
  });
  return { url: c.toDataURL("image/png"), w, h };
}

/** the levels of the exam library from the bench's level (middle school or secondary) */
const cyclesOf = (level: string) => (level.endsWith("AM") ? ["college"] : level.endsWith("AS") ? ["lycee"] : ["college", "lycee"]);

export type ExportKind = "schematic" | "photo" | "photoHidden" | "graph" | "table";

/** a picture to the exam editor's images; its id stays the same in every language (exported again, it replaces itself) */
export async function toExam(doc: BenchDoc, what: ExportKind, png: string, ratio: number): Promise<boolean> {
  const key = what === "photoHidden" ? "photo (readings hidden)" : what;
  const item: ExamImage = {
    id: `elec-${doc.benchId}-${key}`,
    name: `${doc.title || S.appName} · ${S.exportName[what]}`,
    kind: "image",
    subjects: ["Physics"],
    cycles: cyclesOf(doc.level),
    src: png,
    ratio,
  };
  return (await saveToExamLibrary(item)) !== "failed";
}

export async function toFile(png: string, name: string): Promise<boolean> {
  const blob = await (await fetch(png)).blob();
  return savePicture(blob, `${name}.png`, "png");
}
