# Nightcap: a town that walks in its sleep

`apps/nightcap`. The name, the town, its sixty people, the dreams and how they pass on are our own. At full moon everybody sleepwalks over the roofs.
The night watch leads them to their beds with dreams, and a dream passes on to whoever bumps into its dreamer.

## Rules that must hold

- They walk on whatever happens. Nobody can be steered; one can only give a dream, or call it back.
- A dream passes on when two meet face to face, or somebody bumps into one who stands. Nobody has the same dream twice, so none runs to and fro for ever.
  Two who walk the same way do not bump.
- What a dreamer is at, it dreams to the end. The mason's twelve pillows belong to the dream, not to the head.
- Noise wakes (`EAR` in `tuning.ts`). The woken shout, and that wakes others. A song puts them back to sleep. Whoever goes home awake is lost to the night.
- Nobody is hurt: who falls too far wakes in the snow and walks home.
- Winding back is free, as far and as often as one likes. Letting go forgets what lay ahead.
- The same level and the same deeds give the same night: fixed steps, 60 a second, whole numbers for places, no `Math.random` in `src/core`.
- Every level carries a plan that wins it with all three marks. A new one without does not pass the test.
- The night of the day is built from the date and offered only when a program has won it. Its plan is what "Show me a way" plays.
- A link and a save are read as a stranger's text (`link.ts`, `keep.ts`): only what a level can really hold gets through, names lose everything but letters, digits and a few marks.
- From the second part on at most two nights of a part are won with one dream, and the last three need three or more. A night that is won by giving dreams at random is no night:
  the first part teaches, there it may happen.
- Upright, a phone shows a part of the stage: near enough that a finger meets one sleeper, going along with the chosen one, and all of it as a strip (`strip.ts`) that one can tap.
- One's own level can be sent only after one has won it. No streaks, nothing to buy.

## Where things are

| Folder             | What                                                                                                                                                                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/`        | the game without a picture. `tuning.ts` numbers, `world.ts` rules, `night.ts` winding, `build.ts` the words that levels are drawn with, `plan.ts` plans and who follows them, `search.ts` a program that looks for ways, `folk.ts` the people |
| `src/core/levels/` | the forty-five levels, nine to each part of the town                                                                                                                                                                                          |
| `src/look/`        | ground that can be dug (`ground.ts`), houses and backdrop (`town.ts`), water and quays (`canal.ts`), people, things, dream pictures, surfaces (`paint.wgsl`), all by code                                                                     |
| `src/play/`        | `desk.ts` what the player has in hand (keys, thumbs, pad and the lesson all go through it), camera, hands, display, menu, builder, lesson, sound                                                                                              |
| `src/`             | `scene.ts` shows a night, `game.ts` joins everything, `still.ts` pictures                                                                                                                                                                     |

## How to add

- A level: an entry in `levels/part*.ts`. `draw` builds it from houses, polygons of snow or thatch and things; a cell is 25 cm, the stage 128 by 72. The plan is a
  list of orders, `"mole 0 r33"`: this dream, to number 0 (or `any`, whoever gets there first), when they walk to the right past 33. `take`, `t` (step), `l`, `y>`,
  `y<`, `fall`: `plan.ts`. The test plays it. Look for cheaper ways, with fewer dreams than `par`: `SEARCH=700 ONLY=<id>`, see below.
- A dream: its number and stock in `tuning.ts`, what it does in `world.ts`, a picture and colour in `look/icons.ts`, a word in `play/words.ts`.
- A person: `folk.ts`. Sixty is the number of people in the largest level, and the test counts them.

## See and play it

```bash
pnpm --filter @vektor/nightcap test
SEARCH=700 npx vp test run --silent=false src/core/levels.test.ts   # in apps/nightcap: is there a way with fewer dreams than par?
pnpm --filter @vektor/nightcap build
pnpm --filter @vektor/nightcap play [out/]                 # by keys, then all forty-five nights through the menu; SHORT=1: six of them
pnpm --filter @vektor/nightcap touch out/ [phone|desktop]  # by fingers on the emulated phone, really drawn
cd apps/nightcap && node ../../packages/shell/shot.mjs out.png "shot=play@level:swim;at:900&settle=5&texels=128&hud=0" 960x540
```

The lesson in the page: `FIRST=ArrowRight node ../../packages/shell/learn.mjs [out/] [phone]`.

Stills: `play@level:<id>;at:<step>`, played by the level's plan up to that step; `zoom`, `x`, `y` in metres bring the camera nearer. Several views in one load: separated by commas.
