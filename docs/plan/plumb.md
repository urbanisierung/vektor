# Plumb: a world that hangs on one mobile

`apps/plumb`. Adam chose it on 2026-12-30 out of five ideas for games on the physics package, "as a small playable test". The test has five islands: a kitchen
garden, an orchard, a windmill, a washhouse with a village below it, and the lamp. The name, Pim the dormouse and the level are our own.

## Rules that must hold

- The mobile is real: beams, islands and things are bodies in `packages/physics`, hung with hinges. No island is moved by a script.
- What gets heavier sinks, and the other end of its beam rises. Pim weighs 1, an island 8 to 12, the pumpkin 4, the acorns 1.5.
- Pim can't fall. At an edge Pim hops if the next island is near enough (1.2 up, 2.5 down, 3.4 across), else stops and the game says why.
- Nothing is lost for good: "step back" puts everything as it stood when Pim came to the island. No lives, no time limit.
- Judge by facts ("the acorns lie on the windmill's island"), not by exact places: a nudge of 0.1 mm can move a rolling thing by metres.

## Where things are

| Folder       | What                                                                                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/`  | the game without a picture, 60 steps a second. `level.ts` weights and lengths, `world.ts` rules, `route.ts` the way to the lamp and a program that walks it, `sim.ts` |
| `src/look/`  | shapes, surfaces (`paint.wgsl`), fur and bones                                                                                                                         |
| `src/scene/` | `islands.ts`, `ground.ts`, `houses.ts`, `beams.ts`, `things.ts`, `air.ts` clouds, sun and dusk, `pim.ts`                                                                |
| `src/play/`  | camera, hands, words, menu, sound, what is saved (`localStorage`, `plumb`)                                                                                              |

`world.test.ts` walks the way twice with the same bits, walks it slowly, and proves that six short cuts are shut. After a change to `level.ts` run it first.

## See and play it

```bash
pnpm --filter @vektor/plumb test
pnpm --filter @vektor/plumb build
pnpm --filter @vektor/plumb play            # whole by keys, 45 s; with a folder it takes pictures, about ten minutes
pnpm --filter @vektor/plumb touch           # by thumbs on the emulated phone, with the graphics memory; PORTRAIT=1 upright
cd apps/plumb && node ../../packages/shell/shot.mjs out.png "shot=game&texels=64&hud=0&after=9&settle=4" 960x540
cd apps/plumb && node lab.mjs out.png "pose=stand,walk,carry,cheer&texels=64" 1200x500      # Pim alone, half a minute
```

Stills: `after` how many orders of `ROUTE` are walked, `rest` steps after that, `u` and `face` where Pim stands, `lit` seconds since the lamp burns. `from=x,y,z&to=x,y,z`
is a camera of one's own, with `pim` measured from Pim.

## Worth knowing

- Tall clouds near the islands catch hard shadows, so `SEA` in `air.ts` lies deep.
- The fur of Pim leaves out what the dungarees cover, or hairs stick through them.
- Not tried: a real phone, a real graphics card, the sound by ear, a gamepad.
