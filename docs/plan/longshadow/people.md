# people: bones, Tam, everybody else

`outdoor/skin*` and `apps/longshadow/src/people/`.

## B1: skin (first)

`addSkin`, `addCharacter` for real: a compute pass bends the vertices into the shared geometry buffer, now and last frame's (motion
vectors), with loose bounds for culling, so that every pass draws characters like anything else. 40 characters of 15,000 triangles, 0.3 ms; far ones at a
lower rate. Test against a bend computed on the CPU.

## B2: Tam

Must hold up in the middle of the screen for hours. Built by code from proper anatomy: smooth surfaces, not lathe shapes; a woman of 23 in a
waxed coat with folds, a felt hat with a wide brim, scarf, boots, straps with lamp, parasol and striker. Fabric with weave and
sheen, worn edges. Face: calm, real proportions, mostly under the brim; blinks and looks at things. Coat tails, scarf and hair move by simple cloth.

Animation by code: gait from foot planting (feet never slide, they stand on slopes and steps), weight shift, starts, stops, turns; jump, land, roll,
climb with hands and feet finding holds, glide hanging from the parasol, swim, strike, guard, dodge, get hit, set down the lamp, ring a bell, idle that
is not a loop. Blend everything; reference: how people really move. Input is only what `Hero` in `packages/longshadow-wasm` says; ask `hero` for more.

## B3: the valley's people

One body with parameters (age, build, height), a wardrobe of coats, aprons, shawls, hats and veils; the twelve of `story.md` recognisable from 30 m by
outline and gait. They work (mill, loom, nets, digging), turn to you, talk with their hands, sit. In shade without a lamp they are held, in mid-movement, frost on
them. Ines on the road below Sallow, arm raised, is the most important figure of the game after Tam. Birds, goats and a dog if time is left.

`people/index.ts` takes where people stand from `story` (`Talk`: person, place, position, yaw).

## As built

- `mould.ts`, `head.ts`, `clothes.ts` make bodies; `figures.ts` is Tam; `outfit.ts` the wardrobe; `cast.ts` everybody else, one entry each. `work.ts`: what
  each one does, as a pose for a moment `t`, and the moment at which the hour caught them. A new person is an entry in both, plus a `Talk`.
- `pose.ts` turns a list of numbers into bones; `gait.ts`, `hold.ts`, `moves.ts` write Tam's; `villager.ts` the others': work, turning to Tam within 7 m, talk, candle at
  midnight, frost. `cloth.ts`: hems, scarf, plait. `crowd.ts`: who is where, bodies moulded in `cast.worker.ts` when Tam is within 420 m.
- People stand on the floor under their `WHERE`, up to 1.9 m above the land. Veit sits on Frida's arm, and Edda has three children before her: move them together.
- Stills in half a minute: `node lab.mjs out.png "view=row&strip=6&act=10&t=0.05&gap=0.09"` for a move of Tam, `"cast=bram,ines&held"` or `&near` for the others; all parameters in `lab.ts`.
- Dropped for time: birds, goats, a dog; nobody but Tam walks.

| Body                 | Triangles, mean (most) | Parts, a draw each | Vertices |
| -------------------- | ---------------------- | ------------------ | -------- |
| Tam                  | 47,800                 | 11                 | 27,600   |
| a villager, to 22 m  | 19,800 (27,800)        | 9.4                | 11,400   |
| a villager, to 260 m | 6,300                  | 8.5                | 4,000    |

The same on every tier. Script: 0.08 ms per person and frame near Tam, none for whoever is held. GPU time has not been measured.
