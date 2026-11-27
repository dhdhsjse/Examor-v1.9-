import { flameOf, specOf, surfaceOf } from "../catalog/glass";
import { layout, type Item } from "./bench";
import { ROOM_T } from "./contents";
import { ROOM, type Surroundings } from "./kinetics";

// What warms, cools or stirs a container: the device it stands on. A hot plate (on) heats it towards its set temperature, a
// water bath holds it at the bath's temperature, an ice bath at 0 °C (that is how a sample is quenched); otherwise it drifts
// back to the room's 25 °C, slowly.

/** a hot plate's and a water bath's temperature when nothing was set */
export const DEFAULT_T = { hotPlate: 60, bath: 40, mantle: 80 } as const;

export function surroundingsOf(items: readonly Item[], id: string): Surroundings {
  const env = placeOf(items, id);
  return isStirred(items, id) ? { ...env, stirred: true } : env;
}

/** a burner that is lit under it: in its flame (a test tube held over it: very hot, fast) or under the tripod it stands on
 *  (heated through the gauze, as on a strong hot plate) */
function flameUnder(items: readonly Item[], it: Item): Surroundings | null {
  const burners = items.filter((i) => specOf(i.kind).family === "burner" && i.device?.on);
  if (!burners.length) return null;
  const poses = layout(items);
  const p = poses.get(it.id);
  if (!p || p.lying) return null;
  for (const bu of burners) {
    const bp = poses.get(bu.id)!;
    const flame = flameOf(bu.device?.air);
    const top = bp.b + specOf(bu.kind).h;
    // standing on a tripod over it: the gauze takes the flame
    if (it.rel.t === "on") {
      const under = items.find((i) => i.id === (it.rel as { target: string }).target);
      if (under && specOf(under.kind).family === "tripod") {
        const tp = poses.get(under.id)!;
        const gauze = tp.b + (surfaceOf(under.kind, tp.dir)?.h ?? 0);
        if (Math.abs(tp.x - bp.x) < 45 && gauze - top < flame.h + 20) return { T: flame.T * 0.55, tau: 150 };
        continue;
      }
    }
    // its bottom in the flame
    if (Math.abs(p.x - bp.x) < 16 && p.b >= top - 5 && p.b <= top + flame.h) return { T: flame.T, tau: 25 };
  }
  return null;
}

function placeOf(items: readonly Item[], id: string): Surroundings {
  const it = items.find((i) => i.id === id);
  if (!it) return ROOM;
  const fl = flameUnder(items, it);
  if (fl) return fl;
  if (it.rel.t !== "on") return ROOM;
  const target = it.rel.target;
  const under = items.find((i) => i.id === target);
  if (!under) return ROOM;
  const fam = specOf(under.kind).family;
  if (fam === "hotPlate") return under.device?.on ? { T: under.device.T ?? DEFAULT_T.hotPlate, tau: 180 } : ROOM;
  if (fam === "mantle") return under.device?.on ? { T: under.device.T ?? DEFAULT_T.mantle, tau: 150 } : ROOM;
  if (fam === "bath") {
    if (under.kind === "ice-bath") return { T: 0.5, tau: 60 };
    return { T: under.device?.on ? (under.device.T ?? DEFAULT_T.bath) : ROOM_T, tau: 60 };
  }
  return ROOM;
}

/** whether it stands on a stirrer that is on */
export function isStirred(items: readonly Item[], id: string): boolean {
  const it = items.find((i) => i.id === id);
  if (!it || it.rel.t !== "on") return false;
  const target = it.rel.target;
  const under = items.find((i) => i.id === target);
  return !!under && specOf(under.kind).family === "stirrer" && !!under.device?.on;
}
