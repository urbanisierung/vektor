# Green Wave: Paris

What is where, how to change it, what to look out for. The plan of all cities: [cities.md](cities.md).

| Piece                              | Where                                                                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Houses: which front, roof, shops   | `packages/newyork/src/fronts/paris.ts`; `PALACES` lists what stands under floodlights                                                  |
| The fronts themselves              | `apps/greenwave/src/cities/paris/fronts.wgsl`: kinds 80 to 89, an odd one under a pitched roof                                         |
| Landmarks                          | `models/`: Eiffel Tower, Arc de Triomphe, Concorde, pyramid of the Louvre, Grand Palais, Invalides, Notre-Dame, belfry of the city hall |
| Bridges of the Seine               | `models/bridges.ts`: `SPANS` has twelve of stone and iron; Alexandre III and Bir-Hakeim with its metro are their own                   |
| Signals, lamps, road over bridges  | `street.ts`                                                                                                                            |
| Taxi, van, bus                     | `traffic.ts`                                                                                                                           |
| Plane trees                        | `trees.json`, written by `node tool/plant.ts paris` out of the map; drawn by `src/street/trees.ts` for any city                        |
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
