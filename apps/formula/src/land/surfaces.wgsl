// See surface.wgsl in the shell for the tools. Colours are linear, as measured in daylight.

// Long grass from above: tufts that lean, clover between, some straw.
fn paint_meadow(uv: vec2f, px: f32) -> Surf {
  let bent = uv + 0.012 * vec2f(fbm(uv, vec2i(9), 3u, 1u), fbm(uv, vec2i(9), 3u, 5u));
  let tuft = worley(bent, vec2i(19), 9u);
  let blades = scratches(bent, 61, 1.6, px, 2.5, 12u) * 0.6 + scratches(bent + 0.31, 83, 1.2, px, 2.5, 15u) * 0.5;
  let patches = fbm(uv, vec2i(3), 4u, 18u);
  let high = clamp(0.62 - 0.45 * tuft.f1 + 0.35 * blades + 0.2 * patches, 0.0, 1.0);
  var c = mix(vec3f(0.026, 0.05, 0.009), vec3f(0.105, 0.155, 0.03), high);
  c = mix(c, vec3f(0.17, 0.165, 0.055), smoothstep(0.25, 0.8, blades) * step(0.55, tuft.rand.z));
  let clover = smoothstep(0.16, 0.34, fbm(uv, vec2i(6), 4u, 22u));
  let leaf = worley(uv, vec2i(110), 27u);
  c = mix(c, vec3f(0.045, 0.105, 0.026) * (0.7 + 0.6 * leaf.rand.x), 0.65 * clover);
  return Surf(c, high, 26.0 * high, 0.92, mix(0.45, 1.0, high));
}

// The floor of a spruce wood: needles, cones, twigs, moss.
fn paint_litter(uv: vec2f, px: f32) -> Surf {
  let damp = fbm(uv, vec2i(3), 4u, 31u);
  let needles = 0.6 * scratches(uv, 97, 0.9, px, 2.0, 34u) + 0.6 * scratches(uv + 0.17, 131, 0.8, px, 2.0, 37u);
  var c = mix(vec3f(0.03, 0.017, 0.01), vec3f(0.115, 0.06, 0.03), clamp(needles + 0.4 * damp + 0.2, 0.0, 1.0));
  var high = 0.25 + 0.2 * needles + 0.2 * damp;
  let moss = smoothstep(0.05, 0.25, fbm(uv, vec2i(4), 5u, 41u));
  let cushion = 0.5 + 0.5 * fbm(uv, vec2i(47), 3u, 46u);
  c = mix(c, mix(vec3f(0.022, 0.045, 0.008), vec3f(0.085, 0.13, 0.022), cushion), 0.8 * moss);
  high = mix(high, 0.4 + 0.45 * cushion, moss);
  let twig = smoothstep(0.2, 0.6, scratches(uv, 8, 4.0, px, 2.0, 49u));
  c = mix(c, vec3f(0.1, 0.08, 0.06), twig);
  high = max(high, 0.8 * twig);
  return Surf(c, high, 18.0 * high, 0.95, mix(0.5, 1.0, high));
}

// Ears and stubble from above, grey: fields tint it. Mean about 0.4.
fn paint_crop(uv: vec2f, px: f32) -> Surf {
  let stand = worley(uv, vec2i(31), 61u);
  let ears = scratches(uv, 71, 1.8, px, 2.0, 63u) + 0.7 * scratches(uv + 0.23, 103, 1.3, px, 2.0, 66u);
  let patches = fbm(uv, vec2i(3), 4u, 69u);
  let high = clamp(0.45 - 0.3 * stand.f1 + 0.45 * ears + 0.15 * patches, 0.0, 1.0);
  let warm = mix(vec3f(0.9, 1.05, 0.8), vec3f(1.06, 0.98, 1.0), high);
  return Surf(warm * mix(0.17, 0.66, high), high, 24.0 * high, 0.95, mix(0.4, 1.0, high));
}

// Tilled earth: clods with stones.
fn paint_soil(uv: vec2f, px: f32) -> Surf {
  let bent = uv + 0.01 * vec2f(noise(uv, vec2i(40), 81u), noise(uv, vec2i(40), 82u));
  let big = worley(bent, vec2i(23), 83u);
  let small = worley(bent, vec2i(67), 84u);
  let damp = fbm(uv, vec2i(3), 4u, 85u);
  let high = clamp(0.75 - 0.5 * big.f1 - 0.25 * small.f1 + 0.1 * damp, 0.0, 1.0);
  var c = mix(vec3f(0.045, 0.027, 0.016), vec3f(0.165, 0.108, 0.068), high) * (0.8 + 0.4 * big.rand.x);
  let stone = step(0.93, small.rand.z) * smoothstep(0.42, 0.3, small.f1);
  c = mix(c, vec3f(0.3, 0.28, 0.25), stone);
  return Surf(c * (1.0 + 0.3 * damp), high, 34.0 * high, 0.95, mix(0.4, 1.0, high));
}
