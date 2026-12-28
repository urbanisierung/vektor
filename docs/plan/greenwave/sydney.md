# Green Wave: Sydney

What is where, how to change it, what to look out for. The plan of the second five cities: [cities-2.md](cities-2.md).

| Piece                              | Where                                                                                                                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Houses: which front, roof, awning  | `packages/newyork/src/fronts/sydney.ts`: zones for the Rocks, the wharves, the centre and the suburbs                                                                     |
| Landmarks                          | `apps/greenwave/src/cities/sydney/models/`: Harbour Bridge, Anzac Bridge, Opera House, Town Hall and its neighbours, two churches, Lands Department, barracks, two towers |
| Floodlights                        | `floodlights.ts`: real lights, in each model's own metres; the 30 nearest of them shine                                                                                   |
| Signals, lamps, cab, van, ferries  | `street.ts`                                                                                                                                                               |
| Fig trees                          | `trees.json`, written by `node tool/plant.ts sydney`                                                                                                                      |
| Course                             | `way.ts`, then `pnpm course sydney`                                                                                                                                       |
| What the map leaves out for models | `landmarks` in `packages/cities/places/sydney.json`, then the map anew                                                                                                    |

## How to see it

```bash
cd apps/greenwave && npx vp build
node ../../packages/shell/shot.mjs out.png "city=sydney&hud=0&settle=2&tier=medium&reach=1500&shot=at:10,at:5365:2:32,at:9180" 960x540
npx vp test run src/cities/sydney   # budgets, and that no model stands in the course
```

Metres worth a look: 10 Anzac Bridge, 2050 Town Hall, 2790 St Mary's, 3300 Macquarie Street, 4900 the Rocks, 5365 Opera House across the cove, 5500 below the
Harbour Bridge, 8900 to 9640 through its arch.

## Traps

- The bridge's deck in `places/sydney.json`, the axis in `way.ts` and the model share one middle line, that of the pylons. The map's own road lies 7 m beside it,
  and there the trusses would stand in the lanes.
- The arch's lower chord comes close to Hickson Road at metre 5,500. The model has its hinge higher than the real one, or it would hang in the road.
- `tool/plant.ts` plants thirteen trees at Dawes Point that hide the Opera House. They were taken out of `trees.json` by hand; a test says so if they are back.
- A wall that only glows looks flat. The sandstone (`floodSandstone…` in Hudson's `stuffs.ts`) glows little, and `floodlights.ts` does the rest.
- Lights along the bridge shine from one edge of the road at the truss on the other: from close by they burn a white spot into the steel.
- The map's motorways have a line for each carriageway and ramp, 15 m wide. On the ramps to both bridges 61 pieces stood in the lanes with their walls.
  `make-bare.ts` finds them by number and writes `bare.json`: run it after every new map or course.
- A house whose neighbour is lower counts as standing wall to wall, and then has no windows all the way up. Most towers here stand on or beside
  something low and were blank. `dress` sets `hangs` for the low ones, so they no longer count as neighbours.
- The windows of the shops say nothing: no brands, no names.
- No cross traffic near Martin Place (from 2,950 to 3,815 no junction has `through`).

## State

Built 2026-12-27: all of the table above. The slowest computer needs 274 s of the 290 s allowed. Raced whole in the page: 244 s, 34 greens.
Graphics memory on the emulated phone: 145.4 MB in the dry run of a still, during a whole race 149 MB and at most 159.1 MB (limit 160).
Never measured: a real graphics card, a real phone, how the course feels in the hands.
