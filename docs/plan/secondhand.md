# Second Hand: beside everybody you have been

`apps/secondhand`. The name, the keepers, the foes and the idea of the night are our own. One keeps the flame on a giant clock face alight for thirty
seconds; then time runs back, one more gate opens, and the same thirty seconds come again, with all earlier selves.

## Rules that must hold

- Earlier selves walk exactly the way that they were played. Their weapons aim afresh, so they never waste a loop on foes that are gone.
- A loop brings all parties of the loops before and a new one. Eight loops; the Moth Queen comes in the fourth, Midnight in the last.
- A failure costs one of three springs and is still worth something: that self stays as company, and one who fell can be helped up.
- Standing still must lose. Inside the sun (`GLARE`) one is dazzled, the gates lie outside.
- The same seed and the same steps give the same night (`Chance`, no `Math.random` in `src/core`). Tonight's clock and the links rest on it.
- What brings people back is the next night, never a loss: no streaks, nothing that runs out, nothing to buy. A missed day costs nothing.
- A link is read as a stranger's text: `decode` in `link.ts` takes only what a night can really hold, and names lose everything but letters, digits and a few marks.

## Where things are

| Folder      | What                                                                                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/` | the game without a picture, 60 steps a second. `tuning.ts` all numbers and texts of cards, `parties.ts` who comes, `world.ts` rules, `bot.ts` a computer player, `link.ts`, `keep.ts` |
| `src/look/` | clock, dial, foes and keepers, surfaces (`paint.wgsl`), all by code                                                                                                                   |
| `src/play/` | camera, hands, display, words, the lesson (`learn.ts`), menu, sound                                                                                                                   |
| `src/`      | `scene.ts` shows a world, `game.ts` joins everything, `still.ts` pictures                                                                                                             |

A new weapon: its row in `ARMS`, what it does in `world.ts`, a colour in `shapes.ts`, a voice in `sound.ts`, a goal in `keep.ts`. A gear: `GEARS`, and where it counts in `world.ts`.

## See and play it

```bash
pnpm --filter @vektor/secondhand test
BALANCE=40 HOUR=4 KEEPER=ines npx vp test run --silent=false src/core/balance.test.ts   # in apps/secondhand: nights that the computer player holds
pnpm --filter @vektor/secondhand build
pnpm --filter @vektor/secondhand play                 # by keys, with a link to a friend, a minute; with a folder it takes pictures
pnpm --filter @vektor/secondhand touch out/           # by thumbs on the emulated phone, really drawn; `out/ landscape`, `out/ desktop`
cd apps/secondhand && node ../../packages/shell/shot.mjs out.png "shot=play&loop=6&at=1130&ticks=14&settle=5&texels=256&hud=0" 960x540
```

The lesson in the page: `FIRST=KeyD node ../../packages/shell/learn.mjs [out/] [phone]`. Its night has a seed of its own; `World.still` stops the clock while one learns to walk.

Stills: `loop` from 0 to 7, `at` the step within it, `seed`, `hour`, `keeper`, `arm`, `phase=back`; `on=-1&from=x,y,z` is a camera that looks at a self (-1: the living one).
