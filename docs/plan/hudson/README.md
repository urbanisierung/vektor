# Hudson: plan

**Goal:** fly over the real New York in the browser, as good-looking as a photograph out of an aircraft window and smooth on an ordinary graphics
card. The city is the star: whoever knows New York finds their own street, whoever does not wants to go there.

**How to use this plan.** Each workstream is one session. Read this file, your brief, `packages/newyork/README.md` and
`docs/agents/project.md`, nothing else up front. Use the superpowers skills (`subagent-driven-development`,
`test-driven-development`, `verification-before-completion`) and the caveman skill for chat. The design is approved:
no questions about taste, decide and note it. Subagents: Sonnet 5.6 to implement, Haiku 5.5 to search, at most three at once on
different files. Code, comments, commits and docs are normal English. Write only what is needed. Say when a compact helps.

Standing wish of Adam: "absolutely stunning and outstanding", "super realistic", "super fast". A plain colour or a bare primitive is never done.

## The game

- **Fly free** from the first second: over the harbour towards Lower Manhattan, late afternoon, the engine humming. No menu wall, no lesson.
- **Three aircraft** with invented names: the _Kite_ (light aircraft, wheels), the _Heron_ (seaplane, floats, starts and lands on the rivers),
  the _Wasp_ (small helicopter, lands on roofs and piers).
- **Things to do** (optional, on the map): sights to find, each with two sentences worth knowing; the bridge run (under the East River bridges);
  landings with marks from JFK to a heliport on the East River; errands (a photograph at sunset, a parcel to a pier); a slow evening tour that flies by itself.
- **Any hour and weather:** time of day runs or stands, clear, scattered clouds, fog over the harbour with towers standing out of it, rain, snow in the streets.
- **One player, no server.** Settings and progress stay in the browser.

**Tone, not negotiable.** Small aircraft only, never an airliner to fly. Nothing rewards hitting something: whoever touches a building,
the water or the ground hard sees the picture fade within half a second, hears no more than a thud, and is back in the air. No fire, debris, damage, alarm,
people in danger, police or military. No task leads between or close to the towers of the World Trade Center; the memorial's two pools are there, quiet and right.
No brands, no real airline liveries, no real aircraft makers. The credit "© OpenStreetMap contributors, Overture Maps Foundation" stays visible on the
map and in the menu, with its link.

## What exists

The whole city stands and can be flown over; everything looks plain. Pictures: `/mnt/project-files/hudson/base/`.

| Piece                                                  | Where                                                           |
| ------------------------------------------------------ | --------------------------------------------------------------- |
| Map data, the tool that makes it, reader, load worker  | `packages/newyork`                                              |
| Buildings on the GPU: blocks of outlines pulled up     | `packages/engine/src/outdoor/city*` (`Engine.addCityBlock`)     |
| Flight physics, what one touches, starts               | `crates/hudson`: `plane.rs`, `city.rs`, `lib.rs`                |
| Wasm module, offsets, the city's way into the sim      | `crates/hudson-wasm`, `packages/hudson-wasm`                    |
| The game in the browser, one folder per part           | `apps/hudson/src/{city,aircraft,play}`, `sky.ts`                |
| Loop, stills, meshes, textures from code               | `packages/shell`                                                |
| Ground, sun, haze, sky, trees, water of the open world | `packages/engine/src/outdoor`, `renderer` (made for Longshadow) |

```bash
bash scripts/setup.sh                                   # once, in the background
cargo test -p hudson
pnpm --filter @vektor/hudson-wasm build && pnpm --filter @vektor/hudson build
cd apps/hudson && pnpm shot /tmp/a.png "shot=harbour&settle=3&ticks=3&tier=low" 960x540      # one minute
```

Stills: views in `views.ts`, or `eye=x,y,z&at=x,y,z`; `shot=own&start=0..2&ticks=n` keeps the game's camera; `sun=` degrees up, `from=` its bearing.
Two at a time at most. Only the first view of a page load has all its tiles. Judge the final look on `tier=high`.
In the browser: arrows or WASD, Q and E pedals, shift and ctrl throttle, F and R flaps, space brakes, gamepad.
The cockpit mode and the lessons: `school.md`.

## How it works

- **Places:** metres, x east, z south, y above the sea, origin 40.73 N, 73.97 W. The map ends 20,480 m from it on each side.
  `x = (lon + 73.97) * 84,358`, `z = (40.73 - lat) * 111,050`. Named tall buildings with places: `data/index.json`.
- **The sim** gets the same files as the picture and answers what one touches. State (`World`) is small and copied each tick: no allocation, no clock, no
  random numbers, no std maths. The page loads tiles within 2.5 km into it.
- **The picture** loads tiles by distance in workers: near ones whole, far ones only tall buildings. All data of a part comes from `packages/newyork`:
  whoever needs more from the map (names, lamps, stops) adds a section to the tiles, or a file of its own.
- **Counted at Midtown:** 712,000 walls and 527,000 roof triangles in 1,354 tiles, 2 million triangles all around, about a third in view.
  Building a near tile takes 2.5 ms in a worker. All tiles together are 29 MB, a flight across Manhattan loads some 8 MB.

## Contracts

| Between           | Where                                                                         | Rule on change                                                                    |
| ----------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| sim ↔ page        | `crates/hudson/src/draw.rs`, `lib.rs` = `packages/hudson-wasm/src/index.ts`   | both together, raise `Host::ABI`                                                  |
| map ↔ everything  | `tool/build.py` = `src/tile.ts` = `crates/hudson/src/city.rs`                 | new sections at the end; make `data/` once per merge, only `landmarks` commits it |
| engine ↔ game     | `packages/engine/src/api.ts`: `CityBlockDesc`, and what the engine briefs add | additions only                                                                    |
| parts of the page | `Part` in `game.ts`                                                           | additions only                                                                    |
| hour and weather  | `Weather` in `apps/hudson/src/weather.ts` (engine-air makes it first)         | everybody reads it, nobody else writes it but `play`                              |

Commit a contract change alone as `contract: ...`, merge it at once, tell the threads it affects.

## Workstreams

| Brief                             | Owns                                                                                              | Model      |
| --------------------------------- | ------------------------------------------------------------------------------------------------- | ---------- |
| [engine-city](engine-city.md)     | `outdoor/city*`; `apps/hudson/src/city/stream*`; `packages/newyork/src/{block,worker}*`; `?bench` | Opus 5.6   |
| [engine-ground](engine-ground.md) | new `outdoor/{streets,harbour}*`; `apps/hudson/src/city/ground*`                                  | Opus 5.6   |
| [engine-air](engine-air.md)       | `renderer/{sun*,sky*}`, `screen/fog*`, new `outdoor/clouds*`; `apps/hudson/src/{sky,weather}*`    | Opus 5.6   |
| [landmarks](landmarks.md)         | `apps/hudson/src/landmarks/**`; `packages/newyork/{tool,data}`                                    | Opus 5.6   |
| [flight](flight.md)               | `crates/hudson*`, `packages/hudson-wasm`                                                          | Opus 5.6   |
| [aircraft](aircraft.md)           | `apps/hudson/src/aircraft/**`                                                                     | Opus 5.6   |
| [life](life.md)                   | `apps/hudson/src/life/**`                                                                         | Sonnet 5.6 |
| [play](play.md)                   | `apps/hudson/src/{play,sound}/**`; the page in `apps/landing`                                     | Sonnet 5.6 |
| [final](final.md)                 | everything after the others; the pull request                                                     | Opus 5.6   |

All but `final` start at once. `game.ts`, `main.ts`, `views.ts`, `api.ts`, `scene.ts`, `engine.ts`, `outdoor/index.ts` have no owner: small edits, merged at once.

**Longshadow** (`integration/longshadow`, its last session is still cutting load time and memory) shares the outdoor engine and is not in `main` yet. This branch
stands on it. Put new things into new files, keep edits in shared engine files small and additive, and never change how other games look: with
the new features off, stills must be the same pixel by pixel.

## Merging

The branch of the whole is `claude/project-thread-mk9sm6`; the planning thread merges into it and nobody else pushes there.

1. At every milestone: `git fetch origin claude/project-thread-mk9sm6 && git merge FETCH_HEAD`. Rebuild the wasm package.
2. Checks for what you touched: `pnpm --filter <name> lint|typecheck|format:check|test|build`, `cargo clippy`, and one still
   of everything visible that you changed. Tests do not notice a broken shader; a still does.
3. Push your own branch and tell the planning thread ("Build New York flight simulator") branch, commit and milestone.

No pull request per workstream. When you finish, report in five lines: done, not done, numbers measured, contracts changed, stills
(in `/mnt/project-files/hudson/<name>/`).

## Fast

Cloud sessions have no graphics card. Speed is designed in, counted and made measurable, never assumed.

| What                                              | Limit on `high` at 1440p, M2 or RTX 3060                |
| ------------------------------------------------- | ------------------------------------------------------- |
| GPU frame                                         | 8.3 ms; `medium` on an integrated GPU at 1080p: 16.6 ms |
| of it: shadows / prepass / opaque / clouds / rest | 1.3 / 1.4 / 2.4 / 1.2 / 2.0 ms                          |
| Triangles after culling, main view                | 1.5 M                                                   |
| Draw calls                                        | 100                                                     |
| GPU memory without render targets                 | 400 MB                                                  |
| Main thread per frame, sim included               | 2.5 ms, no allocation; taking in a tile 1 ms            |
| Flying within / first download                    | 5 s on 50 Mbit/s / 6 MB, a picture on screen within 1 s |
| Fastest aircraft at full speed, low               | no tile appears late, nothing pops                      |

Each engine session ends its brief with a cost table: draws, triangles, reads per pixel, bytes, per tier.

## Limits of the engine worth knowing

- A shader stage may bind 8 storage buffers and 16 sampled textures. Prepass and opaque pass must compute bit-identical positions (depth test "equal").
- The city draws as a `Drawer` (`renderer/drawer.ts`) and shades with `opaque.wgsl` unchanged, by its own `surface()`.
- With a terrain the sun's maps reach 350 m around the camera, and beyond only the land's heights cast shade: from 300 m up the city has no shadows yet.
- The sky's clouds are one painted layer at infinity; the haze thins over 300 m of height, which suits a valley, not a flight.
- `depth` is 32-bit float, reversed and infinite: 20 km are no problem.
