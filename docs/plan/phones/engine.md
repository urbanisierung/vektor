# engine: a frame that fits a phone

1. **Memory** (first, the games wait for it): measure each game with `phone.mjs`, tier `phone`, at `DPR=2`; the menu of Parkour Tag on `high` took 517 MB. Cut what the
   engine holds: shadow maps, fog volume, bounce volumes and pictures, light cells, targets that the tier never uses (reflections, occlusion, fog: 1x1 stand-ins), buffers with room for a desktop's
   scene, 16-bit formats where nobody sees it. Peak counts, too: free staging and bake textures at once. Publish a table by game and label in this file, and tell the game threads what is theirs.
2. **Safari:** no optional feature may be required. Look through every shader and pipeline for what WebKit is known to refuse or do wrong (uniformity, more than 8 storage buffers, read-write storage formats, 3D
   storage textures, `textureLoad` from depth), with WebKit's bug list as source. Compile pipelines asynchronously and not all at once. Count submits a frame.
3. **Look:** tier `phone` starts as `low`. An iPhone 18 Pro can do more: spend on what a small screen shows (shadows, light, sharp surfaces near the camera), not on
   screen space effects. Compare stills with `medium` at 874x402.
4. **Resolution:** Safari may give no GPU times, and low power mode shows 30 frames a second on purpose. `createResolution` must tell a slow GPU from a slow display, and go up again
   carefully without GPU times. A phone that gets warm must go down softly.
5. **Lost device and coming back:** iOS drops the GPU of hidden pages. Rebuild if simple, else save and offer one tap to load again, without losing the game. No endless loop of reloads: after two in
   a minute start with less (half textures) and say so.
6. **Speed test on the phone:** `?bench` runs on a phone and shows one short report with a "Copy" button for Adam, with frame times, tier, size, memory asked for, features and limits. Every game has it.

## State

Emulated only (`phone.mjs`, software GPU): nothing here ran on a real iPhone.

**Memory**, tier `phone`, iPhone 18 Pro, `DRY=1 DPR=2 TOP=30`, MB on the GPU now/peak. "Before" is 72284c1; "after" the engine's part alone, without the cuts of the game threads.

@@TABLE@@

What the engine did on tier `phone`: meshes in 16 byte vertices and 16 bit indices (`packmesh.ts`), colours of surfaces in ETC2, packed on the GPU (`packages/shell/src/etc2.ts`), one texel for targets
that nothing writes, light cells in a quarter, buffers of the right size, fewer views and pieces per frame while shadows and bounce light are made. The JS heap no longer keeps every mesh.

Rules for games:

- Impostors come before the first frame: later their meshes are gone from the heap.
- No indirect draw with vertex buffers: WebKit hangs on Apple's newest GPUs (bug 321876). Read them from storage, as `outdoor/crowd.ts` does.
- No pass that tests against a depth texture and samples it: bind `sampledDepth` (bug 315092), and take `KEEP_DEPTH` and `testedDepth` from `gpu/depth.ts`.
- `GameSetup.phone` sets what a phone gets instead of its tier's, such as `{ shadowSize: 512 }` for a world without lamps: 16 MB less.
- `save()` in what `create` returns keeps the game when the GPU is lost; `loadsLess()` says that this is the third try.
- A texture array from `paintSurfaces` may be ETC2: check `format` before writing into its colours, pack with `packPicture`.

Pipelines are still made all at once behind the loading screen, not asynchronously; `phone.mjs` lists those made after the first frame (`latePipelines`).

**To see on a real phone:** `?bench` in each game, its report copied; whether Safari takes every shader; how warm it gets in ten minutes; coming back after a minute in another app.
