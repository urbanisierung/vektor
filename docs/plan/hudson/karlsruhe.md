# Karlsruhe: the second city

Asked for by Adam on 2026-12-28. The same game, over the Upper Rhine plain: Karlsruhe with its fan of 32 streets, the Rhine, Durlach and the Turmberg,
Ettlingen, Rastatt, and Baden-Baden before the first hills of the Black Forest. Open it with `?city=karlsruhe` or in the menu, "Place".

## Choices

- **One city a page.** Choosing the other loads the page anew: two maps at once would cost a phone its graphics memory.
- **Origin** 48.93 N, 8.28 E, so that both the city and Baden-Baden lie on the map of 40 km. The Rhine at Maxau is 0; `river` in the place file bends
  its surface, which falls by 21 m on the way.
- **The map ends in the middle of the land.** Beyond it `far.bin` draws the Vosges, the Palatinate and the Black Forest to 70 km. Whoever reaches the end is
  turned round and told so (`EDGE` in the sim, `turnedBack` in `play/flight.ts`).
- **Starts:** over the palace (Kite), the airport near Baden-Baden (Kite), the Rhine (Heron), the Turmberg (Wasp). Gliders' strips are grass, one can land on them.
- **Tone** as in New York. The refinery's flares are not lit.

## Where what is

| What                                               | Where                                                                      |
| -------------------------------------------------- | -------------------------------------------------------------------------- |
| The map's own facts: river, strips, landmarks      | `packages/cities/places/karlsruhe.json`                                    |
| The map, 11 MB, and the land beyond it             | `packages/cities/data/karlsruhe`                                           |
| How houses are dressed: tiles, old towns, quarters | `packages/newyork/src/fronts/karlsruhe.ts`                                 |
| Fields, vineyards, orchards, forest floor          | `streets.gardens` in the engine, `GARDENS` in `streets_paint.wgsl`         |
| Everything about a place that the page asks for    | `apps/hudson/src/places/`                                                  |
| Sights and models                                  | `apps/hudson/src/landmarks/karlsruhe/`: `list`, `town`, `country`, `parts` |
| Trees, barges, trams, birds                        | `apps/hudson/src/life/karlsruhe.ts`                                        |
| Flight: ground, runways, starts, tasks             | `crates/hudson/src/place.rs`, `tasks.rs`                                   |

## Make the map again

```bash
cd packages/newyork/tool; export CITY=karlsruhe
python fetch.py /tmp/map/karlsruhe
python build.py /tmp/map/karlsruhe ../../cities/data/karlsruhe   # 50 s
python far.py /tmp/map/karlsruhe ../../cities/data/karlsruhe     # 11 s
node tall.ts; cd ../../../apps/hudson; node src/landmarks/solids.mjs
```

Not `level.py`: it takes the bank of the Rhine for ships.

## Models

Axes are the map's (x east, z south) unless a model has a `bearing`, so outlines are copied from the map as they are. `house` in `parts.ts` puts walls,
cornice and a roof of any slopes over any outline; `inset` with half a wing's width gives its ridge. What a model replaces has its number in
`karlsruhe.json` (circles around the middles of the buildings; those with parts count by their parts). Stills:

```bash
cd apps/hudson && pnpm shot out.png "city=karlsruhe&shot=fan&settle=3&ticks=3&tier=low"
pnpm shot out.png "city=karlsruhe&shot=lm:st-stephan:200:22:170:12&hangar&settle=6&only=st-stephan"
```

Views: `fan, palace, rhine, maxau, turmberg, durlach, spa, merkur, vineyards, fields, plain`.

## Traps

- The map gives heights for few buildings here; the others take that of measured neighbours. A tall thing without a model needs `heights` or `towers`.
- `ABI` in `crates/hudson/src/draw.rs` and `LAYOUT.abi` in `packages/hudson-wasm` go together.
- Look at stills with `tier=low`, too: it is what phones see.
