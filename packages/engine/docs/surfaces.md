# Surfaces

Textures for materials, painted by code or your own, and pictures on things.

## Painted by code

All textures of a scene lie in two arrays, one layer per surface. `paintSurfaces` fills them on the GPU from a function in WGSL that you
write, so nothing has to be downloaded:

```ts
import { compose } from "vektorama";
import { box } from "vektorama/meshes";
import { paintSurfaces } from "vektorama/surfaces";

const PLASTER = 0;
const TILES = 1;
const wgsl = /* wgsl */ `
fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  if layer == ${PLASTER}u {
    let grain = fbm(uv, vec2i(24), 4u, 1u);
    return Surf(vec3f(0.92 + 0.06 * grain), 0.5 + 0.3 * grain, 1.2 * grain, 0.85, 1.0);
  }
  let cell = fract(uv * 4.0);
  let edge = min(min(cell.x, 1.0 - cell.x), min(cell.y, 1.0 - cell.y));
  let tile = smoothstep(0.01, 0.03, edge);
  return Surf(mix(vec3f(0.25), vec3f(0.85), tile), tile, 2.0 * tile, mix(0.9, 0.2, tile), mix(0.6, 1.0, tile));
}`;
const metres = [2, 1.2]; // that one repeat of each layer covers
engine.setMaterialTextures(await paintSurfaces(engine.context.device, [{ wgsl, sizes: metres }]));

const wall = engine.addMaterial({
  baseColor: [0.8, 0.78, 0.72],
  roughness: 1,
  layer: PLASTER,
  tiling: 1 / 2,
});
const floor = engine.addMaterial({
  baseColor: [0.7, 0.72, 0.75],
  roughness: 1,
  layer: TILES,
  tiling: 1 / 1.2,
});

const places = engine.createTransforms(2);
const matrices = new Float32Array(32);
compose(matrices, 0, [0, 1.5, -2], [0, 0, 0, 1], [1, 1, 1]);
compose(matrices, 16, [0, 0.05, 1], [0, 0, 0, 1], [1, 1, 1]);
places.write(matrices);
const [first, second] = [new Uint32Array([0]), new Uint32Array([1])];
engine.addBatch({
  mesh: engine.addMesh(box(6, 3, 0.2)),
  material: wall,
  transforms: places,
  instances: first,
});
engine.addBatch({
  mesh: engine.addMesh(box(6, 0.1, 6)),
  material: floor,
  transforms: places,
  instances: second,
});
```

`uv` runs from 0 to 1 over the layer and has to wrap around; `px` is a texel in millimetres. `Surf` is, in this order:

| Field    | Meaning                                                            |
| -------- | ------------------------------------------------------------------ |
| `tint`   | linear colour, multiplied with the material's `baseColor`          |
| `height` | 0..1, where puddles fill first, and what `cutout` cuts away        |
| `relief` | millimetres; the engine makes normals and dark corners from it     |
| `rough`  | multiplied with the material's `roughness`, so give the material 1 |
| `occ`    | 0..1, 1 open: how much light from around gets there                |

Ready functions, all of them wrapping: `noise(uv, period, seed)`, `fbm(uv, period, octaves, seed)`, `worley(uv, period, seed)`, `scratches`,
`cover`, and `linear` and `srgb` to convert colours.

`tiling` is repeats per metre and needs no uv: the texture comes from three sides. With `tiling` 0 the mesh's uv count.

`snow` covers a rock wall with snow whose edge is drawn per pixel, on ledges and in gullies. The mesh's `v` then says how snowy it is there: 0 at the edge,
1 all white, -1 bare; the value is how many metres one repeat of the texture is high.

## Your own textures

`setMaterialTextures` takes any two array textures: `albedo` in `rgba8unorm-srgb` with the height in alpha, and `surface` in `rgba8unorm` with
the normal's x and y (green points along rising v), roughness and occlusion. Both need all their mip levels. They stay yours, the engine never destroys them.

A material with `metalMap` reads that alpha as metal instead of height, and `glow` names a layer whose colour `emissive` is multiplied by. Images that
come with a glTF model are put into such layers for you: [Models](models.md).

## Pictures and screens

For one image on one thing, such as a poster, a painting or a monitor. It lies on the mesh's uv, v down:

```ts
const board = new OffscreenCanvas(512, 256);
const ink = board.getContext("2d")!;
ink.fillStyle = "white";
ink.fillRect(0, 0, 512, 256);
ink.fillStyle = "black";
ink.font = "64px sans-serif";
ink.fillText("Hello", 40, 150);

const picture = engine.createPicture(512, 256);
picture.update(board); // again whenever the image changed
const poster = engine.addMaterial({ baseColor: [1, 1, 1], roughness: 0.8, picture });
const screen = engine.addMaterial({ baseColor: [0.01, 0.01, 0.01], emissive: [2, 2, 2], picture });
```

`update` takes an `ImageBitmap` as well, so a downloaded image is `await createImageBitmap(blob)`. The mesh of a picture has at most 4096 triangles.
All pictures share a fixed amount of memory, `picturePages` of `createEngine`. With `Quality.lean` they are kept at half of their size: a large image
is then better decoded at that size (`resizeWidth` of `createImageBitmap`) and given to `createPicture(width, height, true)`, which takes far less memory on its way.
To look at one closely, `engine.setPictureDetails([{ material, picture, window: [u0, v0, u1, v1] }])` shows a finer picture between those uv: only the part in
view then needs its full resolution. Give an empty list before you destroy those pictures.
