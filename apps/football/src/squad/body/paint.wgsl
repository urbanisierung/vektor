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
/** The region of regions.ts being painted. */
var<private> piece: u32;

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
  // Never one even colour: patches of a few centimetres, redder or yellower.
  base *= 1.0 + (cloud.g - 0.5) * vec3f(0.1, 0.26, 0.3) + (cloud.r - 0.5) * vec3f(0.22, 0.2, 0.08);
  // Dark skin has a stronger shine than its colour suggests.
  let rough = mix(0.58, 0.48, 1.0 - pale) * mix(1.0, d.data.b * 2.0, 0.5) + 0.22 * (cloud.b - 0.5) - 0.14 * sweat;
  let drops = smoothstep(0.55, 0.9, cloud.a) * near;
  let wet = max(sweat, g.wetness * g.rain);
  let coat = wet * (0.1 + 0.3 * smoothstep(0.4, 0.7, cloud.r) + 0.3 * drops);
  return Painted(base, clamp(rough, 0.2, 0.9), tilted(spot, slope(d.data) * near), mix(1.0, d.data.a, near), 0.55,
    0.7, coat * 0.8, false);
}

/** The face of `head.ts`, in millimetres: x around the head away from the middle, y up from between the eyes; z: how much it looks ahead. */
fn face_plane(uv: vec2f) -> vec4f {
  let az = (uv.x - 0.5) * 2.0 * PI;
  return vec4f(abs(az) * 90.0, (0.5 - uv.y) * 300.0, smoothstep(0.15, 0.5, cos(az)), cos(az));
}
/** Elevation of the lowest hair at angle `a` from the front; as `LINE` of hair.ts. */
fn hair_line(a: f32) -> f32 {
  var at = array<vec2f, 12>(vec2f(0.0, 0.57), vec2f(0.35, 0.6), vec2f(0.62, 0.68), vec2f(0.85, 0.52), vec2f(1.05, 0.2),
    vec2f(1.27, -0.24), vec2f(1.39, -0.22), vec2f(1.5, 0.14), vec2f(1.8, 0.16), vec2f(2.03, -0.1), vec2f(2.25, -0.42), vec2f(3.15, -0.5));
  var e = at[0].y;
  for (var k = 1; k < 12; k++) {
    if a > at[k - 1].x {
      e = mix(at[k - 1].y, at[k].y, saturate((a - at[k - 1].x) / (at[k].x - at[k - 1].x)));
    }
  }
  return e;
}
/** The same for the one being painted: higher or lower, and with the years further back at the temples. */
fn own_line(a: f32) -> f32 {
  let ahead = 1.0 - smoothstep(0.85, 1.1, a);
  return hair_line(a) + ahead * (0.14 * (fract(row(9u).w * 41.0) - 0.45) + 0.22 * row(10u).y * bell(vec2f(a, 0.0), vec2f(0.62, 0.0), vec2f(0.26)));
}
/** Where a beard of `kind` (as BEARDS of person.ts) grows: x, y as `face_plane`, soft edges. */
fn beard_area(p: vec2f, kind: u32, soft: f32) -> f32 {
  let x = p.x;
  let y = p.y;
  // Under the cheek from the ear to the corner of the mouth, and between nose and lip.
  let cheek = -56.0 - 9.0 * exp(-pow((x - 40.0) / 24.0, 2.0)) + 55.0 * smoothstep(68.0, 126.0, x);
  let line_ = mix(-55.0, cheek, smoothstep(16.0, 32.0, x));
  let whole = smoothstep(soft, -soft, y - line_) * smoothstep(128.0 + soft, 128.0 - soft, x);
  let lip_top = -60.0 - 0.004 * x * x * 2.0;
  let tache = smoothstep(lip_top - soft, lip_top + soft, y) * smoothstep(-52.0 + soft, -52.0 - soft, y + 0.004 * x * x)
    * smoothstep(33.0 + soft, 33.0 - soft, x) * mix(0.75, 1.0, smoothstep(0.6, 3.0, x));
  let tuft = smoothstep(-80.0 + soft, -80.0 - soft, y) * smoothstep(27.0 + soft, 27.0 - soft, x - 0.12 * (y + 80.0));
  if kind == 4u {
    return tache;
  }
  if kind == 5u {
    // The goatee's two ways down from the moustache.
    let way = smoothstep(20.0 - soft, 24.0, x) * smoothstep(34.0 + soft, 30.0, x) * smoothstep(-58.0, -64.0, y) * smoothstep(-92.0, -86.0, y);
    return max(max(tache, tuft), way);
  }
  let mouth = bell(vec2f(x, y), vec2f(0.0, -69.0), vec2f(30.0, 9.0));
  return max(whole, tache) * (1.0 - smoothstep(0.3, 0.65, mouth) * (1.0 - tache));
}

/** Arms, legs, neck: sun and wind on the outside, hair on some, knees that have met the ground. */
fn painted_limb(spot: Spot) -> Painted {
  let cloud = tile(spot, GRIME, spot.q, vec2f(0.7)).albedo;
  let hairs = tile(spot, STRAND, spot.q + 0.004 * (cloud.gb - 0.5), vec2f(0.55, 0.09)).albedo;
  var tint = vec3f(1.0) + (cloud.g - 0.5) * vec3f(0.1, 0.2, 0.22) + (cloud.r - 0.5) * vec3f(0.14, 0.12, 0.1);
  let leg = step(spot.q.y, 1.5); // arms are painted two metres higher
  let knee = leg * hump(spot.q.y - 0.52, 0.035) * hump(spot.q.x - 0.09, 0.06);
  tint *= mix(vec3f(1.0), vec3f(0.92, 0.72, 0.68), knee * 0.7);
  var made = painted_skin(spot, tint, spot.q, 0.6);
  let grown = step(0.35, fract(row(9u).w * 53.0)) * (0.4 + 0.6 * leg) * crisp(spot, 0.004);
  // Elbows, knuckles and finger tips are red.
  let down = spot.q.y - 2.0;
  let worn = (1.0 - leg) * (0.5 * hump(down - 0.305, 0.03) + 0.8 * hump(down - 0.66, 0.018) + 0.55 * smoothstep(0.7, 0.74, down));
  made.base *= mix(vec3f(1.0), vec3f(1.0, 0.72, 0.66), worn);
  made.base = mix(made.base, row(1u).rgb * 0.6 + 0.01, 0.38 * grown * smoothstep(0.5, 0.85, hairs.a));
  return made;
}
fn painted_face(spot_: Spot) -> Painted {
  var spot = spot_;
  let plane = face_plane(spot.q);
  let p = plane.xy;
  let ahead = plane.z;
  let look = row(10u);
  let man = look.w;
  let age = look.y;
  let style = u32(look.z + 0.5);
  let hair = row(1u);
  let seed = row(9u).w;
  // Metres on the skin, for the tiles: the unrolled head is about 0.56 m around and 0.3 m high.
  let scale = vec2f(0.565, 0.3);
  let at = spot.q * scale;
  spot.dx *= scale;
  spot.dy *= scale;
  spot.px = max(length(spot.dx), length(spot.dy));
  let mm = 1000.0 * spot.px;
  let cloud = tile(spot, GRIME, at + seed * 7.0, vec2f(2.0)).albedo;
  let fine = tile(spot, GRIME, at + seed * 3.0, vec2f(0.25)).albedo;
  let hairs = tile(spot, STRAND, at, vec2f(1.0)).albedo;
  let pores = tile(spot, SKIN, at, vec2f(1.0));
  var tint = vec3f(0.98) + (cloud.g - 0.5) * vec3f(0.16, 0.3, 0.3) + (cloud.r - 0.5) * vec3f(0.2, 0.16, 0.08) + 0.3 * (fine.b - 0.5) * vec3f(0.5, 1.0, 1.0);

  // Blood in cheeks, nose, ears, chin; thin darker skin around the eyes; a warmer forehead edge.
  let cheek = bell(p, vec2f(50.0, -33.0), vec2f(27.0, 20.0));
  let nose = bell(p, vec2f(0.0, -41.0), vec2f(14.0, 10.0));
  let chin = bell(p, vec2f(0.0, -101.0), vec2f(20.0, 11.0));
  let ears = smoothstep(125.0, 135.0, p.x);
  let hot = row(0u).w;
  let red = saturate((0.55 * cheek * smoothstep(0.2, 0.75, cloud.r * 0.5 + fine.g * 0.5) * 1.6 + 0.8 * nose + 0.4 * chin) * (0.6 + 0.8 * cloud.g) * (1.0 + 1.2 * hot) * ahead + 0.7 * ears);
  tint *= mix(vec3f(1.0), vec3f(1.02, 0.76, 0.7), red);
  // The forehead is yellower, the jaw greyer.
  tint *= mix(vec3f(1.0), vec3f(1.0, 0.98, 0.86), smoothstep(22.0, 50.0, p.y) * ahead);
  tint *= mix(vec3f(1.0), vec3f(0.88, 0.9, 0.92), smoothstep(-62.0, -92.0, p.y) * smoothstep(-0.2, 0.2, plane.w) * man * 0.7);
  let hollow = bell(p, vec2f(34.0, -3.0), vec2f(20.0, 12.0)) * ahead;
  tint *= mix(vec3f(1.0), vec3f(0.82, 0.73, 0.74), hollow * (0.45 + 0.4 * age));
  // Freckles for the fair ones, a mole or two for some.
  let fair = smoothstep(0.45, 0.62, row(0u).r) * step(0.6, fract(seed * 17.0));
  let freckle = smoothstep(0.55, 0.85, fine.a) * saturate(cheek + nose + 0.1) * ahead * fair;
  tint *= mix(vec3f(1.0), vec3f(0.76, 0.6, 0.48), freckle * 0.7);
  let mole = under(length(p - vec2f(24.0 + 30.0 * fract(seed * 7.0), -20.0 - 60.0 * fract(seed * 13.0))) - 1.1, mm)
    * step(0.7, fract(seed * 29.0)) * ahead * f32((spot_.q.x > 0.5) == (fract(seed * 5.0) > 0.5));
  tint *= mix(vec3f(1.0), vec3f(0.5, 0.36, 0.3), mole);

  // Lips: warm, the upper one darker, with fine upright creases.
  let cy = p.y + 71.3;
  let x = saturate(p.x / 25.5);
  let top = (10.0 - 1.8 * exp(-pow(p.x / 4.0, 2.0))) * pow(1.0 - x * x, 0.8);
  let low = -12.5 * pow(1.0 - x * x, 0.6);
  let soft = max(1.2, mm);
  let lip = smoothstep(low - soft, low + soft, cy) * (1.0 - smoothstep(top - soft, top + soft, cy))
    * (1.0 - smoothstep(0.9, 1.0, x)) * ahead;
  let pale = saturate(dot(row(0u).rgb, vec3f(0.6)) * 1.6);
  let warm = mix(vec3f(0.88, 0.7, 0.72), vec3f(0.86, 0.66, 0.68), pale) * select(1.0, 0.88, cy > 0.0);
  let crease = 0.93 + 0.12 * hairs.a * smoothstep(0.1, 0.9, fine.r);
  tint = mix(tint, tint * warm * crease, lip);
  let gap = (1.0 - smoothstep(0.3, max(1.7, mm), abs(cy - 0.6 * x * x + 0.3))) * (1.0 - smoothstep(0.92, 1.1, x + max(p.x - 25.5, 0.0) / 25.5)) * ahead * step(p.x, 28.5);
  tint *= mix(vec3f(1.0), vec3f(0.42, 0.24, 0.23), gap);
  // Nostrils, and the shade under the nose.
  let hole = bell(p, vec2f(7.5, -46.5), vec2f(3.6, 2.4)) * ahead * 0.5;
  tint *= mix(vec3f(1.0), vec3f(0.3, 0.17, 0.15), saturate(hole * 1.3));

  // The edge of the lids.
  let ex = (p.x - 34.5) / 16.5;
  let arc = sqrt(max(1.0 - ex * ex, 0.0));
  let upper = p.y - 5.1 * pow(arc, 1.2) - 0.9 * ex;
  let close = 1.0 - smoothstep(0.95, 1.1, abs(ex));
  let lash = (1.0 - smoothstep(0.3, max(1.3, mm), abs(upper - 0.3))) * close * ahead * 0.85;

  // Brows: single hairs that lean outwards, thinner to the end.
  let t = saturate((p.x - 11.0) / 46.0);
  let lift = 4.0 * (fract(seed * 31.0) - 0.5);
  let line_ = 17.5 + 6.5 * sin(t * 2.2) - 4.5 * t * t - 1.5 * man + lift * t;
  let thick = (4.6 + 2.4 * look.x) * (1.0 - 0.6 * t);
  let inside = (1.0 - smoothstep(0.45, 1.25, abs(p.y - line_ + 1.6 * (fine.b - 0.5) * 3.0) / max(thick, 0.3)))
    * smoothstep(8.0, 16.0, p.x) * (1.0 - smoothstep(52.0, 58.0, p.x));
  let lean = smoothstep(0.25, 0.75, 0.5 + 0.5 * sin((p.x * 0.6 - (p.y - line_) * (1.0 - t)) * 4.5 + 5.0 * fine.r + 2.5 * hairs.a));
  let brow = inside * mix(0.82, 0.3 + 0.7 * lean, 1.0 - smoothstep(0.35, 0.9, mm)) * ahead * (0.7 + 0.3 * look.x);

  // The shadow of a beard: single dots near, an even shade far.
  let kind = u32(hair.w + 0.5);
  let dense = array<f32, 6>(0.12, 0.45, 0.75, 0.85, 0.16, 0.18)[kind];
  var zone = beard_area(p, select(kind, 3u, kind >= 4u), 5.0 + 4.0 * fine.g) * (1.0 - lip) * smoothstep(-0.4, 0.05, plane.w);
  var strength = dense;
  if kind >= 4u {
    let own = beard_area(p, kind, 8.0 + 5.0 * fine.g) * (1.0 - lip);
    strength = 1.0;
    zone = max(zone * dense, own * (0.3 + 0.5 * hairs.a));
  }
  let near = 1.0 - smoothstep(0.35, 1.1, mm);
  let dots = mix(0.62, 0.35 + 0.65 * smoothstep(0.15, 0.7, hairs.a), near);
  let beard = saturate(zone * strength * dots * smoothstep(-142.0, -118.0, p.y));

  // Under the hair of the head the skin is in its shade.
  let a = abs((spot_.q.x - 0.5) * 2.0 * PI);
  let el = asin(clamp(p.y / 99.0, -1.0, 1.0));
  let above = el - own_line(a) - 0.2 * (fine.g - 0.5) - 0.12 * (hairs.a - 0.5);
  var scalp = smoothstep(-0.05, 0.26, above) * mix(0.75 + 0.5 * hairs.a, 1.0, smoothstep(0.15, 0.35, above)) * array<f32, 12>(0.68, 0.72, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.16)[style];
  if style == 3u {
    scalp *= mix(0.3, 1.0, smoothstep(0.1, 0.7, el));
  }
  if style == 0u || style == 11u {
    scalp *= mix(0.75, 0.5 + 0.8 * smoothstep(0.1, 0.6, hairs.a), near);
  }

  let coat = min(hair.rgb, vec3f(0.14)) * 0.75 + 0.004;
  var skin = painted_skin(spot, tint, at, 1.0);
  let hairy = saturate(max(max(brow, lash), scalp));
  skin.base = mix(skin.base, coat, hairy);
  skin.base = mix(skin.base, coat * 0.7 + skin.base * 0.12, beard * 0.9);
  let dull = saturate(hairy + beard);
  // Matte skin, a little oilier on nose and forehead.
  let oily = max(bell(p, vec2f(0.0, -30.0), vec2f(10.0, 24.0)), bell(p, vec2f(0.0, 55.0), vec2f(36.0, 20.0))) * ahead;
  skin.roughness = mix(0.66 - 0.24 * oily - 0.12 * hot * ahead + 0.24 * (fine.g - 0.5) + 0.35 * (pores.data.b - 0.5) - 0.3 * lip, 0.75, dull);
  skin.coat *= mix(0.2, 0.6, oily) * (1.0 - dull);
  skin.flesh = mix(0.5, 1.0, ears) * (1.0 - 0.8 * dull);
  // Little of the sky reaches the sockets, the sides of the nose and the neck under the jaw.
  let deep = max(0.55 * bell(p, vec2f(31.0, 4.0), vec2f(19.0, 9.0)), 0.35 * bell(p, vec2f(17.0, -22.0), vec2f(8.0, 20.0))) * ahead;
  skin.occlusion *= (1.0 - deep) * (1.0 - 0.5 * gap) * mix(1.0, pores.data.a, 0.6 * crisp(spot, 0.0016));
  skin.normal = tilted(spot, slope(pores.data) * 2.6 * crisp(spot, 0.0016) * (1.0 - lip * 0.6));
  // Lines that come with the years.
  let fold = 1.0 - smoothstep(0.0, 0.3, abs(fract((p.y + 5.0 * cloud.g - 0.002 * p.x * p.x) / 10.0) - 0.5));
  let lines = fold * smoothstep(33.0, 40.0, p.y) * smoothstep(68.0, 56.0, p.y) * smoothstep(50.0, 20.0, p.x) * ahead;
  skin.base *= 1.0 - 0.18 * lines * age * age;
  return skin;
}

fn painted_eye(spot: Spot) -> Painted {
  // `mouldEyes` puts the ball into the first quarter of a picture; p: angle from the front of the ball, radians.
  let p = (spot.q * 2.0 - 0.5) * 3.6;
  let r = length(p);
  let blur = max(0.02, 5.0 * spot.px);
  let turn = atan2(p.y, p.x);
  let fibre = 0.5 + 0.5 * sin(turn * 37.0 + 3.0 * sin(turn * 11.0));
  var iris = row(9u).rgb * (0.7 + 0.5 * fibre) * (1.0 - 0.7 * smoothstep(0.38, 0.5, r));
  iris *= 1.0 + 0.7 * exp(-pow((r - 0.24) / 0.09, 2.0));
  let white = mix(vec3f(0.52, 0.47, 0.44), vec3f(0.4, 0.23, 0.2), smoothstep(0.85, 1.5, r) * 0.7);
  var c = mix(iris, white, smoothstep(0.49 - blur, 0.52 + blur, r));
  c = mix(vec3f(0.003), c, smoothstep(0.18 - blur, 0.18 + blur, r));
  // The upper lid throws its shade on the ball, the corners lie deep.
  let shade = (1.0 - 0.72 * smoothstep(-0.1, 0.42, -p.y)) * (1.0 - 0.35 * smoothstep(0.6, 1.2, abs(p.x)));
  // The wet glint of the sky, at the upper edge of the pupil.
  let glint = exp(-dot(p - vec2f(0.17, -0.15), p - vec2f(0.17, -0.15)) / 0.0016) * smoothstep(0.12, 0.04, spot.px * 7.2);
  return Painted(c * shade + glint * 0.5, 0.5, spot.geo, 0.6, 0.06, 0.0, 0.1, false);
}

/** Shells over each other, each with the strands that reach it. */
fn painted_hair(spot_: Spot) -> Painted {
  var spot = spot_;
  let k = floor(spot.q.y / 8.0); // eighths of the way out, 0 on the skin
  let up = k / 8.0;
  let beard = spot.q.x > 1.0;
  let at = vec2f(spot.q.x - select(0.0, 2.0, beard), spot.q.y - 8.0 * k - 4.0);
  let style = u32(row(10u).z + 0.5);
  // Combed hair lies in streaks from front to back.
  let combed = !beard && (style == 2u || style == 4u || style >= 7u);
  let s = tile(spot, STRAND, at, vec2f(1.0, select(1.0, 0.16, combed)));
  // Tufts, three and ten times as large: what one still sees from a few metres.
  let tuft = tile(spot, STRAND, at + vec2f(0.013, 0.007), vec2f(0.28, select(0.28, 0.07, combed))).albedo.a;
  let curly = style == 5u || style == 6u;
  let lump = tile(spot, STRAND, at, vec2f(select(0.13, 0.22, curly))).albedo.a;
  let far = smoothstep(0.0004, 0.0016, spot.px);
  var long = mix(s.albedo.a, 0.55, far) * 0.65 + 0.7 * tuft * mix(0.5, 1.0, far);
  if curly {
    long = long * 0.55 + lump * 0.8;
  }
  // Where the hair ends: the direction on the skull, as `unroll` of hair.ts backwards.
  let angle = length(at) / 0.092;
  let n = at / max(length(at), 1e-5);
  let d = vec3f(sin(angle) * n.x, cos(angle) * cos(0.35) - sin(angle) * n.y * sin(0.35),
    cos(angle) * sin(0.35) + sin(angle) * n.y * cos(0.35));
  let a = abs(atan2(d.x, -d.z));
  let el = asin(clamp(d.y, -1.0, 1.0));
  var grown: f32;
  if beard {
    // As `face_plane`: millimetres around and up.
    let kind = u32(row(1u).w + 0.5);
    // Dense in the middle, single short hairs at the edge.
    let area = beard_area(vec2f(a * 90.0, d.y * 112.0), kind, 13.0);
    grown = area * (0.45 + 0.55 * area) * mix(0.8, 1.0, f32(kind == 3u)) * (0.65 + 0.7 * tuft);
  } else {
    grown = smoothstep(-0.06, 0.42, el - own_line(a) + 0.24 * (tuft - 0.45) + 0.2 * (s.albedo.a - 0.5));
  }
  let gone = long * grown < up * 0.62 + 0.04 || grown < 0.05;
  let tint = row(1u).rgb;
  // Darker deep down, lighter at the tips, strands and tufts of their own shade.
  let shade = (0.45 + 0.75 * up) * mix(0.8, 1.2, tuft) * mix(1.0, 0.6 + 0.8 * lump, f32(curly));
  let base = tint * mix(s.albedo.rgb, vec3f(1.0), far * 0.7) * shade * 1.15;
  return Painted(base, select(0.64, 0.92, curly), tilted(spot, slope(s.data) * (1.0 - far) * 0.6), mix(0.45, 1.0, up), 0.0, 0.2, 0.0, gone);
}
fn painted_lock(spot: Spot) -> Painted {
  // s of 2: lashes.
  if spot.q.x > 1.0 {
    let fibre = step(0.45, fract(spot.q.x * 7000.0));
    return Painted(vec3f(0.006, 0.004, 0.003), 0.6, spot.geo, 0.8, 0.0, 0.0, 0.0, spot.q.y > 0.6 && fibre < 0.5);
  }
  let s = tile(spot, STRAND, spot.q, vec2f(1.0, 0.06));
  return Painted(row(1u).rgb * s.albedo.rgb * (0.7 + 0.6 * s.albedo.a), 0.5, tilted(spot, slope(s.data) * 0.7), 0.85, 0.0, 0.45, 0.0, false);
}

fn lattice(p: vec2f) -> f32 {
  let h = fract(vec3f(p.xyx) * 0.1031);
  let k = h + dot(h, h.yzx + 33.33);
  return fract((k.x + k.y) * k.z);
}
/** Smooth noise, -1..1, and how it changes with p. */
fn swell(p: vec2f) -> vec3f {
  let i = floor(p);
  let f = p - i;
  let u = f * f * (3.0 - 2.0 * f);
  let du = 6.0 * f * (1.0 - f);
  let a = lattice(i);
  let b = lattice(i + vec2f(1.0, 0.0)) - a;
  let c = lattice(i + vec2f(0.0, 1.0)) - a;
  let d = lattice(i + vec2f(1.0)) - a - b - c;
  return vec3f(2.0 * (a + b * u.x + c * u.y + d * u.x * u.y) - 1.0, 2.0 * du * vec2f(b + d * u.y, c + d * u.x));
}
/** Cloth folds into narrow ridges with slack between them: height 0..1 and its change with the kit's x and y; `m` takes those to `p`. */
fn ridge(p: vec2f, m: mat2x2f) -> vec3f {
  let n = swell(p);
  let h = exp(-14.0 * n.x * n.x);
  return vec3f(h, -28.0 * n.x * h * (n.yz * m));
}
fn hump(x: f32, w: f32) -> f32 {
  return exp(-x * x / (w * w));
}

/** Soft pleats: round on top, narrower in the valleys, long along `p.y`. */
fn pleat(p: vec2f, m: mat2x2f) -> vec3f {
  let n = swell(p);
  let r = sqrt(n.x * n.x + 0.02);
  return vec3f(1.0 - r, -n.x / r * (n.yz * m));
}

/** Folds of a piece of the kit at its own coordinates: height in metres, and its change. They run where the cloth is pulled. */
fn folds_at(region: u32, q: vec2f) -> vec3f {
  let seed = row(9u).w * 91.0 + f32(region) * 7.0;
  let p = q + 0.022 * swell(q * 3.1 + seed).yz * vec2f(0.4, 0.4);
  switch region {
    case 4u, 5u: {
      // x grows to the wearer's right on both sides, so a turn pulls chest and back in opposite ways.
      let front = select(-1.0, 1.0, region == 4u);
      let turn = clamp(row(11u).w, -0.8, 0.8);
      let lean = clamp(row(12u).w, -0.6, 0.6);
      let side = abs(p.x);
      let s = select(-1.0, 1.0, p.x > 0.0);
      let edge = smoothstep(0.02, 0.1, side);
      // From the armpits across chest and back; more on the side that is pulled away.
      let to = vec2f(side - 0.215, p.y - 1.36);
      let far = max(length(to), 0.02);
      let round = atan2(to.x, -to.y);
      let across = vec2f(-to.y * s, to.x) / (far * far);
      let along = vec2f(to.x * s, to.y) / far;
      let drawn = 0.55 + 1.1 * saturate(0.25 - turn * s * front);
      var h = 0.0055 * drawn * pleat(vec2f(round * 2.7 + seed + s * 5.0, far * 1.8), mat2x2f(vec2f(2.7 * across.x, 1.8 * along.x), vec2f(2.7 * across.y, 1.8 * along.y)))
        * edge * smoothstep(0.03, 0.1, far) * (1.0 - smoothstep(0.13, 0.34, far));
      // A turned chest winds the cloth: long folds from one shoulder to the other hip.
      let slant = sign(turn + 1e-4) * front;
      let wound = abs(turn);
      let f = vec2f(9.0, -9.0 * slant);
      h += 0.021 * wound * pleat(vec2f(dot(p, f) + seed, dot(p, vec2f(slant, 1.0)) * 1.3), mat2x2f(vec2f(f.x, 1.3 * slant), vec2f(f.y, 1.3)))
        * hump(p.y - 1.15, 0.17);
      // On the side to which it bends the waist is pressed together.
      let pressed = 0.22 + 2.4 * saturate(lean * s * -1.0) + 0.5 * wound;
      h += 0.0068 * pressed * pleat(vec2f(p.x * 2.6 + seed, p.y * 13.0 + 3.0 * side), mat2x2f(vec2f(2.6, 3.0 * s), vec2f(0.0, 13.0)))
        * hump(p.y - 1.1, 0.075) * (0.2 + 0.8 * smoothstep(0.02, 0.15, side));
      // From there it hangs in long soft drapes.
      h += 0.0095 * pleat(vec2f(p.x * 7.5 + p.y * 1.2 + seed, p.y * 0.9), mat2x2f(vec2f(7.5, 0.0), vec2f(1.2, 0.9)))
        * (1.0 - smoothstep(1.0, 1.27, p.y));
      // Between collar and shoulder seam.
      h += 0.0022 * pleat(vec2f(p.y * 13.0 + p.x * 4.0, p.x * 3.0 + seed), mat2x2f(vec2f(4.0, 3.0), vec2f(13.0, 0.0))) * smoothstep(1.38, 1.43, p.y) * edge;
      let calm = (1.0 - smoothstep(0.1, 0.17, side)) * smoothstep(1.12, 1.2, p.y);
      return 11.0 * h * (1.0 - 0.5 * calm);
    }
    case 6u: {
      return 0.036 * pleat(vec2f(p.x * 6.0 + seed, p.y * 12.0 + p.x * 8.0), mat2x2f(vec2f(6.0, 8.0), vec2f(0.0, 12.0))) * smoothstep(0.02, 0.1, p.y)
        + 0.006 * pleat(vec2f(p.x * 14.0 + seed, p.y * 4.0), mat2x2f(vec2f(14.0, 0.0), vec2f(0.0, 4.0)));
    }
    case 7u: {
      // From the crotch over the thigh, and down from the waistband.
      return 0.055 * pleat(vec2f(p.x * 7.0 + p.y * 7.0 + seed, p.y * 5.0 - p.x * 4.0), mat2x2f(vec2f(7.0, -4.0), vec2f(7.0, 5.0)))
        + 0.028 * pleat(vec2f(p.x * 15.0 + seed, p.y * 1.6), mat2x2f(vec2f(15.0, 0.0), vec2f(0.0, 1.6)));
    }
    case 8u: {
      // Socks slip a little: rings at the ankle and below the knee.
      return 0.002 * ridge(vec2f(p.x * 6.0 + seed, p.y * 45.0 + 6.0 * p.x), mat2x2f(vec2f(6.0, 6.0), vec2f(0.0, 45.0)))
        * (hump(p.y - 0.13, 0.05) + 0.5 * hump(p.y - 0.34, 0.05));
    }
    default: { return vec3f(0.0); }
  }
}

/** Any cloth of a kit: `color` with weave, small folds, sweat and grass on it. */
fn painted_cloth(spot: Spot, color: vec3f, at: vec2f, heavy: f32) -> Painted {
  let big = crisp(spot, 0.022);
  let near = crisp(spot, 0.0016);
  let knit = tile(spot, KNIT, at, vec2f(1.0));
  let fold = tile(spot, CRUMPLE, at, vec2f(1.0));
  let cloud = tile(spot, GRIME, at, vec2f(1.0)).albedo;
  let soaked = max(row(0u).w * 0.55 * smoothstep(0.35, 0.75, cloud.r + 0.25 * cloud.g), g.wetness * g.rain);
  var base = color * mix(0.9, knit.albedo.r, near) * mix(1.0, fold.albedo.r, 0.2);
  base *= 1.0 - 0.38 * soaked;
  let dirt = row(7u).w * smoothstep(0.52, 0.8, cloud.r * 0.6 + cloud.g * 0.55);
  base = mix(base, mix(vec3f(0.06, 0.075, 0.02), vec3f(0.09, 0.055, 0.03), cloud.b), dirt * 0.75);
  var bent = slope(knit.data) * 0.5 * near + slope(fold.data) * 0.14 * (1.0 - heavy) * crisp(spot, 0.03);
  var hollow = 0.0;
  if big > 0.0 && piece >= 4u && piece <= 8u {
    var folds = folds_at(piece, at) * big;
    // Never steeper than cloth lies, or a pixel at the edge would look away from the eye.
    folds = vec3f(folds.x, folds.yz / (1.0 + 1.1 * length(folds.yz)));
    bent -= folds.yz;
    // The foot of a steep fold lies in its shade.
    hollow = saturate(length(folds.yz) * 1.2) * (1.0 - smoothstep(0.01, 0.06, folds.x));
    base *= 1.0 - 0.34 * hollow;
  }
  // Thin pale cloth lets a little of the skin through where it rests on it, more when wet.
  if piece >= 4u && piece <= 6u {
    let rests = select(smoothstep(1.2, 1.36, at.y), 0.7, piece == 6u) * (1.0 - hollow);
    let light = smoothstep(0.35, 0.8, dot(color, vec3f(0.333)));
    base = mix(base, base * mix(vec3f(1.0), row(0u).rgb, 0.7), rests * light * (0.16 + 0.3 * soaked));
  }
  // Light sinks into loose cloth between the folds.
  base *= 0.94 + 0.09 * smoothstep(0.35, 0.75, cloud.r);
  return Painted(base, 0.93 - 0.35 * soaked, tilted(spot, bent), fold.data.a * mix(1.0, knit.data.a, near) * (1.0 - 0.5 * hollow), 0.0,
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
    case 4u: { s = under(abs((y - 1.24) - 0.95 * x) * 0.72 - 0.062, px) * under(y - 1.44, px); }
    case 6u: { s = under(abs(fract(x / 0.045) - 0.5) * 0.045 - 0.0022, px); }
    default: {}
  }
  return mix(first, second, s);
}

/** The faint second pattern woven into a shirt (`Fine` in clubs/kits.ts): how much of it is at x, y. */
fn woven_at(x: f32, y: f32, px: f32) -> f32 {
  let fine = row(14u);
  let s = sin(fine.w);
  let c = cos(fine.w);
  // In repeats, from their middle.
  let p = vec2f(c * x + s * y, c * y - s * x) / fine.y;
  let e = px / fine.y;
  let half = 0.5 * fine.z;
  let q = abs(fract(p) - 0.5);
  var d = 0.0;
  switch u32(fine.x + 0.5) {
    case 1u: { d = abs(fract(p.y - abs(fract(p.x) - 0.5)) - 0.5) - half; }
    case 2u: { d = length(q) - half; }
    case 3u: { d = min(q.x, q.y) - half; }
    case 4u: { d = abs(fract(p.y + 0.16 * sin(p.x * 2.0 * PI)) - 0.5) - half; }
    case 5u: { d = abs(q.x + q.y - 0.5) * 0.7 - half; }
    case 6u: { d = abs(fract(p.y - 0.5 * abs(fract(2.0 * p.x) - 0.5)) - 0.5) - half; }
    case 7u: {
      // Rays from the middle of the chest's lower edge; `pitch` apart at half a metre.
      let to = vec2f(x, y - 0.8);
      let turns = atan2(to.x, to.y) * 0.5 / fine.y;
      d = (abs(fract(turns) - 0.5) - half) * max(length(to), 0.05) * 2.0;
    }
    default: { d = q.x - half; }
  }
  return under(d, e) * row(13u).w * (1.0 - smoothstep(0.25, 0.7, e));
}

fn painted_shirt(spot: Spot, back: bool) -> Painted {
  // Reading direction: seen from the front the wearer's right is on our left.
  let turn = select(-1.0, 1.0, back);
  let x = spot.q.x * turn;
  let y = spot.q.y;
  let px = spot.px;
  let pattern = u32(row(2u).w + 0.5);
  var color = pattern_at(spot.q.x, y, px);
  if back && pattern == 4u {
    color = row(2u).rgb;
  } else if back && (pattern == 1u || pattern == 2u || pattern == 6u) {
    // Numbers need a calm ground.
    color = mix(color, row(2u).rgb, within(vec2f(x, y - 1.27), vec2f(0.15, 0.2), px));
  } else if !back && row(6u).w < 0.5 && (pattern == 1u || pattern == 2u) {
    color = mix(color, row(2u).rgb, within(vec2f(x, y - 1.225), vec2f(0.145, 0.034), px));
    color = mix(color, row(2u).rgb, within(vec2f(x + 0.085, y - 1.33), vec2f(0.042, 0.048), px));
  }
  color = mix(color, row(13u).rgb, woven_at(x, y, px));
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
    made.base = mix(made.base, badge.rgb, badge.a);
    made.roughness = mix(made.roughness, 0.6, badge.a);
    made.fuzz *= 1.0 - badge.a;
  }
  // Prints are smooth foil on the cloth, in another colour of the kit where theirs would drown.
  let off = abs(color - print);
  let drowned = smoothstep(0.25, 0.1, off.r + off.g + off.b);
  let other = select(row(2u).rgb, row(3u).rgb, length(row(2u).rgb - print) < length(row(3u).rgb - print));
  made.base = mix(made.base, mix(print, other, drowned) * 0.95, ink);
  made.roughness = mix(made.roughness, 0.42, ink);
  made.fuzz *= 1.0 - ink;
  return made;
}

fn painted_boot(spot: Spot, sole: bool) -> Painted {
  let first = row(7u).rgb;
  let second = row(8u).rgb;
  // q.y from heel to toe 0..1. Upper: q.x metres round from the top. Sole: q.x 0 the plate, -1 laces, 1 studs.
  let at = vec2f(spot.q.x, spot.q.y * 0.29);
  let cloud = tile(spot, GRIME, at, vec2f(1.0)).albedo;
  let knit = tile(spot, KNIT, at, vec2f(2.0));
  let near = crisp(spot, 0.0008);
  let side = abs(spot.q.x);
  var c = first;
  var rough = 0.34;
  var grain = 0.3;
  var coat = 0.45;
  if sole {
    if spot.q.x < -0.5 {
      c = second;
      rough = 0.75;
      coat = 0.0;
    } else if spot.q.x > 0.5 {
      c = vec3f(0.22, 0.23, 0.25);
      rough = 0.3;
    } else {
      c = second * 0.75;
    }
  } else if spot.q.x < -0.5 {
    // Inside of the collar.
    c = first * 0.25;
    rough = 0.85;
    coat = 0.0;
  } else {
    let long = spot.q.y * 0.29;
    // One flash that rises from under the arch towards the heel, thinning.
    let rise = side - (0.076 - 0.22 * (long - 0.05) + 1.8 * (long - 0.11) * (long - 0.11));
    let flash = under(abs(rise) - 0.011 * smoothstep(0.2, 0.05, long), spot.px) * smoothstep(0.02, 0.035, long)
      * (1.0 - smoothstep(0.17, 0.2, long));
    c = mix(c, second, flash);
    c = mix(c, second, under(long - 0.022, spot.px));
    // Tongue and the eyelets' panel, matt.
    let tongue = under(side - 0.022, spot.px) * under(abs(long - 0.135) - 0.045, spot.px);
    c = mix(c, first * 0.45 + 0.006, tongue);
    rough = mix(rough, 0.8, tongue);
    coat *= 1.0 - tongue;
    // Stitching above the plate, and a grid of small pimples where the ball is struck.
    let stitch = under(abs(side - 0.093) - 0.0009, spot.px) * step(0.5, fract(long / 0.006)) * near;
    c = mix(c, second, stitch * 0.7);
    let strike = smoothstep(0.17, 0.2, long) * smoothstep(0.27, 0.24, long);
    let pimple = sin(long * 900.0) * sin(spot.q.x * 900.0);
    c *= 1.0 + 0.25 * pimple * strike * crisp(spot, 0.002);
    grain = 0.3 + 0.4 * strike;
  }
  let mud = row(7u).w * smoothstep(0.4, 0.75, cloud.r * 0.5 + cloud.g * 0.6);
  c = mix(c, vec3f(0.05, 0.045, 0.02), mud * 0.85);
  return Painted(c * mix(1.0, knit.albedo.r, 0.3 * near), rough + 0.4 * mud, tilted(spot, slope(knit.data) * grain * near),
    1.0, 0.0, 0.0, coat * (1.0 - mud), false);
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
  piece = region;
  let spot = Spot(geo, normalize(g.camera - in.world), vec2f(in.uv.x - 8.0 * f32(region) - 4.0, in.uv.y), dx, dy,
    max(length(dx), length(dy)), t * scale, b * scale);
  switch region {
    case 0u: { return painted_limb(spot); }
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
      return painted_cloth(spot, mix(row(4u).rgb, row(12u).rgb, stripe), spot.q, 0.0);
    }
    case 8u: {
      let rings = under(abs(spot.q.y - 0.4) - 0.022, spot.px) * under(-abs(spot.q.y - 0.4) + 0.008, spot.px);
      return painted_cloth(spot, mix(row(5u).rgb, row(3u).rgb, rings), spot.q, 0.75);
    }
    case 9u: { return painted_boot(spot, false); }
    case 10u: { return painted_boot(spot, true); }
    case 11u: { return painted_cloth(spot, row(11u).rgb, spot.q, 0.6); }
    case 12u: { return painted_cloth(spot, row(12u).rgb, spot.q, 0.8); }
    case 13u: {
      var made = painted_cloth(spot, vec3f(0.8, 0.72, 0.06), spot.q, 0.8);
      made.gone = row(8u).w < 0.5;
      return made;
    }
    default: { return painted_lock(spot); }
  }
}
