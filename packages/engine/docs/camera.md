# Camera and effects

The camera, its lens, particles and beams of light.

## Camera

```ts
const { camera } = engine;
camera.position.set([0, 1.7, 5]);
camera.target.set([0, 1.2, 0]); // never exactly above or below the position
camera.fov = 0.9; // vertical, radians
camera.near = 0.1;
```

There is no far plane. The canvas decides the aspect.

## Lens

All of it is off at first and costs nothing then:

```ts
const { lens } = engine;
lens.focus = 3; // metres to what is sharp
lens.aperture = 0.05; // metres: the wider, the softer the rest
lens.shutter = 0.5; // smears what moves, for replays and films
lens.rush = 0.3; // smears the edges at speed, cheap
lens.cut = true; // in the frame after a jump: exposure and history begin anew
```

Set `cut` whenever the camera jumps, or the old picture shines through for a few frames.

## Particles

```ts
import { ParticleKind } from "vektorama";

const { effects } = engine;
// kind, place, speed, how many
effects.emit(ParticleKind.smoke, 0, 0.2, 0, 0, 1, 0, 2);
effects.emit(ParticleKind.spark, 0, 1, 0, 2, 3, 0, 40);
```

Call it every frame while something burns. `plumes` defines clouds, chips and trails of your own colour and size, `plume` throws them; `skid`
draws tyre marks.

## Beams

Lasers and light grids: `beams.data` has `BEAM_FLOATS` floats per beam, `beams.count` says how many.

```ts
const { beams } = engine;
beams.data.set([0, 1, 0, 0.004, 5, 1, 0, 0, 12, 0.4, 0.2, 0]); // from, radius, to, veil, colour, 0
beams.count = 1;
```

`veil` is how much of its light the beam gives to the air around it. With -1 it is a plain line without the dot of light where it ends: for rings and drawings made of
short pieces.

## Input

`createDevices()` has the keys that are down and the first gamepad, both to be asked every frame.

```ts
import { createDevices } from "vektorama";

const devices = createDevices();
const forward = devices.keys.has("KeyW") ? 1 : (devices.gamepad()?.axes[1] ?? 0) * -1;
```
