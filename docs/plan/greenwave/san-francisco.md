# Green Wave: San Francisco

10.9 km, 48 signals: California Street from Davis Street over Nob Hill, Van Ness Avenue, Lombard Street, the Presidio, the Golden Gate Bridge to its north end.
Just after sunset; `?city=san-francisco`. How a city is made and what counts as finished: [cities.md](cities.md).

## Where things are

| What                                                                                                            | Where                                                     |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Landmarks of the map, heights of the bridge's road (`deck`)                                                     | `packages/cities/places/san-francisco.json`               |
| The way, with a point at every corner of California Street                                                      | `apps/greenwave/src/cities/san-francisco/way.ts`          |
| Wooden and plastered houses, bay windows, garages, shops, red roofs of the Presidio                             | `packages/newyork/src/fronts/san-francisco.ts`            |
| Fourteen landmarks                                                                                              | `models/`: `golden-gate`, `downtown`, `nob-hill`, `shore` |
| 1,300 pines of the Presidio, written by `node tool/pines.ts` in `apps/greenwave`; street trees: `tool/plant.ts` | `pines.json`, `trees.json`                                |
| Signals, lamps, rails, two standing cable cars, trolleybus, bridge light, fog, hour                             | `street.ts`, `index.ts`                                   |

## Traps

- The way finder prefers wide roads: without a waypoint at every corner it takes Pine Street, not California Street.
- The map has the bridge as two carriageways. `Way.axes` moves the course onto its middle; the same points, with heights, are `deck` in the place's file, and the
  model reads them, too. A change there: rebuild the map (`packages/cities/README.md`), then the course, then the wasm.
- The course is smoother than the land that is drawn. `Way.above` keeps it from lying below the land, up to 25 cm above it on California Street; the rails lie
  on the land (`Stage.ground`), or pieces of them would vanish.
- A bay window is an outline of its own that touches its house. `hangs` in a tile's source tells the neighbours to ignore it, or the wall behind has no windows.
- `inway.ts` lists 19 pieces with marks 1 and 2: portals of the towers over the road, piers below it, the fort. The models draw them, nothing is on the road.
- The fog follows the camera (`gateFog`), not the clock; `fog=` or `sky=` in the address switches that off for stills.
- Stills with `shot=at:` show the lamps and the fog of the place since `relight` in `game.ts`; before, those of where the car stood.
- A change of the map or the course: `node tool/plant.ts san-francisco && node tool/pines.ts` again, too.

## State

2026-12-27: finished for the common pull request. A whole race runs in the page with six cars, link and ghost included, with 154 MB of graphics memory at most.
Looked at in stills at tier `medium`: every kilometre, the bridge from the road, the shore and above, the cathedral, Chinatown, the pyramid, plain houses.

- `BARE` in `way.ts`: ramps and the other carriageway of the parkway that reach into the course are left out of the picture. The physics never knew them.
- Never measured: a real graphics card, a real phone, how it feels in the hands. On phones clouds are painted, so the fog in the Gate is thinner there.
- Could be better: no Bay Bridge and no crooked part of Lombard Street (both off the course); the hall beside the Palace of Fine Arts looks like a block of flats;
  the course climbs 18 m within 100 m at 6,850 m, where the real road runs in a tunnel; signs show no street names.
