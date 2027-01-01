# Karlsruhe to Barcelona and to Rome

Asked for by Adam on 2026-12-29 ("one to Barcelona, and one to Rome at the coast if possible"). Two more ways like the one to Venice: `venice.md` says how such a way works.
Begin them in the menu, "Fly", "Journeys", with any stage; or open `?city=como&route=rome&stage=2`. Without `route` a stage belongs to the way to Venice.

## Choices

- **Four stages each**, a place a stage. Barcelona, 990 km, a good hour: Karlsruhe, Mont Blanc (up the Mer de Glace, down over Chamonix), the Costa Brava (Cap de Creus,
  Cadaqués, the bay of Roses, the Medes islands), Barcelona (Montserrat, over Collserola, the Sagrada Família).
  Rome, 880 km, a good hour: Karlsruhe, Lake Como, the Cinque Terre with Portovenere, Rome (in from the sea over the Tiber's mouth).
- The Kite and the Wasp land at El Prat and Fiumicino, the Heron on the sea before the beach.
- `latium` is Rome with its coast for flying; `rome` is Green Wave's map of the centre. Both show the same models: `apps/hudson/src/landmarks/rome/`,
  moved to the other origin by `kit/together.ts`. After a change there look at both games.
- The Sagrada Família stands with the towers that are built.

## Where what is

| What                                  | Where                                                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------------------------- |
| All ways, their stages and texts      | `ROUTES` in `apps/hudson/src/play/route.ts`; the map in between: `crossing-map.ts`                |
| Flight: starts, runways, tasks        | `crates/hudson/src/{place,tasks,traffic}.rs`, tasks `barcelona-*`, `rome-*`, `land-*`             |
| Maps, 10 to 26 MB each                | `packages/cities/data/{montblanc,costabrava,barcelona,como,cinqueterre,latium}`                   |
| Places, sights, models, houses, boats | as in `venice.md`, a file or folder a place; the life of the five by the water in `life/south.ts` |

A fourth way: its places as in `venice.md`, tasks `<id>-1` to `<id>-4`, an entry in `ROUTES`, its id in the pattern of `hourFor` (`play/tasks.ts`).

## New in the maps

In `packages/cities/places/<id>.json`, read by `packages/newyork/tool/build.py`:

- `weirs` (metres): a river whose water stands higher is parted from the sea by a few cells of gravel. Without it a river that touches the edge or the sea takes the
  valley down to 0. Coasts have it instead of `mountains`, which dams the whole edge and would make the sea a lake.
- `lakes`: the widest lake, in metres, that is made level (Lake Como needs 45,000). `river` lifts or lowers all: Lake Como lies at 0, so all heights there are 189 m less than true.
- `ice`: glaciers become `Area.ice`; the engine draws crevasses, grit and old snow (`glacier` in `streets.wgsl`).
- `peaks.rock` in `apps/hudson/src/places/`: the colour of the rock, a factor on pale limestone.

## Traps

- Heights are decimetres in 16 bits: over 3276.7 m they wrap round, and `metres` in `city.rs` and `readLand` in `tile.ts` turn them back. Nothing may lie below -100 m.
- **The host takes 20,000 files.** Ten places of 1600 tiles would be too many with the other games: `vite.config.ts` puts four tiles into one file, the worker takes its own out
  (`packages/newyork/src/pack.ts`). In the repository every tile is a file of its own. New York still has one a tile.
- What the maps know every 40 m has no needles: those of Mont Blanc and the pillars of Montserrat are models over it. After a change to models near a way or a landing run
  `solids.mjs` and `cargo test --release -p hudson`: the castle of Montjuïc once stood on its own landing.
- `Area` has a new kind: a colour for it belongs in `play/map.ts`, `cockpit/gps.ts` and `aircraft/effects/index.ts`.
- Shade over 2000 m: half floats know heights there to 2 m, over 4000 m to 4 m; `sweep` in `suncity.wgsl` has a wider edge for it.

## See it

- Stills as in `venice.md`, views `mer`, `midi`, `massif`, `cadaques`, `medes`, `montserrat`, `sagrada`, `beach`, `lario`, `bellagio`, `vernazza`, `manarola`, `portovenere`, `peters`, `colosseum`, `tiber` in `views.ts`.
- The whole way in the page, one at a time: `PART=barcelona pnpm --filter @vektor/hudson play out/`, `PART=rome ...`.

## Open

- Never seen on a real graphics card or a real phone.
