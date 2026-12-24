// What people look like: skin, eyes, hair, kits. After figures.wgsl of the engine; regions as in regions.ts, rows as in look.ts,
// tiles (SKIN, KNIT, STRAND, GRIME, CRUMPLE: layer, metres per repeat) as in detail.wgsl.
struct Spot {
  geo: vec3f,
  view: vec3f, // to the eye
  q: vec2f, // s and v of regions.ts
  dx: vec2f, // of q per pixel
  dy: vec2f,
  px: f32, // the larger of them
  t: vec3f, // directions of growing s and v in the world
  b: vec3f,
}

fn tile(spot: Spot, what: vec2f, at: vec2f, stretch: vec2f) -> Texel {
  material.layer = what.x;
  let k = stretch / what.y;
  return texel(at * k, spot.dx * k, spot.dy * k);
}
/** How much of a tile's structure is left at this distance: it is flat before it would shimmer. */
fn crisp(spot: Spot, metres: f32) -> f32 {
  return 1.0 - smoothstep(0.25, 0.9, spot.px / metres);
}
fn tilted(spot: Spot, d: vec2f) -> vec3f {
  return normalize(spot.geo + spot.t * d.x + spot.b * d.y);
}
fn bell(p: vec2f, at: vec2f, size: vec2f) -> f32 {
  let d = (p - at) / size;
  return exp(-dot(d, d));
}
/** 1 where x is below 0, soft over a pixel. */
fn under(x: f32, px: f32) -> f32 {
  return 1.0 - smoothstep(-0.6 * px, 0.6 * px, x);
}
fn within(p: vec2f, half: vec2f, px: f32) -> f32 {
  return under(abs(p.x) - half.x, px) * under(abs(p.y) - half.y, px);
}
/** Part of `prints`, `from` and `size` in its texels at full size, shown for p in 0..1. */
fn print_of(from_: vec2f, size: vec2f, p: vec2f, dx: vec2f, dy: vec2f) -> vec4f {
  let whole = vec2f(2048.0, 1024.0);
  let inside = all(p > vec2f(0.0)) && all(p < vec2f(1.0));
  let c = textureSampleGrad(prints, material_sampler, (from_ + p * size) / whole, dx * size / whole, dy * size / whole);
  return select(vec4f(0.0), c, inside);
}
/** A number up to 99, `high` metres tall around the origin of p (x to the right as one reads, y up). */
fn number_at(p: vec2f, high: f32, spot: Spot, turn: f32) -> f32 {
  let n = u32(row(3u).w + 0.5);
  if n == 0u {
    return 0.0;
  }
  let team = row(5u).w;
  let wide = high * 0.6;
  let two = n > 9u;
  let x = p.x / wide + select(0.5, 1.0, two);
  let place = floor(x);
  if place < 0.0 || place > select(0.0, 1.0, two) {
    return 0.0;
  }
  let digit = select(n % 10u, n / 10u, two && place < 0.5);
  let cell = vec2f(128.0, 192.0);
  let k = vec2f(turn / wide, -1.0 / high) * vec2f(0.9, 1.0);
  // The glyph sits in the middle nine tenths of its cell.
  let at = vec2f((fract(x) - 0.5) * 0.9 + 0.5, 0.5 - p.y / high);
  return print_of(vec2f(f32(digit) * 128.0, team * 192.0), cell, at, spot.dx * k, spot.dy * k).a;
}

fn painted_skin(spot: Spot, tint: vec3f, around: vec2f, hot: f32) -> Painted {
  let tone = row(0u).rgb;
  let sweat = row(0u).w;
  let near = crisp(spot, 0.0016);
  let d = tile(spot, SKIN, around, vec2f(1.0));
  let cloud = tile(spot, GRIME, around, vec2f(1.0)).albedo;
  var base = tone * mix(vec3f(0.97), d.albedo.rgb, 0.4 + 0.6 * near) * tint;
  // Blood under the skin after an hour of running; it shows less in dark skin.
  let pale = saturate(dot(tone, vec3f(0.6)) * 1.6);
  base *= mix(vec3f(1.0), vec3f(1.04, 0.86, 0.84), hot * sweat * pale * (0.4 + 0.6 * cloud.g));
  // Dark skin has a stronger shine than its colour suggests.
  let rough = mix(0.56, 0.44, 1.0 - pale) * mix(1.0, d.data.b * 2.0, 0.5) - 0.12 * sweat;
  let drops = smoothstep(0.55, 0.9, cloud.a) * near;
  let wet = max(sweat, g.wetness * g.rain);
  let coat = wet * (0.35 + 0.4 * smoothstep(0.35, 0.65, cloud.r) + 0.25 * drops);
  return Painted(base, clamp(rough, 0.2, 0.9), tilted(spot, slope(d.data) * near), mix(1.0, d.data.a, near), 1.0,
    0.35, coat * 0.8, false);
}

/** Millimetres on a plane in front of the eyes, x away from the nose, y up from between them; z: how much of it looks ahead. */
fn face_plane(uv: vec2f) -> vec4f {
  let side = 2.0 * uv.x - 1.0;
  let az = sign(side) * (1.0 - sqrt(max(1.0 - abs(side), 0.0))) * PI;
  let el = (0.5 - uv.y) * PI;
  let d = vec3f(sin(az) * cos(el), sin(el), cos(az) * cos(el));
  let q = 92.0 * d.xy / max(d.z, 0.1);
  return vec4f(abs(q.x), q.y, smoothstep(0.1, 0.35, d.z), d.z);
}

fn painted_face(spot_: Spot) -> Painted {
  var spot = spot_;
  let plane = face_plane(spot.q);
  let p = plane.xy;
  let ahead = plane.z;
  let look = row(10u);
  let man = look.w;
  let age = look.y;
  let hair = row(1u);
  let seed = row(9u).w;
  // Metres on the skin, for the tiles: the unrolled head is about 0.52 m around the eyes and 0.3 m high.
  let scale = vec2f(0.46, 0.3);
  let at = spot.q * scale;
  spot.dx *= scale;
  spot.dy *= scale;
  spot.px = max(length(spot.dx), length(spot.dy));
  let mm = 1000.0 * spot.px;
  let cloud = tile(spot, GRIME, at + seed * 7.0, vec2f(2.0)).albedo;
  let hairs = tile(spot, STRAND, at, vec2f(1.0)).albedo;
  var tint = vec3f(0.97 + 0.06 * (cloud.r - 0.5));

  // Blood in cheeks, nose, chin; thin dark skin around the eyes.
  let cheek = bell(p, vec2f(43.0, -24.0), vec2f(18.0, 14.0));
  let nose = bell(p, vec2f(0.0, -33.0), vec2f(12.0, 9.0));
  let chin = bell(p, vec2f(0.0, -87.0), vec2f(18.0, 10.0));
  let hot = row(0u).w;
  let red = saturate((0.45 * cheek + 0.4 * nose + 0.2 * chin) * (0.7 + 0.6 * cloud.g) * (1.0 + 1.2 * hot)) * ahead;
  tint *= mix(vec3f(1.0), vec3f(1.0, 0.76, 0.71), red);
  let hollow = bell(p, vec2f(37.0, -3.0), vec2f(22.0, 12.0)) * ahead;
  tint *= mix(vec3f(1.0), vec3f(0.8, 0.72, 0.74), hollow * (0.5 + 0.4 * age));
  // Freckles for the fair ones.
  let fair = smoothstep(0.45, 0.62, row(0u).r) * step(0.6, fract(seed * 17.0));
  let freckle = smoothstep(0.6, 0.85, cloud.a) * saturate(cheek + nose + 0.15) * ahead * fair;
  tint *= mix(vec3f(1.0), vec3f(0.78, 0.62, 0.5), freckle * 0.6);

  // Lips.
  let cy = p.y + 65.3;
  let x = saturate(p.x / 24.0);
  let top = (6.0 - 1.6 * exp(-pow(p.x / 3.2, 2.0))) * pow(1.0 - x * x, 0.75);
  let low = -8.0 * pow(1.0 - x * x, 0.65);
  let soft = max(1.3, mm);
  let lip = smoothstep(low - soft, low + soft, cy) * (1.0 - smoothstep(top - soft, top + soft, cy))
    * (1.0 - smoothstep(0.93, 1.0, x)) * ahead;
  tint = mix(tint, tint * vec3f(0.86, 0.6, 0.58), lip * 0.7);
  let gap = (1.0 - smoothstep(0.4, max(1.6, mm), abs(cy + 0.5 - 1.2 * x * x))) * (1.0 - smoothstep(0.9, 1.08, p.x / 24.0)) * ahead;
  tint *= mix(vec3f(1.0), vec3f(0.36, 0.2, 0.2), gap);

  // Lashes: the dark edge of the slit.
  let ex = (p.x - 39.0) / 17.6;
  let arc = sqrt(max(1.0 - ex * ex, 0.0));
  let upper = p.y - 6.2 * pow(arc, 1.25) - 1.1 * ex;
  let lower = p.y + 5.0 * pow(arc, 1.25) - 1.1 * ex;
  let close = 1.0 - smoothstep(1.0, 1.12, abs(ex));
  let lash = max((1.0 - smoothstep(0.4, max(1.6 + 0.6 * max(ex, 0.0), mm), abs(upper))) * close,
    0.3 * (1.0 - smoothstep(0.3, 1.2, abs(lower))) * close) * ahead;

  // Brows: hairs that lean outwards.
  let t = saturate((p.x - 15.0) / 41.0);
  let lift = 3.0 * (fract(seed * 31.0) - 0.5);
  let line_ = 19.5 + 6.0 * sin(t * 2.3) - 4.5 * t * t - 2.5 * man + lift * t;
  let thick = (3.2 + 2.4 * look.x) * (1.0 - 0.72 * t) * smoothstep(-0.02, 0.1, (p.x - 14.0) / 41.0);
  let inside = 1.0 - smoothstep(0.5, 1.2, abs(p.y - line_) / max(thick, 0.2));
  let lean = 0.5 + 0.5 * sin((p.x * 0.75 - (p.y - line_) * 0.85 * (1.0 - t)) * 4.4 + 7.0 * cloud.b);
  let brow = inside * step(p.x, 58.0) * mix(0.72, 0.4 + 0.6 * lean, 1.0 - smoothstep(0.3, 0.8, mm)) * ahead * (0.65 + 0.35 * look.x);

  // The shadow of a beard, and where the hair of the head grows out of the skin.
  let kind = hair.w;
  let jaw = smoothstep(-44.0, -58.0, p.y - 0.3 * p.x) * (1.0 - lip) * smoothstep(-0.4, 0.05, plane.w);
  let above = bell(p, vec2f(0.0, -52.0), vec2f(26.0, 5.5)) * (1.0 - lip);
  let shave = array<f32, 6>(0.16, 0.55, 0.7, 0.8, 0.2, 0.25)[u32(kind)];
  let dots = mix(0.6, hairs.a * 1.5, 1.0 - smoothstep(0.35, 1.2, mm));
  let beard = saturate(max(jaw, above)) * shave * dots;

  let hairy = max(max(brow, lash), beard * 0.8);
  var skin = painted_skin(spot, tint, at, 1.0);
  let coat = min(hair.rgb, vec3f(0.12)) * 0.8 + 0.004;
  skin.base = mix(skin.base, coat, hairy);
  skin.roughness = mix(skin.roughness - 0.1 * lip, 0.6, hairy);
  skin.flesh = 1.0 - 0.8 * hairy;
  skin.occlusion *= 1.0 - 0.5 * gap;
  // Lines that come with the years.
  let fold = 1.0 - smoothstep(0.0, 0.3, abs(fract((p.y + 5.0 * cloud.g - 0.02 * p.x * p.x) / 9.0) - 0.5));
  let lines = fold * smoothstep(33.0, 40.0, p.y) * smoothstep(70.0, 58.0, p.y) * smoothstep(46.0, 20.0, p.x) * ahead;
  skin.base *= 1.0 - 0.22 * lines * age * age;
  return skin;
}

fn painted_eye(spot: Spot) -> Painted {
  // `mouldEyes` puts the ball into the first quarter of a picture.
  let p = (spot.q * 2.0 - 0.5) * 3.6;
  let r = length(p);
  let blur = max(0.02, 7.2 * spot.px);
  let fibre = 0.5 + 0.5 * sin(atan2(p.y, p.x) * 37.0 + 3.0 * sin(atan2(p.y, p.x) * 11.0));
  var iris = row(9u).rgb * (0.75 + 0.5 * fibre) * (1.0 - 0.7 * smoothstep(0.38, 0.5, r));
  iris *= 1.0 + 0.8 * exp(-pow((r - 0.24) / 0.09, 2.0));
  let white = mix(vec3f(0.62, 0.57, 0.54), vec3f(0.5, 0.3, 0.26), smoothstep(0.75, 1.6, r) * 0.6);
  var c = mix(iris, white, smoothstep(0.48 - blur, 0.5 + blur, r));
  c = mix(vec3f(0.004), c, smoothstep(0.19 - blur, 0.19 + blur, r));
  // The upper lid throws its shade on the ball.
  let shade = 1.0 - 0.55 * smoothstep(0.1, 0.75, -p.y);
  return Painted(c * shade, 0.12, spot.geo, 0.75, 0.25, 0.0, 0.6, false);
}

/** Shells over each other, each with the strands that reach it. */
fn painted_hair(spot_: Spot) -> Painted {
  var spot = spot_;
  let shell = floor(spot.q.y / 8.0);
  let at = vec2f(spot.q.x, spot.q.y - 8.0 * shell - 4.0);
  let h = fract(shell / 64.0 * 1.0) * 64.0; // which shell, 0 on the skin; the last of them is in row 10, z
  let shells = 8.0;
  let up = saturate(h / shells);
  let s = tile(spot, STRAND, at, vec2f(1.0));
  let far = smoothstep(0.0004, 0.0016, spot.px);
  let long = mix(s.albedo.a, 0.6, far);
  let hair = row(1u).rgb;
  let along = 0.55 + 0.6 * up;
  let base = hair * s.albedo.rgb * along * 1.25;
  return Painted(base, 0.42, tilted(spot, slope(s.data) * (1.0 - far)), mix(0.35, 1.0, up), 0.0, 0.8, 0.0,
    h > 0.5 && long < up * 0.8);
}
fn painted_lock(spot: Spot) -> Painted {
  let s = tile(spot, STRAND, spot.q, vec2f(1.0, 0.06));
  return Painted(row(1u).rgb * s.albedo.rgb * 1.2, 0.42, tilted(spot, slope(s.data) * 0.7), 0.8, 0.0, 0.8, 0.0, false);
}

/** Any cloth of a kit: `color` with weave, small folds, sweat and grass on it. */
fn painted_cloth(spot: Spot, color: vec3f, at: vec2f, heavy: f32) -> Painted {
  let near = crisp(spot, 0.0016);
  let knit = tile(spot, KNIT, at, vec2f(1.0));
  let fold = tile(spot, CRUMPLE, at, vec2f(1.0));
  let cloud = tile(spot, GRIME, at, vec2f(1.0)).albedo;
  let soaked = max(row(0u).w * 0.55 * smoothstep(0.35, 0.75, cloud.r + 0.25 * cloud.g), g.wetness * g.rain);
  var base = color * mix(0.9, knit.albedo.r, near) * mix(1.0, fold.albedo.r, 0.8);
  base *= 1.0 - 0.38 * soaked;
  let dirt = row(7u).w * smoothstep(0.52, 0.8, cloud.r * 0.6 + cloud.g * 0.55);
  base = mix(base, mix(vec3f(0.06, 0.075, 0.02), vec3f(0.09, 0.055, 0.03), cloud.b), dirt * 0.75);
  let bent = slope(knit.data) * 0.7 * near + slope(fold.data) * (1.0 - heavy) * crisp(spot, 0.03);
  return Painted(base, 0.82 - 0.3 * soaked, tilted(spot, bent), fold.data.a * mix(1.0, knit.data.a, near), 0.0,
    1.1 * (1.0 - soaked), 0.12 * soaked, false);
}

/** Colour of a shirt at x (metres to the right of who looks at it, 0 in the middle) and y above the ground. */
fn pattern_at(x: f32, y: f32, px: f32) -> vec3f {
  let first = row(2u).rgb;
  let second = row(3u).rgb;
  var s = 0.0;
  switch u32(row(2u).w + 0.5) {
    case 1u: { s = under(abs(abs(fract(x / 0.13 + 0.25) - 0.5)) * 0.13 - 0.0325, px); }
    case 2u: { s = under(abs(fract(y / 0.15) - 0.5) * 0.15 - 0.0375, px); }
    case 3u: { s = under(-x, px); }
    case 4u: { s = under(abs((y - 1.24) - 0.95 * x) * 0.72 - 0.062, px); }
    case 6u: { s = under(abs(fract(x / 0.045) - 0.5) * 0.045 - 0.0022, px); }
    default: {}
  }
  return mix(first, second, s);
}

fn painted_shirt(spot: Spot, back: bool) -> Painted {
  // Reading direction: seen from the front the wearer's right is on our left.
  let turn = select(-1.0, 1.0, back);
  let x = spot.q.x * turn;
  let y = spot.q.y;
  let px = spot.px;
  var color = pattern_at(select(-spot.q.x, spot.q.x, false), y, px);
  if back {
    // The pattern runs on around the body, but numbers need a calm ground.
    color = pattern_at(spot.q.x, y, px);
    let calm = u32(row(2u).w + 0.5);
    if calm == 1u || calm == 2u || calm == 6u {
      color = mix(color, row(2u).rgb, within(vec2f(x, y - 1.27), vec2f(0.15, 0.2), px));
    }
  }
  let print = row(6u).rgb;
  let team = row(5u).w;
  let plain = row(6u).w > 0.5;
  var ink = 0.0;
  var made = painted_cloth(spot, color, spot.q, 0.0);
  if back {
    ink = number_at(vec2f(x, y - 1.225), 0.25, spot, turn);
    let name = row(4u).w;
    if name > -0.5 {
      let size = vec2f(0.34, 0.0345) * 1.35;
      let at = vec2f(x, 1.405 - y) / size + 0.5;
      let k = vec2f(turn, -1.0) / size;
      let cell = vec2f(floor(name % 4.0) * 512.0, 384.0 + floor(name / 4.0) * 52.0);
      ink = max(ink, print_of(cell, vec2f(512.0, 52.0), at, spot.dx * k, spot.dy * k).a);
    }
  } else if !plain {
    ink = number_at(vec2f(x + 0.085, y - 1.33), 0.075, spot, turn);
    let word = vec2f(0.27, 0.09);
    let k = vec2f(turn, -1.0) / word;
    ink = max(ink, print_of(vec2f(1472.0, team * 192.0), vec2f(576.0, 192.0), vec2f(x, 1.225 - y) / word + 0.5, spot.dx * k, spot.dy * k).a);
    let crest = vec2f(0.075);
    let c = vec2f(turn, -1.0) / crest;
    let badge = print_of(vec2f(1280.0, team * 192.0), vec2f(192.0), vec2f(x - 0.085, 1.33 - y) / crest + 0.5, spot.dx * c, spot.dy * c);
    made.base = mix(made.base, badge.rgb / max(badge.a, 0.01), badge.a);
    made.roughness = mix(made.roughness, 0.6, badge.a);
    made.fuzz *= 1.0 - badge.a;
  }
  // Prints are smooth foil on the cloth.
  made.base = mix(made.base, print * 0.95, ink);
  made.roughness = mix(made.roughness, 0.42, ink);
  made.fuzz *= 1.0 - ink;
  return made;
}

fn painted_boot(spot: Spot, sole: bool) -> Painted {
  let first = row(7u).rgb;
  let second = row(8u).rgb;
  let at = vec2f(spot.q.x, spot.q.y * 0.27);
  let cloud = tile(spot, GRIME, at, vec2f(1.0)).albedo;
  let knit = tile(spot, KNIT, at, vec2f(2.0));
  let near = crisp(spot, 0.0008);
  var c = first;
  if sole {
    c = second * 0.8;
  } else {
    // A swoosh-free design: three slanted bars towards the heel, and a dark tongue.
    let bars = spot.q.y * 0.27 + abs(spot.q.x) * 0.5;
    c = mix(c, second, under(abs(fract(bars / 0.022) - 0.5) * 0.022 - 0.004, spot.px) * smoothstep(0.075, 0.09, bars) * smoothstep(0.15, 0.14, bars) * step(0.02, abs(spot.q.x)));
  }
  let mud = row(7u).w * smoothstep(0.4, 0.75, cloud.r * 0.5 + cloud.g * 0.6);
  c = mix(c, vec3f(0.05, 0.045, 0.02), mud * 0.85);
  return Painted(c * mix(1.0, knit.albedo.r, 0.35 * near), 0.38 + 0.4 * mud, tilted(spot, slope(knit.data) * 0.3 * near), 1.0,
    0.0, 0.0, 0.35 * (1.0 - mud), false);
}

fn paint_figure(in: Varying) -> Painted {
  let dx = dpdx(in.uv);
  let dy = dpdy(in.uv);
  let wx = dpdx(in.world);
  let wy = dpdy(in.world);
  let geo = normalize(in.normal);
  // As in surface.wgsl.
  let across = cross(wy, geo);
  let along = cross(geo, wx);
  let side = sign(dot(wx, across));
  let t = (across * dx.x + along * dy.x) * side;
  let b = (across * dx.y + along * dy.y) * side;
  let scale = inverseSqrt(max(max(dot(t, t), dot(b, b)), 1e-20));
  let region = u32(in.uv.x / 8.0);
  let spot = Spot(geo, normalize(g.camera - in.world), vec2f(in.uv.x - 8.0 * f32(region) - 4.0, in.uv.y), dx, dy,
    max(length(dx), length(dy)), t * scale, b * scale);
  switch region {
    case 0u: { return painted_skin(spot, vec3f(1.0), spot.q, 0.3); }
    case 1u: { return painted_face(spot); }
    case 2u: { return painted_eye(spot); }
    case 3u: { return painted_hair(spot); }
    case 4u: { return painted_shirt(spot, false); }
    case 5u: { return painted_shirt(spot, true); }
    case 6u: {
      let sleeves = u32(row(2u).w + 0.5);
      var c = select(row(2u).rgb, row(3u).rgb, sleeves == 5u);
      if sleeves == 2u {
        c = mix(row(2u).rgb, row(3u).rgb, under(abs(fract(spot.q.y / 0.15) - 0.5) * 0.15 - 0.0375, spot.px));
      }
      return painted_cloth(spot, c, spot.q, 0.1);
    }
    case 7u: {
      let stripe = under(abs(spot.q.x) - 0.011, spot.px);
      return painted_cloth(spot, mix(row(4u).rgb, row(3u).rgb, stripe), spot.q, 0.0);
    }
    case 8u: {
      let rings = under(abs(spot.q.y - 0.4) - 0.022, spot.px) * under(-abs(spot.q.y - 0.4) + 0.008, spot.px);
      return painted_cloth(spot, mix(row(5u).rgb, row(3u).rgb, rings), spot.q, 0.75);
    }
    case 9u: { return painted_boot(spot, false); }
    case 10u: { return painted_boot(spot, true); }
    case 11u: { return painted_cloth(spot, row(11u).rgb, spot.q, 0.6); }
    case 12u: { return painted_cloth(spot, row(3u).rgb, spot.q, 0.8); }
    case 13u: { return painted_cloth(spot, vec3f(0.8, 0.72, 0.06), spot.q, 0.8); }
    default: { return painted_lock(spot); }
  }
}
