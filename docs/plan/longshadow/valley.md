# valley: the land itself

`crates/longshadow/src/{land,map,plants}*` and the look of the ground in `apps/longshadow/src/land/` (plants belong to
engine-plants). Work with `--example map` and stills.

## V1: shape (first, wave 2 waits for it)

- Mountains that look like mountains: erosion (hydraulic and thermal, on a coarse grid, then fine), gullies, scree, cliffs with ledges; today they
  are round mesas. Climbable walls with places to rest every 15 to 25 m of height, because breath lasts 12 s.
- River with water from the tarn to the sea (`Land::water`, levels per stretch, falls where it drops), two fords, the tarn above the hanging slope,
  a flat for the wreck, tide flats at Saltreach. Level ground and approaches for every place: agree on sizes in `map::PLACES`, then keep them.
- Paths that people would have walked: along contours, not straight up. Every place can be reached on foot in less than four minutes from the
  next; from each the player sees at least two others.
- The big picture from Haverley: Needle, its shadow, the slope over Sallow. Keep it free.
- Test: every place can be reached on foot over ground that can be walked (a search over the grid), no holes, no needles, load limit.

## V2: ground

Layers from code (`createSurfaceTextures`): meadow, moss and beech leaves, limestone, chalk, sand and shingle, red burnt earth with cracks,
frosted grass, trodden path, snow. Stones and cracks at true size. Up to 16; wet, worn and overgrown borders.

## V3: life on it

Rules for where plants grow (light, wet, wind), clearings, forest edge, orchards in rows at Haverley, dead orchards in the Burn; walls, fences,
cairns and signposts along the ways (solids, so they are in the sim). Warm ground (`Land::lifts`): where the parasol rises when the sun
is on it. 24 spots for the lost minutes and four hilltops for the heliographs, as tables in `map.rs`, spread evenly.
Render distance views at all six hours and fix what looks like a pattern.

## State

- V1 to V3 are done. Tables for the others in `map.rs`: `ORCHARDS`, `HELIOGRAPHS`, `LIGHTHOUSE`, `MINUTES` (three per place, in the order of
  `PLACES`). `Land::damp` is 0 to 1. The wild has the place number `places::WILD`; `places::wayside::signs` says where signposts stand and point.
- After a change to the shape: `cargo test --release -p longshadow --test land --test wayside` tells which spot has come to lie wrong, `--example cross`
  whether every place can still be reached. `--example map out.ppm hour ex,+ey,ez ax,ay,az` is a view from a spot in a second.
- Ground: layers in `apps/longshadow/src/land/ground.wgsl`, which cover wears which layer in `covers.ts`.
- Open: `Land::new` takes most of a `prepare` of 1.5 s (wasm, cloud machine), right at the limit. The bot of
  `cross` gets through 54 of 56 ways: between The Needle and The Stair it climbs the tower instead of walking round it.
