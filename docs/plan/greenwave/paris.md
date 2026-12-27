# Green Wave: Paris

What is where, how to change it, what to look out for. The plan of all cities: [cities.md](cities.md).

| Piece                              | Where                                                                                                                                   |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Houses: which front, roof, shops   | `packages/newyork/src/fronts/paris.ts`; `PALACES` lists what stands under floodlights                                                   |
| The fronts themselves              | `apps/greenwave/src/cities/paris/fronts.wgsl`: kinds 80 to 89, an odd one under a pitched roof                                          |
| Landmarks                          | `models/`: Eiffel Tower, Arc de Triomphe, Concorde, pyramid of the Louvre, Grand Palais, Invalides, Notre-Dame, belfry of the city hall |
| Bridges of the Seine               | `models/bridges.ts`: `SPANS` has twelve of stone and iron; Alexandre III and Bir-Hakeim with its metro are their own                    |
| Signals, lamps, road over bridges  | `street.ts`                                                                                                                             |
| Taxi, van, bus                     | `traffic.ts`                                                                                                                            |
| Plane trees                        | `trees.json`, written by `node tool/plant.ts paris` out of the map; drawn by `src/street/trees.ts` for any city                         |
| What the map leaves out for models | `landmarks` in `packages/cities/places/paris.json`, then `CITY=paris python mark.py <id>` and `node tall.ts` in `packages/newyork/tool` |

## How to see it

```bash
cd apps/greenwave && npx vp build
node ../../packages/shell/shot.mjs out.png "city=paris&hud=0&settle=2&tier=medium&reach=1200&shot=at:4900,at:8150:2:39" 960x540
npx vp test run src/cities/paris   # budgets, and that no model stands in the course
```

About 40 seconds a view. `at:<metre>:<height>:<degrees to the right>`.

## Traps

- Everything with a landmark's mark is left out of the picture, whatever the number, so a mark needs its model. The test knows.
- The physics knows no model: `paris.test.ts` looks for triangles between 0.1 and 4.5 m over the course.
- The map has the wings of the Louvre with the height of one storey, the pavilions of the city hall with that of its belfry, and one track of the metro at
  Bir-Hakeim 12 m over the other: `fronts/paris.ts` sets them right.
- The road over a bridge (`createBridges`) lies only where the course has `deck`; elsewhere one drives on the city's own streets.
- `engine.beams` belongs to the Eiffel Tower's light here: it starts the count anew each frame.
- The map lifts some roads a metre or two near a bridge and ends them with parapets, across the course at metre 6,900 and 9,000. The engine now gives a hanging
  piece less than 3.5 m over the ground none (`decks.wgsl`), and `ownBridges: true` in `index.ts` keeps the map's other deck points off the course.
  No test sees such a thing: look at stills with `reach=1200`.
- The engine never draws a line thinner than a pixel, so a tower of many thin lines looks solid. The Eiffel Tower has few of them, in two brightnesses.
- Every chimney costs memory on a phone, most of it the houses' words.
- Blank walls: a wall that a lower house touches has no windows. In `fronts/paris.ts` one that looks at a street gets `OPEN`, which forbids that, and for
  all cities with fronts of their own a lean-to under 40% of the height does not count (`LEAN` in `block.ts`). Kinds under 64 get no front at all: what the
  map calls a shed can be a whole block.

## State

Built 2026-12-27: all of the table above. The computer drives the course in 241 s, and a race against a ghost link works in the page.
Never measured: a real graphics card, a real phone.
