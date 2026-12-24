# Landmarks

One file per landmark, or per few that belong together, with a `Model` (`kit/model.ts`), listed in `models.ts`. A worker makes the
meshes; the page takes one piece a frame.

- **Axes**: metres; y up; the model's front (-z) looks to `bearing`; `at` is its middle, y above the sea. The measured places are in
  `packages/newyork/landmarks.json` and `list.ts`; the same axes as the map: x east, z south.
- **Shapes** (`kit/shape.ts`): `kit.near(stuff)` within `far` metres of `at`, `kit.far(stuff)` beyond, `kit.both(stuff)` always. Below 60,000
  triangles near (most need 5,000 to 20,000) and 2,000 far. `walls` for towers: one call per setback, with `into` for slopes. `plate` for a wall with
  openings, `lathe` for what is round, `grid` for what is curved, `line` for everything thinner than 25 cm: it never gets thinner than a pixel.
- **Stuffs** (`kit/stuffs.ts`): shared by all, one batch each per model. Those with windows (`deco`, `curtain...`, `brick...`) light their rooms
  by night on their own. `flood...` are walls under floodlights at night, `lamp...` lamps. Add a colour rather than a texture.
- **Bridges** (`kit/bridge.ts`): `deckOf` gives the axes and the roadway exactly as the map has it; the model draws the roadway.
- **What can be touched**: `kit.solid(a, b, wide, high)`, a straight bar from a to b, for what the map does not know: bridges, statues, wheels. Leave
  the room under decks free. Buildings of the map are solid already. After a change: `node src/landmarks/solids.mjs`.
- `marks`: ids in `landmarks.json` that the model draws instead of the map. Add them to `MODELLED` (`packages/newyork/src/modelled.ts`).
- `live`: for what moves or changes; no allocation in its `update`.

See it: `pnpm build && pnpm shot /tmp/x.png "shot=lm:<id>:<bearing>:<up>:<away>:<height>[:right:back]&hangar&settle=8&ticks=3&tier=medium&only=<id>" 960x540`:
the camera stands `away` metres off at that compass bearing, `up` degrees above the horizon, and looks at `height` metres over `at`. `&sun=-12` is night.
`hangar` leaves the city out. Check: `npx vp test run src/landmarks`.

`landmarks.bin` (gzip, little-endian): `u32` magic `NYL1`, `u32` count, then per box 11 words: middle, half sizes, rotation as a quaternion x y z w (`f32`),
flags (`u32`): 1 an aircraft can stand on it, 2 it is no box, but the sim leaves out the map's buildings that begin in it.
