# Models

Loading glTF files, `.glb` or `.gltf`, with their images and animation clips.

```ts
import { compose } from "vektorama";
import { createModels, loadModel } from "vektorama/models";

const [robot] = await createModels(engine, [await loadModel("/robot.glb")]);

const matrix = new Float32Array(16);
compose(matrix, 0, [1.5, 0, 1], [0, 0, 0, 1], [1, 1, 1]);
const hero = robot!.place(matrix);
hero.play("Walk");
hero.update(0); // every frame with its `dt`, before the engine draws
```

In a loop that is `startLoop(engine, canvas, (dt) => hero.update(dt))`.

- `loadModel` takes an address, an `ArrayBuffer` or a `Blob`, and touches no GPU. What it gives is plain data: `clips`, `min` and `max` of the
  box around the model, and `notes`, which lists what the file has and the engine leaves out. Look at them once for each new file.
- `createModels` takes **all models of a scene in one call**. All textures of a scene lie in one pair of arrays, and a second call replaces the first.
- glTF is in metres and y is up, as here. A file in other units needs a scale in its matrix.

## Placing

`place` puts one into the scene and can be called as often as you like: copies share meshes and textures. Change `matrix` and call `update` to
move one, set `visible` to hide it, `remove()` to take it out; the next `place` uses its memory again.

For many that stand still, `scatter` is far cheaper: one batch per part, however many there are. It takes 16 numbers for each, and no
models with bones.

```ts
import { compose } from "vektorama";
import { createModels, loadModel } from "vektorama/models";

const [lamp] = await createModels(engine, [await loadModel("/robot.glb")]);
const places = new Float32Array(20 * 16);
for (let i = 0; i < 20; i++)
  compose(places, i * 16, [i * 1.5 - 15, 0, -4], [0, 0, 0, 1], [1, 1, 1]);
lamp!.scatter(places);
```

## Clips

`play(name, options)` starts a clip, and what played before fades out meanwhile:

| Option  | Meaning                          | Default          |
| ------- | -------------------------------- | ---------------- |
| `fade`  | seconds until it has taken over  | 0.25             |
| `loop`  | false: it stays in its last pose | true             |
| `speed` | below 0 it runs backwards        | 1                |
| `from`  | seconds into the clip            | 0, backwards end |

It returns what plays, with `time` and `speed` to change on the way, such as steps that keep up with how fast somebody walks. `stop()` goes back to
the pose of the file. `nodeMatrix(name, out)` tells where a bone or a node is, for what a hand holds. `update` allocates nothing, and does nothing for a
model that neither plays nor moved.

## Images

Every image becomes a square layer of `size` texels: 1024 by default, 512 on phones. A layer of 1024 takes about 11 MB of graphics memory, one of 512 a
quarter of it. The colour, normal, roughness, metal and occlusion images of a material share one layer; an emissive image takes a second.

To use models beside surfaces painted by code, let `paintSurfaces` keep layers free and pass its textures on:

```ts
import { compose } from "vektorama";
import { createModels, loadModel } from "vektorama/models";
import { paintSurfaces } from "vektorama/surfaces";

const wgsl = /* wgsl */ `
fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  return Surf(vec3f(0.8 + 0.2 * fbm(uv, vec2i(16), 4u, 1u)), 0.5, 0.0, 0.9, 1.0);
}`;
const textures = await paintSurfaces(engine.context.device, [{ wgsl, sizes: [2] }], 512, 4); // 4 stay free
// Layer 0 is painted, the models take those from 1 on.
const [robot] = await createModels(engine, [await loadModel("/robot.glb")], { textures, first: 1 });
const matrix = new Float32Array(16);
compose(matrix, 0, [-1.5, 0, 1], [0, 0, 0, 1], [1, 1, 1]);
robot!.place(matrix);
```

## What a file may have

| In the file                                                                | Here                                                                                              |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Meshes, node trees, metal and rough materials with all five kinds of image | drawn as they are                                                                                 |
| Skins                                                                      | up to 256 bones, the four strongest per vertex                                                    |
| Clips for places, turns and sizes, in steps, straight or as splines        | all of them                                                                                       |
| Emissive strength, clearcoat, unlit, texture transforms, quantized meshes  | understood                                                                                        |
| Meshopt compression                                                        | give the decoder: `loadModel(url, { meshopt: MeshoptDecoder })`, from the package `meshoptimizer` |
| Images that are half transparent                                           | cut out where alpha is below a half: leaves, hair and fences, no glass                            |
| Transmission, or a whole material that is half transparent                 | glass with one opacity, no image                                                                  |
| Draco compression, KTX2 images                                             | refused with an error that says what to do                                                        |
| Lights and cameras                                                         | left out                                                                                          |
| Morph targets, colours per vertex, lines and points                        | left out, and said in `notes`                                                                     |

Draco and KTX2 are undone by `npx @gltf-transform/cli copy in.glb out.glb` and by exporting the images as PNG, JPEG or WebP.
