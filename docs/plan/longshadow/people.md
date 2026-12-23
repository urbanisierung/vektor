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
