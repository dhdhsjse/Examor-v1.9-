"use client";
// Electricity Lab, study of parts: the Export menu — a picture of the part as it is shown (cut open, exploded…) with its
// labels' names, with numbers (and a key, for a "name the numbered parts" question) or with none, the circuit card's
// graph, to the exam editor's images; or the picture saved as a file. Names are in the language in use.

import { ImageDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { saveToExamLibrary } from "@/app/_labkit/examLibrary";
import { currentLang } from "../i18n/lang";
import { S } from "../strings";
import { elementSvg, svgToPng, toFile } from "../ui/exports";
import { IconButton } from "../ui/kit";
import { type LabelMode, captureStudy } from "./capture";

type What = "names" | "numbers" | "plain" | "graph" | "file";

/** the key of a numbered picture: a table N° | name, each column as wide as its widest text */
function keyTable(head: [string, string], rows: string[], rtl: boolean): { url: string; w: number; h: number } {
  const scale = 2;
  const font = (bold: boolean) => `${bold ? "700" : "400"} 14px -apple-system, "Segoe UI", system-ui, sans-serif`;
  const m = document.createElement("canvas").getContext("2d")!;
  const width = (t: string, bold = false) => {
    m.font = font(bold);
    return m.measureText(t).width;
  };
  const c0 = Math.max(52, width(head[0], true) + 28, ...rows.map((_, n) => width(String(n + 1)) + 28));
  const c1 = Math.max(width(head[1], true), ...rows.map((t) => width(t))) + 32;
  const rowH = 30;
  const w = c0 + c1 + 2;
  const h = rowH * (rows.length + 1) + 2;
  const c = document.createElement("canvas");
  c.width = w * scale;
  c.height = h * scale;
  const g = c.getContext("2d")!;
  g.scale(scale, scale);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#000000";
  g.lineWidth = 1;
  g.textBaseline = "middle";
  g.direction = rtl ? "rtl" : "ltr";
  // in Arabic the number column is on the right
  const cols = rtl ? [c1, c0] : [c0, c1];
  [[head[0], head[1]], ...rows.map((t, n) => [String(n + 1), t])].forEach((row, r) => {
    const cells = rtl ? [row[1], row[0]] : row;
    let x = 1;
    cells.forEach((cell, k) => {
      g.strokeRect(x, 1 + r * rowH, cols[k], rowH);
      g.font = font(r === 0);
      g.fillStyle = "#000000";
      g.textAlign = "center";
      g.fillText(cell, x + cols[k] / 2, 1 + r * rowH + rowH / 2);
      x += cols[k];
    });
  });
  return { url: c.toDataURL("image/png"), w, h };
}

export function ExportMenu({ id, title, onNotice }: { id: string; title: string; onNotice: (n: string) => void }) {
  const T = S.study.exp;
  const [open, setOpen] = useState(false);
  const setNotice = onNotice;
  const box = useRef<HTMLDivElement>(null);
  // a click anywhere else closes the menu
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);

  const save = async (key: string, name: string, src: string, ratio: number) =>
    (await saveToExamLibrary({
      id: `elec-study-${id}-${key}`,
      name,
      kind: "image",
      subjects: ["Physics"],
      cycles: ["college", "lycee"],
      src,
      ratio,
    })) !== "failed";

  const run = async (what: What) => {
    setOpen(false);
    if (what === "graph") {
      const el = document.querySelector<SVGSVGElement>('[data-testid="study-circuit"] svg[data-graph]');
      if (!el) return setNotice(S.file.nothing);
      const g = elementSvg(el);
      const ok = await save("graph", `${title} · ${S.exportName.graph}`, await svgToPng(g.svg, g.w, g.h), g.w / g.h);
      return setNotice(ok ? S.file.added : S.file.failed);
    }
    const mode: LabelMode = what === "numbers" ? "numbers" : what === "plain" ? "none" : "names";
    const pic = await captureStudy(mode, currentLang() === "ar");
    if (!pic) return setNotice(S.file.nothing);
    if (what === "file") {
      await toFile(pic.url, title);
      return;
    }
    const suffix = what === "numbers" ? ` · ${T.withNumbers}` : what === "plain" ? ` · ${T.noLabels}` : "";
    let ok = await save(mode, `${title}${suffix}`, pic.url, pic.w / pic.h);
    // numbered: the key goes with it, as a small table
    if (ok && what === "numbers" && pic.key.length) {
      const table = keyTable([T.number, S.study.part], pic.key, currentLang() === "ar");
      ok = await save("key", `${title} · ${T.key}`, table.url, table.w / table.h);
    }
    setNotice(ok ? S.file.added : S.file.failed);
  };

  const item = (what: What, label: string) => (
    <button
      key={what}
      type="button"
      onClick={() => void run(what)}
      className="flex min-h-7 w-full items-center rounded-md px-2.5 py-1 text-start text-[13px] text-(--e-ink) hover:bg-(--e-accent) hover:text-(--e-on-accent)"
      data-testid={`exp-${what}`}
    >
      {label}
    </button>
  );

  return (
    <div className="relative" ref={box}>
      <IconButton title={T.menu} onClick={() => setOpen((o) => !o)} active={open} testid="study-export">
        <ImageDown size={16} />
      </IconButton>
      {open && (
        <div className="e-menu absolute end-0 top-10 z-30 w-80 rounded-xl p-1.5" role="menu">
          {item("names", T.names)}
          {item("numbers", T.numbers)}
          {item("plain", T.plain)}
          {item("graph", T.graph)}
          <div className="mx-2.5 my-1 h-px bg-(--e-sep)" />
          {item("file", T.file)}
        </div>
      )}
    </div>
  );
}
