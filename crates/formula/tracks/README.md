# Circuits

`<name>.json` is written by hand, `<name>.bin` ("TRK1", see `crates/racing/src/ribbon.rs`) and `<name>.place.json`
are made from it by `tool/build.py`; its first lines say how. Sources:

- Centre line and widths: [racetrack-database](https://github.com/TUMFTM/racetrack-database), TU Munich, LGPL-3.0,
  made from OpenStreetMap, © OpenStreetMap contributors, ODbL.
- Where it lies on the map: [f1-circuits](https://github.com/bacinger/f1-circuits), MIT.
- Heights: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on AWS; in Austria from data.gv.at (CC BY).
- `spielberg` was made by an earlier state of the tools: made again, its land and country differ in small things.
- Heights with `"heights": "radar"` (Monza, Suzuka, Spa, and the five from São Paulo on): [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/), made even and
  shaped by `tool/build.py`. Its licence asks for the notice for adapted data and the disclaimer, word for word as `CREDITS` in
  `apps/formula/src/play/flow.ts` has them.
- Woods, fields, houses, roads, water and power lines around it: [Overture Maps](https://overturemaps.org), release
  2026-12-16.0, © OpenStreetMap contributors, Overture Maps Foundation, ODbL (`tool/fetch.py`, `tool/country.py`).

The game shows these credits. Its names are its own: no name, logo or corner name of a circuit's owner, none of the
championship. Kerbs, run-off areas and barriers are by our own rules, not measured.
