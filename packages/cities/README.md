# Cities

Maps of real cities beside New York, for Green Wave: the format, the tools and the licence are those of [`packages/newyork`](../newyork/README.md).

- `places/<city>.json`: `origin` (longitude, latitude; the middle of the grid), `reach` (metres around it with houses and streets, beyond it only land and
  water), `smooth` (size of the filter where the height model took roofs for land), `open` (x, z, radius: tunnels that lie on the ground there, because a course
  needs them), `heights`, `towers`, `notBuilt` as in `build.py`, `landmarks` as in `packages/newyork/landmarks.json`. Whatever has a landmark's mark is left out
  of the picture, so each needs its model in `apps/greenwave/src/cities/<city>/models`.
- Beside these: `ground` (x, z, metres: heights known better than the measurement), `sea` (metres above the sea of the water that is the city's 0: Chicago's lake, Vienna's canal)
  and `flat` (x, z, radius: bridges that are none, such as a street over a railway below ground).
- `data/<city>`: made by the tools, 4 to 8 MB each. In `packages/newyork/tool`, Python with pyarrow, numpy, scipy, shapely, pillow:

```bash
export CITY=paris
python fetch.py /tmp/map/paris                      # a minute, 100 MB, from the open Overture release
python build.py /tmp/map/paris ../../cities/data/paris # under a minute
python level.py                                     # not for San Francisco: it takes small hills at the shore for ships
node tall.ts
pnpm --filter @vektor/greenwave course paris        # the course out of the map
```

Heights: the map has one for 95 % of the buildings in the centre of San Francisco, 65 % in Paris, 50 % in London, 19 % in Tokyo. The others get the height of
measured neighbours of their size.

© OpenStreetMap contributors, Overture Maps Foundation. Data under the ODbL, see `LICENSE.txt` in `packages/newyork/data`.
