# Vektorama

A WebGPU engine for realistic 3D in the browser: a few hundred lines of your code, no other dependency.

- **Light as it is outdoors and indoors.** One sun with soft shadows and a sky that follows it, or up to 256 lamps with shadows,
  reflections, bounced light, fog that light shines through, rain, stars.
- **Large worlds.** Terrain of kilometres, grass, water, forests as pictures from afar. The GPU decides what is drawn.
- **Film look by itself.** Exposure like an eye, bloom, sharp edges without flicker, depth of field and motion blur when you want them.
- **Models from glTF files,** with their images, bones and clips.
- **Made for frames.** Nothing is allocated per frame, and the resolution follows the GPU.
- **Phones too.** A tier of its own that saves memory first.
- **Typed, with every unit written down**, so that people and coding agents need not guess.

Twelve games and a museum run on it: <https://vektor-deck9.pages.dev>.

## Install

```bash
npm install vektorama
```

ES modules only, for any bundler. The types need TypeScript 6 or newer; with an older one add `@webgpu/types`.

## A first scene

The canvas gets its size from CSS:

```html
<!doctype html>
<meta charset="utf-8" />
<title>First scene</title>
<style>
  body {
    margin: 0;
  }
  #view {
    display: block;
    width: 100vw;
    height: 100vh;
  }
</style>
<canvas id="view"></canvas>
<script type="module" src="/main.ts"></script>
```

```ts
// main.ts
import { compose, createEngine } from "vektorama";
import { startLoop } from "vektorama/loop";
import { box, plane, sphere } from "vektorama/meshes";

const canvas = document.querySelector<HTMLCanvasElement>("#view")!;
const engine = await createEngine({ canvas });

// Daylight: where the sun stands, how strong it is, and the sky that goes with it.
engine.environment.sun = { direction: [0.48, 0.6, 0.64], color: [3, 2.8, 2.5] };
engine.environment.sky = 3.2;

// One matrix per thing: place, rotation as a quaternion, scale.
const places = engine.createTransforms(3);
const matrices = new Float32Array(3 * 16);
const upright = [0, 0, 0, 1];
compose(matrices, 0, [0, 0, 0], upright, [1, 1, 1]);
compose(matrices, 16, [-0.9, 0.5, 0], upright, [1, 1, 1]);
compose(matrices, 32, [0.9, 0.7, 0], upright, [1, 1, 1]);
places.write(matrices);

const show = (
  mesh: ReturnType<typeof box>,
  material: Parameters<typeof engine.addMaterial>[0],
  index: number,
) =>
  engine.addBatch({
    mesh: engine.addMesh(mesh),
    material: engine.addMaterial(material),
    transforms: places,
    instances: new Uint32Array([index]),
  });
show(plane(60, 60), { baseColor: [0.32, 0.3, 0.27], roughness: 0.9 }, 0);
show(box(1, 1, 1, 0.03), { baseColor: [0.6, 0.06, 0.03], roughness: 0.35, clearcoat: 1 }, 1);
show(sphere(0.7, 64), { baseColor: [0.95, 0.75, 0.4], roughness: 0.15, metallic: 1 }, 2);

engine.camera.target.set([0, 0.5, 0]);
startLoop(engine, canvas, (dt, time) => {
  engine.camera.position.set([Math.sin(time * 0.2) * 5, 1.8, Math.cos(time * 0.2) * 5]);
});
```

## Read on

| Guide                                | What is in it                                                 |
| ------------------------------------ | ------------------------------------------------------------- |
| [Things in a scene](docs/things.md)  | meshes, materials, transforms, batches, characters            |
| [Models](docs/models.md)             | glTF files: loading, placing, clips, images                   |
| [Light and air](docs/light.md)       | sun, sky, lamps, bounced light, reflections, fog, rain        |
| [Surfaces](docs/surfaces.md)         | textures painted by code, pictures and screens                |
| [Outdoors](docs/outdoors.md)         | terrain, grass, water, distant trees                          |
| [Camera and effects](docs/camera.md) | camera, lens, particles, beams                                |
| [Frames and speed](docs/speed.md)    | the loop, quality tiers, phones, measuring                    |
| [Testing](docs/testing.md)           | pictures from a headless browser, also without a GPU          |
| [Limits and support](docs/limits.md) | browsers, maximum numbers, what is not in it, what may change |

`AGENTS.md` in the package is the short version for coding agents. Every type has its units and defaults in a comment; all of them
stand in `src/api.ts` in the package.

## When there is no WebGPU

```ts
import { createEngine, WebGpuUnavailable } from "vektorama";

try {
  await createEngine({ canvas });
} catch (error) {
  if (!(error instanceof WebGpuUnavailable)) throw error;
  canvas.replaceWith("This page needs a browser with WebGPU.");
}
```

## License

MIT, see `LICENSE`.
