# Wayleave: plan

**Goal:** the city builder that somebody who loved the classics of the nineties wants to play until three in the morning: a place looked at for its own sake, a
simulation that can be understood, tools that never get in the way, ten scenarios with a story. In the browser, on a desktop and on a phone.

A _wayleave_ is the right to run a way, a pipe or a wire over somebody's land. In this game power and water run under the roads, so building a road is granting one.

**How to use this plan.** Each brief is one session. Read this file, your brief and `docs/agents/project.md`, nothing else up front. Use the superpowers skills
(`subagent-driven-development`, `test-driven-development`, `verification-before-completion`) and the caveman skill for chat. The design is approved: no questions about
taste, decide and note it. Subagents: Sonnet 5.6 to implement, Haiku 5.5 to search, at most three at once on different files. Code, comments, commits and docs are normal
English. Write only what is needed. Say when a compact helps.

Standing wishes of Adam: "absolutely stunning and outstanding", "super realistic", "great UX", playable on an iPhone. A plain colour or a bare box is never done.

## The game

- **Found, zone, serve, watch.** Draw roads freely (straight, curved, whole grids), paint zones along them, place what a city needs, and see it grow. Money comes from taxes.
- **Five zones:** houses, flats, shops, offices, industry. Buildings climb from level 1 to 5 with the worth of the land; how high the player taxes, serves and connects decides.
- **Everything has a reason that can be asked.** Click a house: who lives there, what they like, what they miss, and what would change it. No hidden numbers: whatever the
  sim knows is a data view or a line in a panel. This is what sets the game apart; every session serves it.
- **Two ways to play:** _Scenarios_ (ten, with goals and a story, bronze to gold) and _Free play_ on five maps, with or without money. The first scenario teaches the game while it is played.
- **Any hour:** day and night, seasons and weather are picture and mood; a day of the calendar is one second at speed 1. The hour can be held.
- **Tone:** warm, dry humour in the voices of citizens and advisers. Invented places and names. Disasters hurt the budget, never show people hurt. No brands, no real cities.
- One player, no server, no account. Cities are kept in the browser and can be saved to a file. Nothing can be bought.

It is our own game: no name, text, sound, picture, screen layout or number taken from SimCity or Cities: Skylines. The genre's ideas are free, their work is not.

### Rules of the UX

1. Every command has a **preview** through the same code (`City::plan`): shape, cost and the reason why not, before the finger is lifted. The page never guesses.
2. **Undo** (Ctrl+Z, a button) takes back the last 30 builds at full price while less than a month old. Trying costs nothing.
3. Building works while the game **pauses**. No window stops the game unless the player opens it.
4. Two steps at most from seeing a problem (icon over a house, line in the news) to its data view and to the tool that solves it.
5. One tool stays in the hand until put down. Escape or a second press puts it down, then the panel, then the menu.
6. Touch: one finger uses the tool or pans, two fingers pan, zoom and turn; a road is drawn by finger with the end shown above it, then confirmed. Keys for everything on a desktop.
7. Text 14 px or more, contrast 4.5:1, never by colour alone (three palettes for colour blindness), reduced motion respected, everything reachable by keyboard.

## What exists

The base plays: highway, streets that cross, zones, houses that grow, taxes, saving. Pictures: `/mnt/project-files/wayleave/base/`. It looks plain and its economy is a stand-in.

| Piece                                                      | Where                                                                |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| The sim, one module per part                               | `crates/wayleave`                                                    |
| Wasm exports, typed tables and commands                    | `crates/wayleave-wasm`, `packages/wayleave-wasm`                     |
| The page: `city/` picture, `view/` camera and sky, `play/` | `apps/wayleave/src`                                                  |
| Ground painted from shapes, any world size, `bare` tiles   | engine `outdoor/{streets*,harbour*}`, `StreetTileDesc`               |
| Buildings from outlines, with windows and roofs by shader  | engine `outdoor/city*`, `packages/newyork/src/{block,ground,pitch}`  |
| Things by the hundred thousand: cars, trees, people        | engine `outdoor/crowd*`; `apps/hudson/src/life` shows how to feed it |
| Sun, clouds, weather, night over a city                    | `Environment.air`; `apps/hudson/src/{sky,weather}.ts`                |
| Phones: tier `phone`, limits, emulator, touch kit          | `docs/plan/phones/README.md`                                         |

```bash
bash scripts/setup.sh                                   # once, in the background
cargo test --release -p wayleave                        # seconds
pnpm --filter @vektor/wayleave-wasm build && pnpm --filter @vektor/wayleave build
cd apps/wayleave && pnpm shot /tmp/a.png "shot=town&days=120&settle=3&ticks=3&tier=low" 640x360     # one to two minutes
```

Stills: `views.ts`, or `eye=x,y,z&at=x,y,z`, or `look=x,z,distance,yaw` for the game's own camera; `town=` a town of `towns.ts`, `days=` it grew. Two at a time at most, no build while one loads
(copy `dist` elsewhere). Judge the final look on `tier=high`, phones with `packages/shell/phone.mjs`.

## How it works

- **Places:** metres, x east, z south, y above the water. The world is 8,192 m a side, the player builds in the middle 4,096. Heights every 8 m, cover every 4 m.
- **The sim** is deterministic (libm, one random generator in the state, no clock): the same commands at the same ticks give the same bits, so a list of commands is a test. 60 ticks a day
  at speed 1; speeds do 1, 3 and 8 ticks per step. Work over the whole city is spread over ticks, like `slice` in `City::pass`.
- **Roads** are quadratic curves between nodes. **Plots** (8 m, five deep) follow from roads and are never saved. **Zones** lie in a raster of their own, so roads change under them. **Buildings** stand by themselves
  and find their nearest road again when it changes.
- **The picture** asks for tables (`query`) and makes a tile anew in a worker when a chunk's version (256 m) has risen. No allocation per frame; none per tick after warm-up.

## Contracts

| Between         | Where                                                                                      | Rule on change                             |
| --------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------ |
| sim ↔ page      | `draw.rs`, `command.rs`, `buildings.rs::CATALOG` = `packages/wayleave-wasm/src/index.ts`   | both together, raise `ABI`; add at the end |
| state ↔ saves   | `State` in `city.rs`                                                                       | each part one field; raise `SAVE`          |
| parts of a page | `Part`, `Setup` in `game.ts`; `Hands` in `play/hands.ts`; `CityCamera` in `view/camera.ts` | additions only                             |
| engine ↔ games  | `packages/engine/src/api.ts`                                                               | additions, off by default, new files       |

Commit a contract change alone as `contract: ...`, tell the planning thread and the threads it affects. These numbers are fixed now, so that all can start at once:

**Queries** (0 to 2 exist). `3` data view `a`: 256 x 256 bytes over the building area, 16 m each, 0 nothing there, 1 bad or none to 255. `4` everything about building `a`. `5` news since the last question. `6` traffic of all
roads. `7` vehicles with a place of their own. `8` lines of buses and trams. `9` history of the numbers. `10` goals of the scenario. `11` roads as they lie: bridges, tunnels, junctions. `12` the map: wind, finds, highway, railway, horizon, snow.
`13` where the land changed since version `a`. `14` how rivers flow. `15` where a flood gets to, now or at `a` centimetres.
Whoever owns the module defines the words, in `draw.rs` and `index.ts`.

**Data views:** 0 power, 1 water, 2 waste, 3 land value, 4 happiness, 5 air, 6 noise, 7 fire, 8 police, 9 health, 10 education, 11 leisure, 12 transit, 13 traffic, 14 density, 15 level.

**Commands** (1 to 6 exist). 7 undo, 8 grid of roads, 9 upgrade a road, 10 budget of a service, 11 policy, 12 loan, 13 line of buses or trams, 14 shape the land, 15 answer to a question of the scenario, 16 begin a scenario.

**Catalogue** (first four exist; plots wide x deep): wind-turbine 2x2, water-tower 2x2, small-park 4x3, primary-school 6x5, gas-plant 8x5, coal-plant 10x5, solar-field 8x5, battery-hall 5x4, pump-station 3x3,
sewage-works 8x5, recycling-yard 6x5, landfill 10x5, incinerator 7x5, clinic 4x4, hospital 9x5, fire-house 4x4, fire-station 7x5, police-post 3x3, police-station 6x5, high-school 8x5, university 12x5, library 5x4,
playground 3x3, square 5x5, big-park 10x5, sports-ground 9x5, pool 6x5, stadium 14x5, town-hall 6x5, court 6x5, museum 7x5, theatre 6x5, market-hall 6x4, bus-depot 6x5, tram-depot 7x5, railway-station 12x5, harbour 12x5,
heating-plant 6x5, weather-station 3x3, observatory 6x5. Plots are five deep, so large things are wide.

## Scenarios

Ten, each some 30 to 90 minutes, on maps of their own. Details and texts belong to `scenarios`.

| #   | Name             | Place and trouble                                                             | What it teaches or asks                            |
| --- | ---------------- | ----------------------------------------------------------------------------- | -------------------------------------------------- |
| 1   | First Street     | a meadow, a highway, forty waiting families                                   | the game itself, by doing; 1,000 people            |
| 2   | Rush Hour        | a town of 25,000 with one bridge and one crossroads                           | roads, junctions, buses: get everybody home        |
| 3   | The Mill Closes  | the paper mill gave work to half the town, and shuts in a year                | jobs, schools, money that runs out                 |
| 4   | High Water       | the river comes over its banks every spring, higher each time                 | land, dikes, moving a quarter without losing it    |
| 5   | Last Lump        | an island lives on one old coal plant, the last ship comes in three years     | power by wind, sun and storage, saving it          |
| 6   | The Visitors     | the summer games come in four years; what stays after them counts double      | big buildings, transit, planning for the day after |
| 7   | Yellow Air       | a valley under smog, proud of its smelters                                    | pollution, wind, policies, winning people over     |
| 8   | In the Red       | bankrupt: six loans, empty flats, a council that votes on everything          | budget, shrinking well                             |
| 9   | White Winter     | a northern harbour, five months of snow, one heating plant                    | heat, clearing roads, a short summer to build in   |
| 10  | Thousand Windows | a plain, a border, and the wish for a capital: a city from nothing for 60,000 | everything                                         |

## Workstreams

| Brief                     | Owns                                                                                                          | Model      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------- |
| [land](land.md)           | `land.rs`, `maps.rs`; engine: natural ground under `streets`, shores, horizon, changing heights; `city/land*` | Opus 5.6   |
| [air](air.md)             | `view/{sky,weather}*`, `life/**`: hours, seasons, weather, trees, birds, boats, smoke                         | Sonnet 5.6 |
| [roads](roads.md)         | `roads.rs`, `lots.rs`, `index.rs`, undo (`undo.rs`); how junctions, bridges and rails look                    | Opus 5.6   |
| [economy](economy.md)     | `economy.rs`, `growth.rs`, `buildings.rs`, new `services.rs`, `fields.rs`, `policies.rs`, `news.rs`           | Opus 5.6   |
| [traffic](traffic.md)     | new `traffic.rs`, `transit.rs`, `fleet.rs`; `apps/wayleave/src/traffic/**`                                    | Opus 5.6   |
| [town](town.md)           | `city/{tile,town,worker}*`: how grown buildings and their plots look                                          | Opus 5.6   |
| [civic](civic.md)         | `civic/**`: the forty buildings of the catalogue                                                              | Opus 5.6   |
| [hands](hands.md)         | `play/{hands,ghost}*`, `view/camera*`, engine `outdoor/overlay*`: tools, touch, previews, data views          | Opus 5.6   |
| [panels](panels.md)       | `play/**` but for hands and ghost, `sound/**`, the page in `apps/landing`: display, panels, menus, saves      | Sonnet 5.6 |
| [scenarios](scenarios.md) | new `scenario.rs`; `story/**`; plays of all ten                                                               | Opus 5.6   |
| [final](final.md)         | both games of Adam's message, the one pull request                                                            | Opus 5.6   |

All but `final` start at once. `lib.rs`, `city.rs`, `draw.rs`, `command.rs`, `index.ts`, `game.ts`, `main.ts`, `views.ts`, `towns.ts`, `api.ts` have no owner: small edits, merged at once.

## Merging

The branch of the whole is `claude/project-thread-k91fl0`; the planning thread ("Build city builder with scenarios") merges into it, nobody else pushes there. Each session starts from it and pushes its own branch.

1. **First milestone early** (the contract and a rough version, within the first hour), then one per item of the brief. Each time: `git fetch origin claude/project-thread-k91fl0 && git merge FETCH_HEAD`, rebuild the wasm package.
2. Check what you touched: `pnpm --filter <name> lint|typecheck|format:check|test|build`, `cargo clippy`, `cargo test --release -p wayleave`, and one still of everything visible you changed. Tests do not notice a broken shader.
3. Push, and tell the planning thread branch, commit, milestone and changed contracts.

No pull request per session. At the end report in five lines: done, not done, numbers measured, contracts changed, stills (in `/mnt/project-files/wayleave/<brief>/`). Save what a later session must know to project memory, then resolve your thread.

The football game (`claude/project-thread-lrhw9t`, `docs/plan/football`) is built at the same time and shares the engine; the phones' session (`claude/project-thread-gxs5bc`) cuts the engine's memory. Both know this plan. With a new engine feature off, stills of the other games stay the same.

## Fast

Cloud sessions have no graphics card: speed is designed in, counted, made measurable, never assumed.

| What                                          | `high`, 1440p, M2 or RTX 3060 | tier `phone`, iPhone 16 |
| --------------------------------------------- | ----------------------------- | ----------------------- |
| Frame, a city of 60,000 in view               | 8.3 ms                        | 16.6 ms                 |
| Triangles / draws in view                     | 1.5 M / 150                   | 300,000 / 150           |
| Graphics memory, render targets included      | 900 MB                        | 250 MB                  |
| Sim, 100,000 people, per tick (mean / worst)  | 0.25 ms / 1.5 ms              | 0.8 ms / 4 ms           |
| Page's own work per frame, no allocation      | 1.5 ms                        | 4 ms                    |
| Preview after a move of the pointer           | 2 ms                          | 8 ms                    |
| From letting go of a road to its picture      | 150 ms                        | 400 ms                  |
| Until the first city can be played, 50 Mbit/s | 5 s, 5 MB                     | 8 s                     |
