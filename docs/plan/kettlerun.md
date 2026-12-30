# Kettle Run: a jump-and-run with an otter and a kettle

`apps/kettlerun`: Tilly, a young otter in a yellow raincoat, carries the forgotten kettle home from a picnic, through the garden, the cellar and
over the roofs. Then the tea tin is empty, and she goes out to fetch tea: glasshouse, clock tower, harbour, winter market, night train.
Played from the side, in a world built in full depth. No wasm, no server. Eight levels.

## Rules

- Water is health and steam at once: a tank of eight portions. The second jump in the air is a puff, `Shift` a burst that blows
  foes away, spins pinwheels (they open gates) and breaks jars. Down in the air is a slam that breaks pots.
- Two portions come back as dew by themselves, so nobody gets stuck. A full tank boils for seven seconds: nothing hurts.
- Three sugar cubes a level. No lives, no game over: a fall leads back to the last tea light.
- All numbers of the movement are in `MOVE`, `TANK` and `BOIL` at the top of `core/world.ts`. 60 steps a second, state in one array.
- Hero, foes, names, music and levels are our own. Nothing may recall another company's game.

What single levels bring, all in `core/world.ts`: springs (`springs`), thorns with a `beat` (snapping plants, steam valves), wheels (`wheel()`, movers
that go round), ice (`stuff: "ice"`), rain (`dew`), and foes: chameleon, mouse, pendulum, crab, gull, icicle, snowball, ember, signal. Steam does
nothing to pendulums and signals.

## Where things are

| Folder            | What                                                                                                |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| `src/core`        | rules, the simulation for the shell, `solve.ts` (a program that finds keys to the goal); all tested |
| `src/core/levels` | the levels as data: solids, ledges, movers, foes, drops, and `route`, the way for `solve.ts`        |
| `src/look`        | materials, painted surfaces (`paint.wgsl`), shapes                                                  |
| `src/scene`       | what one sees: a backdrop per level, the hero, foes, things                                         |
| `src/play`        | camera, hands (keys, gamepad, thumbs), display, menu, sound, music, saving                          |

A new level: a file in `core/levels`, its name in `Level["id"]`, a theme in `scene/`, a line in `menu.ts`, in
`kettle.css` and in `keep.ts`, a tune in `tunes.ts`, ambience in `sound.ts`. `core/levels/{first,more,last}.test.ts` prove by themselves that it can be finished.

## Seeing and playing it

- Can it be finished? `node scripts/solve.mjs [<level>|all] [dry,slow,sugar] [trace]` in the app: with dew only, with five
  decisions a second, with all sugar. After a change to rules or levels run all three. The tests do a part of it.
- Still: `pnpm --filter @vektor/kettlerun shot out.png "level=roof&shot=game&put=58,8&texels=256&ticks=10&settle=2"`.
  `put` is the hero's place, also `water=8`, `boil`. Free camera: `shot=x&eye=x,y,z&at=x,y,z&fov=0.5&aperture=0`.
- The whole game by keys, all sugar, about 40 s a level, nothing drawn: `[PART=4-6] pnpm --filter @vektor/kettlerun play [out/]`. By thumbs on the
  emulated phone, one level, with its graphics memory: `[LEVEL=roof] pnpm --filter @vektor/kettlerun touch [out/]`.
  Both press what `solve.ts` finds, and the world in the page must end as in the rules alone.
- Graphics memory on the phone (2026-12-27, dry run): 76 to 95 MB a level.

## The lesson

`src/play/learn.ts`: ten steps in the practice garden (`core/levels/lesson.ts`, not in `LEVELS`); the tea light `n - 1` is where step `n` begins,
also after a skip or a step back. `learn.test.ts` plays every step through the rules, with the keys it names and without them.
One wall alone gains no height, so kicking off needs two. In the page: `FIRST=KeyD node ../../packages/shell/learn.mjs`, then with `phone`.

## The hero

Until 2026-12-30 the kettle itself ran. Players see themselves in people and animals, so now an otter carries it. In `src/scene/hero`: `body.ts` her
shapes, each about its own joint, `fur.ts` skin and hairs (single triangles, lit like the skin), `bones.ts` the joints, `index.ts` all her movements,
by code. The rules know only a box (`HALF`, `TALL`), so levels stay as proven. She alone, many poses in one picture, about a minute:
`node lab.mjs out.png "pose=stand,run@0.5,jump,dash,goal@1.2&gap=1.6" 1300x500` in the app (`lab.ts` lists them). Not more than two at a time.

## Traps

- The engine rains by default: a backdrop sets `environment.rain` and `wetness` to 0.
- A gate slides up into the solid above it; that solid must be deep enough to hide it (0.85 to both sides).
- Flat leaves show nothing from behind: wind their faces for the side that the camera sees.
- `Backdrop.update` gets no world: what turns with the rules (the cog wheels of the tower) is built as a part.
- `pendulum.ts` reads the length of its rod from the clock tower's level. Another level with pendulums has to pass it on.
- A level is built in small steps, so that the page answers and "Stop" works meanwhile: `await breathe()` between parts of a
  theme, `kit.settle` instead of `kit.place` for a big model.
- The harbour draws its boats in an own part (`afloat`), because `scene/index.ts` sets carriers level in every frame.
- `addWater` draws nothing without `setTerrain`.
- Glow does not fade with opacity: a small bright core and the lens' bloom look better than shells.

## Next, not started

A rival or a last foe, a ghost of the best run.
