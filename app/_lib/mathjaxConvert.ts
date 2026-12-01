// MathJax set up to turn LaTeX into a self-contained SVG (its text). Used by math.ts: in a background thread (math.worker.ts) when
// the browser has workers, so drawing equations never freezes the page; in the page itself otherwise (tests, or a worker that failed).
export type Converter = (latex: string, display?: boolean) => string;

// MathJax is big: its code is loaded the first time this runs.
export async function makeConverter(): Promise<Converter> {
  // MathJax reads its version from this global; without it, it calls Node's `require` and fails in the app.
  (globalThis as { PACKAGE_VERSION?: string }).PACKAGE_VERSION ??= "3.2.1";
  const [{ mathjax }, { TeX }, { SVG }, { liteAdaptor }, { RegisterHTMLHandler }, { AllPackages }] = await Promise.all([
    import("mathjax-full/js/mathjax.js"),
    import("mathjax-full/js/input/tex.js"),
    import("mathjax-full/js/output/svg.js"),
    import("mathjax-full/js/adaptors/liteAdaptor.js"),
    import("mathjax-full/js/handlers/html.js"),
    import("mathjax-full/js/input/tex/AllPackages.js"),
  ]);
  const adaptor = liteAdaptor();
  RegisterHTMLHandler(adaptor);
  const doc = mathjax.document("", {
    InputJax: new TeX({ packages: AllPackages }),
    OutputJax: new SVG({ fontCache: "none" }), // no shared glyphs: each svg stands alone
  });
  return (latex: string, display = true) => adaptor.innerHTML(doc.convert(latex, { display }));
}
