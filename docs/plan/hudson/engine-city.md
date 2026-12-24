# engine-city: 1.46 million buildings

`outdoor/city*` and the loading of tiles. Status: C0 to C3 are done, see the end.

## C0: bench (first, one evening's work at most)

`?bench`: a fixed one-minute flight (harbour, Lower Manhattan at 200 m, up Midtown, Central Park, Queens at 600 m, high above) that ends with a table of milliseconds per pass and
tier to copy. Take over what `apps/longshadow/src/bench.ts` has. Put a built zip with steps in `/mnt/project-files/hudson/bench/`: Adam runs it once.

## C1: many

- One buffer for all blocks, pieces of some 64 walls culled on the GPU by frustum and depth pyramid as in `outdoor/terrain.ts`, one or two indirect draws per pass and view. Streets between
  towers hide nearly everything: that must show in the counts.
- Taking in a tile never stalls: writes in slices, space reused, no pipeline or bind group per tile.
- Levels: whole, then outlines without small corners and courtyards, then only what is taller than two pixels, and beyond that the ground's far picture (agree with
  engine-ground on what a town looks like from 10 km: no bald rim). Levels cross over by dither, nothing pops.

## C2: fronts

A front is painted by the shader from kind, height, seed and place: no texture per building, but never a grid of grey squares. By kind:

- _house, row_: Brooklyn brownstones with stoops, cornices and bays; brick rows in Queens with awnings; gabled roofs where the map or the size says so.
- _masonry, stone_: brick and limestone, base, shaft and cornice, string courses, fire escapes, water stains, old and new windows, air conditioners in some.
- _tower, glass_: curtain walls with mullions, spandrels, panes that lie a little uneven so that the sky breaks up in them, machine floors, crowns.
- _shed, civic, garage_: gates, tall windows, corrugated walls, skylights.
- **Windows have rooms behind them** (interior mapping): floors, ceilings, blinds, lamps; at night by use: offices late and white, homes warm and scattered, lobbies always. Shops
  light the pavement at street level.
- Far away all of it turns into its mean colour, roughness and glow without shimmer: judge moving, not standing.
- Reflections: glass mirrors sky and, close by, the block opposite (screen space, then a coarse guess); the low sun flashes in whole fronts.

## C3: roofs

Nearly everything is seen from above, so roofs matter most: tar and gravel, silver paint, parapets with real thickness, bulkheads, water tanks on their legs, air handling,
ducts, skylights, roof gardens, painted helipads. Placed by seed and outline, as pieces from the same buffers, near only.

Roof shapes from the map (`buildingRoof`) and guessed for houses. Agree with `landmarks` how a block leaves out a building that has a model of its own (`skip`).

Cost: at most 1.5 ms of the opaque pass, 0.5 ms of the prepass. End with a cost table.

## Status and cost

How it works: `packages/newyork/src/block.ts` turns a tile into a `CityBlockDesc` in a worker (`pitch.ts` pitched roofs, `things.ts` what stands on flat ones);
`outdoor/city.ts` keeps all of them in one buffer; `city_cull.wgsl` picks pieces by distance, frustum and depth pyramid; `city.wgsl` pulls up the vertices;
`city_shade.wgsl` paints fronts and `city_roof.wgsl` everything else.

| what                       | per piece at most | seen at (m, times `CITY_REACH`)  |
| -------------------------- | ----------------- | -------------------------------- |
| whole walls and roofs      | 64 / 128          | 0 to 2200                        |
| parapets                   | 32                | 0 to 900                         |
| bulkheads, tanks, helipads | 64 / 128          | 0 to 1800                        |
| units, ducts, legs ...     | 64 / 128          | 0 to 700                         |
| simple shapes by height    | 64 / 128          | 2200 to 3600, 6200, 10500, 30000 |

- Draws: 4 indirect ones per pass (early, early blending, late, late blending), 1 per view of the sun; 2 compute passes for the main view, 1 per view of the sun.
- Reads per pixel: no textures of its own; everything is computed. What `opaque.wgsl` reads for light, shadows and reflections comes on top.
- `CITY_REACH`: low 0.6, medium 0.8, high and ultra 1.
- A near tile: Midtown 1.07 MB in 1,296 pieces, Brooklyn 1.31 MB in 1,483. It goes to the GPU at 256 KB per frame, so in 5 to 6 frames.
- Making one took about 15 ms in a worker before C3 and takes about 60 ms since: never on the main thread, but flying fast at roof level needs all 4 workers.
- Whole picture, other sessions' things included, 720x405, high: roofs of Manhattan 647,900 triangles and 56 draws at night, Midtown 593,600 and 56, tanks 428,600 and 101, avenue 77,400 and 101; 1,200 to 6,900 pieces hidden behind others.
- **Never measured: milliseconds on a real graphics card** (budget 1.5 ms opaque, 0.5 ms prepass) and how it looks moving. `?bench` gives both.

Left out: a coarse guess for the block opposite in reflections (screen space only), light from shops on the pavement (ground's), corners of parapets at courtyards
have a notch of 0.3 m.

If it is too slow: `SMALL` and `PARAPETS` in `block.ts` first, then the units in `things.ts`.
