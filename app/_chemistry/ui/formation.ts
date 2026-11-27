// When a precipitate forms in a container (its mass grows), its flakes are drawn falling through the liquid once (draw.tsx).
// The scene asks here, as it draws, how many times that has happened: a new count replays the fall. It is kept outside
// React (drawing it twice gives the same count); the first sight of a container (a bench opened) does not count, and while
// a precipitate keeps forming (every tick) the fall replays at most every REPLAY ms.

const REPLAY = 2400;
const seen = new Map<string, { g: number; n: number; at: number }>();

/** how many times a precipitate has started forming in `id` (0: not since it was first drawn) */
export function formationCount(id: string, g: number, now = Date.now()): number {
  const was = seen.get(id);
  if (!was) {
    seen.set(id, { g, n: 0, at: -Infinity });
    return 0;
  }
  // (a trace does not count: half a milligram more at least)
  if (g > was.g * 1.001 + 5e-4) {
    // (more formed: counted, unless it just was; then counted when the replay is due, if it is still more)
    if (now - was.at >= REPLAY) {
      was.n += 1;
      was.at = now;
      was.g = g;
    }
  } else was.g = g;
  return was.n;
}

// A pipette emptying (its volume drops at once in the store): the scene draws its liquid sinking from where it was, once.
const drained = new Map<string, { v: number; n: number; from: number }>();

/** how many times a pipette has been emptied (0: not since it was first drawn), and the volume it held before the last */
export function drainCount(id: string, v: number): { n: number; from: number } {
  const was = drained.get(id);
  if (!was) {
    drained.set(id, { v, n: 0, from: v });
    return { n: 0, from: v };
  }
  if (v < was.v - 0.005) {
    was.n += 1;
    was.from = was.v;
  }
  was.v = v;
  return { n: was.n, from: was.from };
}

// A thermometer's last shown reading (kept once the scene is drawn): moved into another liquid it is drawn anew, and its
// column rises (or falls) from there instead of jumping.
const shown = new Map<string, number>();
/** the reading a thermometer showed last (undefined: not drawn yet) */
export const lastReading = (id: string) => shown.get(id);
/** what the scene has just shown */
export const keepReadings = (readings: Iterable<[string, number]>) => {
  for (const [id, T] of readings) shown.set(id, T);
};

/** whether something that happened at `at` (ms, the wall clock) is still being played (a stopper's flight) */
export const fresh = (at: number, ms = 1500) => Date.now() - at < ms;

// A liquid's colour turning (an indicator at the end point): a ring of the new colour spreads over its surface, once.
const colours = new Map<string, { rgb: number[]; n: number; at: number }>();
const rgbOf = (col: string) => (col.match(/\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0]).slice(0, 3);
/** a colour change this large (RGB distance) counts as turning */
const TURN = 45;

/** how many times a container's liquid has turned colour (0: not since it was first drawn); a gradual change counts once
 *  it adds up to a turn; at most every 1.2 s */
export function colourTurns(id: string, color: string, now = Date.now()): number {
  const rgb = rgbOf(color);
  const was = colours.get(id);
  if (!was) {
    colours.set(id, { rgb, n: 0, at: -Infinity });
    return 0;
  }
  const d = Math.hypot(rgb[0] - was.rgb[0], rgb[1] - was.rgb[1], rgb[2] - was.rgb[2]);
  if (d > TURN && now - was.at >= 1200) {
    was.n += 1;
    was.at = now;
    was.rgb = rgb;
  }
  return was.n;
}

/** a container emptied: its next liquid is a first sight (filling it again is not a turn) */
export const forgetColour = (id: string) => void colours.delete(id);

// Each liquid's last shown temperature (kept once the scene is drawn): whether it is cooling down now.
const temps = new Map<string, number>();
/** the temperature a container's liquid showed last (undefined: not drawn yet) */
export const lastTemp = (id: string) => temps.get(id);
/** what the scene has just shown */
export const keepTemps = (list: Iterable<[string, number]>) => {
  for (const [id, T] of list) temps.set(id, T);
};
