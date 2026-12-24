// Surface layers of the cockpits, see surfaces.ts. `occ` stays well below 1: only the windows let the sky in.
fn paint_leather(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv, vec2i(90), 3u);
  let crease = smoothstep(0.0, 0.25, c.f2 - c.f1);
  let worn = 0.5 + 0.5 * fbm(uv, vec2i(4), 5u, 9u);
  return Surf(vec3f(0.7 + 0.3 * worn) * (0.75 + 0.25 * crease), 0.5, 0.25 * crease, 0.45 + 0.2 * worn, 0.6);
}

fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  // A weave of 1.5 mm with slubs and the grime of hands.
  let w = uv * 80.0 * TAU;
  let weave = 0.5 + 0.25 * (sin(w.x) * sin(w.y) + sin(w.x * 0.5 + 1.0) * 0.6);
  let slub = fbm(uv, vec2i(40, 6), 3u, 4u);
  let grime = fbm(uv, vec2i(2), 5u, 21u);
  let tint = (0.86 + 0.14 * weave + 0.08 * slub) * (0.95 + 0.12 * grime);
  return Surf(vec3f(tint), 0.5, 0.35 * weave, 0.95, 0.56);
}

fn paint_carpet(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv, vec2i(110), 5u);
  let tuft = 1.0 - smoothstep(0.0, 0.8, c.f1);
  let worn = smoothstep(0.05, 0.45, fbm(uv, vec2i(3), 5u, 13u));
  let grit = step(0.985, c.rand.z);
  let tint = vec3f(0.55 + 0.25 * tuft + 0.2 * c.rand.x) * mix(vec3f(0.85), vec3f(1.0, 0.95, 0.88), worn)
    + vec3f(0.5, 0.45, 0.35) * grit;
  return Surf(tint, 0.5, mix(1.6, 0.4, worn) * tuft, 0.95, 0.5);
}

/** Old enamel: orange peel, scratches, and chips down to the pale primer. */
fn paint_panel(uv: vec2f, px: f32) -> Surf {
  let peel = fbm(uv, vec2i(120), 3u, 2u);
  let shade = fbm(uv, vec2i(3), 5u, 7u);
  let ragged = fbm(uv, vec2i(80), 4u, 31u);
  let chip = smoothstep(0.42, 0.46, ragged + 0.3 * fbm(uv, vec2i(5), 3u, 8u));
  let fine = scratches(uv, 34, 0.12, px, 0.5, 41u);
  var tint = vec3f(0.62 + 0.16 * shade);
  tint = mix(tint, vec3f(1.0, 0.95, 0.8), max(chip, fine * 0.55));
  return Surf(tint, 0.5, 0.06 * peel - 0.18 * chip, mix(0.42 + 0.1 * shade, 0.6, chip), 0.62);
}

fn finish_dials(uv: vec2f, px: f32, picture: vec4f) -> Surf {
  return Surf(picture.rgb, 0.5, 0.0, 0.55, 0.65);
}

fn finish_gps(uv: vec2f, px: f32, picture: vec4f) -> Surf {
  return Surf(picture.rgb, 0.5, 0.0, 0.3, 0.3);
}

fn finish_chart(uv: vec2f, px: f32, picture: vec4f) -> Surf {
  let paper = 0.95 + 0.1 * fbm(uv, vec2i(6), 5u, 3u);
  return Surf(picture.rgb * paper, 0.5, 0.0, 0.8, 0.65);
}
