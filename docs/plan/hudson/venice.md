# Karlsruhe to Venice

Asked for by Adam on 2026-12-28. One flight over the Alps in four stages, each on a real map of its own: Karlsruhe, the Allgäu Alps, the Dolomites, Venice.
Begin it in the menu, "Place", "Karlsruhe to Venice", with any stage; or open `?city=allgaeu&stage=2`.

## Choices

- **Four stages.** The way is 520 km, about two and a half hours in these aircraft, and a map is 40 km wide. One flies the most beautiful 50 minutes of it
  (6, 19, 19 and 6); a picture of the route takes the rest. It waits ten seconds and can be stopped there ("Stay here").
- **One place a page**, as for Karlsruhe: the address carries stage, aircraft, hour and sky (`play/route.ts`). A reload begins the stage anew.
- **It flies by itself** until the stick is touched, as the tours do. "Tasks" hands back to the autopilot or skips to the next stage.
- **The day goes on**: Karlsruhe at 11, Venice at half past three. The Kite and the Wasp land on the grass of the Lido, the Heron on the lagoon.
- **Late autumn** as everywhere: snow lies above 2350 m in the north and 2700 m in the Dolomites.
- What the autopilot lands is not marked. No lessons in the new places: `SCHOOLS` has none for them, so the tab is hidden.

## Where what is

| What                                      | Where                                                                       |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| Stages, addresses, kilometres             | `apps/hudson/src/play/route.ts`; the picture in between: `crossing.ts`      |
| Flight: starts, runways, tasks `venice-*` | `crates/hudson/src/place.rs`, `tasks.rs`                                    |
| The maps, 11 to 13 MB each                | `packages/cities/data/{allgaeu,dolomites,venice}`, facts in `places/*.json` |
| Houses: chalets, Venetian fronts          | `packages/newyork/src/fronts/{alps,venice}.ts`                              |
| Rock, snow, the last trees                | `streets.peaks` in the engine, `alpine` in `streets.wgsl`                   |
| Places, sights, models                    | `apps/hudson/src/places/`, `landmarks/{allgaeu,dolomites,venice}/`          |
| Conifers, boats, traffic                  | `apps/hudson/src/life/{alps,venice}.ts`                                     |

## Traps

- The ground is known every 40 m: walls like those of the Drei Zinnen are models over it. Two of their small towers stand off their true place, away from the route.
- Heights go into half floats for the sun's shade: over 1000 m they know only one to two metres (`suncity.wgsl` hides it).
- `ground` in `venice.json` holds the old city down at its 1.3 m: the measurement took roofs for land.
- Nothing in the sim may allocate after `prepare`: memory that grows takes the page's views away. The sea of Venice did that once (`mark_lakes`).
- After a change to a route `cargo test --release -p hudson`: every aircraft flies every stage, and none comes near a slope.

## See it

- Stills: `pnpm shot out.png "city=venice&shot=marco&settle=3&ticks=3&tier=low" 960x540`, about three minutes. Views `castle`, `eibsee`, `summit`, `zinnen`, `cortina`, `pelmo`, `canal`, `burano` and more in `views.ts`.
- The whole way in the page: `PART=route pnpm --filter @vektor/hudson play out/`. One place's tasks, faster than time: `CITY=venice pnpm --filter @vektor/hudson fly tasks`.

## Open

- Never seen on a real graphics card or a real phone.
