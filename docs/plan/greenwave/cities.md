# Green Wave: San Francisco, Paris, London, Tokyo

**Goal:** four more cities beside New York, asked for by Adam on 2026-12-27 ("add 4 more popular cities"). Whoever knows the city recognises it within
five seconds, wherever on the course. All in one pull request. Standing wish: "absolutely stunning", "much more realistic".

## How a city is made

| Piece                                         | Where                                                                                           |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Map: origin, heights, tunnels, landmarks      | `packages/cities/places/<city>.json`, tools and commands in `packages/cities/README.md`         |
| Way of the course, buildings that stand in it | `apps/greenwave/src/cities/<city>/way.ts`, then `pnpm --filter @vektor/greenwave course <city>` |
| Fronts and roofs of its houses                | `packages/newyork/src/fronts/<city>.ts` (`Dress`), kinds of `city.wgsl` or `city_town.wgsl`     |
| Landmarks as models                           | `apps/greenwave/src/cities/<city>/models/`, how: `apps/hudson/src/landmarks/README.md`          |
| Signals, lamps, bridges, signs, weather       | `apps/greenwave/src/cities/<city>/index.ts`: `build` returns what only this city has            |
| Side of the road, white lines                 | `town` there; cross traffic: `FILES` in `crates/greenwave/src/course.rs`                        |

`?city=paris` picks one. A new page per city, so only one is ever in memory. The number of a city is part of ghost links: never reorder `CITIES`.
Something several cities need (signals on posts, plane trees, shop signs) belongs in `apps/greenwave/src/street`, with a look given as a parameter.

## A new city

1. `places/<city>.json` with origin and reach, then the commands in `packages/cities/README.md`. The model of the heights takes roofs for hills in dense centres
   (Paris, Tokyo: `smooth: 9`); `level.py` takes small hills at the shore for ships (not run for San Francisco).
2. Its id in: `CITIES` of `apps/greenwave/src/cities/index.ts`, `FILES` in `crates/greenwave/src/course.rs` (same order, at the end), `tool/course.ts`,
   `course.test.ts`, `Town.front` and `FRONTS` in `packages/newyork`. The folder `cities/<city>/` as Paris began (31dac234).
3. Waypoints every few blocks: the way prefers wide roads and else runs a block beside the street that is meant. Print the street names. Then
   `course <city>`, `pnpm --filter @vektor/greenwave-wasm build`, `cargo run --release -p greenwave --example races 1 0.5 <number>`: 240 to 250 s are right.
   Links join two ends that the map leaves apart; `open` keeps a tunnel on the ground; `axes` moves the course onto the middle of a bridge.
4. Where the course is on a bridge (`deck`), the map's own road is taken away: the city lays one (`createDeck`) and all that carries it.
5. `node tool/inway.ts <city>`, stills of every kilometre with `reach=1200`, `DRY=1` memory, then the look.

## The cities

| City          | Course                                                                                                                                                         | Must be there                                                                                                                                     |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| San Francisco | 10.8 km: California Street over Nob Hill (25 %, one takes off), Van Ness, Lombard Street, Presidio Parkway, Golden Gate Bridge                                 | Golden Gate Bridge with its real deck at 67 m, bay windows and pastel wood, cable car rails, the pyramid behind, fog under the bridge             |
| Paris         | 10.3 km: quays from the Hôtel de Ville past the Louvre, Concorde, Champs-Élysées, round the Arc de Triomphe, Trocadéro, Bir-Hakeim, Eiffel Tower, Quai d'Orsay | Eiffel Tower lit, Arc, obelisk, Louvre, stone fronts with balconies and slate mansards, plane trees, old lamp posts, the bridges of the Seine     |
| London        | 10.6 km: the Mall, Admiralty Arch, Whitehall, Westminster Bridge, Southwark, Tower Bridge, Eastcheap, St Paul's, Embankment, Westminster                       | Elizabeth Tower and Parliament, the great wheel, Tower Bridge (one drives through), St Paul's, brick and Portland stone, wet streets, on the left |
| Tokyo         | 10.3 km: Shibuya, Roppongi-dori under the expressway, Roppongi, Tokyo Tower, Shiba, Shibaura, the loop up to the lower deck of the Rainbow Bridge, Odaiba      | The crossing with screens, vertical neon signs with invented names, Tokyo Tower lit, the expressway overhead, tiled fronts, Rainbow Bridge        |

## Rules

- No real brands, shop names or logos, in no script: invented ones. Nobody on foot. Traffic lights, buses and cabs in the city's manner, without marks.
- No drama at places of recent attacks: no cross traffic on Westminster Bridge and London Bridge, which junctions there do not have anyway.
- Memory on phones as New York: about 300 MB in all. GPU by label: `DRY=1 DPR=2 TOP=20 node ../../packages/shell/phone.mjs out.png "city=<city>&shot=own&s=<m>"`.
- Nothing of the map may stand in the course: `node tool/inway.ts <city>` in `apps/greenwave` lists buildings within it. Then stills with `reach=1200` every
  kilometre, looked at one by one: the physics knows nothing of posts, piers and roads overhead.
- Four in the picture at once: a landmark from the course, in the distance, from below; a street of plain houses. That one decides.
- Finished: `cargo test --release -p greenwave`, the tests, lint and types of the packages touched, a whole race in the page
  (`CITY=<city> node scripts/play.mjs out/`), stills in `/mnt/project-files/greenwave/<city>/`, "State" below.

## State

2026-12-27: all four are built and put together. Each has its own page with what stands where, its traps and its state: [San Francisco](san-francisco.md),
[Paris](paris.md), [London](london.md), [Tokyo](tokyo.md). A race takes 200 to 250 s at the middle level. Graphics memory on the emulated phone: 146 to
167 MB (`DRY=1`), New York 143. Never measured: a real graphics card, a real phone, how it feels in the hands.
