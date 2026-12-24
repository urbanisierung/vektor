# turf: the grass

New `outdoor/turf*` in the engine and `apps/football/src/pitch`. The grass fills two thirds of every picture. Today: green boxes with a texture.

- **T1, from the gantry**: mown stripes that come from the lean of the blades: light and dark change with the direction of view, as on a real pitch. Patterns per stadium (stripes, checks, circles). Slight unevenness of growth, wear before the goals and on the wing of the assistants, sand in repairs, fresh paint on lines that lies on the blades and is never aliased or broken at a distance (paint them in the shader, by distance, not as boxes). No tiling to be seen, no shimmer in motion.
- **T2, close**: real blades from the camera to 25 m, thick, 25 mm high, leaning with the stripe, bent by feet and the ball, with the shine of translucent leaves against the light. Blends into T1 without a line. Off on phones or thin, by tier.
- **T3, traces**: a map of the pitch that remembers: slide marks, studs, divots, wet streaks, snow scraped off lines and ball paths, painted during the match on the GPU.
- **T4, weather**: rain: dark, glossy, water that sprays from ball and boots (`effects`); snow: thin cover, cleared lines, orange ball (tell `players`); dew at night with the reflections of the floodlights.
- Around it: run-off, artificial grass edge, technical areas.

Contact shadows of boots and ball must sit on the grass. Cost: 1.0 ms on `high`, texture memory 40 MB, phones 0.6 of a phone's millisecond budget share. End with a cost table.
