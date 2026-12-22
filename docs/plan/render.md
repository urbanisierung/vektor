# ws/render: scene renderer

Turn the one-draw-per-batch forward pass into the renderer the picture needs. `ws/post` waits for R1
and `ws/content` for R2, so merge those early, even if rough.

**R1, prepass (merge first)**

- Fill `depth`, `normal` (world normal, roughness) and `velocity`, including moving cars (previous
  transforms). Opaque then uses compare `equal`, or its own depth if that is faster.
- Opaque reads `occlusion` and `reflections`: occlusion on ambient and specular, reflections replace
  the environment term by confidence. Both are zero today and must change nothing.
- `g.jitter`: write a Halton offset when `quality.taa`, applied in the projection, excluded from
  `velocity`. `timestamps()` works when the feature exists.

**R2, materials (merge)**

- `setMaterialTextures`: array textures, triplanar when `tiling` > 0, anisotropic sampling, normal
  detail. Clearcoat keeps its own smooth normal; add metallic flake under it.
- Wetness: `porosity * environment.wetness` darkens, smooths, and fills low spots of the height
  channel into flat puddles. Only up-facing surfaces. Rings from drops where rain reaches.
- Specular antialiasing from normal derivatives. Energy-conserving multi-lobe BRDF.
- Environment reflection: small cube maps captured from the scene, one per deck half, box-projected,
  prefiltered, refreshed slowly. This is what paint shows when screen reflections miss.

**R3, light (merge)**

- Clustered lights: compute assignment into froxels; `lights_near` returns the cluster's list.
- Tubes as real line lights (specular too), not the nearest point only.
- Shadows: atlas in `quality.shadowSize`, up to 24 lights by screen influence, static casters cached,
  soft with distance. `sample_light` returns shadowed radiance, so fog and smoke receive it.

**R4, GPU driven (merge)**

- Compute culling against frustum and last frame's depth pyramid, indirect draws, one buffer set for
  all meshes. Works without `indirect-first-instance`.
- Draw calls from the CPU do not grow with instances. `stats` reports culled counts.
- Glass: `opacity` below 1 in the transparent slot, with reflections.

**Accept**

- `shot` of `hall`, `ramp`, `chase` with no validation error at every tier.
- With `reflections` and `occlusion` left empty, the picture still holds up.
- 8 cars, 256 lights, 24 shadows: at most 60 CPU-side draws. No allocation in `render()`.
- Device loss shows a message instead of a frozen picture. Resize to 1x1 and back does not throw.

New bindings go at the end of group 0, documented in `common.wgsl`.
