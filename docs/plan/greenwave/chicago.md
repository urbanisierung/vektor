# Green Wave: Chicago

10.0 km by night: from the lake south along Michigan Avenue, over the river, along the upper storey of Wacker Drive, under the elevated railway
through Lake Street and Wabash Avenue, past the park, back north along the lake and out over the river's mouth with the wheel on the pier ahead.

| What                                            | Where                                                                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Landmarks the map leaves out, one model each    | `landmarks` in `packages/cities/places/chicago.json`; models in `apps/greenwave/src/cities/chicago/models/{north,river,loop}.ts`     |
| The elevated railway                            | its lines, height and stations `street/rail.ts`, steel and platforms `models/elevated.ts`, trains `street/trains.ts`                 |
| The ten bridges                                 | `models/bridges.ts`: the one the course takes follows the course's height, the others come from one function                         |
| Houses: which kind, which colour, their roofs   | `packages/newyork/src/fronts/chicago.ts`                                                                                             |
| Fronts 80 to 84                                 | `apps/greenwave/src/cities/chicago/fronts.wgsl`: terracotta with Chicago's windows, black steel, limestone piers, brick lofts, flats |
| Roads of the map that are hidden or pressed low | `clear` in `fronts/chicago.ts`, by the course's raised stretches in `fronts/chicago-decks.ts`                                        |
| Signals, lamps, crossing vehicles               | `street/`                                                                                                                            |
| Trees along the course                          | `trees.json`                                                                                                                         |

After a change to the course, in `apps/greenwave`: `node tool/course.ts chicago`, `node src/cities/chicago/street/make-decks.ts`, `node tool/plant.ts chicago`,
build `greenwave-wasm`, then `npx vp test run src/cities/chicago`.

## Choices

- `narrow` in `way.ts` keeps the course at 14.2 m under the railway, so that its posts stand beside it as they do there. The rails lie 7.4 m over the road, more than the real
  ones: brackets and girders have to stay 4.5 m above it.
- Posts look for a free place along and outwards, away from junctions, so that nothing stands in the crossing traffic.
- Signals are low (3.95 m) in the whole city, or one would not see them under the girders.
- No names: towers are called after their shapes, shops have lit boards without words.

## Traps

- The test "leaves the course free" looks at models only. Raised roads of the map are looked at by `clear`: on Wacker Drive and Lake Shore Drive the two storeys lie so close to each other that
  slabs of the map stood in the lanes.
- On the slope of the avenue's bridge the slab must follow the course every 4 m; ten points in all left it standing over the road.
- Tracks of the map over the two streets are hidden by boxes (`TRACKS`): a line moved there needs its box moved.
