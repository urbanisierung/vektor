# Outdoors

Terrain, grass, water and forests that reach the horizon.

## Terrain

A square grid of heights, one per engine. Near the camera exactly its triangles are drawn, so things can stand on it.

```ts
const side = 513; // a power of two plus one
const spacing = 2; // metres between samples
const half = ((side - 1) * spacing) / 2;
const heights = new Float32Array(side * side);
const cover = new Uint8Array(side * side); // which layer lies here
for (let z = 0; z < side; z++) {
  for (let x = 0; x < side; x++) {
    const i = z * side + x;
    heights[i] = 6 * Math.sin(x * 0.03) * Math.cos(z * 0.024);
    cover[i] = heights[i]! > 3 ? 1 : 0;
  }
}
const meadow = engine.addMaterial({ baseColor: [0.09, 0.12, 0.04], roughness: 0.9 });
const rock = engine.addMaterial({ baseColor: [0.3, 0.28, 0.26], roughness: 0.8 });
engine.setTerrain({ side, spacing, min: [-half, -half], heights, cover, layers: [meadow, rock] });
```

Layers look best with textures: a material with `layer` and `tiling`, see [Surfaces](surfaces.md). `beyond` adds mountains out to the horizon.
`reshapeTerrain` uploads a part again after you changed `heights`.

## Grass

Sown on the GPU around the camera, per sample of the terrain:

```ts
const side = 513;
const density = new Uint8Array(side * side).fill(200);
engine.setGrass({
  density,
  kinds: [{ height: 0.35, color: [0.16, 0.24, 0.06], dry: 0.15 }, null], // one per layer of the terrain
});
engine.environment.wind = [3, 1];
engine.bend.set([0, 0, 0, 0.6]); // x, y, z, radius of who walks through it
```

## Water

`addWater` takes a mesh that faces out of the water. Its uv are the flow in metres per second. Shores need no work: whatever stands in the water
clips it.

```ts
import { plane } from "vektor-engine/meshes";

const lake = plane(400, 400);
for (let i = 0; i < lake.vertices.length; i += 8) {
  lake.vertices[i + 1] = -2; // its height
  lake.vertices[i + 6] = lake.vertices[i + 7] = 0; // it does not flow
}
engine.addWater({ mesh: lake, kind: "still" });
```

`kind` is `still`, `river`, `sea` or `fall`.

## Forests

Draw trees as meshes near the camera, and as pictures of themselves behind that:

```ts
import { box } from "vektor-engine/meshes";

const trunk = engine.addMesh(box(0.3, 6, 0.3));
const bark = engine.addMaterial({ baseColor: [0.12, 0.08, 0.05] });
const transforms = engine.createTransforms(500); // write the places as always
const instances = Uint32Array.from({ length: 500 }, (_, i) => i);
engine.addBatch({ mesh: trunk, material: bark, transforms, instances, far: 80 });
engine.addImpostor({ parts: [{ mesh: trunk, material: bark }], transforms, instances, near: 80 });
```

## Special worlds

Cities, streets, stadiums, race tracks and crowds exist because games here needed them: `addCityBlock`, `addStreetTile`, `setTurf`, `setTrack`,
`addFans`, `addCrowd`. They are public but experimental: their data formats may change in any release. `src/api.ts` describes them.
