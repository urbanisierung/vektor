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

## Result

N1 to N3 are done: `rooms.ts` (portal walk), `sight.ts` (what a frame needs), `mirror.ts`, `beams.ts`.

For the game:

- `setRooms(rooms, portals)` takes the museum's lists as they are. Give every fixed batch its `room`, leave it out for
  `ANY_ROOM` and for whatever moves. Write 0 into `open` only once a door is wholly shut; glass always stays 1.
- `setMirror({ height: 0, min, max })` over the whole ground floor. Polished marble needs a roughness of 0.1 to 0.2;
  the image blurs with roughness and distance. Glass and particles are not in it.
- Beams: radius 0.004 to 0.006, colour about [14, 0.5, 0.3]. Start a sight in front of its lens, not in the camera.
- Mark strobes and headlights `castsShadow`: a moving light without a shadow shines through walls. Up to 24 lights
  get one. Keep small LEDs without shadows at a range below 1.5 m.
- `stats.rooms` and `stats.lamps` count what is drawn. From the middle of the atrium most rooms are in view, from the
  corridor with its doors shut one room and 9 of 54 lamps.

Extra cost over the engine as it was, at an output of 1440p:

|                     | low      | medium                         | high                   |
| ------------------- | -------- | ------------------------------ | ---------------------- |
| mirror image        | none     | 640 x 360, 3 MB                | 1280 x 720, 14 MB      |
| its draws           | 0        | 2, one more with beams         | 2, one more with beams |
| texels shaded, blur | 0        | 0.23 M + 0.08 M x 5            | 0.92 M + 0.31 M x 5    |
| reads on the floor  | 0        | 2 smooth, 5 blurred            | 2 smooth, 5 blurred    |
| saved there         | nothing  | the reflection ray             | the reflection ray     |
| beams               | one draw | one draw                       | one draw               |
| rooms, CPU          | 0.05 ms  | 0.05 to 0.1 ms with 256 lights | 0.05 to 0.1 ms         |

The mirror shades a quarter of the picture's pixels once, with one shadow tap per lamp: estimated at 0.5 ms of the
8.3 ms on `high`, never measured on a real GPU. Off screen, the floor costs nothing.
