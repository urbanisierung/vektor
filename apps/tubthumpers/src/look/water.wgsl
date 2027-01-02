// The water and the tub, painted by the game through the engine's `addFigures`. Figure 0 is the water: it looks through its own surface
// and finds the tub, the ball and the keels below by itself. Figure 1 is the tub above the water, with a film running down.
// Rows are written by water.ts:
//  0 place, seconds, 1 for the water and 2 for the tub, 1 where it rains
//  1 half length, half width, corner, curve     2 depth, rim, top, how strong the light nets are
//  3 first x and z of the grid, 1 over its size  4, 5 balls: place and radius
//  6 .. 11 boats: place, and team + 1            12, 13 colours of the teams, 14 what the water swallows, murk
//  15 colour of the murk
// `prints`: heights' curvature, foam, wet.

const PIPE_R = 3.55;
const PIPE_Y = 0.75;
const PIPE_LONG = 5.0;
const LIP = 1.1;

/** The same tub as `probe` in core/tub.ts. */
fn tub(p: vec3f) -> f32 {
  let s = row(1u);
  let deep = row(2u).x;
  let q = abs(p.xz) - (s.xy - s.z);
  let u = s.z - (length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0));
  let c = s.w;
  let turn = c - deep;
  var d = min(u, p.y + deep);
  if p.y < turn && u < c {
    d = c - length(vec2f(c - u, turn - p.y));
  }
  let ax = abs(p.x);
  if ax > s.x - c - 3.0 {
    let e = min(min(PIPE_R - length(vec2f(p.y - PIPE_Y, p.z)), p.y + deep), s.x + PIPE_LONG - ax);
    let h = saturate(0.5 + 0.5 * (e - d) / LIP);
    d = mix(d, e, h) + LIP * h * (1.0 - h);
  }
  return d;
}
fn tub_normal(p: vec3f) -> vec3f {
  let e = vec2f(0.03, -0.03);
  return normalize(e.xyy * tub(p + e.xyy) + e.yyx * tub(p + e.yyx) + e.yxy * tub(p + e.yxy) + e.xxx * tub(p + e.xxx));
}
/** Metres along the wall, and up from the middle of the floor: the way tiles are laid. */
fn laid(p: vec3f) -> vec2f {
  let s = row(1u);
  let half = s.xy - s.z;
  let a = abs(p.xz);
  let q = a - half;
  let round = s.z * 1.5707963;
  var along: f32;
  if q.x > 0.0 && q.y > 0.0 {
    along = half.x + atan2(q.x, q.y) * s.z;
  } else if q.y > q.x {
    along = a.x;
  } else {
    along = half.x + round + half.y - a.y;
  }
  let u = s.z - (length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0));
  let c = s.w;
  let turn = c - row(2u).x;
  if p.y > turn || u > c {
    return vec2f(along * sign(p.x + 1e-4) , p.y - turn + c * 1.5707963);
  }
  return vec2f(along * sign(p.x + 1e-4), atan2(c - u, turn - p.y) * c);
}

struct Look {
  base: vec3f,
  rough: f32,
  tilt: vec3f, // added to the normal
}
fn line_of(d: f32, half: f32, px: f32) -> f32 {
  return 1.0 - smoothstep(half - px, half + px, abs(d));
}
fn fbm2(p: vec2f) -> f32 {
  return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 1.7) * 0.15;
}
fn worley2(p: vec2f) -> vec2f {
  let i = floor(p);
  var best = vec2f(9.0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let c = vec2i(i) + vec2i(x, y);
      let at = vec2f(c) + 0.15 + 0.7 * vec2f(hash2(c), hash2(c + 91)) - p;
      let d = dot(at, at);
      if d < best.x {
        best = vec2f(d, best.x);
      } else {
        best.y = min(best.y, d);
      }
    }
  }
  return sqrt(best);
}

/** What the tub is made of at a place on its wall. `px`: metres a pixel covers there. */
fn tub_look(p: vec3f, n: vec3f, px: f32) -> Look {
  let place = u32(row(0u).x);
  let s = row(1u);
  let floor_ = smoothstep(0.75, 0.95, n.y);
  let at = laid(p);
  let level = p.y;
  var out = Look(vec3f(0.8), 0.12, vec3f(0.0));
  let team = select(row(13u).rgb, row(12u).rgb, p.x < 0.0);
  // How far from the mouth of the pipe, and how far into it.
  let rho = length(vec2f(p.y - PIPE_Y, p.z));
  let ax = abs(p.x);
  var mark = 0.0; // lines on the ground
  let grid = p.xz;
  let ring = length(grid);
  mark = max(line_of(p.x, 0.16, px), line_of(ring - 5.0, 0.16, px)) * step(level, 0.2);
  mark = max(mark, 1.0 - smoothstep(0.7 - px, 0.7 + px, ring) * 1.0) * step(level, 0.2);
  // The half circle before each pipe.
  let mouth = length(vec2f(ax - s.x, p.z));
  mark = max(mark, line_of(mouth - 9.0, 0.16, px) * step(level, -0.3));
  switch place {
    case 0u: { // enamel, a little uneven, with a blue band
      let wavy = fbm2(at * 0.35);
      out.base = mix(vec3f(0.86, 0.845, 0.79), vec3f(0.80, 0.80, 0.76), wavy);
      let band = line_of(level - 4.55, 0.32, px) + line_of(level - 5.15, 0.07, px) + line_of(level - 3.95, 0.07, px);
      out.base = mix(out.base, vec3f(0.05, 0.16, 0.42), saturate(band) * 0.92);
      // Lime where the water has stood for years.
      let lime = smoothstep(0.55, 0.0, abs(level - 0.75 - 0.25 * noise(vec2f(at.x * 0.7, 3.0)))) * 0.35;
      out.base *= 1.0 - lime * vec3f(0.18, 0.24, 0.38);
      out.base = mix(out.base, vec3f(0.05, 0.16, 0.42), mark * 0.85);
      let bump = 0.012;
      out.tilt = vec3f(noise(at * 1.1) - 0.5, noise(at * 1.1 + 40.0) - 0.5, noise(at * 1.1 + 80.0) - 0.5) * bump * 3.0;
      out.rough = 0.1;
    }
    case 1u: { // beaten copper
      let w = worley2(at * 0.62);
      let dent = smoothstep(0.0, 0.75, w.x);
      let cloud = fbm2(at * 0.22);
      out.base = mix(vec3f(0.66, 0.21, 0.075), vec3f(0.84, 0.36, 0.15), cloud) * (0.8 + 0.22 * dent);
      let green = smoothstep(0.62, 0.85, fbm2(at * 0.55 + 9.0)) * smoothstep(3.2, 0.2, abs(level - 0.4));
      out.base = mix(out.base, vec3f(0.18, 0.42, 0.34), green * 0.65);
      let ring_ = line_of(level - 4.9, 0.55, px);
      out.base = mix(out.base, vec3f(0.95, 0.63, 0.30), ring_ * 0.8);
      out.base = mix(out.base, vec3f(0.98, 0.80, 0.52), mark * 0.8);
      let g = vec3f(noise(at * 1.3) - 0.5, noise(at * 1.3 + 31.0) - 0.5, noise(at * 1.3 + 77.0) - 0.5);
      out.tilt = g * 0.3 * (1.0 - ring_);
      out.rough = 0.24 + 0.2 * green;
    }
    case 2u: { // small tiles: sea green, a dark band, gold here and there
      let size = 1.05;
      var t = select(at, grid + 400.0, floor_ > 0.5) / size;
      let cell = floor(t);
      let f = abs(fract(t) - 0.5);
      let gap = 0.045 + px / size * 0.7;
      let tile = 1.0 - smoothstep(0.5 - gap - 0.02, 0.5 - gap + 0.02 + px, max(f.x, f.y));
      let h = hash2(vec2i(cell));
      var c = mix(vec3f(0.035, 0.20, 0.23), vec3f(0.07, 0.36, 0.36), h);
      if floor_ > 0.5 {
        c = mix(vec3f(0.55, 0.68, 0.66), vec3f(0.72, 0.80, 0.76), h);
      }
      let rowy = cell.y;
      let band = step(4.0, level) * step(level, 5.1) * (1.0 - floor_);
      c = mix(c, mix(vec3f(0.02, 0.03, 0.07), vec3f(0.75, 0.50, 0.17), step(0.66, hash2(vec2i(vec2f(cell.x * 3.0 + rowy, rowy))))), band);
      c = mix(c, vec3f(0.80, 0.55, 0.20), mark * tile);
      out.base = mix(vec3f(0.42, 0.44, 0.42), c, tile);
      let tip = (vec2f(hash2(vec2i(cell) + 7), hash2(vec2i(cell) + 19)) - 0.5) * 0.05;
      out.tilt = vec3f(tip.x, tip.y, -tip.x) * tile;
      out.rough = mix(0.6, 0.07, tile);
    }
    case 3u: { // brushed steel with knife scratches
      let brush = noise(vec2f(at.x * 0.6, at.y * 26.0)) * smoothstep(0.12, 0.02, px) * 0.6 + 0.4 * noise(vec2f(at.x * 0.2, at.y * 7.0));
      out.base = vec3f(0.53, 0.55, 0.57) * (0.86 + 0.24 * brush);
      let spots = smoothstep(0.7, 0.9, fbm2(at * 0.8 + 3.0));
      out.base = mix(out.base, vec3f(0.62, 0.63, 0.62), spots * 0.6);
      out.base = mix(out.base, vec3f(0.92, 0.50, 0.12), mark * 0.85);
      out.tilt = vec3f(0.0, (brush - 0.5) * 0.09, 0.0);
      out.rough = 0.2 + 0.1 * spots;
    }
    default: { // old stone, laid in courses, with moss
      let course = 2.2;
      var t = select(at, grid + 300.0, floor_ > 0.5) / vec2f(3.9, course);
      t.x += 0.5 * (floor(t.y) - 2.0 * floor(t.y * 0.5));
      let wob = (fbm2(at * 0.9) - 0.5) * 0.12;
      let f = abs(fract(t + wob) - 0.5) * vec2f(3.9, course);
      let joint = 1.0 - smoothstep(0.03, 0.17 + px, min(1.95 - f.x, course * 0.5 - f.y));
      let h = hash2(vec2i(floor(t + wob)));
      let grain = fbm2(at * 1.7);
      var c = mix(vec3f(0.30, 0.29, 0.255), vec3f(0.44, 0.42, 0.36), h) * (0.62 + 0.75 * grain);
      c = mix(c, vec3f(0.10, 0.105, 0.075), joint * 0.85);
      let moss = smoothstep(0.42, 0.72, fbm2(at * 0.42 + 5.0) + 0.42 * joint + 0.08 * (level - 2.0) * step(0.0, level));
      c = mix(c, mix(vec3f(0.07, 0.14, 0.025), vec3f(0.20, 0.30, 0.05), grain), moss * 0.92);
      let slime = smoothstep(1.4, 0.1, abs(level)) * 0.5;
      c = mix(c, vec3f(0.10, 0.14, 0.05), slime);
      c = mix(c, vec3f(0.72, 0.70, 0.58), mark * 0.7);
      out.base = c;
      let k = 0.5 + 0.5 * moss;
      out.tilt = vec3f(noise(at * 2.3) - 0.5, noise(at * 2.3 + 20.0) - 0.5, noise(at * 2.3 + 55.0) - 0.5) * 0.5 * k;
      out.rough = 0.42 + 0.4 * moss;
    }
  }
  // The pipes: a collar of polished brass, then the colours of whose they are, wound like a sweet.
  if ax > s.x - 4.0 && rho < PIPE_R + 2.1 {
    let edge = PIPE_R + 0.78;
    let in_ = ax - s.x;
    let collar = smoothstep(edge + 0.62 + px, edge + 0.58 - px, rho) * smoothstep(0.9, 0.7, in_);
    let turn = atan2(p.z, p.y - PIPE_Y);
    let stripe = smoothstep(-0.06, 0.06, sin(turn * 9.0 + in_ * 2.2 * sign(p.x)));
    out.base = mix(out.base, mix(team, select(vec3f(0.92, 0.90, 0.84), vec3f(0.05, 0.09, 0.2), dot(team, vec3f(0.3, 0.6, 0.1)) > 0.5), stripe * 0.9), collar);
    let brass = line_of(rho - edge - 0.62, 0.2, px) * step(in_, 0.9);
    out.base = mix(out.base, vec3f(0.88, 0.60, 0.22), brass);
    out.rough = mix(out.rough, 0.14, max(collar, brass));
    out.tilt *= 1.0 - max(collar, brass);
    let deep = smoothstep(0.3, 3.8, in_);
    out.base = mix(out.base, team * 0.5, smoothstep(0.8, 1.2, in_));
    out.base *= 1.0 - 0.8 * deep;
  }
  return out;
}

/** Nets of light on the ground: two warped grids that slide over each other. */
fn net(p: vec2f, t: f32) -> f32 {
  var q = p;
  var sum = 0.0;
  for (var i = 0; i < 3; i++) {
    let k = f32(i);
    let w = vec2f(sin(q.y * 1.1 + t * 0.9 + k * 2.1), cos(q.x * 1.05 - t * 0.8 + k * 1.3));
    q = p * (1.0 + k * 0.35) + w * 0.85 + k * 3.7;
    sum += 1.0 / (0.12 + abs(sin(q.x) + sin(q.y)) * 2.2);
  }
  return sum / 3.0;
}

/** Bubbles: bright shells with dark hearts; `f` is how much foam there is. */
fn bubbles(p: vec2f, f: f32, px: f32) -> vec2f {
  let a = worley2(p * 3.1);
  let b = worley2(p * 7.3 + 5.0);
  let near = smoothstep(0.1, 0.025, px);
  let cell = mix(0.5, a.x * 0.62 + b.x * 0.38, near);
  let cloud = fbm2(p * 0.8);
  let mask = smoothstep(0.0, 0.32, f * 1.5 - cloud * 0.62 - cell * 0.4 + 0.06);
  return vec2f(mask, mix(0.86, 0.62 + 0.55 * cell, near));
}

fn water(in: Varying) -> Painted {
  let time = row(0u).y;
  let p = in.world;
  let edge = tub(p);
  let to = p - g.camera;
  let far = length(to);
  let v = to / far;
  let px = far * 0.0011 / max(0.12, abs(v.y));
  // The large shape is the mesh's; small ripples run over it.
  let geo = normalize(in.normal);
  let calm = smoothstep(90.0, 14.0, far);
  let a = p.xz * 0.55 + vec2f(time * 0.22, time * 0.13);
  let b = p.xz * 1.37 + vec2f(-time * 0.31, time * 0.27);
  let e = 0.35;
  let na = vec2f(noise(a + vec2f(e, 0.0)) - noise(a - vec2f(e, 0.0)), noise(a + vec2f(0.0, e)) - noise(a - vec2f(0.0, e)));
  let nb = vec2f(noise(b + vec2f(e, 0.0)) - noise(b - vec2f(e, 0.0)), noise(b + vec2f(0.0, e)) - noise(b - vec2f(0.0, e)));
  var tilt = na * 0.10 + nb * 0.055 * calm;
  if row(0u).w > 0.0 {
    tilt += ripples(p.xz * 0.42, time) * 0.16 * calm * row(0u).w;
  }
  let n = normalize(geo + vec3f(-tilt.x, 0.0, -tilt.y));
  let at = (p.xz - row(3u).xy) * row(3u).zw;
  let field = textureSampleLevel(prints, material_sampler, at, 0.0);

  // Through the surface to the ground.
  let bent = refract(v, n, 0.752);
  var t = 0.12;
  for (var i = 0; i < 16; i++) {
    let d = tub(p + bent * t);
    if d < 0.015 || t > 26.0 {
      break;
    }
    t += d;
  }
  let q = p + bent * t;
  let qn = tub_normal(q);
  let look = tub_look(q, qn, px + 0.004 * t);
  var below = look.base * (0.62 + 0.38 * qn.y);
  // The nets of light, and the shade and glow of every wave above.
  let aq = (q.xz - row(3u).xy) * row(3u).zw;
  let bend = (textureSampleLevel(prints, material_sampler, aq, 0.0).x - 0.5) * 2.0;
  let nets = net(q.xz * 0.72 + tilt * 2.0, time * 1.25);
  let power = row(2u).w;
  below *= 1.0 + power * (nets * 0.62 - 0.42) + clamp(-bend * 2.6, -0.45, 1.3) * (0.35 + power * 0.65);
  // Keels and the wet half of the ball.
  for (var i = 4u; i < 12u; i++) {
    let o = row(i);
    if o.w <= 0.0 {
      continue;
    }
    if i < 6u {
      let m = p - o.xyz;
      let k = dot(m, bent);
      let h = k * k - dot(m, m) + o.w * o.w;
      if h > 0.0 && -k - sqrt(h) > 0.0 && -k - sqrt(h) < t {
        t = -k - sqrt(h);
        let w = normalize(m + bent * t);
        below = mix(vec3f(0.86, 0.82, 0.74), vec3f(0.80, 0.08, 0.06), smoothstep(-0.1, 0.1, sin(atan2(w.z, w.x) * 3.0))) * (0.55 + 0.3 * w.y);
      } else {
        // Its shade on the ground.
        let away = length(q.xz - o.xz) / (o.w * 1.25);
        below *= 1.0 - 0.45 * smoothstep(1.0, 0.3, away) * smoothstep(5.0, 0.5, o.y);
      }
    } else {
      let away = length((q.xz - o.xz)) / 1.7;
      below *= 1.0 - 0.5 * smoothstep(1.0, 0.2, away) * smoothstep(3.0, 0.2, abs(o.y));
    }
  }
  let swallow = row(14u);
  let mist = exp(-swallow.w * t);
  var base = below * exp(-swallow.rgb * t) * mist + row(15u).rgb * (1.0 - mist);
  // Light that a crest lets through.
  base += row(15u).rgb * clamp(p.y * 0.22, 0.0, 0.4);

  var rough = 0.045;
  // Foam, and the thin white line where water meets wall.
  let lap = smoothstep(0.55, 0.0, edge + 0.22 * noise(p.xz * 2.2 + time * 0.4)) * 0.8;
  let foam = bubbles(p.xz + tilt * 0.6, max(field.y * 1.15, lap * 0.62), px);
  base = mix(base, vec3f(0.93, 0.95, 0.96) * foam.y, foam.x * 0.94);
  rough = mix(rough, 0.42, foam.x);

  // Under the ball: a ring that shows where it will come down, the wider the higher it is.
  for (var i = 4u; i < 6u; i++) {
    let o = row(i);
    let up = o.y - p.y - o.w;
    if o.w <= 0.0 || abs(o.x) > row(1u).x + 1.0 {
      continue;
    }
    let away = length(p.xz - o.xz);
    let high = smoothstep(0.1, 1.4, up);
    let r = o.w * 0.9 + 0.45 + up * 0.1;
    let circle = line_of(away - r, 0.13 + 0.01 * up, px) * (0.35 + 0.65 * high);
    let dot_ = (1.0 - smoothstep(0.24, 0.3 + px, away)) * high;
    base *= 1.0 - 0.3 * smoothstep(o.w * 1.1, 0.0, away) * high;
    base = mix(base, vec3f(1.6, 1.25, 0.35), max(circle, dot_));
  }
  return Painted(base, rough, n, 1.0, 0.35, 0.0, 0.0, edge < -0.7);
}

fn wall(in: Varying) -> Painted {
  let time = row(0u).y;
  let p = in.world;
  let to = p - g.camera;
  let far = length(to);
  let geo = normalize(in.normal);
  let px = far * 0.0011 / max(0.15, abs(dot(to / far, geo)));
  let look = tub_look(p, geo, px);
  let rim = row(2u).y;
  let at = laid(p);
  // Runs down in broad tongues, thicker here and there.
  let level = p.y;
  let on = smoothstep(rim + 0.35, rim - 0.8, level) * step(-0.5, level);
  let slide = vec2f(at.x * 0.85, at.y * 0.32 + time * 0.55);
  let e = 0.3;
  let sheet = noise(slide + noise(at * 0.5) * 0.6);
  let dx = noise(slide + vec2f(e, 0.0)) - noise(slide - vec2f(e, 0.0));
  let dy = noise(slide + vec2f(0.0, e)) - noise(slide - vec2f(0.0, e));
  let fine = vec2f(at.x * 3.1, at.y * 0.8 + time * 1.5);
  let fx = (noise(fine + vec2f(e, 0.0)) - noise(fine - vec2f(e, 0.0))) * smoothstep(0.16, 0.03, px);
  let thick = on * (0.35 + 0.65 * smoothstep(0.35, 0.7, sheet));
  let side = normalize(cross(vec3f(0.0, 1.0, 0.0), geo) + vec3f(1e-5));
  let up = cross(geo, side);
  var n = geo + look.tilt * (1.0 - 0.6 * thick);
  n += (side * (dx * 0.34 + fx * 0.16) + up * dy * 0.2) * thick;
  n = normalize(n);
  var base = look.base * (1.0 - 0.13 * thick);
  if row(0u).x == 1.0 {
    // Copper: what it mirrors, dark room above and bright water below, in its own colour.
    let r = reflect(to / far, normalize(geo + look.tilt * 0.7));
    let seen = smoothstep(0.0, -0.7, r.y) * 0.8 + smoothstep(-0.05, 0.4, r.y) * smoothstep(0.95, 0.4, r.y) * 1.1;
    base *= 0.4 + seen;
  }
  // Light nets that the water throws up at the wall, near the surface.
  let glow = net(vec2f(at.x, level * 1.6) * 0.6, time) * smoothstep(4.0, 0.2, level) * row(2u).w;
  base *= 1.0 + glow * 0.2;
  // Shade under the lip and just over the water.
  let ao = mix(0.72, 1.0, smoothstep(-0.1, 1.2, level));
  let mouth = smoothstep(0.0, 4.4, abs(p.x) - row(1u).x);
  return Painted(base, mix(look.rough, 0.05, thick * 0.8), n, ao * (1.0 - 0.75 * mouth), 0.0, 0.0, 0.25 + 0.7 * thick, false);
}

fn paint_figure(in: Varying) -> Painted {
  if row(0u).z < 1.5 {
    return water(in);
  }
  return wall(in);
}
