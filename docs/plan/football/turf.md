# turf: the grass

New `outdoor/turf*` in the engine and `apps/football/src/pitch`. The grass fills two thirds of every picture. Today: green boxes with a texture.

- **T1, from the gantry**: mown stripes that come from the lean of the blades: light and dark change with the direction of view, as on a real pitch. Patterns per stadium (stripes, checks, circles). Slight unevenness of growth, wear before the goals and on the wing of the assistants, sand in repairs, fresh paint on lines that lies on the blades and is never aliased or broken at a distance (paint them in the shader, by distance, not as boxes). No tiling to be seen, no shimmer in motion.
- **T2, close**: real blades from the camera to 25 m, thick, 25 mm high, leaning with the stripe, bent by feet and the ball, with the shine of translucent leaves against the light. Blends into T1 without a line. Off on phones or thin, by tier.
- **T3, traces**: a map of the pitch that remembers: slide marks, studs, divots, wet streaks, snow scraped off lines and ball paths, painted during the match on the GPU.
- **T4, weather**: rain: dark, glossy, water that sprays from ball and boots (`effects`); snow: thin cover, cleared lines, orange ball (tell `players`); dew at night with the reflections of the floodlights.
- Around it: run-off, artificial grass edge, technical areas.

Contact shadows of boots and ball must sit on the grass. Cost: 1.0 ms on `high`, texture memory 40 MB, phones 0.6 of a phone's millisecond budget share. End with a cost table.

## As built

`Engine.setTurf` (`outdoor/turf.ts`): `turf.wgsl` says what is at a place (mowing, growth, lines, marks), `turf_ground.wgsl` shows it on one sheet, `turf_blades.wgsl` as blades (`turfplan.ts`),
both shaded by `opaque.wgsl` as it is. `turf_bake.wgsl` grows and wears the pitch once, `turf_trace.wgsl` paints marks. The page: `pitch/index.ts` (care per ground, weather), `pitch/traces.ts` (match to marks and spray).
Stills: `mow=across|checks|circles|diagonal` changes the pattern. The lines are computed from distances, box-filtered over the pixel. Wet and snow come from `fixture.sky` and the hour (dew from 18:30).

| Tier         | Draws, gantry / close | Triangles, gantry / close  | Traces        | Growth        | Blade lists | Grass texture (shared array) | Together |
| ------------ | --------------------- | -------------------------- | ------------- | ------------- | ----------- | ---------------------------- | -------- |
| phone, low   | 2 / 2                 | 192 / 192                  | 2.9 MB, 11 cm | 1 MB          | none        | 2.8 MB                       | 7 MB     |
| medium       | 2 / 14                | 192 / about 100,000        | 11.5 MB       | 3.8 MB        | 0.2 MB      | 11 MB                        | 27 MB    |
| high, ultra  | 2 / 14                | 192 / 300,000 to 700,000   | 25 MB, 3.6 cm | 3.8 MB        | 0.3 MB      | 11 MB                        | 40 MB    |

Per pixel of ground: at most 6 texture reads of its own besides light. Marks: one small pass a frame. GPU time was never measured: no graphics card here. Look at a real one for the
1.0 ms, first at a low camera with a long lens; `BLADES` in `turfplan.ts` is the knob. Blades cast no shadows on each other.
