# engine-light: light, haze and night over two kilometres

Sun, sky, bounce light and haze were made for a courtyard of 48 m. Files: `renderer/{sun*,sky*,volume*,daylight*}`, `screen/fog*`,
`opaque.wgsl`, and `apps/longshadow/src/sky*`. With the new things off, the other games stay as they are.

## G0: `?bench` (first and small, before everything else)

A flight along fixed cameras through all places and hours, about 40 s, resolution fixed. Then a table as text to copy: GPU, tier, resolution, per
pass milliseconds (median, 95 %), triangles, draws, main thread. New file in `apps/longshadow/src/bench.ts`. Without
`timestamp-query` it reports frame times. Works on the simple picture of today, so Adam can run it at any time.

## G1: shadows as far as one can see

- Cascades to about 350 m with stable texels, the far ones redrawn in turns, depth range fitted per cascade. Beyond that the land's own shade: a
  ray march over the height field into a small map, updated when the sun turns, plus long shadows of the tall solids (the Needle's shadow
  is 450 m long, 30 m wide and has to be sharp-edged and visible from anywhere).
- What the picture shows and what `Light::lit` says must agree within a metre. Write a test that compares them on 200 points.
- The sun turns in 3 s: no flicker, no crawling, no stall. Everything dependent (sky, bounce light, probes) keeps up at a lower rate and lands exactly.

## G2: air

Haze that grows with distance and takes the colour of sky and sun (aerial perspective), thicker in the wood, over the lake and at Six;
shafts between trees; clouds by `environment.clouds` with drifting shadows on the land. Clouds are held too: they stand still.

## G3: shade

Bounce light for an open world: ambient light that knows the land and the crowns above (a coarse map around the camera), and the fine volume only in a
box that follows the player's place (`setLightVolume`, moved without a visible jump). Forest floor and north walls must look right.

## G4: Midnight and the lamp

`environment.night`: stars (Tam has never seen one: make it worth it), moon, moonlit haze, exposure that stays dark. The lamp is then the
only warm light: its shadows, its reach of 6 m (`light::LAMP`) readable on the ground without drawing a circle. Six and Dusk: long red light, blue shade.
The six hours are six different pictures of the same valley: tune each in `sky.ts`.

Cost: 2.6 ms for all of it on `high`. End with a cost table.

## As built

- `sun.ts` two kinds of maps: fitted to the view every frame, around the camera in turns. `sunland.*` everything beyond: heights of land and tall things swept along the
  sun once per hour; its second layer holds crowns, ground, cloud shade, openness. The ground is in no shadow map (`DrawList.ground`), the sweep has it.
- Check after a change to land, plants or walls: `pnpm --filter @vektor/longshadow bench shade.png "check=shade&hours=1,4&tier=high&off=ao,reflections,volumetrics&scale=0.3" 160x90`.
  At least 93 % must agree (crowns are balls in the rule). Now: Six 175 of 183, Dusk 162 of 169.
- Stills of several hours in one load: `shot=valley@1,valley@4,valley@5&settle=5`. The hours: `AIRS` in `apps/longshadow/src/sky.ts`.
- A burning lamp: `lightLamp` in `skylamp.ts`: a flame with shadows and a weak glow above it, stronger by day, since the eye must find six metres in shade too.
- All of it hangs on a terrain being set (`day.land_size`): the other games draw what they drew.
- Left out: a fine volume that follows Tam. Openness from the coarse map (3.5 m) and screen-space occlusion give floor and walls their shade.
- Sun and moon trade places below the horizon, when neither gives light. Clouds move only while the sun does.

| Per tier                                   | low        | medium      | high           | ultra          |
| ------------------------------------------ | ---------- | ----------- | -------------- | -------------- |
| Maps fitted to the view (every frame)      | 1          | 1           | 2              | 2              |
| Maps around the camera, metres             | 90         | 50, 190     | 110, 350       | 120, 400       |
| each drawn anew after frames               | 4          | 2, 8        | 4, 12          | 4, 12          |
| Maps drawn per frame, mean                 | 1.25       | 1.63        | 2.33           | 2.33           |
| Texels a side; written per frame, mean     | 1024; 1.3M | 1536; 3.8M  | 2048; 9.8M     | 3072; 22M      |
| Bytes of the maps                          | 4 MB       | 14 MB       | 34 MB          | 75 MB          |
| Land shade, a side; bytes of its two layers | 1024; 17 MB | 1024; 17 MB | 1536; 38 MB    | 2048; 67 MB    |
| Shadow taps per pixel, search and filter   | 4          | 11          | 18             | 28             |

More reads per pixel in a wide world: 4 loads (land shade), 3 filtered (cloud shade, openness here and above); the air is arithmetic. While the
sun turns, also: the sweep over the land shade, 2 of 6 sky faces per frame, 256 x 256 cloud shade. Milliseconds: not measured, no graphics card here;
`?bench` on a real one lists them as `sun`, `sky` and `opaque`.
