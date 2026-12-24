# hands: tools, camera, views

The part that decides whether the game feels good. Study rules 1 to 7 of the README, then make them true.

1. **H1, engine `outdoor/overlay.ts`:** one pass after the opaque scene that lays things over ground and buildings by their place in the world: filled shapes with crisp edges and soft fills (zones, plots, roads to be, circles of reach), lines and arrows, and a data view (256 x 256 bytes, smoothed) that tints a paled city: roofs and fronts too.
   Selection as an outline around a building. Fades in 150 ms. New file, off by default. It replaces the glowing beams of `ghost.ts`.
2. **Tools:** road (draw, chain on from the last end, curve, grid, freehand, upgrade), zone (brush, fill along a road, rectangle, take away), place (ghost of the real model that snaps and turns to the road, its reach shown), remove (what goes turns red, asks only for the costly), look. Cost and reason sit at the pointer; `roads` gives guides, angles, lengths.
   Held Shift paints on, right click or Escape puts down, Ctrl+Z undoes, keys 1 to 9, and the mouse wheel changes size with Alt.
3. **Camera:** glides, zooms to the pointer, never enters a house or hill, tilts from plan to street, turns around what is seen, edges optional, flies to a place on demand, follows a vehicle, photo mode with lens, hour and tilt-shift. From 25 m above a street to the whole valley in one movement.
4. **Touch,** equal to the mouse: long press asks, one finger draws with the end offset above the finger and a tick to confirm, two fingers pan, zoom and turn at once with inertia, two-finger tap undoes. Test with `fingers` of `packages/shell/phone.mjs`. Gamepad and keyboard alone can play.
5. **Views:** all sixteen, picked by tools by themselves (the pump shows water), with legend data for `panels`; three palettes; roads coloured by load with moving dashes.
6. **Asking:** hover names a thing, click selects it and tells `panels` (`Selection`: building, road, vehicle, plot, water).

Limits: the pointer's preview follows within a frame. An automated play in the real page (`scripts/play.mjs`, like `apps/hudson/scripts/play.mjs`): builds a town by mouse, and by fingers on the emulated phone.
