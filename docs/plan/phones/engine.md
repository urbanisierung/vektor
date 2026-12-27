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

Measured with an emulated phone (`phone.mjs`, software GPU). On 2026-12-25 every game was black on a real iPhone: Safari 27 offers `clip-distances`,
but the Metal code it makes cannot assign the array, so the shadow pipeline failed, and with it every frame. `gpu/device.ts` no longer asks WebKit for it.

**Memory**, tier `phone`, iPhone 18 Pro, `DRY=1 DPR=2 TOP=30`, MB on the GPU now/peak. "Before" is 72284c1; "after" the engine's part alone, without the cuts of the game threads.

| Game             | Before                | After   | Largest now                                                                                                    |
| ---------------- | --------------------- | ------- | -------------------------------------------------------------------------------------------------------------- |
| Deck 9           | 161                   | 134     | surface textures 22, antialiasing 20, shadow maps 17, lists of what is in the shadows 17, geometry 10          |
| Parkour Tag      | 210                   | 179     | surface textures 35, antialiasing 20, sun shadows 19, shadow maps 17, bounce light 22                          |
| Drone Heist      | 203                   | 138     | geometry 25, antialiasing 20, surface textures 18, shadow maps 17                                              |
| CrashLoopBackOff | 613/615               | 274/292 | geometry 70, surface textures 32, pictures 22, antialiasing 20                                                 |
| Longshadow       | 409/537, drew nothing | 334/340 | geometry 90, ground map 22, surface textures 23, impostors 21, land shade 17                                   |
| Hudson           | 475/479               | 426/430 | street pages 48, surface textures 40, geometry 37, city shade, street tiles, city words 34 each, ground map 22 |

After Hours (the gallery, merged later): 540 MB before its own cuts, 260 after, 282 at the peak: pictures 67, geometry 32, normals of surfaces 8, colours 8. Half of its
surfaces and leaves, three pages of pictures: near the largest canvases one tile may stay at half size.

The sharper picture of this tier (scale 0.75, softer shadows) is 12 to 22 MB of "after". What is left over 250 is content: `outdoor/city*`, `streets`, `suncity` and landmarks to Hudson's thread, `terrain`, `sunland`,
`impostor` and geometry to Longshadow's. Both can set `phone: { shadowSize: 512 }`.

What the engine did on tier `phone`: meshes in 16 byte vertices and 16 bit indices (`packmesh.ts`), colours of surfaces in ETC2, packed on the GPU (`packages/engine/src/etc2.ts`), one texel for targets
that nothing writes, light cells in a quarter, buffers of the right size, fewer views and pieces per frame while shadows and bounce light are made. The JS heap no longer keeps every mesh.

**What an iPhone allows:** iOS ends the process that draws a page at about 300 MB (measured by others on an iPhone 13; a newer one may allow more). Not only what we ask for counts:
about 110 MB for the process itself, and pipelines. Safari then reports a lost device with the reason "destroyed", which the engine took for its own doing until 2026-12-26: the picture
stood still or stayed black without a word. `safari.mjs` prints what that process takes ("MEMORY graphics now/peak"). Before and after the cuts of 2026-12-26, peaks in MB:

| Peak in MB, WebKit as a phone       | Deck 9        | Tag | Heist | Rug R. | Football | Wayleave | Green Wave | Hudson | Longshadow | CrashLoop | Formula | Gallery | Keeplight |
| ----------------------------------- | ------------- | --- | ----- | ------ | -------- | -------- | ---------- | ------ | ---------- | --------- | ------- | ------- | --------- |
| before 2026-12-26                   | 4843, leaking | 357 | 473   |        | 380      | 414      | 439        | 454    | 460        | 455       | 458     | 513     |           |
| normal                              | 248           | 271 | 244   | 295    | 312      | 337      | 374        | 377    | 386        | 405       | 411     | 444     | 372       |
| as they start on phones, 2026-12-27 | 240           | 262 | 267   | 290    | 251      | 278      | 304        | 311    | 338        | 320       | 310     | 357     | not yet   |

A game above 300 MB with normal graphics starts with the simpler ones on phones: `phone: { lean: true }` in its `main.ts`; `?less=0` gives the normal ones. The process takes what we request
(`DRY=1` with `phone.mjs`) and about 30 MB, 30 to 100 MB for canvases and the page's own layers, and about 50 MB of WebKit's own.

**A black picture without a lost device:** once in about twenty starts on a Mac Deck 9 stayed black to the end, frames and submits going on, with "GPUCanvasContext is not configured correctly" and
"device mismatch" as the only signs. Twelve more starts did not show it again, so the cause is a guess: a resize while the GPU process compiles. `gpu/surface.ts` checks the canvas and configures
it again, tested with a fake canvas only; the canvas has its size before anything compiles (`sizeCanvas`).

The cuts: shader modules are let go in WebKit (`gpu/modules.ts`; a megabyte each while the page can reach them), 1.5 pixels per CSS pixel (`pixelRatio`), shadow maps, normals of surfaces in half the
texels, lists, street pages, no blurs of the page over the picture (`phone.css`; the page is drawn by the same process). After a lost device the page starts with less (`loadsLess`).

**In WebKit itself:** `.github/workflows/safari.yml` runs all games in Playwright's WebKit on a rented Mac (`xcode-27`: real Safari and the simulator have no
WebGPU there) and prints refused shaders, lost devices and what the picture shows (`packages/shell/safari.mjs`). The virtual GPU translates a shader at its first draw and is reset when
a frame takes seconds, so the script brings the view's pipelines in one by one. A phone shows the first errors on the screen itself (`packages/shell/src/trouble.ts`), a computer with `?errors`.

Rules for games:

- Impostors come before the first frame: later their meshes are gone from the heap.
- No indirect draw with vertex buffers: WebKit hangs on Apple's newest GPUs (bug 321876). Several indexed indirect draws in a pass need arguments in buffers of their own (`gpu/indirect.ts`). Read them from storage, as `outdoor/crowd.ts` does.
- No pass that tests against a depth texture and samples it: bind `sampledDepth` (bug 315092), and take `KEEP_DEPTH` and `testedDepth` from `gpu/depth.ts`.
- `GameSetup.phone` sets what a phone gets instead of its tier's, such as `{ shadowSize: 512 }` for a world without lamps: 16 MB less.
- `save()` in what `create` returns keeps the game when the GPU is lost; `loadsLess()` says that this is the third try.
- A texture array from `paintSurfaces` may be ETC2: check `format` before writing into its colours, pack with `packPicture`.

Pipelines are still made all at once behind the loading screen, not asynchronously; `phone.mjs` lists those made after the first frame (`latePipelines`).

**To see on a real phone:** `?bench` in each game, its report copied; whether Safari takes every shader; how warm it gets in ten minutes; coming back after a minute in another app.
