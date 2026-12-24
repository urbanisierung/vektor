# Floodlight: plan

**Goal:** a football match one wants to play again, eleven against eleven, that looks like a television broadcast on a good evening. In the browser,
on a desktop with keyboard or gamepad and on a phone with thumbs. Sixteen invented clubs from European cities.

**How to use this plan.** Each workstream is one session. Read this file, your brief and `docs/agents/project.md`, nothing else up front. Use the
superpowers skills (`subagent-driven-development`, `test-driven-development`, `verification-before-completion`) and the caveman skill for chat. The design is approved:
no questions about taste, decide and note it. Subagents: Sonnet 5.6 to implement, Haiku 5.5 to search, at most three at once on different files.
Code, comments, commits and docs are normal English. Write only what is needed. Say when a compact helps.

Standing wish of Adam: "absolutely stunning and outstanding", "super realistic", "super fast", "use all the mighty power of the engine". A plain colour or a bare primitive is never done.

## The game

- **Into a match in two clicks**: the last clubs are chosen, kick-off within 8 seconds on 50 Mbit/s.
- **Play**: passes along the grass, through balls, lofted balls, shots with power and curl, headers, volleys, tricks, standing and sliding tackles; all rules with offside, fouls,
  cards, advantage, free kicks with walls, penalties, substitutions, extra time, shootouts.
- **Ways to play**: friendly; the _Floodlight Cup_ (16 clubs, knockout); a league season (15 match days); penalty shootout; training ground with short drills that teach the controls. Two people at one screen, together or against each other.
- **Evening light**: noon, golden hour, dusk, night under floodlights; clear, clouds, rain, snow, fog. Night in light rain is the picture of the game.
- **Between play**: walk-out, goals celebrated and shown again from three cameras, bookings, half-time numbers.
- **No server.** Progress stays in the browser. Online play is not planned.

**Law and tone.** No real club, league, player, sponsor, crest, chant, kit or stadium, and nothing that resembles one: `apps/football/src/clubs/list.ts` is the measure. Names of players are invented and tested against
famous ones by hand. Never the word FIFA, UEFA, EA. Fouls hurt nobody for long: no injuries, no blood. Supporters are loud and friendly.

## What exists

A whole match plays from kick-off to the final whistle, and the page shows it with dummies. Pictures: `/mnt/project-files/football/base/`.

| Piece                                                      | Where                                               |
| ---------------------------------------------------------- | --------------------------------------------------- |
| The match: ball, bodies, touches, pad, brains, rules       | `crates/football/src`                               |
| Wasm module, offsets, the teams' way into the sim          | `crates/football-wasm`, `packages/football-wasm`    |
| The page, one folder per part                              | `apps/football/src/{pitch,stadium,squad,show,play}` |
| Bones, poses, moulding of bodies and heads                 | `packages/people` (from Longshadow)                 |
| Coats, cloth, gaits and moves of Longshadow, to learn from | `apps/longshadow/src/people`                        |
| Loop, stills, meshes, textures from code                   | `packages/shell`                                    |

```bash
bash scripts/setup.sh                                   # once, in the background
cargo test --release -p football
cargo run --release -p football --example matches 20 6 1  # matches, minutes a half, level: scores and counts; TRACE=1 one line a second
pnpm --filter @vektor/football-wasm build && pnpm --filter @vektor/football build
cd apps/football && pnpm shot /tmp/a.png "shot=own,goal&ticks=700&settle=3&seed=3&tier=low" 960x540      # under two minutes
```

Stills: views in `views.ts`, or `eye=x,y,z&at=x,y,z`. The match until `ticks` is played by the computer, always the same for a `seed`. Also `home=`, `away=`, `hour=`, `sky=`, `minutes=`, `skill=` (`fixture.ts`).
Two at a time at most. Judge the final look on `tier=high`. In the browser: arrows; S pass, W through, A loft or slide, D shoot or tackle, shift sprint, space switch player, Q finesse, E trick; gamepad.

## How it works

- **Places:** metres, x from goal to goal, z across, y up, the origin is the centre spot. The gantry looks along -z. The home team attacks +x in the first half. Measures: `crates/football/src/pitch.rs`.
- **The sim** decides everything that matters for the score: 60 ticks a second, no clock, no std maths, no allocation; chance comes from `World::dice` only. Each player
  gets a `Want` per tick, from the pad (`pad.rs`) or the computer (`brain.rs`). When an act begins, its `Meet` says at once which part meets the ball, when and where: so the picture can lead the foot to the ball in time.
- **The picture** reads `stage.seen`, never `sim.floats`: `show` puts the live match or a replay there. A stadium is built once per page; another fixture loads the page again (`openFixture`).
- A player on screen: sim → `squad/motion.ts` writes a `Pose` → `apply` bends the `Rig` → a body skinned to the bones of `packages/people`.

## Contracts

| Between           | Where                                                                                                 | Rule on change                                                                                                                        |
| ----------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| sim ↔ page        | `crates/football/src/draw.rs`, enums in `body.rs`, `rules.rs` = `packages/football-wasm/src/index.ts` | both together, add at the end, never renumber; the merging thread raises `Host::ABI`; commands to 15 are `brains`', from 16 `match`'s |
| pad, brain → body | `Want`, `Make` in `body.rs`                                                                           | additions only                                                                                                                        |
| motion ↔ players  | bones and `Pose` of `packages/people`, `Figure` in `squad/index.ts`                                   | additions only; Longshadow's tests stay green                                                                                         |
| parts of the page | `Stage`, `Seen`, `Part` in `part.ts`; `Fixture` in `fixture.ts`; `Club` in `clubs/list.ts`            | additions only                                                                                                                        |
| mood of the crowd | `mood.ts`, on the stage as `stage.mood`: `Mood`, `SONGS` with beat and claps                          | fans and sound read it; additions only                                                                                                |
| stands → fans     | `fans/seats.ts`: `SeatList` → `Seats`; `createStadium(..).seats` is a promise of them                 | both together                                                                                                                         |
| engine ↔ game     | `packages/engine/src/api.ts`                                                                          | additions only                                                                                                                        |

Commit a contract change alone as `contract: ...`, push it and say so at once.

## Workstreams

| Brief                 | Owns                                                                                                     | Model      |
| --------------------- | -------------------------------------------------------------------------------------------------------- | ---------- |
| [match](match.md)     | `crates/football/src/{ball,body,touch,pad,maths,pitch,command}.rs`                                       | Opus 5.6   |
| [brains](brains.md)   | `crates/football/src/{brain,rules,team}*`, new files for keeper, referee, tactics; `examples/`, `tests/` | Opus 5.6   |
| [turf](turf.md)       | new `outdoor/turf*` in the engine; `apps/football/src/pitch/**` without goals                            | Opus 5.6   |
| [fans](fans.md)       | new `outdoor/fans*` in the engine; `apps/football/src/{fans/**,mood.ts}`                                 | Opus 5.6   |
| [light](light.md)     | new `renderer/floods*`, sky and air over a stadium, `post/*` additions; `apps/football/src/light*`       | Opus 5.6   |
| [stadium](stadium.md) | `apps/football/src/stadium/**`, goals and nets                                                           | Opus 5.6   |
| [players](players.md) | `apps/football/src/squad/{body,ball,kit}*` and `squad/body/**`; `packages/people` head and mould         | Opus 5.6   |
| [motion](motion.md)   | `apps/football/src/squad/motion.ts`, `squad/moves/**`; `packages/people` pose                            | Opus 5.6   |
| [show](show.md)       | `apps/football/src/show/**`                                                                              | Opus 5.6   |
| [play](play.md)       | `apps/football/src/play/**`; the page in `apps/landing`                                                  | Sonnet 5.6 |
| [clubs](clubs.md)     | `apps/football/src/{clubs,sound}/**`                                                                     | Sonnet 5.6 |
| [final](final.md)     | everything after the others, together with the city game; the one pull request                           | Opus 5.6   |

All but `final` start at once. `game.ts`, `main.ts`, `views.ts`, `part.ts`, `fixture.ts`, `surfaces.ts`, `squad/index.ts`, `lib.rs`, `draw.rs`, and in the engine `api.ts`, `scene.ts`, `engine.ts`, `outdoor/index.ts`
have no owner: small edits, pushed at once.

**Others at work.** The city game (`claude/project-thread-k91fl0`) shares the pull request. "Make all games playable on phones" owns quality settings, memory limits (`packages/engine`), `run`, `pad` and `phone` in `packages/shell`; its base (72284c1 of `claude/project-thread-gxs5bc`) is merged here.
In the engine, new things go into new files, edits in shared files are small, additive and off by default: other games' stills stay the same pixel by pixel. Before you change `opaque.wgsl`, the prepass or bind groups, tell the planning thread.

## Merging

The branch of the whole is `claude/project-thread-lrhw9t`; the planning thread ("Build European club football game") merges into it, nobody else pushes there. Sessions start from it.

1. At every milestone: `git fetch origin claude/project-thread-lrhw9t && git merge FETCH_HEAD`. Rebuild the wasm package.
2. Checks for what you touched: `pnpm --filter <name> lint|typecheck|format:check|test|build`, `cargo clippy`, and one still of everything visible that you changed. Tests do not notice a broken shader; a still does.
3. Push your own branch and tell the planning thread branch, commit and milestone, in three lines.

No pull request per workstream. When you finish, report in five lines: done, not done, numbers measured, contracts changed, stills (in `/mnt/project-files/football/<name>/`). Then resolve your thread.

## Fast, on a desktop and on a phone

Cloud sessions have no graphics card. Speed is designed in, counted and made measurable, never assumed. A phone means iPhone 18 Pro and phones two years older (iPhone 16, Pixel 9), Safari, landscape, tier `phone`: all rules in `docs/plan/phones/README.md`; `isLean(tier)` is true for `phone` and `low`. No optional WebGPU feature may be required. An emulated iPhone that counts memory: `cd apps/football && node ../../packages/shell/phone.mjs /tmp/a.png "shot=own&ticks=3&settle=3" iphone-18-pro`.

| What                                                           | `high`, 1440p, M2 or RTX 3060        | phone                           |
| -------------------------------------------------------------- | ------------------------------------ | ------------------------------- |
| GPU frame                                                      | 8.3 ms                               | 12 ms, and no heat after 20 min |
| of it: players / fans / turf / stadium / light, shadows / rest | 1.2 / 1.2 / 1.0 / 1.0 / 1.9 / 2.0 ms | in the same proportions         |
| Triangles in the main view, after culling                      | 1.2 M                                | 250,000                         |
| of it: players / fans / stadium                                | 400,000 / 400,000 / 300,000          | 80,000 / 80,000 / 70,000        |
| Draw calls                                                     | 150                                  | 100                             |
| GPU memory without render targets                              | 450 MB                               | 130 MB; with them 250, peak 300 |
| Main thread per frame, sim included                            | 3 ms, no allocation                  | 5 ms                            |
| Download before kick-off                                       | 8 MB                                 | the same                        |
| From the click to a picture of the stadium / kick-off          | 3 s / 8 s                            | 5 s / 12 s                      |

Heavy moulding (bodies, stands, fans) runs in workers. Each session that draws ends its brief with a cost table: draws, triangles, bytes, per tier.

## Limits of the engine worth knowing

- A shader stage may bind 8 storage buffers and 16 sampled textures. Prepass and opaque pass must compute bit-identical positions (depth test "equal").
- A `Material.picture` works on batches of at most 4,096 triangles; all pictures share 64 MiB (21 on `low`). A bone skin takes four bones per vertex, `outdoor/skin.ts`.
- One sun with cascades fitted to the static scene; spot lights with an atlas of shadow maps; at most 256 lights. Nothing can be removed from the scene but blocks, tiles and panes.
- `outdoor/crowd.ts` places moving things by the hundred thousand on the GPU, without animation: the model for `fans`.
- `engine.effects` has smoke, sparks, splashes; `environment.rain` falls everywhere, also under roofs.
