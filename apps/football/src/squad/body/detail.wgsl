// Fine structure of skin, cloth and hair, painted once into tiles. paint.wgsl colours it. Heights are in `Surf.height`.

/** Skin: pores between fine lines. */
fn paint_skin(uv: vec2f, px: f32) -> Surf {
  let bend = 0.006 * vec2f(noise(uv, vec2i(26), 1u), noise(uv, vec2i(26), 2u));
  let fine = worley(uv + bend, vec2i(74), 3u);
  let line = smoothstep(0.0, 0.32, fine.f2 - fine.f1);
  let pore = smoothstep(0.05, 0.3, fine.f1);
  let blotch = fbm(uv, vec2i(5), 4u, 5u);
  let tone = 0.95 + 0.05 * line + 0.05 * blotch;
  return Surf(vec3f(tone, tone * (1.0 - 0.05 * blotch), tone * (1.0 - 0.06 * blotch)), 0.5 + 0.5 * blotch,
    0.045 * line + 0.03 * pore, 0.5 + 0.08 * blotch, 0.9 + 0.1 * line);
}

/** Jersey: columns of tiny loops with a hole between each four, as sports shirts have them. */
fn paint_knit(uv: vec2f, px: f32) -> Surf {
  let p = uv * 40.0;
  let shifted = vec2f(p.x, p.y + 0.5 * floor(p.x));
  let f = fract(shifted) - 0.5;
  let hole = 1.0 - smoothstep(0.1, 0.3, length(f * vec2f(1.0, 0.8)));
  let loops = 0.5 + 0.5 * cos(TAU * p.x * 2.0) * cos(TAU * p.y * 2.0);
  let yarn = noise(uv, vec2i(120, 30), 11u);
  let tone = 0.97 - 0.42 * hole + 0.05 * loops + 0.03 * yarn;
  return Surf(vec3f(tone), 1.0 - hole, 0.1 * loops - 0.22 * hole, 0.86, 1.0 - 0.45 * hole);
}

/** Hair across u: strand by strand, in locks. The height is the length each one reaches. */
fn paint_strand(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv, vec2i(62), 21u);
  let lock = 0.5 + 0.5 * fbm(uv, vec2i(9), 3u, 23u);
  let core = 1.0 - smoothstep(0.15, 0.62, c.f1);
  let long = clamp(core * (0.55 + 0.45 * c.rand.x) * (0.75 + 0.5 * lock), 0.0, 1.0);
  return Surf(vec3f(0.7 + 0.45 * c.rand.y) * (0.8 + 0.4 * lock), long, 0.2 * core, 0.45, 0.6 + 0.4 * core);
}

/** Clouds of three sizes, in r, g, b, and speckles in the height: dirt, sweat, freckles. */
fn paint_grime(uv: vec2f, px: f32) -> Surf {
  let big = 0.5 + 0.8 * fbm(uv, vec2i(3), 5u, 31u);
  let mid = 0.5 + 0.8 * fbm(uv, vec2i(11), 4u, 37u);
  let fine = 0.5 + 0.8 * fbm(uv, vec2i(40), 3u, 41u);
  let speck = worley(uv, vec2i(70), 43u);
  return Surf(clamp(vec3f(big, mid, fine), vec3f(0.0), vec3f(1.0)), 1.0 - smoothstep(0.08, 0.35, speck.f1), 0.0, 0.8, 1.0);
}

/** Thin cloth that has been worn for an hour: long soft folds, few of them sharp. */
fn paint_crumple(uv: vec2f, px: f32) -> Surf {
  let bend = 0.09 * vec2f(noise(uv, vec2i(3), 51u), noise(uv, vec2i(3), 52u));
  let a = noise(uv + bend, vec2i(7, 3), 53u) + 0.3 * noise(uv + bend, vec2i(13, 7), 54u);
  let b = noise(uv - bend, vec2i(4, 8), 57u);
  let ridge = 0.75 * (1.0 - sqrt(a * a + 0.012)) + 0.3 * (1.0 - sqrt(b * b + 0.03));
  return Surf(vec3f(0.95 + 0.06 * ridge), clamp(ridge, 0.0, 1.0), 4.0 * ridge, 0.85, clamp(0.75 + 0.3 * ridge, 0.0, 1.0));
}
