# ws/content: garage, cars, materials, light

You decide how it looks. Read "What it must look like" twice. Everything is generated at load, in
`apps/client/src/content/`, behind `createContent`. Judge by stills, not by code.

**C1, form (merge)**

- Car: a low 1990s-inspired coupe of our own design, no real brand. Curved panels from a small
  subdivision or lofted-section modeller, 15 to 25k triangles: body with wheel arches, glass, lamps,
  mirrors, diffuser, plates, simple interior. Wheels with spokes, brake disc and tyre profile.
  Matches `HALF`, `MOUNTS` and `WHEEL_RADIUS` in `car.rs`. Eight paints that differ at a glance.
- Garage kit on top of the level boxes: pillars with chamfers and paint bands, beams and ribs under
  slabs, pipes, cable trays, sprinklers, kerbs, wheel stops, drains, bay lines, arrows, deck numbers,
  bollards, exit signs, a pay station, a few parked cars at the walls (visual only, out of reach).
- Merge static pieces per material and deck. Outside: a dark skyline with lit windows and haze.

**C2, surface (needs R2; until then test with your own preview)**

- Procedural texture arrays in compute, 1024², 8 to 12 layers with mips: board-marked concrete,
  polished floor with tyre marks, asphalt roof, painted lines with wear, metal, rubber, plaster.
  Height drives where puddles form. No visible repetition at 20 m.

**C3, light (merge)**

- Mostly cold tubes with a few warm sodium lamps at ramps, green exit signs, one neon sign per deck
  ("DECK 9" on the roof). Emissive meshes for every lamp. Two or three tubes flicker or are dead.
- Car lamps: two headlight spots, tail and brake lights, reverse light, boost glow, all from
  telemetry, written into `lights.data` without allocating. About 200 lights in total.
- Set `environment` so black stays black and colour comes from the lamps.

**Accept**

- Stills of `hall`, `ramp`, `roof`, `chase`, plus new views you add for close-ups of the car.
  A stranger should not think "programmer art".
- `createContent` finishes in 800 ms on a laptop CPU. At most 1.5 M triangles in the scene.
- Every mesh passes the winding test in `shapes.test.ts`; no NaN, no unreferenced vertices.
- Nothing visible blocks a car without a collider, and no collider is invisible.
