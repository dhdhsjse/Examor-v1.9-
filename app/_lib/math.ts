// Turns LaTeX (typed in MathLive) into a self-contained SVG drawing with MathJax,
// so equations can be drawn on the canvas and printed in the PDF.
import type { MathReply, MathRequest } from "./math.worker";
import type { Converter } from "./mathjaxConvert";

// LaTeX -> the SVG's text. MathJax runs in a background thread (math.worker.ts), so drawing the exam's equations never freezes
// the page. Without workers (tests), or when the worker cannot start or breaks, it runs in the page as it used to (same drawing).
type Convert = (latex: string, display: boolean) => Promise<string>;
let convert: Convert | null = null;

// In the page: MathJax loaded the first time an equation is used (it is big).
let inPage: Promise<Converter> | null = null;
const convertInPage: Convert = async (latex, display) => {
  inPage ??= import("./mathjaxConvert").then((m) => m.makeConverter());
  return (await inPage)(latex, display);
};

function startWorker(): Convert {
  let worker: Worker;
  try {
    worker = new Worker(new URL("./math.worker.ts", import.meta.url), { type: "module" });
  } catch {
    return convertInPage;
  }
  let broken = false;
  let next = 0;
  const waiting = new Map<number, { req: MathRequest; resolve: (svg: string) => void; reject: (e: Error) => void }>();
  // the worker could not start or broke: what was waiting, and everything after, is drawn in the page
  const fallBack = () => {
    if (broken) return;
    broken = true;
    worker.terminate();
    for (const { req, resolve, reject } of waiting.values()) convertInPage(req.latex, req.display).then(resolve, reject);
    waiting.clear();
  };
  worker.onerror = fallBack;
  worker.onmessageerror = fallBack;
  worker.onmessage = (e: MessageEvent<MathReply>) => {
    const r = e.data;
    const w = waiting.get(r.id);
    if (!w) return;
    waiting.delete(r.id);
    if ("svg" in r) w.resolve(r.svg);
    else w.reject(new Error(r.error));
  };
  return (latex, display) => {
    if (broken) return convertInPage(latex, display);
    return new Promise<string>((resolve, reject) => {
      const req: MathRequest = { id: next++, latex, display };
      waiting.set(req.id, { req, resolve, reject });
      worker.postMessage(req);
    });
  };
}

function getConvert(): Convert {
  convert ??= typeof window !== "undefined" && typeof Worker !== "undefined" ? startWorker() : convertInPage;
  return convert;
}

export interface RenderedEquation {
  svg: string;
  exW: number; // size in "ex" units
  exH: number;
}

// A box of the equation field not filled in yet (MathLive's \placeholder, left by a key like "squared") is not LaTeX MathJax knows:
// its content, or a light square when empty.
const fillPlaceholders = (latex: string) =>
  latex.replace(/\\placeholder(?:\[[^\]]*\])?\{([^{}]*)\}/g, (_, inner: string) => (inner.trim() ? inner : "{\\color{#a1a1aa}{\\square}}"));

export async function renderEquation(latex: string): Promise<RenderedEquation> {
  // An empty equation shows a light hint box, so it can still be seen and clicked on the page.
  return sized(await getConvert()(fillPlaceholders(latex).trim() || "\\color{#a1a1aa}{\\boxed{\\text{ Équation }}}", true));
}

// A formula in a line of text (inlineMath.ts): drawn the way it is in a sentence (fractions and limits kept small).
export async function renderInlineEquation(latex: string): Promise<RenderedEquation> {
  return sized(await getConvert()(fillPlaceholders(latex), false));
}

function sized(drawn: string): RenderedEquation {
  let svg = drawn;
  if (!svg.includes('xmlns="http://www.w3.org/2000/svg"')) {
    svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  const exW = Number(/width="([\d.]+)ex"/.exec(svg)?.[1] ?? 10);
  const exH = Number(/height="([\d.]+)ex"/.exec(svg)?.[1] ?? 3);
  return { svg, exW, exH };
}

// Default drawing size: pixels per "ex".
export const EX_PX = 9;
