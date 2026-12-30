// What the clock and its keepers are made of. surface.wgsl of the shell is prepended.

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

/** Old brass: turned, touched, darker where nobody polishes. */
fn paint_brass(uv: vec2f, px: f32) -> Surf {
  let turned = noise(uv, vec2i(4, 220), 1u);
  let cloud = fbm(uv + 0.03 * warp2(uv, 4, 2u), vec2i(3), 5u, 3u);
  let spot = smoothstep(0.2, 0.5, fbm(uv, vec2i(9), 4u, 4u));
  let scr = scratches(uv, 6, 1.5, px, 2.0, 5u);
  let tint = mix(vec3f(1.0, 0.98, 0.94), vec3f(0.42, 0.34, 0.26), 0.35 * smoothstep(-0.1, 0.5, cloud) + 0.4 * spot);
  return Surf(tint, 1.0 - 0.5 * spot, 0.5 * turned - scr, 0.27 + 0.2 * spot + 0.1 * cloud + 0.05 * turned, 1.0);
}

/** Wings, shells, horn: fine ribs with a sheen. */
fn paint_shell(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.02 * warp2(uv, 5, 10u);
  let rib = sin(q.y * 6.283 * 22.0) * 0.5 + 0.5;
  let pit = worley(uv, vec2i(46), 11u);
  let cloud = fbm(uv, vec2i(4), 4u, 12u);
  let tint = vec3f(0.78 + 0.2 * cloud) * (0.8 + 0.2 * rib);
  return Surf(tint, 0.5, 3.0 * rib + 1.5 * smoothstep(0.0, 0.5, pit.f1), 0.34 + 0.18 * cloud, 0.75 + 0.25 * rib);
}

/** Felt of the coats. */
fn paint_felt(uv: vec2f, px: f32) -> Surf {
  let hair = noise(uv + 0.01 * warp2(uv, 20, 20u), vec2i(70, 190), 21u) + noise(uv, vec2i(230, 90), 22u);
  let cloud = fbm(uv, vec2i(5), 4u, 23u);
  return Surf(vec3f(0.9 + 0.1 * cloud + 0.09 * hair), 0.5, 1.6 * hair + 1.2 * cloud, 0.92, 0.9);
}

/** Dark wood of the clock's case. */
fn paint_wood(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.01 * warp2(uv, 3, 30u);
  let grain = noise(q, vec2i(3, 90), 31u) + 0.5 * noise(q, vec2i(8, 240), 32u);
  let ring = sin(q.y * 6.283 * 14.0 + 4.0 * noise(q, vec2i(2, 6), 33u)) * 0.5 + 0.5;
  return Surf(vec3f(0.72 + 0.16 * grain + 0.2 * ring), 0.5, 1.4 * grain, 0.5 + 0.1 * grain, 1.0);
}
