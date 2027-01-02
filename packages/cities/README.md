# Cities

Maps of real cities beside New York, for Green Wave, and Karlsruhe, the Allgäu Alps, the Dolomites, Venice, Mont Blanc, the Costa Brava, Barcelona, Lake Como, the Cinque Terre Rome with its coast (`latium`), the Jungfrau region, the Matterhorn, the Riviera, the Middle Rhine (`loreley`), Cologne, Amsterdam, Paris from the air (`iledefrance`), the Alabaster Coast (`etretat`) and the bay of Mont-Saint-Michel for Hudson: the format, the tools and the licence are those of [`packages/newyork`](../newyork/README.md).

- `places/<city>.json`: `origin` (longitude, latitude; the middle of the grid), `reach` (metres around it with houses and streets, beyond it only land and
  water), `smooth` (size of the filter where the height model took roofs for land), `open` (x, z, radius: tunnels that lie on the ground there, because a course
  needs them), `heights`, `towers`, `notBuilt` as in `build.py`, `landmarks` as in `packages/newyork/landmarks.json`. Whatever has a landmark's mark is left out
  of the picture, so each needs its model in `apps/greenwave/src/cities/<city>/models`.
- Beside these: `ground` (x, z, metres: heights known better than the measurement), `sea` (metres above the sea of the water that is the city's 0: Chicago's lake, Vienna's canal)
  and `flat` (x, z, radius: bridges that are none, such as a street over a railway below ground).
- Only for a map flown over inland, as Karlsruhe's: `country` (fields, orchards, vineyards and the like are kept apart), `river` (z, metres above the sea: its surface
  falls on the way), `strips` (x, z, x, z, width of grass runways) and `paved` (x, z of the others); `far.py` makes the land beyond, `far.bin`. See `docs/plan/hudson/karlsruhe.md`.
- `clearings` (x, z, radius): lawn where the map has wood. `mountains` and the sea beyond a map (`far_water`, fetched by itself): `docs/plan/hudson/venice.md`. `weirs`, `lakes`, `ice`: `docs/plan/hudson/barcelona-rome.md`.
- For large flat cities: `detail` (x, z, radius: circles in which every house and path is kept), `least` (square metres of the smallest house outside them) and `floor` (metres:
  no land lies lower, for a country below the sea),
  `low` (x, z, radius, metres: how high bridges over canals stand there, instead of 6.3): `docs/plan/hudson/rhine.md`.
- `cliffs` (metres: land ends upright that far behind the map's line of a sea cliff, a model draws the wall) and `meadow` (metres: shore below that is salt meadow): `docs/plan/hudson/mont-saint-michel.md`.
  With `river`, scraps of beach below 1000 m² go.
- `data/<city>`: made by the tools, 4 to 8 MB each. In `packages/newyork/tool`, Python with pyarrow, numpy, scipy, shapely, pillow:

```bash
export CITY=paris
python fetch.py /tmp/map/paris                      # a minute, 100 MB, from the open Overture release
python build.py /tmp/map/paris ../../cities/data/paris # under a minute
python level.py                                     # not for San Francisco: it takes small hills at the shore for ships
node tall.ts
pnpm --filter @vektor/greenwave course paris        # the course out of the map
```

Houseboats, pontoons and river baths are houses in the map's data. `afloat` in `build.py` finds them (in the water, off the piers, called a houseboat or without a height) and makes them
flat and 3 m high; `packages/newyork/src/afloat.test.ts` counts in every place what stands higher in the water. Made again with it: `iledefrance`, `amsterdam`, `cologne`, `etretat`,
`montsaintmichel`, `venice`, `paris`, `london`. Marks set by `mark.py` are lost when a map is made anew: set them again.

Heights: the map has one for 95 % of the buildings in the centre of San Francisco, 65 % in Paris, 50 % in London, 19 % in Tokyo. The others get the height of
measured neighbours of their size.

© OpenStreetMap contributors, Overture Maps Foundation. Data under the ODbL, see `LICENSE.txt` in `packages/newyork/data`.
