# engine-plants: trees, grass, levels of detail

Trees by the thousand and grass around the player, moving in the wind. `cull*`, `geometry*`, `surface.wgsl`, `vertex.wgsl`,
`outdoor/grass*`, and in the game `apps/longshadow/src/land/plants*` (move the plain plants there from `land/index.ts`).

## P1: what others wait for (first)

- `BatchDesc.near` and `far`: culled by distance per instance in `cull.wgsl`, with a dithered fade that the temporal filter resolves.
  Shadow views use the main camera's distance. Pieces too small to see are dropped.
- `Material.cutout` (alpha test in prepass and shadows; edges stay thick in the distance, by scaling with the mip level),
  `sway` (same motion in every pass, velocity for the temporal filter), `translucency` (leaves with the sun behind them glow).

## P2: trees that look like trees

Beech, pine, dead tree, orchard tree, boulder; three shapes of each, grown by code: branches by rule, leaf cards with
painted twigs, bark texture. Levels: full (8,000 triangles) to 25 m, half to 60 m, cards to 150 m, then an octahedral
impostor with depth and normal that takes light and shadow like the rest. No visible switch. Trunk and crown match `plants::size` in
the sim, because their shade counts. Undergrowth: ferns, bushes, fallen branches, stones, only in the picture.

## P3: grass

- Blades placed in compute around the camera from density and terrain; each blade a few triangles up to 12 m, fewer to 40 m, clumps to 90 m,
  beyond that only the colour of the ground, which matches. 150,000 blades in the main view, no buffer per frame from the main thread.
- Colour and height vary in patches; dry stalks, flowers, reeds at the lake. Wind runs over the meadow in waves. Light comes through from
  behind: the game's main light is low. Contact shadow at the foot. Bends away from Tam (a position in the API is an addition).
- In the Quarter everything stands still, with frost on it.

Cost: trees 1.2 ms, grass 1.0 ms in all passes. End with a cost table.

## What it came to

Counted, not timed: no graphics card in the cloud. Time it with `?bench`.

Trees and boulders, triangles of one plant (wood + leaves):

| Plant                 | near          | middle        | far       | beyond     |
| --------------------- | ------------- | ------------- | --------- | ---------- |
| ends at               | 25 m          | 60 m          | 150 m     |            |
| beech, pine, orchard  | 2,600 + 5,600 | 1,190 + 2,900 | 130 + 295 | picture, 2 |
| dead tree             | 8,200         | 4,100         | 420       | picture, 2 |
| boulder (18, 55, 700) | 1,450         | 430           | 110       | nothing    |
| bush (14, 35, 110)    | 196 + 560     | 90 + 240      | 0 + 32    | nothing    |
| fern (9, 22, 50)      | 312           | 54            | 24        | nothing    |

Grass, a view full of meadow:

| Tier        | Blades (room for) | Triangles | Reach | Blade buffer | Pictures of trees |
| ----------- | ----------------- | --------- | ----- | ------------ | ----------------- |
| low, medium | 31,000 (60,000)   | 108,000   | 70 m  | 1.0 MB       | 1.4 MB each       |
| high        | 98,000 (150,000)  | 343,000   | 90 m  | 2.4 MB       | 5.6 MB each       |
| ultra       | 153,000 (250,000) | 533,000   | 90 m  | 4.0 MB       | 5.6 MB each       |

- Draws per pass: the meshes share the scene's one draw, cut-out and fading pieces add one more. Pictures: one per kind and shape, at most 15.
  Grass: three in the prepass, three in the opaque pass, none in the shadow maps.
- Memory: tree meshes 9.1 MB, undergrowth and boulders 0.5 MB. Tree pictures at most 21 MB on low and medium, 84 MB on high and ultra. That is
  the first place to save: half the cell size of `impostor.ts` makes it a quarter.
- Texture reads per pixel: cut-out in the prepass and shadow maps 1. A leaf in the opaque pass 2 plus light. A picture 6 in the prepass
  and 6 in the opaque pass (two neighbours, each depth first, then colour and normal). Grass none for its look, one of the sky, five of the sun.
- Land's shade beyond the shadow maps: the pictures of all trees are drawn once from above, when something static changes.

Contracts, additions only: `BatchDesc.near`/`far`, `Material.cutout`/`sway`/`translucency`, `Engine.addImpostor`, `Engine.setGrass` (`height`: mown),
`Engine.bend`. A shader that takes `opaque.wgsl` without `surface.wgsl` defines `kept_uncut`, `two_sided` and `MATERIAL`.
`paintSurfaces` is async and paints in small steps; set data is at binding 7.

Checked: Deck 9 and Parkour Tag as before to the pixel (at most 25 pixels off by 1), Drone Heist within its own noise.
A tree's picture against its mesh, one beech at 155 m: light from the front -9 %, from the side +16 %, from behind -8 %.

Leaves: near and middle level are cards of two bent triangles, 0.56 m (beech, leaves of 7 cm) or 0.3 to 0.85 m (pine, combs along
whorls of branches); the far level has a texture cell of its own with a whole bough. Crowns are heaps of cards at the ends of limbs, so
sky shows between them. One tree in all its levels beside its picture: `node lab.mjs out.png "plant=0&view=near,row"`, see `plants/lab.ts`.

Open: time on a real card; the pictures' flicker in motion; painting all surfaces takes about 50 s in software (never measured on a card);
grass casts no shadows and is missing in mirrors and probes; tree pictures too.
