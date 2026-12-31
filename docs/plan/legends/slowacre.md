# Slowacre: a small farm on the back of a very old tortoise

`apps/slowacre`. One lies down on a small hill to wait for the ferry, and the hill gets up. Marrow walks once around the country, a few steps a day, and
the farm goes along on her shell. Places take the part of seasons. The name, the countries, the crops, the ten neighbours and the end of the road are our own.

## Rules that must hold

- Nothing punishes absence. She sleeps while the game is closed; nothing withers, no streaks, nothing runs out, nothing to buy. A day without water only grows little.
- Every action is one button beside a thing (`World.aim` says which). All menus stand somewhere on the shell: hearth, plans, map, chest, basket, door.
- She walks by miles, not by scenery: `s.miles` moves the land, so standing still means that she stands. She never teleports while one looks; a new road is built at night.
- A great round is seven roads: the marsh first, the coast last, five chosen at forks. It takes a careful farm 50 to 60 days, a careless one up to 75, a day about six and a
  half minutes at the most. The computer player proves it at both ways (`core/round.test.ts`); a careless one is never stuck.
- Balance on the shell matters, but never ends anything: she leans, slows down and complains. Everything on one side must always be possible, and always worth moving.
- What is at the end is told in letters bit by bit, and is a gift, not a score. An empty chest has an ending of its own, which is no scolding.
- The stories of neighbours end. No filler: whoever has nothing new to say says one line and goes on working.
- The same seed and the same steps give the same farm (`Chance`, no `Math.random` in `src/core`).
- What is kept is read like a stranger's text (`core/keep.ts`): what cannot be is dropped, the rest of the farm stays.
- WGSL of this app is not minified in `vite.config.ts`: the engine cuts pieces out of its shaders by their line breaks.

## Where things are

| Folder      | What                                                                                                                                                                                                                                                                                                |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/` | the farm without a picture, 60 steps a second. `tuning.ts` numbers, `goods.ts` places, crops, dishes, buildings, `people.ts`, `villages.ts`, `letters.ts` all that is said, `shell.ts` the ground, `lean.ts` balance, `world.ts` rules, `bot.ts` a computer player, `keep.ts`                       |
| `src/look/` | `tortoise.ts` head, neck, legs and gait, `carapace.ts` the shell, `land.ts` and `nature.ts` the six countries, `sky.ts` light, `homes.ts` a house for each neighbour, `works.ts` buildings, `crops.ts`, `figures.ts`, `farm.ts` puts it on the shell, `effects.ts`, `hob.ts`, `paint.wgsl` surfaces |
| `src/play/` | `eye.ts` camera from the boots to all of her, `hands.ts`, `hud.ts`, `menu.ts` pages, `learn.ts` lesson, `sound.ts`, `postcards.ts`, `words.ts`                                                                                                                                                      |
| `src/`      | `scene.ts` shows a world, `game.ts` joins everything, `still.ts` pictures                                                                                                                                                                                                                           |

Everything on her stands in shell metres (x to her left, z to her head) and is drawn through `kit.shell`, which sways; the land has the world's metres.

## Adding things

- A crop: its row in `CROPS` (`goods.ts`), a picture in `play/icons.ts`, a shape in `look/crops.ts`. It thrives in one place and sulks in another.
- A dish: `DISHES`. A building: `BUILDINGS`, `workModel` in `look/works.ts`, and what it does in `world.ts`.
- A neighbour: `people.ts` (where from, scenes with a wish, an answer, a bond), looks in `look/figures.ts`, a house in `look/homes.ts`, a voice in `play/sound.ts`.
- A letter: `letters.ts` with the condition (`when`) on which it comes. A village: `villages.ts`.
- A country: `PLACE` in `goods.ts`, then `land.ts` (shape), `nature.ts` (what grows), `sky.ts` (light), `sound.ts` (song), `villages.ts`.

## See and play it

```bash
pnpm --filter @vektor/slowacre test                    # rules, saves, lesson, one whole round each way
BALANCE=6 [LOG=1] npx vp test run --reporter=verbose src/core/round.test.ts   # in apps/slowacre: six rounds each way, with their sums
pnpm --filter @vektor/slowacre build
pnpm --filter @vektor/slowacre play [out/]             # by keys: a farm begun, a village, a night, the page loaded again, the end of the road
pnpm --filter @vektor/slowacre touch [out/] [landscape] # by thumbs on the emulated phone, really drawn
FIRST=KeyW node ../../packages/shell/learn.mjs [out/] [phone]                 # in apps/slowacre: the lesson in the page
cd apps/slowacre && node ../../packages/shell/shot.mjs out.png "shot=play@1,play@2&day=30&place=lake&v1=zoom:0.95;hour:20&v2=zoom:0.3&texels=64&settle=4&hud=0" 960x540
```

Stills: `day` is that day of a farm which the computer player has worked (`seed`, `manner=careless`), `place`, `hour`, `miles`, `weather`, `mood=graze`; camera `zoom` 0 to 1, `turn`, `tip`,
`on=x_z` on the shell, or `from=x_y_z&to=x_y_z` in shell metres; `v1=…;…` holds what is different in view `@1`. `hob=1` looks at the end of the road: do not put that picture on a page.
