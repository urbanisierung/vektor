// The wardens. Material colours are white, the tints here are the real ones.

/** Bronze: brown skin, green salt where water stands and runs, bare metal where it rubs. Water runs down v. */
fn paint_wardenmetal(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(3), 5u, 700u);
  let mid = fbm(uv, vec2i(11), 4u, 705u);
  let fine = fbm(uv, vec2i(70), 3u, 710u);
  // Runs of rain, thin and long.
  let runs = smoothstep(0.12, 0.55, noise(uv + vec2f(0.008 * noise(uv, vec2i(9, 5), 712u), 0.0), vec2i(46, 3), 714u) + 0.35 * mid);
  let salt = clamp(0.85 * smoothstep(-0.12, 0.66, 0.6 * big + 0.6 * mid + 0.5 * fine) + 0.45 * runs, 0.0, 1.0);
  let dents = worley(uv + 0.02 * vec2f(mid, big), vec2i(13), 720u);
  let dent = 1.0 - smoothstep(0.0, 0.55, dents.f1);
  let pit = smoothstep(0.32, 0.62, noise(uv, vec2i(120), 724u) + 0.4 * mid) * (0.4 + salt);
  let mark = max(scratches(uv, 9, 0.7, px, 1.0, 730u), 0.7 * scratches(uv, 21, 0.45, px, 1.0, 733u));
  let rubbed = clamp(smoothstep(0.2, 0.55, -0.7 * big + 0.5 * mid) * (0.7 + 0.5 * fine), 0.0, 1.0);
  let bare = clamp(0.75 * rubbed + mark, 0.0, 1.0) * (1.0 - 0.75 * salt);
  let skin = vec3f(0.17, 0.095, 0.052) * (0.85 + 0.5 * mid + 0.3 * fine);
  let metal = vec3f(0.62, 0.37, 0.17) * (0.9 + 0.25 * fine);
  let green = mix(vec3f(0.1, 0.165, 0.125), vec3f(0.23, 0.35, 0.28), clamp(0.5 + 1.2 * fine + 0.4 * mid, 0.0, 1.0));
  var tint = mix(skin, metal, bare);
  tint = mix(tint, green, pow(salt, 1.35) * (0.6 + 0.4 * smoothstep(-0.2, 0.3, fine)));
  tint *= 1.0 - 0.55 * pit;
  let rough = mix(mix(0.52, 0.3, bare), 0.88, salt) + 0.1 * fine;
  return Surf(tint, 0.5, 0.35 * salt + 0.4 * fine * salt - 1.1 * dent - 0.5 * pit - 0.2 * mark + 0.5 * mid, rough, 1.0 - 0.25 * pit);
}

/** Ash wood that has gone grey: split along the grain, darker where it stays wet, a little lichen. */
fn wd_ash(uv: vec2f, px: f32) -> Surf {
  let q = vec2f(uv.x + 0.006 * noise(uv, vec2i(4, 3), 740u) + 0.003 * noise(uv, vec2i(9, 7), 741u), uv.y);
  let ring = noise(q, vec2i(58, 1), 742u);
  let fibre = noise(q, vec2i(210, 5), 743u) * 0.6 + noise(q, vec2i(250, 14), 744u) * 0.4;
  let big = fbm(uv, vec2i(5, 2), 4u, 745u);
  let lines = abs(noise(q, vec2i(34, 2), 746u));
  let split = (1.0 - smoothstep(0.0, 0.045, lines)) * smoothstep(0.05, 0.4, noise(uv, vec2i(9, 4), 747u));
  let c = worley(uv, vec2i(17), 748u);
  let lichen = (1.0 - smoothstep(0.1, 0.34, c.f1 + 0.25 * fibre)) * step(0.8, c.rand.z);
  let grey = mix(vec3f(0.115, 0.088, 0.062), vec3f(0.245, 0.205, 0.155), clamp(0.5 + 0.6 * ring + 0.5 * big, 0.0, 1.0));
  let warm = mix(grey, vec3f(0.2, 0.115, 0.055), 0.7 * smoothstep(0.0, 0.45, -big));
  var tint = warm * (0.88 + 0.28 * fibre) * (1.0 - 0.8 * split);
  tint = mix(tint, vec3f(0.26, 0.28, 0.16), 0.65 * lichen);
  return Surf(tint, 0.5, 0.5 * ring + 0.45 * fibre - 2.4 * split + 0.6 * lichen, 0.84 + 0.1 * split, 1.0 - 0.5 * split);
}

/** Forged iron under a skin of rust. */
fn wd_iron(uv: vec2f, px: f32) -> Surf {
  let mid = fbm(uv, vec2i(18), 4u, 760u);
  let fine = fbm(uv, vec2i(90), 3u, 765u);
  let rust = clamp(0.55 + 1.3 * mid + 0.7 * fine, 0.0, 1.0);
  let tint = mix(vec3f(0.062, 0.056, 0.054), mix(vec3f(0.15, 0.062, 0.028), vec3f(0.27, 0.125, 0.05), clamp(0.5 + fine, 0.0, 1.0)), rust);
  return Surf(tint, 0.5, 0.7 * fine + 0.5 * rust, mix(0.5, 0.92, rust), 1.0 - 0.2 * rust);
}

/** Harness leather, dry and cracked, with a seam along both edges. `x` 0..1 across the strap. */
fn wd_leather(uv: vec2f, x: f32, px: f32) -> Surf {
  let mid = fbm(uv, vec2i(12), 4u, 770u);
  let c = worley(uv, vec2i(60, 46), 772u);
  let crack = (1.0 - smoothstep(0.0, 0.13, c.f2 - c.f1)) * smoothstep(-0.2, 0.3, mid);
  let near = abs(abs(x - 0.5) - 0.4);
  let stitch = (1.0 - smoothstep(0.012, 0.022, near)) * step(0.35, fract(uv.y * 110.0));
  var tint = mix(vec3f(0.085, 0.043, 0.022), vec3f(0.19, 0.11, 0.06), clamp(0.45 + mid, 0.0, 1.0)) * (1.0 - 0.6 * crack);
  tint = mix(tint, vec3f(0.36, 0.3, 0.2), stitch);
  return Surf(tint, 0.5, -0.9 * crack + 0.5 * stitch + 0.3 * mid, 0.66 + 0.25 * crack, 1.0 - 0.4 * crack);
}

/** Three-strand hemp. */
fn wd_rope(uv: vec2f, x: f32) -> Surf {
  let lay = fract(uv.y * 28.0 + x * 2.0);
  let h = sqrt(max(1.0 - pow(2.0 * lay - 1.0, 2.0), 0.0));
  let hair = noise(vec2f(uv.x + uv.y * 0.5, uv.y), vec2i(180, 90), 780u);
  let tint = mix(vec3f(0.11, 0.08, 0.05), vec3f(0.34, 0.27, 0.17), clamp(0.2 + 0.7 * h + 0.35 * hair, 0.0, 1.0));
  return Surf(tint, 0.5, 2.2 * h + 0.4 * hair, 0.95, 0.5 + 0.5 * h);
}

/** Old straw. */
fn wd_straw(uv: vec2f) -> Surf {
  let s = noise(uv, vec2i(150, 4), 790u);
  let own = noise(uv, vec2i(40, 9), 791u);
  let tint = mix(vec3f(0.24, 0.18, 0.09), vec3f(0.56, 0.45, 0.24), clamp(0.5 + 0.5 * s + 0.5 * own, 0.0, 1.0));
  return Surf(tint, 0.5, 0.3 * s, 0.8, 1.0);
}

fn paint_wardendull(uv: vec2f, px: f32) -> Surf {
  if uv.x < 0.5 { return wd_ash(uv, px); }
  let x = fract(uv.x * 8.0);
  if uv.x < 0.625 { return wd_iron(uv, px); }
  if uv.x < 0.75 { return wd_leather(uv, x, px); }
  if uv.x < 0.875 { return wd_rope(uv, x); }
  return wd_straw(uv);
}
