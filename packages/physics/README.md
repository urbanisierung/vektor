# Physics

Things that fall, stack, roll, hang together and are pushed. [Rapier](https://rapier.rs) does the work, compiled from `crates/physics` to WebAssembly.
The package stands beside the engine: neither knows the other, and a game without physics loads nothing of it.

## Start

```ts
import { createEngine } from "@vektor/engine";
import { startLoop } from "@vektor/engine/loop";
import { box } from "@vektor/engine/meshes";
import { loadPhysics } from "@vektor/physics";
import wasm from "@vektor/physics/physics.wasm?url";

const physics = await loadPhysics(fetch(wasm));
const world = await physics.world({ capacity: 200 });
world.add({ kind: "fixed", shape: { box: [10, 0.5, 10] }, at: [0, -0.5, 0] });
const crate = world.add({ shape: { box: [0.5, 0.5, 0.5] }, at: [0, 4, 0] });
```

A body is a number, and the number is its row in `world.matrices`. The engine takes that table as it is:

```ts
const transforms = engine.createTransforms(world.capacity);
engine.addBatch({
  mesh: engine.addMesh(box(1, 1, 1)), // whole sizes here, half sizes in the physics
  material: engine.addMaterial({ baseColor: [0.6, 0.4, 0.2], roughness: 0.6 }),
  transforms,
  instances: new Uint32Array([crate]),
});

startLoop(engine, canvas, (dt) => {
  world.update(dt); // as many steps of 1/60 s as fit
  transforms.write(world.matrices); // between the last two steps, so it moves evenly at 120 Hz, too
});
```

A game that counts its own steps calls `tick()` instead of `update(dt)`.

## What there is

| Wanted                                    | Call                                                                                   |
| ----------------------------------------- | -------------------------------------------------------------------------------------- |
| Something loose, a wall, a lift           | `add({ kind: "loose" / "fixed" / "moved", shape, ... })`                               |
| Shapes                                    | `box`, `ball`, `capsule`, `cylinder`, `hull`; `mesh` for what is fixed; several as one |
| Move a lift or a train that pushes        | `go(body, at, turn)` each step                                                         |
| Whoever is played: walls, slopes, steps   | `walk(body, by, step)`; it answers whether it stands                                   |
| Carry something by hand, then let it go   | `hold(body, at, turn, speed)`, `release(body)`                                         |
| Hit it                                    | `push(body, knock, at)`, `setVelocity`                                                 |
| Doors, ropes, drawers, springs, shoulders | `tie({ kind, a, b, ... })`                                                             |
| What is under the finger?                 | `ray(from, way)`                                                                       |
| Is there room, where would it land?       | `sweep(body, from, turn, way)`                                                         |
| Sounds                                    | `hits((a, b, speed, x, y, z) => ...)`                                                  |

`apps/rugrailway/src/core/blocks.ts` uses most of it: a hand that stacks, a train that ploughs through, sounds.

## Worth knowing

- Units are metres. Is a unit something else, say so (`unit: 10` when it is ten centimetres), or small things tremble.
- `ray` and `sweep` see a new body only after the next step.
- What lies still falls asleep and costs nothing. `asleep(body)` tells.
- `matrices` may move in memory when something is added: ask for it each frame, do not keep it.
- The same steps give the same bits, natively and in WebAssembly. A test holds a heap of bodies to that.
- **It allocates.** Our rule is that nothing allocates in a step; Rapier does, a few hundred times in a busy one, all in its own memory in
  WebAssembly. JavaScript's garbage collector sees nothing of it. The games' own rules in Rust keep to the rule and do not use this.

## Cost

Compiled 1.9 MB, about 0.6 MB on the wire with Brotli. Boxes that are pushed all the time and never sleep, Node on a cloud computer, for one step:

| Bodies awake | Usual   | Worst of 100 |
| ------------ | ------- | ------------ |
| 100          | 0.18 ms | 0.42 ms      |
| 500          | 0.55 ms | 1.65 ms      |
| 1000         | 1.37 ms | 3.51 ms      |

## Not in it

- Areas that only notice (sensors), layers that pass through each other, motors, vehicles, cloth, anything soft.
- Going back in time for online matches. The bits are equal, but nobody has tried to save and repeat a world.
- Never measured: a real phone.

## Licence

Rapier is Copyright Dimforge, Apache License 2.0. The build writes `dist/LICENSES.txt` with it and all libraries that are inside
(`@vektor/physics/LICENSES.txt`): a game that ships `physics.wasm` ships that file, too, as `apps/rugrailway/vite.config.ts` does.

## Build and test

```bash
pnpm --filter @vektor/physics build    # after a change in crates/physics
pnpm --filter @vektor/physics test
cargo test -p physics
```
