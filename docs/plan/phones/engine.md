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
