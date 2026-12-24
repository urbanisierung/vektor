# engine-ground: streets, shores, parks, harbour

Today the land is a coarse grid with one colour every 20 m. From an aircraft the ground is half the picture. New files beside `terrain.ts`; Longshadow keeps its own ground.

## G1: painted from the map (first)

- The map's roads, areas and shores (`packages/newyork`: `roads`, `areas`) drawn on the GPU into a stack of maps around the camera, each twice as coarse as the one inside (some 0.25 m per texel near to 30 m far),
  redrawn only where the camera has moved. The shader reads the finest that covers the pixel, blended. Coarsest level: the whole land, made once.
- Shores are sharp at any distance and smooth up close; piers, bulkheads, beaches at Coney Island, the runways of JFK, LaGuardia and Newark.
- Heights from `land.bin`; near the camera what is drawn is what the sim touches (`City::ground`): agree with `flight`.

## G2: up close

- Asphalt with patches, cracks, manholes and oil; lanes, stop lines, zebra crossings and yellow boxes by class and width of the road; pavement slabs with kerbs; cycle lanes; avenues with bus lanes. Parked cars belong to `life`.
- Parks: lawns, paths, ball fields with their sand diamonds, tennis courts, rock, reservoirs; rail yards with tracks; cemeteries; car parks with bays.
- Elevated roads and railways (`level` above 0), ramps and bridge approaches as decks with edges, posts and shade below. The famous bridges themselves are `landmarks`'.
- Contact shade where buildings meet the ground, from their outlines in the same maps: courtyards and streets sit instead of float.

## G3: water

Hudson, East River and Upper Bay: waves by wind and tide, wind streaks and calm patches seen from 500 m, the sun's glitter path, reflection of the skyline (screen space, then a mirrored guess), darker channels, foam at piers, silt.
`life` draws boats and asks for wakes: give it a map to write them into. The seaplane needs the surface at rest at y = 0 with waves of at most 0.4 m; the picture alone moves.

## G4: seasons and weather

Wet streets with puddles that mirror the lamps, snow on roofs, parks and pavements but not on streets driven over, by `Weather`. At night street lamps: pools of light along every road as a glow in the maps, not as lights.

Cost: 0.8 ms in all passes, water 0.6 ms with half the screen covered. End with a cost table.

## What was built

- `streetplan.ts` which square pages are wanted, `streetpaint.ts` and `streets_paint.wgsl` paint one from the map's shapes, `streets.wgsl` reads them (`streets_pages.wgsl`, shared with the water).
  Pages: 256 texels, from 1/16 m a texel, each level twice as coarse, ten of them. Each is painted once with 4 samples, up to 5 a frame, 48 after a jump. Layer 0: colour and share of water. Layer 1: roughness (in water: how near
  the shore), softness (in water: 1 for lakes), contact shade, light of the lamps.
- `harbour.ts`: one sheet at y = 0 on rings around the camera, in the prepass and the opaque pass. Slopes smaller than a pixel become roughness. Mirrors the screen, then `skyline()`: a cone through a map of mean roof heights, 16 m a texel.
  Where the pages show water the land leaves a hole. Lakes that no way leads to from the sea (`markLakes`) are painted on the land instead.
- `quays.ts`: walls and beaches down into the water. `decks.ts`: elevated roads and railways.
- Data: `packages/newyork/src/ground.ts`, made in the worker with each tile. Engine: `Terrain.streets`, `Engine.addStreetTile`.
- Stills in a hurry: `?reach=1200` loads no tiles further away, `?bare` leaves the buildings out; a still needs `shot=`.

## Cost

Counted, never timed: no graphics card here.

|                                          | low | medium | high | ultra |
| ---------------------------------------- | --- | ------ | ---- | ----- |
| Pages held                               | 81  | 121    | 225  | 256   |
| Page texture, MB                         | 48  | 72     | 133  | 152   |
| Room for the map's shapes, MB            | 32  | 32     | 64   | 64    |
| Skyline, waves, coarse map, painter, MB  | 19  | 19     | 19   | 19    |
| Water, triangles per pass                | 8 k | 14 k   | 23 k | 33 k  |
| Water, steps through the skyline at most | 7   | 10     | 12   | 14    |

- Ground at a pixel: 2 reads of the pages (4 where two levels blend), anisotropy 4. No reads per road or area.
- Water at a pixel: the same, plus up to 4 of the waves, plus the skyline steps until the ray is above the roofs: from high up one or two.
- Draws: water 1 per pass; per tile in view 1 per pass for decks and 1 for quays, decks also in the sun's shadow maps. A deck piece has 324 vertices, a quay piece 12.
- Textures in the fragment stage: ground 13, water 15 of 16.

## Not done

- No map for wakes: `life` lays them on the water as foam.
- Crossings are not found where a junction lies on the border of two tiles.
- Wedges at the corners of beaches, crossing parapets where ramps merge, posts that stand in a road below.
