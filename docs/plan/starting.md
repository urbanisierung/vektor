# Starting and stopping a game

Rule of the owner, for every game: always a progress indicator, always a way to stop whatever goes on, and a game never freezes the computer.

## What went wrong

After Hours nearly froze a desktop. It handed the graphics card 54 shaders and 38 submits at once, single ones of many seconds on a slow card. While a
card works on one submit nothing else is drawn, no window and no pointer, and after some seconds the system ends the browser's graphics process
("A valid external Instance reference no longer exists").

## How it works now

| Where                             | What it does                                                                                                                                    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/engine/src/gpu/pace.ts` | Two to six shaders at a time, by cores. Work in pieces: the next one when the last is done. Frames only while the card keeps up.                |
| `packages/engine/src/surfaces.ts` | Surfaces painted some rows a submit, as many as take 8 to 30 ms, with scratch memory for one layer instead of all.                              |
| `renderer/{shadows,probes}.ts`    | A slow card draws a share of the shadow maps and faces of a reflection per frame (`share`, down to 1/32).                                       |
| `packages/shell/start.mjs`        | The strip with progress and "Stop", written into the page by `startPage()` in each `vite.config.ts`: there before any script.                   |
| `packages/shell/src/start.ts`     | Fills the strip, `inTurn` and `breathe` between parts, `stopGame`, "Stop the game" beside every open menu.                                      |
| `packages/shell/src/ready.ts`     | Compiles, then draws hidden until light and shadows are there, then shows the game.                                                             |
| `packages/shell/src/guard.ts`     | Asks the player when the card is seconds late (6 while loading, 3 while playing) or a frame takes over 0.7 s. All waiting work rests meanwhile. |
| `packages/shell/src/comeback.ts`  | A page that lost its graphics, was closed while loading or was too heavy starts simpler the next time, and says so.                             |

"Stop" leaves for `?stopped`, a page that loads nothing: scripts, workers and graphics memory all go with the old page. `?less` starts with simpler
graphics, `?less=0` with the full ones. Happy Path uses no graphics card and has no strip. Scripted browsers get no question; `?guard` turns it on there.

## For a new game or a new part

- `startPage()` in `vite.config.ts`; `run` of the shell does the rest.
- Between two parts that take over 50 ms: `await inTurn(() => createX())` or `await breathe()`. Longshadow has generators for it (`src/steps.ts`).
- A canvas that becomes a picture while loading: `getContext("2d", { willReadFrequently: true })`. Else handing it over waits for all that the card still has to do, seconds on a slow one.
- Compute passes of a game's own: no submit over some milliseconds; `paintSurfaces` does it for surfaces.
