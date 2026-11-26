import { addedOf, combine, emptyContent, inventory, take, volumeOf, type Content } from "./contents";
import { settle } from "./reactions";
import { SOLIDS } from "./solids";
import { withHeat } from "./thermo";

// Realistic mixing (a bench's choice; the other is instant mixing). What is poured in does not spread through the liquid at
// once: it stays a plume near where it landed, with a little of the liquid round it drawn in (so a drop of sodium
// hydroxide turns pink where it falls in an acid with phenolphthalein, near the end of a titration), and the plume blends
// into the rest by itself (slowly), quickly on a stirrer, at once when swirled. Reactions go on inside each zone. A
// soluble solid dissolves bit by bit (faster when stirred). Mixing runs in real time: it goes on while the clock is paused.
//
// A content keeps its total as before (volumes, amounts, masses, the progress tables all read it) and, while it is not
// mixed, `plume`: the part of that total that is the plume. The rest is the bulk.

/** how long a plume takes to blend (time constant, s), left alone; on a stirrer that is on it blends at once (a swirl that
 *  never stops) */
export const MIX_TAU = { still: 45 };
/** the liquid round a pour that the plume draws in, × the volume poured */
export const ENTRAIN = 3;
/** a soluble solid dissolves at k·m^(2/3) g/s (m in g), × STIR when stirred */
const DISSOLVE_K = 0.05;
const STIR = 6;

const sub = (a: Record<string, number>, b: Record<string, number> = {}) => {
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(a)) {
    const d = v - (b[id] ?? 0);
    if (d > 1e-15) out[id] = d;
  }
  return out;
};

/** the bulk: the total less the plume */
export function bulkOf(c: Content): Content {
  if (!c.plume) return c;
  const out: Content = { ...c, liquids: sub(c.liquids, c.plume.liquids), solutes: sub(c.solutes, c.plume.solutes) };
  delete out.plume;
  return out;
}

/** a total made of a bulk and a plume (the plume kept while it is more than a trace) */
export function withPlume(bulk: Content, plume: Content | undefined, extra: Partial<Content> = {}): Content {
  // (a plume down to a trace, 0.2 % of the liquid, is mixed in)
  if (!plume || volumeOf(plume) < Math.max(0.005, 0.002 * (volumeOf(bulk) + volumeOf(plume))) || volumeOf(bulk) < 0.005) {
    const all = plume ? settle(combine(bulk, plume)) : bulk;
    const out: Content = { ...all, ...extra };
    delete out.plume;
    return out;
  }
  const total = combine(bulk, plume);
  const reactions = [...new Set([...(bulk.reactions ?? []), ...(plume.reactions ?? [])])];
  const out: Content = { ...total, ...extra, plume: { liquids: plume.liquids, solutes: plume.solutes, T: plume.T } };
  if (reactions.length) out.reactions = reactions;
  if (bulk.solids) out.solids = bulk.solids;
  else delete out.solids;
  return out;
}

/** `part` poured into `c` (realistic mixing): it joins the plume with some liquid drawn in round it; its solids sink */
export function pourIntoPlume(c: Content | undefined, part: Content): Content {
  const added = c ? { ...addedOf(c) } : {};
  for (const [id, mol] of Object.entries(inventory(part))) added[id] = (added[id] ?? 0) + mol;
  const solids = part.solids;
  const liquid: Content = { ...part };
  delete liquid.solids;
  const bulk0 = c ? bulkOf(c) : emptyContent();
  const sinking = solids ? combine(bulk0, { ...emptyContent(), solids }) : bulk0;
  // into an empty container: nothing to mix with
  if (volumeOf(bulk0) < 0.005) {
    const all = settle(combine(combine(sinking, c?.plume ? { ...c.plume } : undefined), liquid), [c, part]);
    return { ...all, added };
  }
  if (volumeOf(liquid) <= 0)
    return { ...withPlume(sinking, c?.plume ? { ...c.plume } : undefined), added, ...(c?.reactions ? { reactions: c.reactions } : {}) };
  const drawn = take(sinking, Math.min(volumeOf(sinking) * 0.5, ENTRAIN * volumeOf(liquid)));
  const plume = settle(combine(combine(c?.plume ? { ...c.plume } : undefined, drawn.part), liquid), [drawn.part, liquid]);
  const out = withPlume(drawn.rest, plume, { added });
  const reactions = [...new Set([...(c?.reactions ?? []), ...(plume.reactions ?? [])])];
  if (reactions.length) out.reactions = reactions;
  return out;
}

/** `dt` seconds of mixing: a share of the plume blends in, a little of each soluble solid dissolves (into the bulk) */
export function mixStep(c: Content, dt: number, stirred: boolean): Content {
  let bulk = bulkOf(c);
  let plume = c.plume ? { ...c.plume } : undefined;
  let changed = false;
  if (plume) {
    const k = stirred ? 1 : 1 - Math.exp(-dt / MIX_TAU.still);
    const moved = take(plume, volumeOf(plume) * k);
    plume = moved.rest;
    bulk = settle(combine(bulk, moved.part));
    changed = true;
  }
  if (bulk.solids && (bulk.liquids.H2O ?? 0) > 0) {
    const solids = { ...bulk.solids };
    const ions: Content = emptyContent();
    for (const [id, g] of Object.entries(solids)) {
      const s = SOLIDS[id];
      if (!s?.dissolves || g <= 0) continue;
      const dg = Math.min(g, DISSOLVE_K * Math.pow(g, 2 / 3) * (stirred ? STIR : 1) * dt + 1e-6);
      solids[id] = g - dg;
      if (solids[id] <= 1e-6) delete solids[id];
      for (const [sp, n] of s.dissolves) ions.solutes[sp] = (ions.solutes[sp] ?? 0) + (dg / s.M) * n;
      changed = true;
    }
    if (changed) {
      const pre = bulk;
      bulk = { ...bulk, solids };
      if (!Object.keys(solids).length) delete bulk.solids;
      // (what dissolved warms or cools the water; then what reacts)
      if (Object.keys(ions.solutes).length) bulk = settle(withHeat(pre, { ...bulk, solutes: combine(bulk, ions).solutes }));
    }
  }
  if (!changed) return c;
  // (a plume down to a trace is merged in by withPlume)
  return withPlume(bulk, plume, { added: c.added, half: c.half });
}

/** whether a content is still mixing (a plume, or a soluble solid in water) */
export const isMixing = (c: Content | undefined) =>
  !!c && (!!c.plume || (!!c.solids && (c.liquids.H2O ?? 0) > 0 && Object.keys(c.solids).some((id) => !!SOLIDS[id]?.dissolves)));

/** the plume blended in at once (what a running stirrer does to each pour) */
export const blend = (c: Content): Content =>
  c.plume ? withPlume(settle(combine(bulkOf(c), { ...c.plume })), undefined, { added: c.added, half: c.half }) : c;

/** swirled: the plume blends in at once, and the solids dissolve as after a few seconds of stirring */
export function swirl(c: Content): Content {
  return mixStep(blend(c), 3, true);
}

/** all of it mixed, at once (switching to instant mixing; pouring out of a container that is not mixed) */
export function mixAll(c: Content): Content {
  if (!isMixing(c)) return c;
  let out = c.plume ? withPlume(settle(combine(bulkOf(c), { ...c.plume })), undefined, { added: c.added, half: c.half }) : c;
  for (let k = 0; k < 200 && isMixing(out); k++) out = mixStep(out, 30, true);
  return out;
}

/** settled zone by zone (the instant reactions inside each, not between them) */
export function settleZones(c: Content): Content {
  if (!c.plume) return settle(c);
  return withPlume(settle(bulkOf(c)), settle({ ...c.plume, liquids: { ...c.plume.liquids }, solutes: { ...c.plume.solutes } }), {
    added: c.added,
    half: c.half,
  });
}
