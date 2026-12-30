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

With `adaptive` it lowers `quality.renderScale` while the GPU is too slow for the display, down to a half, and raises it back. On a fast display it gives up frames beyond 60 a second before it goes below 85 %.

Your own loop awaits `engine.ready()` when the scene is built, calls `engine.resize(width, height)` once, and again when the size changes, and
`engine.render(dt)` for every frame. Without `ready` the first frame waits for one shader after the other, which on a first visit can take many
seconds; `startLoop` awaits it for you.

## A start that never blocks the computer

All programs share one graphics card: a page that hands it seconds of work at once stops the whole desktop, until the system ends the browser's graphics.
So the engine compiles a few shaders at a time, paints textures in pieces of a few milliseconds, and hands over the next piece when the last is done. For
the rest it tells you what goes on:

```ts
const bar = document.body.appendChild(document.createElement("progress"));
const watch = setInterval(() => {
  bar.max = Math.max(1, engine.work.asked);
  bar.value = engine.work.done;
}, 200);
await engine.ready();
clearInterval(watch);
```

- `engine.busy`: the GPU has enough to do. Skip this frame; `startLoop` does. `engine.late` is how long its oldest unfinished work has taken, `engine.took` the last frame.
- `engine.unfinished`: shadows or reflections of what is in sight are still missing. On a slow GPU they arrive over several frames; keep a loading picture until it is false.
- `engine.hold(true)`: no more work in pieces starts until `engine.hold(false)`. Ask the player whether to go on when `engine.late` grows to seconds.
- `createEngine({ still: true })` for a single picture that must be complete: each frame then does all its work at once.
- Build large scenes in parts, with `await new Promise((go) => setTimeout(go))` between them, or the page does not react to a click on "Stop".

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

## A smaller download

The shaders for land, cities, crowds and stadiums are files of their own. By default the engine fetches all of them. Name what your scene uses, and it
fetches only that:

```ts
import { createEngine } from "vektorama";

await createEngine({ canvas, parts: ["land", "clouds"] }); // [] for a scene with none of them
```

| Part      | What needs it                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------- |
| `land`    | `setTerrain`, `reshapeTerrain`, `setGrass`, `addWater`                                               |
| `town`    | `addCityBlock`, `setCityFronts`, `addStreetTile`, `raiseWater`, a terrain with `streets`; has `land` |
| `crowd`   | `addCrowd`                                                                                           |
| `fans`    | `addFans`                                                                                            |
| `pitch`   | `setTurf`, `addNet`, `addFigures`                                                                    |
| `track`   | `setTrack`                                                                                           |
| `clouds`  | `environment.air`                                                                                    |
| `panes`   | `addPane`                                                                                            |
| `overlay` | `addOverlay`, `overlayField`                                                                         |

A method whose part is missing throws an error that names it. Together the parts are about 180 kB, compressed.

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
