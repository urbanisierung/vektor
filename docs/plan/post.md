# ws/post: screen space, fog and the lens

Starts when R1 of `ws/render` is on the integration branch. Everything is a `Feature` built in
`screen/index.ts` or `post/index.ts`, and obeys `quality`.

**P1, base (merge)**

- TAA in linear HDR: velocity from the closest depth, neighbourhood clip in YCoCg, sharpen after.
  Writes `history`. Must not smear wheels, sparks or the HUD-bright tubes.
- Bloom: 13-tap down, tent up, five levels, energy conserving, no threshold.
- Grade: AgX or a similar curve that keeps saturated tail lights red; slight vignette, grain,
  chromatic fringe at the edges only. Exposure adapts slowly between fixed limits.
- `renderScale` below 1 upsamples in the TAA.

**P2, reflections and occlusion (merge)**

- Occlusion: horizon based, half resolution, bilateral upsample, into `targets.occlusion`.
- Reflections: compute, half resolution, hierarchical depth march, one GGX-distributed ray per pixel
  with temporal and spatial filtering, sampling `history` reprojected. Fade at the screen edge and on
  a miss; confidence in alpha. Long vertical streaks on damp concrete, near mirror in puddles.

**P3, air (merge)**

- Froxel fog, 160x90x64: inject with `lights_near` and `sample_light`, anisotropic phase, temporal
  jitter, integrate, composite. Headlight beams and tube halos must be obvious.
- Export a WGSL `fog_at(uv, distance)` for transparent surfaces; agree on the binding with `ws/fx`.

**Accept**

- Before and after stills of `hall`, `ramp`, `chase` for each effect, each clearly better.
- `ticks=90` and `ticks=91` stills differ by no visible flicker on the floor.
- Every effect off, one at a time and all together, still renders.
- Bytes of texture memory at 1440p reported, below 350 MB in total. Raised to 480 MB for `high` when
  shadows and probes joined: measured 471 MB at `high`, 334 at `medium`, 194 at `low`.
