# New York

The real city as data: 40 x 40 km around Manhattan with 1.46 million buildings, 335,000 roads, water, parks, trees and
the land's height. `data/` is made by `tool/` and committed; `src/` reads it in the browser.

**Licence.** The data comes from the [Overture Maps](https://overturemaps.org) release 2026-12-16 and holds data © OpenStreetMap
contributors, Microsoft and others under the [ODbL](https://opendatacommons.org/licenses/odbl/); heights of the land are from the open
[Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (USGS and others). `data/` is a derived database under the ODbL, not
under this repository's licence. **The game must show "© OpenStreetMap contributors, Overture Maps Foundation" with a link**
(https://www.openstreetmap.org/copyright).

## Make it again

```bash
python3 -m venv /tmp/ny && /tmp/ny/bin/pip install pyarrow numpy scipy shapely pillow
mkdir -p /tmp/ny/map
/tmp/ny/bin/python packages/newyork/tool/fetch.py /tmp/ny/map        # half a minute, 330 MB
/tmp/ny/bin/python packages/newyork/tool/build.py /tmp/ny/map packages/newyork/data   # one minute
```

`REL` in `fetch.py` is the map's release; Overture keeps only the newest two.

After `build.py` (`mark.py` marks more buildings without making the map anew): `python level.py` (takes ships, cranes and halls out of the land's height, cuts bridges' ends into hills), then
`node packages/newyork/tool/tall.ts`.

## Files

Metres; x east, z south, y above the sea. The origin is at 40.73 N, 73.97 W. Everything is gzipped, little-endian.

- `index.json`: `tile` metres a side, `columns` a side, `sizes` in bytes, `tall`: named buildings over 150 m.
- `land.bin`: 1025 x 1025 `i16` decimetres every 40 m, each row as differences, all low bytes first; then 2049 x 2049 `u8`:
  what covers the land every 20 m, `AREA` in `build.py`, 0 for town.
- `landmarks.bin`: boxes one can touch at the landmarks, made by `apps/hudson/src/landmarks/solids.mjs`; format in the README there.
- `tiles/<column>_<row>.bin`: `NYC2`, 28 lengths in bytes (`u32`), then the sections in the order of `SECTIONS` in `build.py`.
  16-bit sections have all low bytes first. Points are `i16` eighths of a metre from the tile's corner, all x and then all z, as
  differences from the point before; a ring's (or road's) first point is the difference from the last ring's first.
  Outlines are open. Tallest buildings come first, so that a far tile can stop early.
- `LICENSE.txt`: goes out with the game: the ODbL of the data and the licence of earcut.
- `../landmarks.json`: what has, or gets, a model of its own: `id`, the `buildings` it takes the place of (x, z, reach) and for bridges
  the measured `deck` (x, z, metres above the sea) and its `width`. Tiles carry the ids (`buildingMark`, `roadBridge`), so a
  change there needs the map made again; which of them the picture leaves out is `MODELLED` in `src/modelled.ts` and does not.
- What stands is as of December 2026: `NOT_BUILT` and `HEIGHTS` in `build.py`.
