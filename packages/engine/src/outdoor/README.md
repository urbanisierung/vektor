# Outdoor worlds

What an open world needs beyond the rest of the engine. One file per part, each with one owner while
the workstreams of `docs/plan/longshadow` run. All of it is off until its `Engine` method is called.

| File         | Method                    | Now                                                                     |
| ------------ | ------------------------- | ----------------------------------------------------------------------- |
| `terrain.ts` | `setTerrain`              | quadtree with morphing, culled on the GPU, two blended layers per pixel |
| `beyond.ts`  | `setTerrain` (`beyond`)   | mountains and sea bed to the horizon, one baked polar map               |
| `grass.ts`   | `setGrass`                | blades sown on the GPU to 90 m, wind, `Engine.bend`, mown by `height`   |
| `water.ts`   | `addWater`                | level water, the sea, falls, `held` frost, the camera under water       |
| `city.ts`    | `addCityBlock`            | outlines pulled up to buildings, culled per block, windows by shader    |
| `panes.ts`   | `addPane`                 | glass with rain, scratches and mirrored panel; blades as a blur         |
| `fans.ts`    | `addFans`                 | a stadium's crowd: acts on the GPU, bodies near, pictures of them far   |
| `turf.ts`    | `setTurf`                 | football pitch: mowing, wear, lines, marks that stay, blades up close   |
| `track.ts`   | `setTrack`                | race track: asphalt, rubber, kerbs, gravel, verges, water, grass blades  |
| `skin.ts`    | `addSkin`, `addCharacter` | bent in compute, four bones per vertex, `rate` for far ones             |

`outdoor.feature` runs before the scene: `simulate` is the place to write transforms.

- The ground is no batch: it is a `Drawer` (`renderer/drawer.ts`) and draws in the scene's own passes. Its look is
  `terrain_shade.wgsl` with `opaque.wgsl` unchanged. `terrain.ground` has heights and a map (normal, water depth, cover, colour from
  afar) for whoever needs them on the GPU, see `land.wgsl`.
- Water draws first in the transparent slot, over a copy of the fogged picture. It writes no depth: things in the
  transparent slot are drawn over it. `waterplan.ts` tells the ground how deep it lies, for wet shores and light on the bed.
