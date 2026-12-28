# Green Wave: Rome

What is where, how to change it, what to look out for. The plan of the second five cities: [cities-2.md](cities-2.md), rules for all: [cities.md](cities.md).
An evening after sunset: what is old stands under warm floodlights, houses in ochre, sienna and faded rose, roofs of clay tiles, umbrella pines, cobbles of basalt.

| Piece                                                | Where                                                                                                                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Houses: which front, roof, height, shops             | `packages/newyork/src/fronts/rome.ts`: `PALACES` under floodlights, `RUINS` as polygons, `MODERN` (the thirties), `CHURCHES` (heights under the domes)      |
| The fronts themselves                                | `apps/greenwave/src/cities/rome/fronts.wgsl`: palazzo, plastered with shutters, travertine, palace, ruin, church                                            |
| Colosseum, arches, forums, Palatine, Marcellus       | `models/centre.ts` lists them: `colosseum.ts`, `arches.ts`, `forum.ts`, `marcellus.ts`, `temples.ts`, `vittoriano.ts`                                       |
| St Peter's, its square, Castel, passetto, bridges    | `models/tiber.ts` lists them: `basilica.ts`, `square.ts`, `castel.ts`, `passetto.ts`, `bridges.ts` (with the walls along the river)                         |
| Domes of ten churches                                | `models/domes.ts`, on the map's own church walls; heights must match `CHURCHES`                                                                             |
| Setts, obelisks with lanterns, lamps, signals, buses | `street.ts`, the picture of the setts in `setts.wgsl`                                                                                                       |
| Plane trees by the Tiber, umbrella pines further on  | `planes.json`, `pines.json`, written by `node src/cities/rome/make-trees.ts` in `apps/greenwave`: the map's, and rows of pines at the forums and the Circus |
| What the map leaves out for models                   | `landmarks` in `packages/cities/places/rome.json`, then `CITY=rome python mark.py <id>` and `node tall.ts` in `packages/newyork/tool`                       |

## How to see it

- In half a second, without WebGPU: `/mnt/project-files/greenwave/tools/peek/` (`peek.sh rome out.png s:2000`): models in their night colours, houses as grey boxes, from any metre of the
  course or any point. Good for shapes and places, not for light. Copy its two `.tmp.` files to `apps/greenwave` first; never commit them.
- Really drawn, about 50 seconds a view: `npx vp build`, then `node ../../packages/shell/shot.mjs out.png "city=rome&hud=0&settle=2&tier=medium&reach=1200&shot=at:2000" 960x540`.

## Choices and traps

- The dome of the basilica is 1.12 times its size and stands higher, because the map's ground puts the front 13 m over the square: `GROWN` and `LIFT` in `basilica.ts`.
- A floodlit stuff glows flat: depth comes only from brighter and darker stuffs side by side. Pure white (`floodWhite`) burns out; the white monument is `floodMarble` over `floodMarbleDim`.
- The map gives some great houses the kind of a shed: they are houses here from 400 m² on.
- Positions of the free columns in the forums and of the Palatine's arches are picked by eye from free ground on the plan.
- `createBridges` of Paris lays the road over both bridges.
- No figures or signs of the church beyond the buildings, nobody on foot, no real names on shops.

- `make-bare.ts` finds raised roads of the map in the lanes (the ramps of Ponte Umberto stood there) and writes `bare.json`: run it after every new map or course.
- Rome is small: with a `far` of 1,000 m and more nearly every model is held in its fine shape at once. The short ones here keep the race under the limit of memory.
- A still with `shot=at:` from exactly above a row of the setts (4300) shows a flat patch at the bottom; one metre on (4301) it is gone.

## State

Built 2026-12-27: all of the table above. Raced whole in the page: 255 s, 43 greens, link and ghost included.
Graphics memory on the emulated phone: at most 147 MB in dry runs of stills, during a whole race 147.7 MB and at most 159.7 MB (limit 160): nothing more fits in.
Every kilometre was looked at; pictures in `/mnt/project-files/greenwave/rome/`. Never measured: a real graphics card, a real phone, how the course feels in the hands.
Could be better: the walls of the Palatine are plain up close, the fountains stand still, parked cars and scooters are missing.
