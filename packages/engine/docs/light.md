# Light and air

Sun, sky, lamps, bounced light, reflections, fog, rain and night.

Everything here is `engine.environment`, which you write whenever you like, and `engine.lights`. A new engine is almost dark.

## A day

```ts
const { environment } = engine;
environment.sun = { direction: [0.48, 0.6, 0.64], color: [3, 2.8, 2.5] }; // unit length, towards the sun
environment.sky = 3.2; // the strength of the sun above the air
environment.clouds = 0.35;
environment.fogDensity = 0.0005; // per metre
```

The sky takes its colours from where the sun stands: put it low for an evening, and lower `color` with it. Exposure adapts by itself, as an eye does;
`environment.exposure` multiplies it.

Batches cast shadows unless `castsShadow` is false. Without a terrain, all that stands still and casts shadows sets how far the shadow maps reach: turn
it off for a distant backdrop, or the shadows near the camera get coarse.

## A night

```ts
import { addLight, LightKind } from "vektor-engine";

const { environment, lights } = engine;
environment.sun = { direction: [-0.4, 0.75, 0.53], color: [0.02, 0.025, 0.04] }; // the moon
environment.sky = 0.04;
environment.night = 1; // stars
addLight(lights, {
  kind: LightKind.spot,
  position: [0, 4, 0],
  direction: [0, -1, 0],
  color: [40, 32, 22],
  range: 14,
  outer: 0.8,
  castsShadow: true,
});
```

There are at most 256 lamps: `point`, `spot` and `tube`. `addLight` returns an index; to move a lamp every frame write into `lights.data`, 16 floats
per lamp, in the order that `setLight` has. Lamps that reach nothing visible cost nothing.

## Rooms

Three things make rooms look real:

- `setLightVolume({ min, max })`: daylight bounces inside this box, so shade gets the light and the colour of what is around it.
- `setReflectionProbes([{ position, min, max }])`: what polished things mirror where the screen does not show it. Fit the boxes to the rooms.
- `setMirror({ height, min, max })`: a polished floor with a true mirror image.

```ts
const room = { min: [-5, 0, -4], max: [5, 3, 4] } as const;
engine.setLightVolume(room);
engine.setReflectionProbes([{ position: [0, 1.6, 0], ...room }]);
```

With many rooms, `setRooms` and its portals leave out what cannot be seen through open doors.

## Fog, rain, wet ground

`fogDensity` is haze per metre, and light shines through it. Under a sun its colour comes from sun and sky, else from `fogColor`; indoors 0.005
to 0.012 shows cones of light. `rain` lets it rain, `wetness` makes wet what has `porosity`.
