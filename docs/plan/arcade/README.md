# Parkour Tag and Drone Heist: plan

**Goal:** two more browser games on the Vektor engine, each as good-looking and as fast as Deck 9:
_Parkour Tag_ (first person, sunlit concrete courtyard, 4 to 8 players) and _Drone Heist_ (four drones
against one or two guards in a dark museum).

**How to use this plan.** Each workstream is one session. Read this file, your brief
(`docs/plan/arcade/<name>.md`) and `docs/agents/project.md`, nothing else up front. Use the superpowers
skills (`subagent-driven-development`, `test-driven-development`, `verification-before-completion`) and
the caveman skill for chat. Subagents: Sonnet 5.6 to implement, Haiku 5.5 to search, at most three at
once on different files. Code, comments, commits and docs are normal English. Write only what is
needed.

Source: Adam's specification, 2026-12-23. The briefs repeat every number of it. Standing wish: "it
must look much more realistic". Boxes with a flat colour are never done.

## What exists

Both games start, move, and play online against bots, with placeholder levels and looks.

| Piece                          | Where                                                            |
| ------------------------------ | ---------------------------------------------------------------- |
| Collision: capsules, rays, BVH | `crates/solid`                                                   |
| Netcode for any game           | `crates/netplay` (`Game` trait, `Client`, `Room`, `export!`)     |
| Rules, movement, level, bots   | `crates/tag`, `crates/heist`                                     |
| Wasm module and its offsets    | `packages/tag-wasm`, `packages/heist-wasm`                       |
| Loop, online, stills, look     | `packages/shell` (`runGame`)                                     |
| The games in the browser       | `apps/tag`, `apps/heist`                                         |
| Server: `/ws/tag`, `/ws/heist` | `crates/server/src/{game,netroom}.rs`                            |
| Pages `/tag/play/`, …          | `apps/landing/src/lib/game.ts` (`GAMES`), Dockerfile, Cloudflare |

```bash
bash scripts/setup.sh                            # once, in the background
cargo test -p tag                                # the sim
pnpm --filter @vektor/tag-wasm build && pnpm --filter @vektor/tag build
pnpm --filter @vektor/tag shot /tmp/a.png "shot=plaza,above&settle=3&tier=low" 960x540   # looks
```

## How the netcode works

- The server steps everything (`Game::step`). A client runs only its own seat ahead (`Game::predict`)
  and draws everybody else a few ticks in the past, between two snapshots.
- `Game` is the whole changing state and must stay small and `Clone`: it is copied 64 times. The level
  is separate and never changes; doors and glass are a filter over it.
- **Lag compensation:** every input says which tick was on the player's screen.
  `turn.seen_by(seat)` is the game as that player saw it, at most 200 ms back. Use it for others'
  positions when judging a tag or a shot, and only in `step`. The specification says "rewind by RTT / 2";
  our clients also run ahead and blend, so the exact tick is what makes hits feel right.
- **Reliable changes:** `write(base)` may leave out what `base` already has. The base is a snapshot the
  client acknowledged, so a broken pane is repeated until it arrived, without a second channel.
- A snapshot has at most 1190 bytes for the state (`MAX_STATE`), 30 per second.
- Sounds and particles come from `Game::cues`, which compares two states. Nothing is sent for them.
- Bots fill a room online up to `FILL` seats while somebody plays, so two people already have a match.
- No clock, no randomness (derive it from `seed` and ticks), no allocation, no std maths in the sims.

## Contracts

| Between              | Where                                                                                 | Rule on change                              |
| -------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------- |
| sim ↔ its client app | `crates/<game>/src/draw.rs` = `packages/<game>-wasm/src/index.ts`                     | both together, raise `Host::ABI`            |
| server ↔ client      | `Game::write` / `read`                                                                | raise `Game::VERSION`                       |
| engine ↔ games       | `packages/engine/src/api.ts` (`sun`, `sky`, `setMirror`, `setRooms`, `beams`, `room`) | additions only; the new ones do nothing yet |
| game ↔ shell         | `packages/shell/src/run.ts` (`GameSetup`, `Session`, `GameParts`)                     | additions only                              |

Commit a contract change alone as `contract: ...`, merge it at once, tell the thread it affects.

## Workstreams

| Branch                | Brief                           | Owns                                                      | Waits for | Model    |
| --------------------- | ------------------------------- | --------------------------------------------------------- | --------- | -------- |
| `arcade/tag-sim`      | [tag-sim](tag-sim.md)           | `crates/tag/**`, `packages/tag-wasm/**`                   |           | Opus 5.6 |
| `arcade/tag-game`     | [tag-game](tag-game.md)         | `apps/tag/**`                                             |           | Opus 5.6 |
| `arcade/engine-day`   | [engine-day](engine-day.md)     | sun, sky, daylight exposure in `packages/engine`          |           | Opus 5.6 |
| `arcade/heist-sim`    | [heist-sim](heist-sim.md)       | `crates/heist/**`, `packages/heist-wasm/**`               |           | Opus 5.6 |
| `arcade/heist-game`   | [heist-game](heist-game.md)     | `apps/heist/**`                                           |           | Opus 5.6 |
| `arcade/engine-night` | [engine-night](engine-night.md) | mirror, rooms, beams in `packages/engine`                 |           | Opus 5.6 |
| `arcade/final`        | [final](final.md)               | landing page, wiring, tuning, everything after the others | all six   | Opus 5.6 |

The first six start together. Nobody waits: the game apps work on the placeholder level and with the
engine as it is, and take over each milestone when it is merged. The order that helps most is the
level (M1 of both sims) first, then the engine.

`crates/{solid,netplay,server}` and `packages/shell` have no owner: fix what blocks you, small and
tested, both games' tests green. Deck 9 (`apps/client`, `crates/sim*`, `packages/sim-wasm`) is being
finished elsewhere: do not touch it. It must look and play as before.

## Merging

1. `git fetch origin integration/arcade && git merge FETCH_HEAD` into your branch, at every milestone.
2. Checks for what you touched: `pnpm -r run lint|typecheck|format:check|test|build` or with
   `--filter`; `pnpm check` can die with "Exec format error" in cloud sessions, then
   `npx turbo run lint format:check typecheck test build` works. Look at a still of everything visible
   you changed.
3. Push your branch, then `git push origin HEAD:integration/arcade`. It only fast-forwards; if it is
   rejected, start again at 1. Never force.
4. If your session may push only to its own branch, push there and tell the coordinator the branch and
   the milestone; `final` merges it.

No pull request per workstream. When you finish, report in five lines: done, not done, numbers
measured, contracts changed, stills (in `/mnt/project-files/<branch name>/`).

## Budgets

| What                                     | Limit                   |
| ---------------------------------------- | ----------------------- |
| GPU frame, `high`, 1440p, M2 or RTX 3060 | 8.3 ms                  |
| Main thread per frame                    | 2 ms, no allocation     |
| `Game::step` in Wasm with all bots       | 0.3 ms                  |
| `Game::predict`, one seat                | 10 µs (15 per snapshot) |
| Download of one game, gzip               | 300 KB (now 110)        |

Cloud sessions have no GPU: report draws, texture reads and bytes, never software frame times.

Hosting: one process for all games on one small Fly.io machine, page on Cloudflare (another host, so
`?server=wss://…/ws/tag`). No second process, no disk. Deck 9 today: 32 players take about 7 % of a core.

## Deviations from the specification

| Specification                | Here                                      | Why                                                       |
| ---------------------------- | ----------------------------------------- | --------------------------------------------------------- |
| rewind by RTT / 2            | the exact tick the player saw, max 200 ms | clients run ahead, RTT / 2 would judge too late a picture |
| reliable delta packet        | acknowledged deltas inside the snapshots  | works over datagrams, no second channel                   |
| ring of 64 inputs and states | 128 inputs, one state, replay             | same result with less memory                              |
| no assets but geometry       | textures and sound from code as in Deck 9 | tiny download                                             |
