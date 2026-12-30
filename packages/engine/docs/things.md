# Things in a scene

Meshes, materials, transforms and batches: what is drawn, how it looks and where it stands.

A thing on the screen is a **batch**: one mesh, one material, and a list of matrices to draw it with.

## Meshes

A mesh is `{ vertices, indices }`. A vertex has eight floats: position, normal, uv. Front faces are counter-clockwise.

`vektorama/meshes` has ready shapes, all around the origin and in metres, and `Mesher` for your own:

```ts
import { Mesher, meshProblem, box, cylinder } from "vektorama/meshes";

const crate = engine.addMesh(box(1, 1, 1, 0.02)); // the last number rounds the edges off
const post = engine.addMesh(cylinder(0.05, 2));

const table = new Mesher();
table.box([0, 0.74, 0], [0.8, 0.02, 0.4], 0.005); // middle, half sizes, bevel
for (const x of [-0.7, 0.7])
  for (const z of [-0.3, 0.3]) table.box([x, 0.36, z], [0.03, 0.36, 0.03]);
table.pipe(
  [
    [-0.7, 0.2, 0],
    [0.7, 0.2, 0],
  ],
  0.015,
);
const mesh = table.build(30); // edges flatter than 30 degrees become smooth
console.assert(meshProblem(mesh) === null);
engine.addMesh(mesh);
```

`Mesher` also has `face`, `grid`, `lathe`, `prism` and `append`. The engine keeps the arrays of a mesh: do not change them later.

## Materials

```ts
const paint = engine.addMaterial({ baseColor: [0.6, 0.06, 0.03], roughness: 0.4, clearcoat: 1 });
const steel = engine.addMaterial({ baseColor: [0.56, 0.57, 0.58], roughness: 0.3, metallic: 1 });
const glass = engine.addMaterial({ baseColor: [0.9, 0.95, 1], roughness: 0.05, opacity: 0.2 });
const lamp = engine.addMaterial({ baseColor: [0, 0, 0], emissive: [20, 16, 10] });
const leaves = engine.addMaterial({ baseColor: [0.1, 0.2, 0.04], translucency: 0.5, sway: 0.1 });
```

Colours are linear. A surface that glows does not light others: put a lamp beside it. Textures are in [Surfaces](surfaces.md).

## Transforms and batches

`createTransforms(capacity)` is an array of matrices on the GPU, `write` replaces it as a whole:

```ts
import { compose } from "vektorama";
import { box } from "vektorama/meshes";

const count = 1000;
const places = engine.createTransforms(count);
const matrices = new Float32Array(count * 16);
for (let i = 0; i < count; i++) {
  const turn = i * 0.7;
  compose(
    matrices,
    i * 16,
    [(i % 40) * 2 - 40, 0.5, Math.floor(i / 40) * -2],
    [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)],
    [1, 1, 1],
  );
}
places.write(matrices);
const crates = engine.addBatch({
  mesh: engine.addMesh(box(1, 1, 1)),
  material: engine.addMaterial({ baseColor: [0.3, 0.2, 0.1] }),
  transforms: places,
  instances: Uint32Array.from({ length: count }, (_, i) => i),
});
crates.visible = true; // or false: hidden, and nothing is lost
```

- Several batches can share one `Transforms`: the body and the glass of a car, each with its material.
- What moves is written every frame. What stands still is written once, which makes its shadows cheaper.
- `near` and `far` of a batch are for levels of detail: the `far` of one is the `near` of the next, and they fade into each other.
- `removeBatch` and `removeMesh` give the memory back.
- Meshes that arrive while the game runs: make them in a worker and send `clustered(mesh)` from `vektorama/meshes`. `addMesh` and `addSkin`
  then only upload them; otherwise a detailed one costs some milliseconds of a frame.

## Characters

A mesh that bends with bones: `addSkin` takes the mesh with four bones per vertex, `addCharacter` puts one into the scene. Write its
`matrices` every frame, one per bone, from the rest pose to the world. Who animates the bones is up to you. A model from a glTF file brings its
bones and clips along, and `play` moves them: [Models](models.md).
