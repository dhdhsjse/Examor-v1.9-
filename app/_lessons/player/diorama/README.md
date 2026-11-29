# Diorama parts

The 3D pieces diorama scenes are built from. One folder per kind of thing, one file per style, so a new style is a new file next to
the others and a city picks what it needs. Every part is 1 × 1 × 1 (or about 1 high), standing on the ground, coloured with the
baked light of `core/shade.ts`; a city scales and places it (`core/place.ts`). Parts that repeat in thousands have a far version.

**Speed first:** every change here, and every new part or city, follows [`PERFORMANCE.md`](PERFORMANCE.md) (the budget and the
rules) and passes `npm run check:diorama` before it is done.

| File | Item | Style (what it looks like, where and when it fits) | Far version |
|---|---|---|---|
| `core/shade.ts` | the baked light every part shares (`shade`, `plain`) | — | |
| `core/place.ts` | `place`, `Builder` (unique buildings merged), `Many` (thousands of copies: a far version or none far away, shadows only near) | — | |
| `post.ts` | the finish over the picture: the clouds at half size, occlusion, tilt-shift blur, bloom, edge smoothing, grade; the cloud shadows on lit materials | — | |
| `core/lines.ts` | `smooth` a line, `distTo` it, a `ribbon` strip along it | — | |
| `core/distance.ts` | `distanceGrid`: the distance to lines (rivers, canals) everywhere, fast (never `distTo` in a loop over a grid) | — | |
| `parts/basic.ts` | box, dome, round tower, vault | plain shapes, any style; the colour given decides the look | `domeFar` |
| `parts/houses/mudbrick.ts` | courtyard house (`courtHouse`) | mud brick, flat roof, four wings round an open court; Middle East, from antiquity to the 19th c. | a box |
| `parts/walls/ring.ts` | ring wall (`ringWall`) | a round city wall, flat topped, mud brick; Round City of Baghdad, Hatra | |
| `parts/trees/date-palm.ts` | date palm (`palm`) | tall, slightly curved trunk, drooping fronds; Iraq, Egypt, Arabia, North Africa | `palmFar` |
| `parts/trees/round.ts` | round tree (`roundTree`) | a short trunk under a round green crown; gardens and orchards anywhere | `treeFar` |
| `parts/boats/river-boat.ts` | river boat (`boat`) | a small wooden hull with a lateen (triangular) sail; Tigris, Euphrates, Nile | |
| `parts/water/river.ts` | water (`waterMaterial`) | calm green-blue river water with ripples and glints; rivers, canals, moats | |
| `cities/baghdad-762.ts` | the Round City (model `"baghdad-762"`) | Abbasid Baghdad as built in 762–766 | |

**A new style:** a new file in its kind's folder (`houses/stone.ts`, `trees/cypress.ts`…), same size and colour rules, with a far
version if it will be drawn by the thousand; a comment at its top describing its look in detail (era, region, size); a line in
this table with its style. Never rework an existing style that lessons use: add a new file instead.
**A new city:** a file in `cities/`, its name added to `DIORAMAS` (core/types.ts) and to `prepare` in `engine.ts`. Its build must
take under 1 s ([`PERFORMANCE.md`](PERFORMANCE.md), rules 3, 4 and 7); time it with `npm run check:diorama`.

## Retouching a part for one lesson

Where things live:
- `parts/` is **shared**: every lesson can use it, so it only holds parts that are reused. Never edit a shared part to suit one lesson.
- `local/<lesson>/` is **that lesson's own retouches** (`local/baghdad-762/tree-apples.ts`). Only that lesson uses them. They are not in the table above.

The rule:
1. **Small change** (colour, size): pass it to the shared part from the city; no new file.
2. **Retouch** (more branches, holes, apples): make a file in `local/<lesson>/` that **builds on the shared part** (calls it, then adds to it). Never paste a copy of the part, so fixes to the shared part still reach it.
3. **Second use:** when another lesson wants the same retouch, move it to `parts/<kind>/`, add its row to the table (say in the style column which lesson it was first made for), and point both lessons at it.
4. **New kind of thing** (a different building style): a new file in `parts/`, as under "A new style" above.

To reuse an item from a lesson, say "use the tree from the Baghdad lesson": it is found by `local/<lesson>/<name>`.
