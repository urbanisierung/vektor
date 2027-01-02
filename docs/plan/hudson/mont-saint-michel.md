# Karlsruhe west to Mont-Saint-Michel

The sixth way from Karlsruhe, about 850 km. `venice.md` says how a way works, `rhine.md` what the last one added.
Begin it in the menu, "Place", or open `?city=iledefrance&route=montsaintmichel&stage=2`.

## Choices

- **Four stages**: Karlsruhe, across the Rhine at Maxau; Paris (`iledefrance`: Vincennes, Notre-Dame, down the Seine, once around the Eiffel Tower, the Arc, the Grande Arche); the Alabaster
  Coast (`etretat`: the bridges of Tancarville and Normandy, Honfleur, Le Havre, the chalk, past the arches twice); the bay (`montsaintmichel`: Granville, the cliffs of Carolles, Tombelaine,
  once around the Mont).
- The Kite and the Wasp land on the grass of Avranches, 8 km from the Mont, the Heron on the bay at Tombelaine.
- **The hours** go from morning to the low sun: 10, 12:30, 17, 18.
- The place is called Paris in the game and `iledefrance` in the code: `paris` is Green Wave's map, smaller, at street level and 26.5 m higher.
- It is always high water at the Mont. The sea lies at 0, the sands are not drawn.

## Where what is

| What                   | Where                                                                                                                                        |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Flight                 | `crates/hudson/src/{place,tasks,traffic}.rs`, tasks `montsaintmichel-*`, `land-*`                                                            |
| Maps                   | `packages/cities/{places,data}/{iledefrance,etretat,montsaintmichel}`                                                                        |
| Houses                 | `packages/newyork/src/fronts/{iledefrance,etretat,montsaintmichel}.ts`; `mansard` and `ashlar` in `tiled.ts` are new                         |
| Boats, trains, trees   | `apps/hudson/src/life/normandy.ts`                                                                                                           |
| Inner Paris            | `landmarks/paris/`, moved here from Green Wave, which takes them from `@vektor/hudson/landmarks/paris`; the rest in `iledefrance/town.ts`    |
| Chalk                  | `landmarks/kit/chalk.ts`: a wall with beds of flint, a gate, a needle; its edge in `landmarks/etretat/line.ts`                               |
| Bridges, towns, cranes | `landmarks/etretat/{bridges,towns}.ts`                                                                                                       |
| The Mont               | `landmarks/montsaintmichel/mont.ts`: rock, walls, village (`village.ts`), church, the Marvel; `kit/minster.ts` has the parts of old churches |
| Round the bay          | `landmarks/montsaintmichel/bay.ts`                                                                                                           |

## Traps

- The height model lays an upright cliff down over a hundred metres. `cliffs` in the place's file cuts the land off at the shore, and a model stands in front of it. Edges found by a
  program failed around the arches: there `line.ts` is by hand.
- `meadow` (metres) makes land at the shore below that height salt meadow; without it the bay had fields of mud.
- A model that is no sight (a piece of cliff, a bridge on the way) says `scenery`.
- Boats in Paris go 20 m apart from those that come towards them, elsewhere 84: both pass one arch.
- The Heron's autopilot comes down where it is when the water lies behind it: the last gate before a landing on water must already look at it.

## See it

- Stills: `notredame`, `cite`, `champdemars`, `seine`, `trocadero`, `etoile`, `defense`, `montmartre`, `vincennes`, `stade`, `garnier`, `beaubourg`, `jardins`, `argenteuil`; `aval`, `elephant`,
  `manneporte`, `etretat`, `amont`, `antifer`, `wall`, `lehavre`, `normandie`, `tancarville`, `honfleur`, `port`, `fecamp`; `mont`, `marvel`, `south`, `bay`, `village`, `tombelaine`,
  `causeway`, `granville`, `carolles`, `avranches`, `chausey`.
- The whole way in the page: `PART=montsaintmichel pnpm --filter @vektor/hudson play out/`.

## Open

- Never seen on a real graphics card or a real phone.
