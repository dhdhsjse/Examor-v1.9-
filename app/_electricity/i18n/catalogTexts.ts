// Electricity Lab: every text of the catalogue that is shown (part names, settings, options, materials, appliances, ready
// benches, symbols). The translation tables cover all of them; a test checks that none is missing.

import { BODY, APPLIANCES, TOUCH } from "../catalog/house";
import { OBJECTS } from "../catalog/magnets";
import { CATEGORIES, MATERIALS, PARTS } from "../catalog/parts";
import { READY } from "../catalog/ready";
import { SYMBOLS } from "../schematic/symbolDefs";

/** texts made only of numbers, units and signs need no translation */
const UNITS = /^(?:[-−+~±\d.,·/ ]|k?Ω|[mµ]?[AVF]|mF|µF|Hz|ms|µs|s|°|kWh|H|g|W|cm|V~|A~|mA~|⎓|V⎓|A⎓|OFF|E|−R)+$/u;
export const needsTranslation = (s: string) => /\p{L}{2,}/u.test(s) && !UNITS.test(s);

export function catalogTexts(): string[] {
  const out = new Set<string>();
  const add = (s: string | undefined) => s && needsTranslation(s) && out.add(s);
  for (const d of Object.values(PARTS)) {
    add(d.name);
    for (const p of d.props) {
      add(p.label);
      p.options.forEach((o) => add(o.label));
    }
  }
  CATEGORIES.forEach((c) => add(c.label));
  READY.forEach((r) => add(r.title));
  Object.values(SYMBOLS).forEach((s) => add(s.label));
  for (const t of [MATERIALS, OBJECTS, APPLIANCES, BODY, TOUCH]) Object.values(t).forEach((x) => add(x.label));
  // texts printed on the parts in 3D
  ["Earth", "Lights", "Sockets", "kWh"].forEach(add);
  return [...out].sort();
}
