# roads: drawing them must be a joy

Now: one straight curve at a time, snapping to ends and roads, simple crossings, plots along both sides, no bridges, land untouched.

1. **R1, contract first:** query 11, commands 7 to 9 and their previews. A preview says: shape after snapping, cost by parts (road, bridge, earth, houses torn down), fault with the place where it is, guides (what it snapped to: angle, length, parallel, end), plots it would open or close.
2. **Shapes:** straight, curve through three points, freehand simplified to few curves, whole grid (two corners, size of blocks), parallel. Snap to ends, middles, 15 degrees to the road it leaves, multiples of a plot, existing plots' edges. Hold a key or a button for none.
3. **Kinds:** lane, street, street with trees, avenue, boulevard with tram, highway with ramps, one-way street, path for walking and cycling, railway, tram track in the street. Upgrade in place, keeping houses where they fit.
4. **Up and down:** roads follow the land with grades (`Land::grade` of `land`); bridges over water, valleys and roads by themselves when the land falls away or water is in the way, with piers and types by length (beam, arch, cable-stayed); tunnels through ridges. The preview shows them.
5. **Junctions:** right angles, stars, small and large roundabouts as a tool, slip lanes at highways; which way has priority, where lights stand; `traffic` reads capacity and turns from query 11.
6. **Undo** (`undo.rs`): the last 30 builds of any command with what they changed, full price back within a month; belongs to the save.
7. **Look:** kerbs, crossings, markings, turning arrows, worn asphalt, tram rails, bridges and their undersides near the water. The engine's painter (`streets_paint.wgsl`) knows New York: give it European-style markings by a flag, New York stays the same.

Tests by chance: 2,000 random roads and removals on a map leave a graph without loose ends, short stubs, doubled segments or plots inside a road; undo of all of them gives the first hash back. A road over a town of 60,000 is planned within 2 ms.

## How it works

- Sim (`crates/wayleave/src`): `roads.rs` the net and its `KINDS`; `ways.rs` from what the hand drew to a `Plan` (shape, snapping, bridges, tunnels, cost, fault) and
  `build`; `junctions.rs` who goes first; `undo.rs` 30 deeds back. Preview and deed are the same code.
- Paint: `apps/wayleave/src/city/streets.ts` and `crossings.ts` tell each chunk who waits where (`Extra` in packages/newyork); `StreetFlag.europe` switches the engine to
  `streets_europe.wgsl`. New York never sets it. Lanes and parking bays lie where `PROFILES` of `traffic/records.ts` drives and parks: change both.
- Pavements with height: `StreetTileDesc.kerbs`, two boxes a piece in `decks.wgsl`, up to 260 m from the camera, flat at corners.
- Bridges: the engine draws the deck, `city/bridges/place.ts` all that carries it, as matrices for the unit shapes of `shapes.ts`. `deckHalf` there and `half` in `decks.wgsl` are the same number.
- Lights, signs, guard rails, gantries: `life/signs_place.ts` (where), `signs_shapes.ts`, `signs.ts`. The lights change by the clock of the picture; the sim knows only the crossing's capacity.
- Look at it: towns `spans` and `bridges` (map 2), `kinds` (map 10), `moving`; several cameras in one load: `shot=p0,p1&poses=x,y,z,x,y,z;...`.
