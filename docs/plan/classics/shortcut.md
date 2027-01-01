# Shortcut: mow the maze before the party

`apps/shortcut`. After the great maze chases, and no copy of any: rules, animals, mazes, looks and tunes are our own. The hedge maze of an estate
stands in long grass. A garden gnome on a small mower cuts it at night, while the topiary animals hunt whoever does. Long grass is slow, and with the blades up one vanishes in it;
short grass is quick for everybody. So the maze gets faster and barer the more is done, and what one leaves standing is the strategy.

## Rules that must hold

- Four directions and one button (hold: blades up, slow, quiet, no track, the grass stays). A direction may be pressed before the corner; the mower takes it by itself.
- Blades up in grass that still stands, with nobody who hunts nearer than `DEEP.near`: one has vanished (`Mower.deep`). The lamp goes out, there is no noise and no track,
  whoever hunted stops, looks around (`lose`) and searches somewhere else, and may walk over the spot. What still finds one: the mole, a boar at full speed, an animal led by a
  player, the dragon's head, and the cough of an engine that stood too long. The player sees it: lamp, ring, "Hidden" beside the hats, `!` and `?` above the animals.
- Long grass must be worth something: over all levels the computer player that hides is caught clearly less often than the one that doesn't (`balance.test.ts`, a short form
  of it in `world.test.ts`). 24 games of each of the 40 nights, with seeds that were not tuned with: hiding wins 949 of 960 and is caught 201 times, never hiding wins 923 and is
  caught 399 times. By garden (caught, hiding / not): parterre 13 / 51, kitchen 46 / 82, terraces 39 / 63, glasshouse 40 / 83, lawn 63 / 120. It costs time, most of all where the grass
  grows back: there and before an open gate the computer hides only shortly.
- Every animal finds one in an honest way that can be seen and used: the fox by the fresh track, the heron by sight along short straight paths, the boar by a charge
  that it announces, the goose by the sound of the engine in the ring around her, the mole where the grass is long, after the ground has trembled.
- No maze has a dead end, and all of its grass can be reached: `troubles()` in `maze.ts` says what is wrong, `levels.test.ts` asks it for all forty.
- The computer player finishes all forty nights by the real rules, without parts from the shed. Nothing needs a bought part.
- The same seed and the same input give the same night (`Chance`, no `Math.random` in `src/core`). The garden of the day rests on it, and is shown only once the
  computer player has finished it with at most one catch (`findDay`).
- Three catches end a night, nothing else is lost. Rosettes stay, parts can be taken off again for all that they cost. No streaks, nothing that runs out, nothing to buy.

## Where things are

| Folder      | What                                                                                                                                                                                                                                                                                         |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/` | the game without a picture, 60 steps a second. `tuning.ts` all numbers and the texts of animals and parts, `maze.ts` how a maze is written, `levels.ts` the forty nights, `world.ts` rules, `hunters.ts` the animals, `bot.ts` a computer player, `grow.ts` day and endless night, `keep.ts` |
| `src/look/` | `grass.ts` patches that part, fall and lie in stripes, `leaves.ts` clipped hedge out of cards, `garden.ts` and `props.ts` the five gardens, `animals.ts`, `things.ts`, `palette.ts` light and colours, `paint.wgsl` surfaces; all by code                                                    |
| `src/play/` | camera, hands, display, words, the lesson (`learn.ts`), menu, sound                                                                                                                                                                                                                          |
| `src/`      | `scene.ts` shows a world, `game.ts` joins everything, `still.ts` pictures                                                                                                                                                                                                                    |

A new night: draw it in `levels.ts` (the signs stand at the top of `maze.ts`; `mirrored` doubles the left half), run the tests, then `PARS=1` for its time.
A new animal: `HUNTERS`, its letter in `maze.ts`, how it thinks in `hunters.ts`, its body in `animals.ts`, a colour in `TINT`, what is seen of its senses in `scene.ts`.
All matrices lie in one buffer of the engine that gives nothing back: `Kit.hold` hands the rooms of the last garden on to the next. Never destroy `transforms.buffer`.

## See and play it

```bash
pnpm --filter @vektor/shortcut test
BALANCE=6 npx vp test run --silent=false src/core/balance.test.ts   # in apps/shortcut: hiding against not hiding, per level; ONLY=kitchen-3, PARS=1, FROM=100 other seeds
pnpm --filter @vektor/shortcut build
pnpm --filter @vektor/shortcut play             # by keys, also two at one screen, together and against each other; with a folder it takes pictures
pnpm --filter @vektor/shortcut touch out/       # by thumbs on the emulated phone, really drawn; `out/ phone` upright, `out/ desktop`
cd apps/shortcut && node ../../packages/shell/shot.mjs out.png "shot=play&level=parterre-5&at=30&settle=3&texels=128&hud=0" 960x540
```

The lesson in the page: `FIRST=KeyD node ../../packages/shell/learn.mjs [out/] [phone]`.

Stills: `level`, `at` seconds played by the computer or `won`, `view=play|above|home|near`, `from=x,y,z` looks from beside the mower, with `on=0` from beside the
first animal, `ahead` turned with the mower (z is before it), `high` how high it looks, `mode=heron:look`, `sharp`, `glow` a rocket, `plain` without rings and lines, `two`, `move` goes on playing. Several in one load, which is much
quicker: `shot=a,b,c&more=<query of b>;<query of c>`, there with `~` for `=` and `/` for `&`.
