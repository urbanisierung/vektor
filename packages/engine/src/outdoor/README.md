# Outdoor worlds

What an open world needs beyond the rest of the engine. One file per part, each with one owner while
the workstreams of `docs/plan/longshadow` run. All of it is off until its `Engine` method is called.

| File         | Method                    | Now                                                         |
| ------------ | ------------------------- | ----------------------------------------------------------- |
| `terrain.ts` | `setTerrain`              | fixed tiles at half the resolution, one material per cell   |
| `grass.ts`   | `setGrass`                | nothing                                                     |
| `water.ts`   | `addWater`                | tinted glass that stands still                              |
| `skin.ts`    | `addSkin`, `addCharacter` | bent in compute, four bones per vertex, `rate` for far ones |

`outdoor.feature` runs before the scene: `simulate` is the place to write transforms.
