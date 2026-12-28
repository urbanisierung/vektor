# Green Wave: Hong Kong

10.2 km by night on wet streets, on the left: past the bank towers of Admiralty, Hennessy Road through Wan Chai and Causeway Bay under the neon signs, round by Victoria Park, the
corridor on piers over the water with the far shore beside it, back along Gloucester Road and Harcourt Road, to the line before the big wheel in Central.

| What                                                      | Where                                                                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Heights of the land                                       | `ground` in `packages/cities/places/hong-kong.json`: 321 points; reclaimed land lies at 4.5 m, craters in the data filled |
| Twelve landmarks, ferries                                 | `landmarks` there, models in `apps/greenwave/src/cities/hong-kong/models/`                                                |
| Houses: which kind, heights, colours, roofs               | `packages/newyork/src/fronts/hong-kong.ts`                                                                                |
| Fronts 84 (old flats over shops) and 85 (tall flats)      | `fronts.wgsl`                                                                                                             |
| Raised roads of the map that would stand in the course    | `street/make-raised.ts` writes `hong-kong-raised.ts` (96 roads) and `bare.json` (points without a roadway of the map)     |
| Houses and screens in or beside the course that stay away | `passages` in `way.ts`                                                                                                    |
| Neon signs, their writing in strokes of our own           | `street/signs.ts`, `shapes.ts` (18 signs), `script.ts`; where: `make-signs.ts` (767)                                      |
| Trams with rails and wires, piers under the decks         | `street/trams.ts`, `make-trams.ts`; `street/piers.ts`                                                                     |
| Cab, van, bus that cross, signals, lamps                  | `street/`                                                                                                                 |

All paths without a folder are in `apps/greenwave/src/cities/hong-kong/`.
After a new map: `python mark.py 1 2 3 4 5 6 7 8 9 10 11 12` and `node tall.ts` in `packages/newyork/tool` (with `CITY=hong-kong`), because parts of landmarks are found by position. After
a new map or course, in `apps/greenwave`: `street/make-raised.ts`, then `make-trams.ts`, then `make-signs.ts`; then the tests in `street/street.test.ts` and `fronts/hong-kong.test.ts`.

## Choices

- Half of the houses have no height in the map: along the avenues `dress` gives them 38 to 118 m, a little less behind.
- Words on signs are trades and common words, no names. Cabs, trams and buses carry no marks.
- The rails lie in the asphalt; beds of their own looked like black strips on a wet road.

## Traps

- Upper parts of houses without a lower part in the map hang in the air: `stand` puts them on the ground.
- A tower with a lower house at its foot gets no windows on that wall: `hangs` marks the lower ones.
- Noise screens beside the corridor are houses in the map, 8 to 17 m high: they are in `passages`.

## State

2026-12-27: whole. Driven from start to finish in the page with the computers, the ghost and the link; stills of every kilometre looked at. Graphics memory on the emulated phone
139 MB, at most 143 in a whole race. No trees yet along Victoria Park (`tool/plant.ts hong-kong`), no red lamps on roofs.
Never measured: a real graphics card, a real phone, how it feels in the hands. Tested as New York is: `CITY=hong-kong node scripts/play.mjs out/` in `apps/greenwave`.
