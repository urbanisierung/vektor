// See surface.wgsl in the shell for the tools. Colours are linear.

// Twill: each tow of threads runs over two others and under two, every row one further.
fn paint_car_carbon(uv: vec2f, px: f32) -> Surf {
  let p = uv * 32.0;
  let i = vec2i(floor(p));
  let f = fract(p);
  let over = ((i.x + i.y) & 3) < 2;
  let along = select(f.x, f.y, over);
  let across = select(f.y, f.x, over);
  let round_ = 1.0 - pow(abs(across * 2.0 - 1.0), 3.0);
  let fibre = 0.85 + 0.3 * noise(uv, select(vec2i(16, 900), vec2i(900, 16), over), 5u);
  let tone = select(0.012, 0.03, over) * fibre * (0.5 + 0.5 * round_);
  return Surf(vec3f(tone, tone * 1.02, tone * 1.07), 0.5 + 0.3 * round_, 0.08 * round_ + 0.02 * along, 0.34, 1.0);
}

// Worn slick rubber: v across. Torn grain across the way it rolls, small balls of rubber that stick at the shoulders.
fn paint_car_tread(uv: vec2f, px: f32) -> Surf {
  let across = abs(uv.y * 2.0 - 1.0);
  let grain = fbm(uv, vec2i(14, 60), 4u, 11u);
  let torn = smoothstep(0.1, 0.7, fbm(uv, vec2i(90, 22), 3u, 17u) + 0.25 * grain);
  let c = worley(uv, vec2i(60, 34), 23u);
  let ball = step(c.rand.z, 0.1 + 0.45 * smoothstep(0.55, 0.95, across)) * smoothstep(0.42, 0.2, c.f1);
  let tone = 0.017 + 0.013 * torn + 0.008 * grain;
  let tint = mix(vec3f(tone, tone * 0.98, tone * 0.95), vec3f(0.011), ball);
  return Surf(tint, 0.5 + 0.3 * ball, 0.7 * ball + 0.16 * torn, mix(0.62, 0.82, torn), 1.0 - 0.3 * ball);
}

// Knitted, for overalls, gloves and belts.
fn paint_car_cloth(uv: vec2f, px: f32) -> Surf {
  let p = uv * vec2f(40.0, 60.0);
  let f = fract(p) - 0.5;
  let loop_ = 1.0 - smoothstep(0.1, 0.5, abs(f.x - 0.3 * sign(f.y) * f.y));
  let fold = fbm(uv, vec2i(2, 3), 3u, 41u);
  return Surf(vec3f(0.72 + 0.2 * loop_ + 0.1 * fold), 0.5, 0.12 * loop_, 0.86, 0.75 + 0.25 * loop_);
}
