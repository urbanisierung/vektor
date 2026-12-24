# light: floodlights, sky, weather, lens

New `renderer/floods*`, additions to sky and post; `apps/football/src/light*`. Light makes it a broadcast. Today: evening sun, no night.

- **L1, floodlights**: four masts or lines of lamps under the roof, each some 50 lamps, as few lights with the right shape: even 1,500 lux on the pitch, dimmer in the stands, fall-off on roof and sky. Four soft shadows per player that cross at the feet, sharp near the boots: small maps around what moves on the pitch, not over the stadium. Specular of many lamps on wet grass, ball, hair and sweat. Glare and small star shapes on the lens, haze that lights up in fog and rain. As an engine feature `setFloods`, off by default.
- **L2, hours**: noon with the roof's hard shadow across the pitch, golden hour, blue dusk with lamps warming up, night with the city's glow. The shadow edge must not flicker in motion. Exposure that behaves like a broadcast camera when the ball crosses from sun to shade. Bounce of green light from the pitch onto stands and faces.
- **L3, weather**: rain seen against the lamps and never under roofs, wet surfaces, snow falling, fog that keeps the ball visible, breath in the cold (cue for `motion`).
- **L4, lens**: depth of field for close cameras and replays, motion blur only in replays, gentle grade per hour, no blur on the player's live camera. `show` drives it: give it numbers in `Environment` or a `Lens` in the API, first thing.
- **L5, bench**: `?bench`: a fixed minute (gantry, corner, low replay, full stand; night rain) with a table to copy, as in `apps/hudson/src/bench.ts`. Put a built zip in `/mnt/project-files/football/bench/` and tell the planning thread; it must run on a phone too, from the site.

Limits: 1.9 ms on `high` for floods and shadows, `medium` two shadows, phones one soft shadow and four blobs by formula. End with a cost table.

## As built

`Engine.setFloods` (once, before the first frame) and `Engine.lens`; both cost nothing until used. `renderer/floods.*` lamps and fine shadows, `floodplan.ts` tiles and cells, `floodair.*` haze and glare, `post/lens*` depth of field and
motion blur, `outdoor/{fall,breath}.*` rain, snow and breath. The page: `apps/football/src/light/`: `hours.ts` (all tuning, an hour and a sky to numbers), `banks.ts` (the ground's lamps joined to at most four), `index.ts`.
Lamps follow the match clock minute by minute, the sun moves on at half-time. `fixtureOf().sky` also decides the grass of the rules (`grassOf`).

- Fine shadows: a tile per caster and lamp in one layer of the sun's texture, sharp at the feet and soft farther out. Casters are balls around people (`Floods.casters`); whoever else moves on the pitch must be added there or casts none.
- Boots stand on the grass by formula: `Floods.feet` (written by `squad/soles.ts`), `contact` in `floods.wgsl`, on every tier, 1 kB, no texture.
- The lamps across from the main camera are stronger (`ACROSS` in `banks.ts`): rims of light and folds in white cloth. `lab.html?hour=21.5` shows players in this light without a stadium.
- The built stadium: one map per lamp and two of the sun, drawn again only when geometry or sun changes. Never set `version` every frame.
- Shaders have 16 textures and 8 storage buffers at most and the solid ones use all: that is why the maps share the sun's texture.
- Rain and snow stand in the way of the view, not around the camera, or the long lens would see none.
- Stills: `shot=corner&fov=55&hour=21.5&sky=rain`. Speed test: `?bench`; whether it runs, without a graphics card: `pnpm --filter @vektor/football bench out.png`.

| Tier   | Lamps with fine shadows                | Lookups per pixel and lamp  | Shadow maps, sun and floods | Lens, only while used at 1080p | Rain or snow |
| ------ | -------------------------------------- | --------------------------- | --------------------------- | ------------------------------ | ------------ |
| phone  | 1, the others as four blobs by formula | 4                           | 19 MB by day, 9 MB by night | 50 MB (`show` decides)         | 3,000 drops  |
| low    | the same                               | 4                           | 8 MB, 4 MB                  | 50 MB                          | 3,000        |
| medium | 2                                      | 5, and 4 to find the caster | 19 MB, 9 MB                 | 50 MB                          | 8,000        |
| high   | 4                                      | 7 and 6                     | 34 MB, 17 MB                | 50 MB                          | 15,000       |
| ultra  | 4                                      | 12 and 8                    | 134 MB, 67 MB               | 50 MB                          | 24,000       |

Draws per frame, whatever the tier: people and ball into their tiles 1 (2 with cut-out materials), air 1, glare 1, breath 1, rain or snow 1 each; the stadium's own maps 1 to 2 per map, only when something was built. Triangles: those of
the people times the lamps with shadows and the sun; breath 192, glare at most 48, drops 2 each. Buffers: 31 kB of uniforms, some 1.5 MB of draw lists.

GPU time was never measured, there is no graphics card here: the 1.9 ms on `high` are a design, not a result. `?bench` will tell; the passes are called `pitch shadows`, `stadium air`, `glare`, `rain and snow`, `breath`, `lens`.
If they are too much: `TIERS` in `floods.ts` (taps, then lamps), `STEPS` in `floodair.ts`, `COUNTS` in `fall.ts`.
The emulated iPhone took 153 MB of graphics memory (172 at most) in a rainy night match with stadium, crowd and players, 9 MB of it for these shadows, and compiled nothing after the loading screen (`Feature.prepare`).
