# civic: the forty buildings that have names

`CATALOG` in the README with sizes in plots of 8 m. Each is modelled by code (`packages/shell` mesh kit; `apps/hudson/src/landmarks/kit` and `solids.mjs` show how: move what both use to the shell), recognised from 600 m by its outline, worth a look from 30 m.

1. **C1:** loader and frame: `civic/index.ts` reads the buildings with `item > 0` from the tables, one batch per mesh and material, levels of detail, building site while `built < 1`, first four items. A model file exports parts, collision-free plot, places of trees, lamps, smoke, water, and the painted ground of its plot. Thumbnails for the menu
   rendered from the models at build time or by the page once.
2. **Power and water:** wind turbine that turns with the wind, solar field that follows the sun, gas and coal plants with cooling tower and steam, battery hall, pumps, tower, sewage basins, heating plant, incinerator with a ski slope for a roof.
3. **For people:** schools with yards, university around a green, library, clinic, hospital with helipad, fire and police with gates that open for `traffic`'s fleet.
4. **For joy:** parks with ponds and paths, playground, square with a fountain and a market, sports ground, pool, stadium with floodlights, theatre, museum, market hall, town hall with a clock that shows the game's hour, observatory whose dome turns.
5. **For ways:** depots, railway station with a train shed, harbour with cranes and containers that move.
6. Each has a small thing that moves and a small joke that only those see who come near.

One architectural family: a city that has been rich, poor and rich again. 6,000 to 20,000 triangles near, 300 far; 40 MB of graphics memory for all on high, 12 on `phone`. Textures: one shared atlas from code with `town`'s fronts in mind. Sheet of all forty as one still.

## As built

How to make or change one, with a brief for each: `apps/wayleave/src/civic/README.md`. Tests: `npx vp test run src/civic -t stadium`; a look in two seconds: `node tool/look.mjs out.png stadium`.

- All forty stand, 4,900 to 20,000 triangles near, 180 to 390 beyond 450 m. Every one has something that moves and a joke, and a building site of its own out of which it rises.
- `civic/index.ts` reads the chunks' tables and hands every item to a `crew`: one mesh per stuff, level and moving part, made in a worker when the item is first placed. Grounds and trees: `yard.ts`, called by town's `houses/index.ts`.
- `src/surfaces.ts` is the game's only texture array: whoever needs layers adds a `SurfaceSet` there. The set of the special buildings has 13 layers, painted by `kit/surfaces.wgsl`; signs and pictures by canvas in `kit/signs.ts`.
- `Shape` and the surface loader moved from Hudson's landmarks to `packages/shell`.
- Engine: snow and rain lie on every material with `porosity` (`after_dark.wgsl`); ground kind 26 is a paved forecourt.
- For traffic: `Civic.open(id)` opens the gates of a building for some seconds, `Model.gates` says where vehicles come out.
- Menu pictures: `civic/pictures.ts` (`pictureOf(item)`), made by `tool/pictures.py` from stills.
- Stills: `town=civic&map=8&items=pool,stadium`, views `pool`, `pool-street`, `pool-far`. `map=8` must stand in the address.

Memory if all forty stand at once: 32 MB of meshes and 36 MB of textures on `high`, 19 and 9 on `phone` (without `fine`). A usual city has a third of them. That is over the plan's 40 and 12 in the worst case.
