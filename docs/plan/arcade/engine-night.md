# engine-night: mirror floor, rooms, beams

Works in `packages/engine`, on what Drone Heist needs. Clustered lamps in one forward pass, bloom, fog
that lamps carve through and GPU culling with a depth pyramid exist: measure before you add. API: `setMirror`,
`setRooms`, `BatchDesc.room`, `beams` in `api.ts`, all without effect so far. Unused, they must cost
nothing, and Deck 9 must look exactly the same (compare stills before and after, pixel by pixel).

## N1: rooms and portals (first)

Each frame find the rooms seen from the camera: start in the room that holds it, clip the view against each
open portal, go on (at most MAX_ROOMS, no allocation). Batches of unseen rooms are not submitted, in the main
view as in the mirror; lamps in unseen rooms leave the light grid when their light cannot reach a visible
room. Shadow maps are drawn for visible lamps only. `stats` counts rooms and lamps drawn. The camera in a
doorway or a vent, a closing door and a jump to another turret must not flash. Tests for the portal walk on a small
plan, among them two portals in a row, a closed door, and a camera exactly on a border.

## N2: mirror

A planar reflection of the visible rooms for the one floor plane, at half resolution (a third on `medium`, off on
`low`): oblique near plane, cheap shading (lamps and emissive, no screen effects), only when the
floor is on screen, then blurred by roughness and distance and used by the opaque pass within the bounds with
Fresnel. Where it holds, screen-space reflections are skipped. It must line up to the pixel with what stands
on the floor and work with TAA.

## N3: beams and glow

- `beams`: HDR lines with a soft core, constant minimum width on screen, additive, hidden by depth,
  broken up by dust noise, one instanced draw, glow through the bloom. A dot of light where a sight ends.
- Shafts of the skylight and lamp cones from the existing fog, sharper indoors; check 60 small moving lights
  and 8 strobes: grid overflow, popping, cost. Emissive screens and LEDs should pop against the dark
  without washing the picture.
- Broken glass: check `glass.wgsl` for many layers of glass in a row (cases, walls).

Cost table: draws, texels, reads per pixel for each tier; estimate against 8.3 ms.

engine-day works in the same package at the same time: you own new files `mirror.ts`, `rooms.ts`, `beams.ts`
and changes in `cull.ts` and `lightgrid.ts`; keep edits to `scene.ts`, `opaque.wgsl` and `common.wgsl`
small, merge often. Test scene: `apps/heist`, stills `atrium` and `turret`.
