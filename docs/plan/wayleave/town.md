# town: what grows

Now: boxes with New York's fronts, rebuilt by the kilometre. Goal: streets one wants to live in, no two alike, good from 25 m and from 2 km.

1. **W1:** tiles of 256 m, only those that changed, nearest first, in two workers (`buildBlock` and `buildGround` know only 1,024 m: carry the size through, New York stays the same bit for bit). A house appears within 150 ms.
2. **Kinds of houses** for a European-looking town of any century: cottages, terraces with gardens, villas, perimeter blocks with courtyards and corner shops, slabs, modern flats with balconies, shops with awnings and signs, department store, office blocks, towers with crowns, workshops, halls with saw-tooth roofs, chimneys,
   silos, logistics. Five levels each, by zone, plot size, seed and neighbours: rows agree on eaves and colours, corners know that they are corners. Outlines with bays, wings, setbacks, not rectangles.
3. **Fronts** in the engine's city shader by new kinds (New York's stay the same): brick, plaster in soft colours, timber, glass, with doors on the ground, balconies, shutters, dormers, roof tiles, solar panels, roof gardens.
4. **Plots:** gardens with hedges, sheds, paths, terraces, pools; yards with bins, loading bays, cars parked; front gardens; fences. Grass that meets the neighbour's. Trees as places for `air`.
5. **Becoming and going:** building site with earth, crane and scaffold that rises with `built`; level change by rebuilding; empty houses with boarded windows; burnt; in the dark without power (windows by the sim's table).
6. **Skyline:** heights of a real city out of the sim's floors; look at it from the river at dusk.

Limits: the README's; a chunk with 80 houses 8 ms in a worker. Stills at 25, 120, 600 and 2,000 m, day and night, beside what you know of real towns. Catalogue buildings belong to `civic`.
