# Diorama parts

The 3D pieces diorama scenes are built from. One folder per kind of thing, one file per style, so a new style is a new file next to
the others and a city picks what it needs. Every part is 1 × 1 × 1 (or about 1 high), standing on the ground, coloured with the
baked light of `core/shade.ts`; a city scales and places it (`core/place.ts`). Parts that repeat in thousands have a far version.

| Folder / file | What | Far version |
|---|---|---|
| `core/shade.ts` | the baked light every part shares (`shade`, `plain`) | |
| `core/place.ts` | `place` (a placement), `Builder` (unique buildings merged into one mesh), `Many` (copies by squares of ground, near/far) | |
| `core/lines.ts` | `smooth` a line, `distTo` it, a `ribbon` strip along it | |
| `parts/basic.ts` | box (`unitBox`), dome (`unitDome`), round tower (`unitTower`), vault (`unitVault`) | `domeFar` |
| `parts/houses/mudbrick.ts` | courtyard house, mud brick, flat roof (`courtHouse`) | a box |
| `parts/walls/ring.ts` | a round city wall between two angles (`ringWall`) | |
| `parts/trees/date-palm.ts` | date palm (`palm`) | `palmFar` |
| `parts/trees/round.ts` | round-crowned tree (`roundTree`) | `treeFar` |
| `parts/boats/river-boat.ts` | river boat with a lateen sail (`boat`) | |
| `parts/water/river.ts` | the water look for rivers, canals, moats (`waterMaterial`) | |
| `cities/baghdad-762.ts` | the Round City of Baghdad (model `"baghdad-762"`) | |

**A new style:** a new file in its kind's folder (`houses/stone.ts`, `trees/cypress.ts`…), same size and colour rules, with a far
version if it will be drawn by the thousand; add it to this table.
**A new city:** a file in `cities/`, its name added to `DIORAMAS` (core/types.ts) and to `prepare` in `engine.ts`.
