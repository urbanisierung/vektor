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
