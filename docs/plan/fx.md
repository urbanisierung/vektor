# ws/fx: particles, rain, skid marks

Compute-simulated, drawn indirect, one emit buffer write per frame. Implement
`particles/index.ts` behind the existing `createParticles` signature.

**F1, particles (merge)**

- Ring buffer of `quality.maxParticles`. `emit` writes to a preallocated CPU array (256 emissions per
  frame), a compute pass expands them, integrates and builds the indirect draw.
- Smoke: soft quads against `depth`, 1.5 to 4 s life, curl-noise motion, lit with `sample_light` at a
  few points per particle so headlights and brake lights show inside it. Premultiplied alpha, sorted
  or order independent. It must read as volume, not as sprites.
- Sparks: velocity-stretched, hot to dark colour, bounce once on the floor (`depth` collision).
- Splash: short low spray behind wheels.

**F2, rain and marks (merge)**

- Rain: streaks around the camera in compute, only where the sky is open (roof deck, y above 10.2 m,
  and a curtain just outside the open sides), lit by nearby lights, scaled by `environment.rain`.
- Skid marks: per wheel ribbons in a ring of 4096 segments, drawn after opaque with depth test and a
  small offset, darkening the floor and cutting its gloss. Fade after 30 s.

**Accept**

- A debug query flag (`?fx=demo` handled inside your module) that fills `hall` with all effects.
- No allocation in `emit`, `skid` or the passes. Zero live particles cost no draw.
- The simulation is stable for `dt` from 1/240 to 0.1 s.
- Unit tests for ring wrap, budget overflow and fractional `amount`.

`ws/post` provides fog lookup later; until then fade smoke by `g.fog_density` alone.
