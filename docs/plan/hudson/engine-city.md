# engine-city: 1.46 million buildings

`outdoor/city*` and the loading of tiles. Blocks are drawn whole today, culled per block on the processor, two draws per block and pass.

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
