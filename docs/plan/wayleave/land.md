# land: a valley worth building in

Now: one map of noise; dark flat patches for woods, water with hard edges, an empty horizon. The land is what the player sees for the first hour. Goal: they want to leave it as it is, and then build anyway.

1. **L1, contract first:** `maps::make(number)` for 15 maps: ten scenarios (table in the README) and five for free play. For each: name, land, entries of highway and railway, wind, a short list of what is there (deposits, old wood, rock). `Command` 14 shapes land: raise, lower,
   level, slope between two points, with a price for the cubic metre; `Land::grade` for `roads`: beds along a road with banks of 1:2, returns the changed box. The engine takes changed heights of a box without a new terrain (`setTerrain` again is far too slow): new call, new file if possible.
2. **Natural ground** in the engine for worlds with `streets`: meadows with paths of colour, field patterns outside the city, wood floor, rock on slopes, sand and reeds, wet edges, by cover, slope and height, blending without lines; from 30 m to 5 km without repetition or shimmer. Off by default.
3. **Water:** soft natural shores, shallow to deep, river that flows, sea with a coast; quays only where the city stands at it. Level may rise for floods (scenario 4: `Land` answers what is under water at a level).
4. **Horizon:** the land goes on beyond 8 km: hills, haze, sea; `Terrain.beyond` works today only without `streets`.
5. **Maps by hand, not by chance:** each has a face one can name (a gorge, two islands, a delta, a lake in a crater, a fjord), good first places to build near its highway, reasons to build elsewhere later. Look at each as `?shot=valley&map=n` from four sides.

Limits: a map in 400 ms (wasm, desktop); its picture within the README's memory. Tests: every map has a highway entry on dry flat land with 1.5 km² to build on around it, the same bits every time, shaping conserves what it says. Trees belong to `air` (it reads `cover`), decks of bridges to `roads`.

## As built

- **Maps:** `maps.rs` (`Design`, `make`), one function per map in `maps/{south,north,free}.rs`, tools in `relief.rs`. The water is a distance to the shore, land rises from it, rain cuts valleys, `iron` makes the ground at the highway's end even, `open` cuts a valley
  for highway and railway. From above, in a second: `cargo run --release -p wayleave --example map 13 out.ppm`. In the page: `shot=north,east,south,west&map=13&town=none&days=0`; four sides in one load take about a minute in software. As a player sees it: `shot=meadow,river,land` (60, 200, 800 m).
- **Ground:** `Terrain.streets.natural` (`NaturalLand`) and `streets_natural.wgsl`: painted into the pages of `streets` by cover, slope and height. Land is divided into quarters that lie each their own way, strips and pieces (`parcel_at`), which decide about hay, crops, hedges and tracks.
  All noise is made in one loop (`WAVES`) and only read after that: a call more for `noise` wherever one is needed had made the shader twenty times slower to compile and thirteen times slower to paint in software. Need another pattern? Take a wave, or add one to the table.
  The mesh has three times finer rings than a town's, 7,000 to 18,000 triangles in view on phones, 25,000 to 39,000 on high, one draw. The sun's far shade map takes natural land at its true height (`day.hills`), or coarse triangles draw black patches.
- **Water:** the sheet of `harbour`. `NaturalLand.flow` carries its waves along; `Engine.raiseWater(level, wet)` is a flood, brown, that leaves dry what `wet` says. A stage has 16 sampled textures and the water uses all: put new things into the picture that holds the flow.
  `?water=2.5` shows a flood on any map; query 19 says where one would get to.
- **Quays:** the sim (`Land::quay`) lifts the last land before water beside whatever is built to 1.25 m; the page (`city/quays.ts`) puts walls where the shore is steep and a road or a lot is near.
