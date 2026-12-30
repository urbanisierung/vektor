# Vektorama: for coding agents

How to use `vektorama` without guessing. The full reference with units and defaults is `src/api.ts` in this package.

## Entry points

| Import               | Gives                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------- |
| `vektorama`          | `createEngine`, all types, `addLight`, `setLight`, `LightKind`, matrices (`compose`, `mat4`), input |
| `vektorama/loop`     | `startLoop`: size, frames, resolution that follows the GPU                                          |
| `vektorama/meshes`   | `box`, `sphere`, `cylinder`, `plane`, `Mesher`, `meshProblem`                                       |
| `vektorama/models`   | `loadModel`, `createModels`: glTF files with images, bones and clips                                |
| `vektorama/surfaces` | `createSurfaceTextures`, `paintSurfaces`: material textures from WGSL                               |

## The order that works

1. Give the canvas a size in CSS. `await createEngine({ canvas })`; it throws `WebGpuUnavailable` where there is no WebGPU.
2. Set `engine.environment`. It starts dark: without a sun, a sky or a lamp the picture is nearly black.
3. `addMesh`, `addMaterial`, `createTransforms`, `addBatch`.
4. `startLoop(engine, canvas, update)`. Without it: `await engine.ready()`, and call `engine.resize(width, height)` in pixels
   before the first `engine.render(dt)`, or nothing is drawn.

## Rules

- Metres, seconds, radians. y is up, front faces are counter-clockwise. The camera starts at `[0, 2, 6]` and looks at
  `[0, 1, 0]`.
- Colours are linear, not sRGB. Convert a hex colour before: `((c / 255 + 0.055) / 1.055) ** 2.4`.
- Matrices are column-major `Float32Array`s; `compose(out, offset, position, quaternion, scale)` writes one. `offset` counts
  floats: thing `i` starts at `i * 16`.
- `Transforms.write` replaces the whole array. Write once for things that stand still, every frame for those that move. A matrix of
  zeros draws nothing.
- `createEngine({ canvas, parts: [] })` leaves out the shaders for land, cities, crowds, stadiums, clouds, panes and the overlay; name the parts
  that the scene uses (`docs/speed.md`). An error "needs the part" names the missing one.
- Many equal things are one batch with many `instances`, not many batches.
- `addMesh` keeps your arrays: do not change them afterwards.
- `opacity` below 1 makes a material transparent; it then tints sunlight instead of blocking it.
- Per frame, write into the arrays that are there (`camera.position.set(...)`, `lights.data`); do not create objects.
- A sun is strong: `color` near `[3, 2.8, 2.5]` goes with `sky` 3.2. Exposure adapts by itself, so making every light brighter
  changes little.
- Methods marked `@experimental` may change in any release. `Feature`, `Frame`, `Targets` and `EngineContext.common` serve the engine's own
  passes: there is no way to add a pass.
- glTF files: `loadModel`, then all models of the scene in one `createModels` call, which sets the scene's material textures. `update(dt)` of
  a placed model every frame while it moves or plays. Read `notes` of each new file: it says what was left out.
- Do not look for loaders of other files or fonts, for physics or for a scene graph: there are none. See `docs/limits.md`.

## Check your work

- `meshProblem(mesh)` from `vektorama/meshes` is null for a sound mesh, else it says what is wrong ("triangle 3 faces inward").
- `createEngine({ canvas, onError })` hears what the GPU refuses. A refused shader or pipeline makes the whole picture black.
- `engine.stats` has draw calls, triangles and, where the browser allows it, GPU milliseconds per pass.
- Take a picture in a headless browser: `docs/testing.md` has the flags, which matter.

## A black picture

| Cause                                               | Remedy                                         |
| --------------------------------------------------- | ---------------------------------------------- |
| No light                                            | set `environment.sun` and `sky`, or `addLight` |
| `resize` was never called                           | use `startLoop`                                |
| The transforms were never written, all zeros        | `transforms.write(matrices)`                   |
| Camera inside a thing, or straight above its target | move `camera.position`                         |
| Triangles face the other way                        | `meshProblem(mesh)`                            |
| The GPU refused something                           | read the console, or pass `onError`            |

## Guides

`docs/things.md`, `docs/models.md`, `docs/light.md`, `docs/surfaces.md`, `docs/outdoors.md`, `docs/camera.md`, `docs/speed.md`, `docs/testing.md`,
`docs/limits.md`. `README.md` has a complete first scene.
