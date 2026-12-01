// The background thread that draws equations (see math.ts): LaTeX in, the SVG's text out. MathJax works without a page (its
// "lite" adaptor), so it runs here and the page's thread stays free while the exam's equations are drawn.
import { makeConverter } from "./mathjaxConvert";

export interface MathRequest {
  id: number;
  latex: string;
  display: boolean;
}
export type MathReply = { id: number; svg: string } | { id: number; error: string };

// the worker's own global (the app's types describe a page's)
const scope = self as unknown as { onmessage: ((e: MessageEvent<MathRequest>) => void) | null; postMessage: (reply: MathReply) => void };

const converter = makeConverter();
scope.onmessage = async (e: MessageEvent<MathRequest>) => {
  const { id, latex, display } = e.data;
  let reply: MathReply;
  try {
    reply = { id, svg: (await converter)(latex, display) };
  } catch (err) {
    reply = { id, error: err instanceof Error ? err.message : String(err) };
  }
  scope.postMessage(reply);
};
