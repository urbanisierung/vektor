# Karlsruhe down the Rhine to Amsterdam

The fifth way from Karlsruhe, about 450 km. `venice.md` says how a way works, `riviera.md` what the last one added.
Begin it in the menu, "Place", or open `?city=loreley&route=amsterdam&stage=2`.

## Choices

- **Four stages**: Karlsruhe, to the harbour and down the river; the Middle Rhine (`loreley`: into the gorge at Bingen, then with every bend of the river past Bacharach, the Pfalzgrafenstein,
  Oberwesel, the Loreley, the loop of Boppard and the Marksburg, to where the Lahn comes in); Cologne (`cologne`: Bonn, the garden of Brühl, seven bridges, once around the cathedral);
  Amsterdam (`amsterdam`: the IJ, the rings of canals, the mills on the Zaan, the ship canal to the sea, the beach, Haarlem).
- The Kite and the Wasp land on the Polderbaan of Schiphol, the Heron on the North Sea off Zandvoort: with the detour to Haarlem it would fly for over 25 minutes.
- **The hours** go from morning to dusk: 10, 12, 15, 17:30.
- It is the only way that runs north. The picture between two stages turns itself (`projection`), so it needed only the coast of the North Sea.

## Where what is

| What                       | Where                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Flight                     | `crates/hudson/src/{place,tasks,traffic}.rs`, tasks `amsterdam-*`, `land-*`                                  |
| Maps                       | `packages/cities/{places,data}/{loreley,cologne,amsterdam}`                                                  |
| Houses                     | `packages/newyork/src/fronts/{loreley,cologne,amsterdam}.ts`; `brick` in `tiled.ts` is new                   |
| Boats, trains, trees       | `apps/hudson/src/life/rhine.ts`: barges keep to the middle of the river                                      |
| Castles                    | `landmarks/loreley/fort.ts` puts one together from rings, halls and towers; `castles.ts` has sixteen of them |
| Cathedral, bridges, city   | `landmarks/cologne/{cathedral,bridges,town}.ts`                                                              |
| Steeples, station, museums | `landmarks/amsterdam/city.ts`                                                                                |
| Windmills                  | `landmarks/amsterdam/mills.ts`: `mill` and `sails`, which turn them (`Model.live`)                           |

## Traps

- **A country below the sea**: water that reaches the edge of the map lies at 0, so Holland may not lie lower. `floor` in the place's file lifts all land to 1.3 m.
- **Flat and full of houses** makes large maps. `least` leaves out houses smaller than that many square metres, but not within the circles of `detail`; outside them
  ditches narrower than 3.5 m go, too.
- The Rhine falls by 16 m in each of the two maps; `river` takes it off, and all heights on the map are heights over the river there.
- Bridges with a number in the place's file (`kind: "bridge"`, `deck`) get a model that must carry the road: `deckAlong` in `kit/bridge.ts` reads the same numbers.

- Rock with the surface `lm-dolomite` looks red and green where a place has no `peaks`: that layer is loaded only for mountains. `places.test.ts` looks for it.
- The map may hold a landmark in several buildings (the north tower of Cologne's cathedral, the towers of the Rijksmuseum): each needs its mark, or a tower block
  stands in the model. `landmarks/clear.test.ts` looks for it in every place.
- Boats follow lines drawn by hand: `life/ways.test.ts` holds every line, with the width of the two lanes, against land, piers and models of its place.
- The map has scraps of beach of a few corners that stand up as shards at a steep bank; with `river` the build drops sand below 1000 m².
- A wall of rock in `kit/cliff.ts` takes `ribs` (slate, its beds on edge, cut finer) and `shrubs`. A runway that climbs with the land has a `climb` in `traffic.rs`.
- A tile lies in a pack of four in the build but not in the repository: whoever reads tiles in the page does it through `tileAt` (`packages/newyork/src/pack.ts`).

## See it

- Stills: `loreley`, `bend`, `pfalz`, `katz`, `bacharach`, `oberwesel`, `mice`, `niederwald`, `loop`, `marksburg`; `dom`, `domclose`, `rhinebridges`, `cranes`, `hanging`, `bruehl`;
  `grachten`, `westertoren`, `ij`, `rijks`, `zaan`, `haarlem`, `zandvoort`, `muiden`.
- The whole way in the page: `PART=amsterdam pnpm --filter @vektor/hudson play out/`.

## Open

- Never seen on a real graphics card or a real phone.
