# Kettle Run: a jump-and-run with a tin kettle

`apps/kettlerun`: a small enamel kettle was left out after a picnic and goes home, through the garden, the cellar and
over the roofs. Played from the side, in a world built in full depth. No wasm, no server. Three levels as a first test.

## Rules

- Water is health and steam at once: a tank of eight portions. The second jump in the air is a puff, `Shift` a burst that blows
  foes away, spins pinwheels (they open gates) and breaks jars. Down in the air is a slam that breaks pots.
- Two portions come back as dew by themselves, so nobody gets stuck. A full tank boils for seven seconds: nothing hurts.
- Three sugar cubes a level. No lives, no game over: a fall leads back to the last tea light.
- All numbers of the movement are in `MOVE`, `TANK` and `BOIL` at the top of `core/world.ts`. 60 steps a second, state in one array.
- Hero, foes, names, music and levels are our own. Nothing may recall another company's game.

## Where things are

| Folder            | What                                                                                                |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| `src/core`        | rules, the simulation for the shell, `solve.ts` (a program that finds keys to the goal); all tested |
| `src/core/levels` | the levels as data: solids, ledges, movers, foes, drops, and `route`, the way for `solve.ts`        |
| `src/look`        | materials, painted surfaces (`paint.wgsl`), shapes                                                  |
| `src/scene`       | what one sees: a backdrop per level, kettle, foes, things                                           |
| `src/play`        | camera, hands (keys, gamepad, thumbs), display, menu, sound, music, saving                          |

A new level: a file in `core/levels`, its name in `Level["id"]`, a backdrop in `scene/`, a line in `menu.ts`, a tune in `tunes.ts`.

## Seeing and playing it

- Can it be finished? `node scripts/solve.mjs [garden|cellar|roof|all] [dry,slow,sugar] [trace]` in the app: with dew only, with five
  decisions a second, with all sugar. After a change to rules or levels run all three. The tests do a part of it.
- Still: `pnpm --filter @vektor/kettlerun shot out.png "level=roof&shot=game&put=58,8&texels=256&ticks=10&settle=2"`.
  `put` is the kettle's place, also `water=8`, `boil`. Free camera: `shot=x&eye=x,y,z&at=x,y,z&fov=0.5&aperture=0`.
- The whole game by keys, all sugar, about two minutes, nothing drawn: `pnpm --filter @vektor/kettlerun play [out/]`. By thumbs on the
  emulated phone, one level, with its graphics memory: `[LEVEL=roof] pnpm --filter @vektor/kettlerun touch [out/]`.
  Both press what `solve.ts` finds, and the world in the page must end bit for bit as in the rules alone.
- Graphics memory on the phone (2026-12-27, dry run): garden 93 MB, cellar 79 MB, roofs 76 MB.

## Traps

- The engine rains by default: a backdrop sets `environment.rain` and `wetness` to 0.
- A gate slides up into the solid above it; that solid must be deep enough to hide it (0.85 to both sides).
- Flat leaves show nothing from behind: wind their faces for the side that the camera sees.

## Next, not started

More levels, a rival or a last foe, a ghost of the best run.
