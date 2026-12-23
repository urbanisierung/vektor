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
