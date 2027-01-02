# Tidewright: the sea wants its ground back

`apps/tidewright`. The names, the tower, the letters, the creatures and the sea's rhythm are our own. One lives on islands made of six-sided
columns, digs, gathers and builds, and every night the sea comes higher. What a dike keeps dry until dawn, though the sea would have it, is won.

## Rules that must hold

- The sea is a flood, not a height: water is where it can flow to from the edge of the world, through cells that nothing tight closes. What is walled
  in stays dry below the sea, too, and what is cut off keeps its water as a pool until it is pumped, drained or, one layer deep, dried by the sun.
- The almanac never lies. `tideOf(day)` is all there is to know: the curve on screen, the almanac and the sea read the same numbers.
- Loose ground that somebody has heaped up does not last, a dike does. Ground that was there from the start is never taken.
- Held ground counts at high water: land that the sea would cover at this height if nobody had built (`natural` in `world.ts`), and that is dry.
- The great spring tide is won by what is true at its peak: the hearth burns, and at least four of six tide stones are dry under the open sky.
  A lost great night costs four days and nothing else.
- Danger is modest: light, walls, the bell and dawn send guests away, `quiet` has none. Who faints loses half of the raw goods until morning, when they
  lie on a shore. Tools, parts and works are never lost.
- The same seed grows the same islands everywhere (`Chance`, `wave` instead of `Math.sin`, no `Math.random` in `src/core`). The tide of the day rests on it.
- What brings people back is tomorrow's ebb, never a loss: no streaks, nothing that runs out while one is away, nothing to buy.
- A kept island is the seed and what differs from it. It is read as a stranger's text: `revive` in `keep.ts` looks at every number.
- A change shows at once: the piece of land under one's hands is built anew in the same frame, all others in turn.

## Where things are

| Folder      | What                                                                                                                                                                                                                                                                                                                  |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/` | the game without a picture, 60 steps a second. `grid.ts` columns and layers, `blocks.ts` everything one can dig, carry and make, `gen.ts` islands, `water.ts` the flood, `tide.ts` the rhythm, `story.ts` chapters and letters, `world.ts` rules, `foes.ts`, `bot.ts` a player, `keep.ts` and `shelf.ts`, `lesson.ts` |
| `src/look/` | `kit.ts` shapes and materials, `paint.wgsl` all surfaces, `mesh.ts` and `land.ts` the ground in pieces, `sea.ts` water in tiles, `things.ts` models, `set.ts` puts them up and moves them, `sky.ts` hours and weather, `hand.ts`                                                                                      |
| `src/play/` | eye, hands, display, words, the pages of the almanac (`menu.ts`), the curve (`chart.ts`), icons, the lesson, sound and music                                                                                                                                                                                          |
| `src/`      | `scene.ts` shows a world, `game.ts` joins everything, `still.ts` pictures, `builds.ts` works for pictures                                                                                                                                                                                                             |

A new block: `B`, `KINDS` and `NAMES` in `blocks.ts`, its tiles in `mesh.ts`, an icon, a recipe. A part that is no whole cell: a model in `things.ts` and its line in
`set.ts` instead of tiles, what it does in `watch` or `touch` of `world.ts`. A thing that grows or lies about: `T`, `SMALL` in `world.ts`, a line in `gen.ts`, a model.
A chapter: `CHAPTERS`, and what the tower gets in `towerWalls`. After a change to any of these the computer player has to finish the story.

A cell is 1.0 m from side to side and 0.5 m high; layer 20 is the middle of the tide. `Water.sea` is what hangs together with the sea, `Water.pool` in 255ths what does not.

## See and play it

```bash
pnpm --filter @vektor/tidewright test
ISLANDS=8 npx vp test run src/core/bot.test.ts         # in apps/tidewright: the program finishes the story on more islands, some seconds each
pnpm --filter @vektor/tidewright build
pnpm --filter @vektor/tidewright play                   # by keys: first day, book, reload, then the whole story by the program; with a folder it takes pictures
pnpm --filter @vektor/tidewright touch [out/]          # by thumbs on the emulated phone, really drawn; `phone` after it: upright, `desktop`: by mouse
cd apps/tidewright && node ../../packages/shell/shot.mjs out.png "shot=a@tower,b@night&texels=256&settle=6&ticks=6&hud=0" 960x540
```

The lesson in the page: `FIRST=KeyW node ../../packages/shell/learn.mjs [out/] [phone]`. Its island is always the same (`LESSON_SEED`), its clock stands until the sea is needed.

Stills: any number of places in one load, `shot=a@tower,b@near=ruin2;hour=0.36;yaw=40`. The first lines of `still.ts` say what a place can name, `SPOTS` has some that are ready.
