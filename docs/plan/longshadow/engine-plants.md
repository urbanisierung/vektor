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
