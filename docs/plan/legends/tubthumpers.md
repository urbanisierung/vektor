# Tub Thumpers: toy boats, a big ball and a lot of water

`apps/tubthumpers`, no wasm, no server, no Rapier: boats, ball and water have their own small physics. One to three wind-up boats a side push,
lift and thump a striped ball into the other side's overflow pipe. The tub's walls carry a film of water, so one sails up them; the water itself is a
height field that everything disturbs and that moves everything.

## Rules that must hold

- **The same input gives the same match, to the bit.** Everything in `src/core/` runs in fixed steps of 1/60 s with its own random numbers (`chance.ts`):
  no `Math.random`, no `Math.sin` in a rule. The cup of the day depends on it.
- **The water is real.** `core/water.ts` is what moves ball and boats, and the same numbers are what one sees. A thump sends a crescent; a boat that hops from a
  crest gets its height on top (`World.hop`). A change there is a change of balance.
- **The computer plays by the player's buttons.** `core/bot.ts` writes only the `Input` that hands write. It plays plans through in its head
  (`worth`, `waveWorth`) and takes the best; a skill is how many plans it thinks of, how often it looks and how wrong it aims (`SKILLS`).
- **One always knows where the ball is**: a ring on the water below it (`water.wgsl`), an arrow at the edge when it is out of sight, a camera that watches it.
- **What is won is won by playing.** `GOALS` in `core/keep.ts` opens boats, paints and balls; boats differ by a few per cent, never by more than a player can make up.
  No streaks, nothing to buy, nothing that runs out. What the browser has kept is read back as if a stranger had written it (`parse`).
- A goal is shown again from the tape (`core/tape.ts`, seven seconds of everything), the rules stand still meanwhile (`sim.halted`).

## Folders

- `src/core/`: `tuning.ts` all numbers, `tub.ts` the shape of a tub, `water.ts`, `world.ts` the match, `bot.ts`, `league.ts` clubs, season, cups, cup of the day,
  `drills.ts` ten drills, `pilot.ts` somebody who can do them, `keep.ts` saves and unlocks, `sim.ts` for the shell.
- `src/look/`: `water.wgsl` and `water.ts` draw water, tub and pipes as one figure (refraction, caustics, foam, wet walls), `boats.ts`, `ball.ts`, `places.ts` the five rooms,
  `kit.ts` and `paint.wgsl` the materials.
  `shapes.test.ts` shoots rays at every boat and ball: a face wound the wrong way round is not drawn (`Mesher.grid` faces along the row x to the next row).
- `src/play/`: camera, hands, display, menu, lesson, sound and music (a tune a tub), words. `scene.ts` joins the picture, `game.ts` everything, `still.ts` stills.

## Adding

- A boat: `BOATS` in `tuning.ts`, its shape in `look/boats.ts` (with the place of its key in `KEY`), a goal in `keep.ts`.
- A tub: `TUBS` (shape, weather), `PLACES` in `look/places.ts`, how its walls look in `tub_look` in `water.wgsl`, a tune in `sound.ts`, a word for its weather in `words.ts`.
- A twist: `TWISTS`, and what it does in `world.ts`. A drill: `DRILLS`, `Drill`, and how `pilot.ts` does it: the test asks for a medal.

## Commands

In `apps/tubthumpers`, after `vp build` for everything with a browser:

- Tests, about 15 s: `npx vp test run`. All leagues, cups and unlocks by a computer player: `WHOLE=1 npx vp test run --silent=false src/core/whole.test.ts`, some minutes.
- Balance: `BALANCE=20 npx vp test run --silent=false src/core/balance.test.ts` (`SIZE=2`, `TUB=pond`, `TWIST=soap`, `SKILLS=1,2`).
- A still: `node ../../packages/shell/shot.mjs out.png "shot=play&tub=hotel&at=600&texels=256&hud=0" 960x540`; more in `src/still.ts`.
- Played by keys, two or three minutes, much longer with pictures: `node scripts/play.mjs [out/]` (it skips drawing between its pictures, so those after a change of scene come out too dark; the game is not); by thumbs: `node scripts/touch.mjs [out/] [landscape]`; the lesson:
  `FIRST=KeyW node ../../packages/shell/learn.mjs`.
