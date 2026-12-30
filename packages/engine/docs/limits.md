# Limits and support

Browsers, maximum numbers, what is not in the engine, and what may change.

## Browsers

WebGPU is needed; there is no fallback to WebGL. `createEngine` throws `WebGpuUnavailable` where it is missing.

| Browser                      | State                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| Chrome, Edge, other Chromium | developed and tested here                                                               |
| WebKit, the engine of Safari | every game here is drawn in it on a Mac before a change goes in                         |
| Safari on iPhone and iPad    | runs in WebKit's tests, but large worlds have run out of graphics memory on real phones |
| Firefox                      | never tried                                                                             |

## Maximum numbers

| What                               | At most |
| ---------------------------------- | ------- |
| Lamps, `MAX_LIGHTS`                | 256     |
| Materials                          | 65536   |
| Reflection probes, `MAX_PROBES`    | 8       |
| Rooms, `MAX_ROOMS`                 | 32      |
| Beams, `MAX_BEAMS`                 | 256     |
| Layers of a terrain                | 16      |
| Triangles of a mesh with a picture | 4096    |
| Bones of a skin                    | 256     |
| Terrain, mirror, light volume, sun | 1 each  |

## Not in it

- Loaders for other files than glTF, and for fonts. What of glTF is left out, morph targets above all: [Models](models.md).
- A scene graph, physics, sound. The engine draws what your code says.
- Passes and shaders of your own, except textures from `vektorama/surfaces`.
- More than one engine per canvas.

## What may change

Before 1.0 a minor release (0.2, 0.3) may change the interface, a patch release (0.1.1) does not. What is marked `@experimental` may change in any
release: `setFloods`, `setTurf`, `setTrack`, `addCityBlock`, `setCityFronts`, `addStreetTile`, `addCrowd`, `addFans`, `addFigures`, `addNet`, `addOverlay`.
