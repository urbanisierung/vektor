# Green Wave: San Francisco

10.9 km, 48 signals: California Street from Davis Street over Nob Hill, Van Ness Avenue, Lombard Street, the Presidio, the Golden Gate Bridge to its north end.
Just after sunset; `?city=san-francisco`. How a city is made and what counts as finished: [cities.md](cities.md).

## Where things are

| What                                                                                 | Where                                                                      |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Landmarks of the map, heights of the bridge's road (`deck`)                          | `packages/cities/places/san-francisco.json`                                |
| The way, with a point at every corner of California Street                           | `apps/greenwave/src/cities/san-francisco/way.ts`                           |
| Wooden and plastered houses, bay windows, garages, shops, red roofs of the Presidio  | `packages/newyork/src/fronts/san-francisco.ts`                             |
| Fourteen landmarks                                                                   | `models/`: `golden-gate`, `downtown`, `nob-hill`, `shore`                  |
| Signals, lamps, rails, two standing cable cars, trolleybus, bridge light, fog, hour  | `street.ts`, `index.ts`                                                    |

## Traps

- The way finder prefers wide roads: without a waypoint at every corner it takes Pine Street, not California Street.
- The map has the bridge as two carriageways. `Way.axes` moves the course onto its middle; the same points, with heights, are `deck` in the place's file, and the
  model reads them, too. A change there: rebuild the map (`packages/cities/README.md`), then the course, then the wasm.
- `Way.above` keeps the course from lying below the land: the rails are laid on the course, not on the land, and would vanish. They float by up to 25 cm on
  California Street, which nobody sees from a car.
- A bay window is an outline of its own that touches its house. `hangs` in a tile's source tells the neighbours to ignore it, or the wall behind has no windows.
- `inway.ts` lists 19 pieces with marks 1 and 2: portals of the towers over the road, piers below it, the fort. The models draw them, nothing is on the road.
- The fog follows the camera (`gateFog`), not the clock; `fog=` or `sky=` in the address switches that off for stills.

