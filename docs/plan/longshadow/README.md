# Longshadow: plan

**Goal:** an open world adventure for one player in the browser, as good-looking as a photograph and smooth on an
ordinary graphics card. Story, world and rules: [story.md](story.md). It is influenced by Zelda and copies nothing.

**How to use this plan.** Each workstream is one session. Read this file, `story.md`, your brief and
`docs/agents/project.md`, nothing else up front. Use the superpowers skills (`subagent-driven-development`,
`test-driven-development`, `verification-before-completion`) and the caveman skill for chat. The design is approved:
no questions about taste, decide and note it. Subagents: Sonnet 5.6 to implement, Haiku 5.5 to search, at most three at once on
different files. Code, comments, commits and docs are normal English. Write only what is needed. Say when a compact helps.

Standing wish of Adam: "super realistic", "super fast". A plain colour or a bare primitive is never done.

## What exists

The whole valley is there and can be walked, climbed, glided and swum; the sun turns to six hours; the shadow of the Needle holds
stones in the air until it moves; the world can be saved. All of it looks plain.

| Piece                                             | Where                                                 |
| ------------------------------------------------- | ----------------------------------------------------- |
| Land, places, plants, light, Tam, held things     | `crates/longshadow`                                   |
| Wasm module, offsets, commands, ray, save         | `crates/longshadow-wasm`, `packages/longshadow-wasm`  |
| The game in the browser, one folder per part      | `apps/longshadow/src/{land,places,people,play,story}` |
| Ground, grass, water, skin in the engine (simple) | `packages/engine/src/outdoor`                         |
| Heap-allocated collision world                    | `Field` in `crates/solid`                             |
| Loop, stills, meshes, textures from code          | `packages/shell`                                      |

```bash
bash scripts/setup.sh                                                       # once, in the background
cargo test --release -p longshadow
cargo run --release -p longshadow --example map /tmp/v.ppm [hour]           # the valley from above, with real shade: 1 s
pnpm --filter @vektor/longshadow-wasm build && pnpm --filter @vektor/longshadow build
pnpm --filter @vektor/longshadow shot /tmp/a.png "shot=valley,quarter,own&settle=2&tier=low" 960x540   # 20 s
```

Stills: views in `views.ts`; `place=` (see `Place`), `hour=` (see `Hour`), `eye=x,y,z&at=x,y,z`, `ticks`, `x`, `y`, `yaw`, `buttons`.
`own` keeps the game's camera. Judge the final look on `tier=high`. In the browser: click, WASD, mouse, space, shift, F lamp, R parasol,
1 to 6 hours.

## How it works

- **The rule** is `Light::lit(valley, point, lamp)`: a ray to the sun through land, walls and tree crowns, or a lamp in reach.
  Whatever the picture shows as shade must be shade there too, so everything large that throws a shadow has
  to exist in the sim. Small things (grass, twigs, props under half a metre) may exist in the picture only.
- **Sim state** (`World`) is copied every tick: fixed arrays, no allocation, under 4 KB. `Valley` is built once at load (0.7 s today;
  limit 1.5 s) and may use the heap. No clock, no random numbers (use `maths::hash`), no std maths (use `maths`, `libm`).
- **Talks, quests and texts** live in TypeScript as data (`story/types.ts`). They change the world only through `command`: flags.
  The sim reads flags (a gate opens because a flag is set) and sets them (a bell has rung).
- **Flags** have fixed ranges, so that nobody waits for a number: 0-63 shared, as defined; valley and hero 64-95; wardens 96-127;
  places-west 128-223; places-east 224-319; story 320-479; play 480-511. Add them on both sides (a test compares).
- **Only the player's surroundings cost anything.** Wardens and held things far from Tam sleep; the picture has levels of detail.
- Nobody plays online. No server, no download but the page; textures, meshes and sound are made by code.

## Contracts

| Between           | Where                                                                                                                                                    | Rule on change                   |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| sim ↔ page        | `crates/longshadow/src/draw.rs`, `lib.rs` = `packages/longshadow-wasm/src/index.ts`                                                                      | both together, raise `Host::ABI` |
| save              | `World::write` / `read`, at most 1190 bytes                                                                                                              | raise `Game::VERSION`            |
| engine ↔ game     | `packages/engine/src/api.ts`: `Terrain`, `GrassDesc`, `WaterDesc`, `SkinDesc`, `near`/`far`, `sway`, `cutout`, `translucency`, `night`, `clouds`, `wind` | additions only                   |
| ground            | `Land::height` = the drawn triangles near the camera                                                                                                     | together                         |
| story ↔ places    | [quests.md](quests.md), `apps/longshadow/src/story/where.ts`                                                                                             | additions only                   |
| parts of the page | `Part` in `game.ts`                                                                                                                                      | additions only                   |

Commit a contract change alone as `contract: ...`, merge it at once, tell the threads it affects.

## Workstreams

| Branch                     | Brief                             | Owns                                                                                                                         | Model      | Wave |
| -------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------- | ---- |
| `longshadow/engine-land`   | [engine-land](engine-land.md)     | `outdoor/{terrain,water}*`                                                                                                   | Opus 5.6   | 1    |
| `longshadow/engine-plants` | [engine-plants](engine-plants.md) | `outdoor/grass*`, `renderer/{cull,geometry}*`, `surface.wgsl`, `vertex.wgsl`; `apps/longshadow/src/land/plants*`             | Opus 5.6   | 1    |
| `longshadow/engine-light`  | [engine-light](engine-light.md)   | `renderer/{sun*,sky*,volume*,daylight*}`, `screen/fog*`, `opaque.wgsl`; `apps/longshadow/src/sky*`                           | Opus 5.6   | 1    |
| `longshadow/valley`        | [valley](valley.md)               | `crates/longshadow/src/{land,map,plants}*`; `apps/longshadow/src/land/**` except plants                                      | Opus 5.6   | 1    |
| `longshadow/hero`          | [hero](hero.md)                   | `crates/longshadow/src/{hero,held,light}*`; `apps/longshadow/src/play/camera*`                                               | Opus 5.6   | 1    |
| `longshadow/people`        | [people](people.md)               | `outdoor/skin*`; `apps/longshadow/src/people/**`                                                                             | Opus 5.6   | 1    |
| `longshadow/story`         | [story-text](story-text.md)       | `apps/longshadow/src/story/**`                                                                                               | Opus 5.6   | 1    |
| `longshadow/wardens`       | [wardens](wardens.md)             | `crates/longshadow/src/foes*`; `apps/longshadow/src/wardens/**`                                                              | Opus 5.6   | 2    |
| `longshadow/places-west`   | [places](places.md)               | Haverley, Glasswater, Corrie Wood, Saltreach: `crates/longshadow/src/places/<name>*`, `apps/longshadow/src/places/<name>/**` | Opus 5.6   | 2    |
| `longshadow/places-east`   | [places](places.md)               | the same for the Needle, the Stair, Sallow, the Burn; the last sequence                                                      | Opus 5.6   | 2    |
| `longshadow/play`          | [play](play.md)                   | `apps/longshadow/src/{play,sound}/**` except camera; the page in `apps/landing`                                              | Sonnet 5.6 | 2    |
| `longshadow/final`         | [final](final.md)                 | everything after the others; the pull request                                                                                | Opus 5.6   | 3    |

Wave 2 starts when `valley` V1 and `hero` H1 are merged. Wave 3 starts after all. `lib.rs`, `draw.rs`, `flags.rs`, `game.ts`, `main.ts`,
`packages/longshadow-wasm`, `api.ts`, `scene.ts` and `engine.ts` have no owner: small edits, merged at once.

**The Kubernetes game** ("crashloop", `integration/crashloop`) is built on the same engine at the same time. It leaves the engine files listed above alone; we
leave `createPicture`, `Material.picture` and `packages/shell` alone (small fixes only). Each game gets its own pull
request; whichever comes second merges `main` first. Never change how Deck 9, Parkour Tag and Drone Heist look or what they cost: with the
new features off, stills must be the same pixel by pixel.

## Merging

1. At every milestone: `git fetch origin integration/longshadow && git merge FETCH_HEAD`. Rebuild the wasm package.
2. Checks for what you touched: `pnpm --filter <name> lint|typecheck|format:check|test|build`, `cargo clippy`, and one still
   of everything visible that you changed.
3. Push your branch, then `git push origin HEAD:integration/longshadow`. It only fast-forwards; if it is rejected, start again
   at 1. Never force.
4. If your session may push only to its own branch: push there and tell the coordinator the branch and the milestone. Others
   then merge straight from your branch, and `final` brings it all together.

No pull request per workstream. When you finish, report in five lines: done, not done, numbers measured, contracts changed, stills
(in `/mnt/project-files/longshadow/<name>/`).

## Fast

Cloud sessions have no graphics card, and no game of this repository has been measured on a real one. So speed is designed in, counted and
made measurable, never assumed:

| What                                     | Limit on `high` at 1440p, M2 or RTX 3060                |
| ---------------------------------------- | ------------------------------------------------------- |
| GPU frame                                | 8.3 ms; `medium` on an integrated GPU at 1080p: 16.6 ms |
| of it: shadows / prepass / opaque / rest | 1.2 / 1.4 / 2.8 / 2.9 ms                                |
| Triangles after culling, main view       | 1.5 M, none smaller than about 2 pixels                 |
| Grass blades drawn                       | 150,000                                                 |
| Draw calls                               | 60                                                      |
| GPU memory without render targets        | 250 MB                                                  |
| Main thread per frame, sim included      | 2.5 ms, no allocation; a tick 0.4 ms                    |
| Load after download, until she can walk  | 4 s, with a picture on screen within 1 s                |
| Download, gzip                           | 600 KB                                                  |

- Every engine session writes a cost table at the end of its brief: draws, texels, reads per pixel, bytes, per tier.
- `engine-light` builds `?bench`: a fixed flight through the valley that ends with a table of milliseconds per pass to copy. Adam runs it
  once on his machine and the numbers decide what `final` tunes. This is the first thing to merge.
- The shell already lowers the resolution when frames take too long. That is the net, not the plan.

## Limits of the engine worth knowing

- A shader stage may bind 8 storage buffers and 16 sampled textures; the globals and the draw list use most of the buffers in the vertex
  stage. Put data into the shared `geometry` buffer instead of binding a new one.
- The prepass and the opaque pass must compute bit-identical positions (depth test "equal"): share the function.
- Material records have three free words, meant for `sway`, `translucency` and `cutout`.
- The sun's far map reaches 90 m, `depth16unorm` over the whole static scene: too coarse for 2 km, see `engine-light`.
- `mat4()` is all zeros, and all-zero matrices draw nothing.
