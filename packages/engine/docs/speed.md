# Frames and speed

The loop, quality tiers, phones, and how to measure.

## The loop

`startLoop` keeps the picture as large as the canvas is on the page, calls your function and draws. A hidden tab makes no long frame.

```ts
import { startLoop } from "vektorama/loop";

const loop = startLoop(
  engine,
  canvas,
  (dt, time) => {
    engine.camera.position.set([Math.sin(time) * 5, 2, Math.cos(time) * 5]);
  },
  { adaptive: true, pixelRatio: 1 },
);
// At the end:
loop.stop();
engine.destroy();
```

With `adaptive` it lowers `quality.renderScale` while the GPU is too slow for the display, down to a half, and raises it back.

Your own loop awaits `engine.ready()` when the scene is built, calls `engine.resize(width, height)` once, and again when the size changes, and
`engine.render(dt)` for every frame. Without `ready` the first frame waits for one shader after the other, which on a first visit can take many
seconds; `startLoop` awaits it for you.

## Quality

```ts
import { createEngine } from "vektorama";

await createEngine({ canvas, quality: { tier: "medium", shadowSize: 1024 } });
```

| Tier     | Render scale | Shadow map | Ambient occlusion, reflections | Light in fog | For                 |
| -------- | ------------ | ---------- | ------------------------------ | ------------ | ------------------- |
| `phone`  | 0.75         | 1024       | no                             | no           | phones and tablets  |
| `low`    | 0.6          | 2048       | no                             | no           | old laptops         |
| `medium` | 0.75         | 2048       | yes                            | no           | laptops             |
| `high`   | 1            | 4096       | yes                            | yes          | the default         |
| `ultra`  | 1            | 8192       | yes                            | yes          | fast graphics cards |

Without a tier it is `phone` on phones and tablets, else `high`. A tier is chosen when the engine is made; only the render scale can change later.

## Phones

- Memory ends a page, not speed. Aim for less than 300 MB of graphics memory on an iPhone, all textures and shadow maps counted.
- On tier `phone` add impostors before the first frame: afterwards the engine has forgotten the meshes.
- A phone may take the graphics away at any time. `onLost` tells you: save, and offer to load the page again. The engine cannot go on.

```ts
import { createEngine } from "vektorama";

await createEngine({ canvas, onLost: (message, why) => console.warn(message, why) });
```

Without `onLost` a message appears over the canvas.

## Measuring

`engine.stats` has `drawCalls`, `triangles`, `culled` and, where the browser offers timestamps, `gpu`: milliseconds per pass. Never judge speed in a
headless browser without a graphics card.

- One batch with a thousand instances is far cheaper than a thousand batches.
- Turn off `castsShadow` for what lies flat or far away.
- Create nothing per frame: write into the arrays that are there.
