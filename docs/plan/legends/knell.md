# Knell: every foe carries a bell

Third-person duels, hard and fair, in `apps/knell`. A bell-founder with a long hammer goes down into Tolmere, a city under the sea
whose bells hold up the water and have rung themselves mad. Every blow is counted in by a bell, and on its toll the bell can be stilled.
No wasm, no server; all shapes, surfaces and sounds are made by code. The rules for all five games are in `README.md` beside this file.

## Rules that must hold

- **Every blow can be read three ways:** by ear (the strokes of its bell, the last one is fuller), by eye (a ring of light that closes on
  the bell and turns white in its last 13 ticks), by posture. The game must be playable without sound: a new blow needs all three. Who strikes
  from outside the picture is shown at its edge (`.aside`).
- **Whole ring: tap it on its toll and it is still.** Broken violet ring: cracked, cannot be stilled, be somewhere else. Enough stills hush a foe, and
  one heavy blow on a hushed foe is a knell.
- **The count of a kind never changes while one fights it**, only its pace, and that by the phase of a boss, a precentor nearby or the descent.
- **Breath** pays for blows, dodges and running among foes. It comes back when one is calm. A blow once begun is carried through.
- **A fall costs only the bronze one carried**, and it hangs in one's own knell where one fell. Whoever rings it gets it back, and it stuns what stands around it. Never say "dead".
- **Softer bells** (longer warnings, less harm) may be switched at any time and close nothing off. No word about it anywhere that could shame.
- **The camera is never in a wall:** `src/play/eye.test.ts` goes through the city with a camera that is turned at random.
- Rules know nothing of the picture (`src/core`), run in steps of 1/60 s and use their own random numbers (`chance.ts`). Nothing is allocated per tick or frame.
- Progress is read back as if a stranger had written it (`readProgress`, `parseKept`).
- The founder and Pell are "they" where they are spoken of.

## Folders

| Path        | What                                                                                                                                                                                                                                                                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/` | `tuning.ts` all numbers and texts of foes, heads, tones; `map.ts` the city as data; `ground.ts` where one can stand; `foe.ts`, `world.ts` the rules; `progress.ts`, `keep.ts` what is kept; `rounds.ts` full peal and toll of the day; `bot.ts` computer players                                                                    |
| `src/look/` | `city.ts` walls and vaults out of the regions, `props.ts`, `landmarks.ts`, `lights.ts`, `air.ts` light and fog by district; `clay.ts` and `rig.ts` bodies, `body.ts` people, `creatures.ts` the rest, `moves.ts` and `actors.ts` how they move; `works.ts` doors, lifts, cradles; `signs.ts` rings and marks; `paint.wgsl` surfaces |
| `src/play/` | `eye.ts` camera, `hands.ts` keys, mouse, pad and thumbs, `hud.ts`, `menu.ts`, `learn.ts` the lesson and the page of keys, `sound.ts`                                                                                                                                                                                                |

## How to add

- **A foe:** a row in `FOES` (its count, reach, posture, sound, what the notebook says), a body in `body.ts` or `creatures.ts`, posts in `map.ts`. Nothing else: ring, sound and marks follow from the row.
- **A place:** a region in `REGIONS` that touches others, a style that `city.ts` knows, posts, blocks. `map.test.ts` says whether everything can be reached.
- **A great bell:** a row with `boss` and its phases, an arena, a veil in `DOORS`, a theme in `sound.ts`, then `BALANCE=20` below.

## Proof that it can be finished, and that it is not too easy

`src/core/bot.ts` has three players, `good`, `fair` and `clumsy`, who see only what a player sees: rings, distance, their own breath, with a delay.
The tests hold that the good one brings down every great bell at least three times in four and the clumsy one at most once, and that a whole
descent from the stair to the last bell is finished by the real rules.

```bash
pnpm --filter @vektor/knell test
BALANCE=20 npx vp test run src/core/balance.test.ts   # in apps/knell: each great bell, each player, 20 times, about 2 min
JOURNEY=1 npx vp test run src/core/journey.test.ts    # tells of every leg of the way
```

Of 20 fights won by good, fair, clumsy: Osmund 20, 19, 2; Merrow 20, 19, 3; Prime and Compline 19, 15, 1; the Cantor 17, 14, 3; Ashlar 20, 18, 2.

## In a browser

```bash
pnpm --filter @vektor/knell build
pnpm --filter @vektor/knell play [out/]        # whole descent by keys, then the toll of the day; FAR=osmund stops at the first great bell
pnpm --filter @vektor/knell touch [out/] [phone]
FIRST=KeyW node ../../packages/shell/learn.mjs [out/] [phone]                       # in apps/knell
node ../../packages/shell/shot.mjs /tmp/k.png "shot=lane,nave&texels=64&hud=0" 640x360
```

`play` lets the good player decide, and hands its wish to the page as key events and a turned view, one tick late. The page's own loop waits meanwhile, and the script counts the ticks.

Stills: views in `src/views.ts`, one place per load: the shell draws further views without the game's `update`, so their lamps would stay dark. In one load also other people: `on=-3.5,-72,180&shot=foes@verger:0:12+canon,great@osmund:0:16;light:3`: kind, blow, ticks to its toll
(or `kind:hushed`), then after `;` what the founder does and since how many ticks, then the hammer head. `bot&ticks=900` lets the computer play first.
