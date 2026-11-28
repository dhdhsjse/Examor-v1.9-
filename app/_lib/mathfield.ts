import type { MathfieldElement } from "mathlive";

// A new MathLive field, set up like every field of the app: fonts served by the app, no sounds, our own math keyboard (never MathLive's),
// and the space bar types a space (MathLive ignores it otherwise). MathLive only runs in the browser, so it is loaded when first needed.
export async function newMathfield(): Promise<MathfieldElement> {
  const { MathfieldElement } = await import("mathlive");
  MathfieldElement.fontsDirectory = "/mathlive/fonts";
  MathfieldElement.soundsDirectory = null;
  const field = new MathfieldElement();
  field.mathVirtualKeyboardPolicy = "manual";
  field.mathModeSpace = "\\:";
  return field;
}
