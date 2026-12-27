# London

A dusk in late November, 16:45, wet streets. The course is in [cities.md](cities.md), the way in `cities/london/way.ts`; along it the street names were checked
against the map: the Mall, Whitehall, Parliament Street, Bridge Street, Westminster Bridge, York Road, Stamford Street, Southwark Street, Duke Street Hill,
Tooley Street, Tower Bridge, Tower Hill, Great Tower Street, Eastcheap, Cannon Street, Queen Victoria Street, Victoria Embankment.

## Where what is

| What                                                                 | Where                                                                               |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Houses: which kind, stone, roof, door, chimneys                      | `packages/newyork/src/fronts/london.ts`, by place, size and height, tests beside it |
| Fronts 82 (narrow terraces) and 83 (large ones on the great streets) | `apps/greenwave/src/cities/london/fronts.ts`, WGSL around `town_front`              |
| 13 landmarks                                                         | `cities/london/models/`; walls, pinnacles, columns they share: `kit.ts`             |
| Signals, lamps, cab, van, bus                                        | `signals.ts`, `lamps.ts`, `vehicles.ts` there                                       |
| Telephone boxes, pillar boxes, bollards                              | `furniture.ts`, behind the walls of the course after junctions                      |
| Heights of both bridges, buildings with a model of their own         | `packages/cities/places/london.json`                                                |

The mark in the JSON is the `marks` of the model. The deck heights stand twice, there and in the bridge's model (`HEIGHTS`, `crown`): change both, then make
the map and the course anew (`packages/cities/README.md`).

## Choices

- The middle arch of Admiralty Arch is 12.8 m wide instead of some 6: the race goes through it. The way is moved onto its middle and onto the middle of
  both bridges by `axes`.
- Westminster Bridge and Tower Bridge lie a little lower than in the world: the map's land is flat up to the water, so the real height would be a ramp of 20 %.
- `flat` in the JSON: the footways at Tower Hill that the map has on level 1 lifted the main road by 6 m.
- The Cenotaph and the memorials in the middle of Whitehall are left out: they would stand in the course.
- Under 24 m and 330 m² a house becomes a terrace: stock brick, red brick or stucco; larger ones Portland stone or red brick with bands; offices more often in the
  City and Southwark. A colour or stone that the map knows wins. Churches and castles keep the map's parts.
- The bus has two decks and is higher than the sim's (`VEHICLES_HALF`), which only looks at its outline on the ground.

