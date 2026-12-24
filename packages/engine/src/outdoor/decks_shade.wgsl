// What bridges and elevated railways look like at a pixel. After decks.wgsl and the helpers of surface.wgsl.
const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, -1.0, 1.0, 0.0, 0.0, 0.0),
);

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f, // see DeckVertex
  @location(3) @interpolate(flat) material: u32, // always 0
  @location(4) @interpolate(flat) look: u32,
  @location(5) previous_clip: vec4f, // prepass only
}
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}
fn vary(in: DeckVertex) -> Varying {
  var out: Varying;
  out.clip = g.view_proj * vec4f(in.position, 1.0);
  out.world = in.position;
  out.normal = in.normal;
  out.object = in.object;
  out.look = in.look;
  return out;
}

// Share of a pixel of width `t` around x (metres) inside a..b.
fn within(x: f32, a: f32, b: f32, t: f32) -> f32 {
  return saturate((min(x + 0.5 * t, b) - max(x - 0.5 * t, a)) / t);
}
// The same for a line of `width` at every multiple of `period`.
fn lines(x: f32, period: f32, width: f32, t: f32) -> f32 {
  let q = (fract(x / period + 0.5) - 0.5) * period;
  let fine = within(q, -0.5 * width, 0.5 * width, t);
  return mix(fine, width / period, smoothstep(0.35, 0.7, t / period));
}
// Noise of features `size` metres wide, flat once a pixel is as large. `grains` is the ground's (streets_paint.wgsl).
fn grain(p: vec2f, size: f32, t: f32) -> f32 {
  let turned = mat2x2f(0.8, 0.6, -0.6, 0.8) * p / size;
  return mix(noise(turned + size * 17.0), 0.5, smoothstep(0.3, 1.0, t / size));
}
fn grains(p: vec2f, size: f32, t: f32) -> f32 {
  return 0.5 * grain(p, size, t) + 0.3 * grain(p, size * 0.41, t) + 0.2 * grain(p, size * 0.17, t);
}

const WHITE = vec3f(0.62, 0.61, 0.58);
const YELLOW = vec3f(0.6, 0.37, 0.05);

struct Coat {
  base: vec3f,
  rough: f32,
}

// A bridge of a European town: all paint white.
fn europe_top(p: vec2f, u: f32, v: f32, half: f32, kind: u32, t: vec3f) -> Coat {
  var c = vec3f(1.0, 0.985, 0.95) * 0.075 * (0.8 + 0.3 * grains(p, 27.0, t.z) + 0.16 * grains(p, 2.1, t.z));
  let a = abs(v);
  var white = 0.0;
  if kind < 3u && half > 5.0 {
    white = within(a, 1.35, 1.55, t.y) + within(a, half - 2.5, half - 2.2, t.y)
      + within(a, 4.8, 4.95, t.y) * lines(u, 18.0, 6.0, t.x);
    c = mix(c, vec3f(0.3, 0.3, 0.31), within(a, -1.0, 1.1, t.y));
  } else if kind < 3u {
    white = within(a, half - 0.55, half - 0.35, t.y);
  } else if kind <= 6u && half > 7.0 {
    white = within(a, 0.09, 0.2, t.y) + within(a, select(3.5, 6.5, half > 9.0), select(3.62, 6.62, half > 9.0), t.y) * lines(u, 9.0, 3.0, t.x);
  } else if kind <= 6u && half > 3.25 {
    white = within(a, -1.0, 0.06, t.y) * lines(u, 9.0, 3.0, t.x);
  }
  if kind < 8u {
    c = mix(c, c * 1.8, within(a, half - 0.3, half, t.y));
  }
  c = mix(c, WHITE, saturate(white) * (0.6 + 0.4 * grains(p, 1.1, t.z)));
  return Coat(c, 0.88);
}

fn asphalt_top(p: vec2f, u: f32, v: f32, half: f32, kind: u32, t: vec3f) -> Coat {
  // As the ground's, so that ramps go over into the street.
  let block = noise(p / 97.0 + 40.0);
  let age = saturate(0.55 * block + 0.6 * noise(p / 31.0) - 0.05 + f32(kind < 3u) * 0.35);
  var c = vec3f(1.0, 0.985, 0.96) * mix(0.052, 0.115, age)
    * (0.72 + 0.4 * grains(p, 23.0, t.z) + 0.22 * grains(p, 1.7, t.z));
  let worn = 0.45 + 0.55 * smoothstep(0.25, 0.6, grains(p, 1.1, t.z) * 0.6 + 0.4 * grains(p, 14.0, t.z));
  let highway = kind < 3u;
  let rim = 0.6;
  let lanes = max(round((half - rim) * 2.0 / 3.3), 1.0);
  let lane = (half - rim) * 2.0 / lanes;
  let q = (v + half - rim) / lane;
  let across = (fract(q) - 0.5) * lane;
  let driven = within(v, rim - half, half - rim, t.y) * (1.0 - smoothstep(0.8, 2.0, t.z));
  c *= 1.0 - 0.18 * driven * exp(-across * across * 5.0);
  var white = 0.0;
  var yellow = 0.0;
  if kind <= 6u {
    let at = round(q);
    let inner = at > 0.5 && at < lanes - 0.5;
    if inner && (highway || abs(at * 2.0 - lanes) >= 1.1) {
      white = within((q - at) * lane, -0.065, 0.065, t.y) * lines(u, 12.0, 3.0, t.x);
    }
    if highway {
      yellow = within(v, -half + 0.7, -half + 0.88, t.y);
      white += within(v, half - 0.88, half - 0.7, t.y);
    } else {
      yellow = within(abs(v), 0.1, 0.22, t.y);
    }
  }
  c = mix(c, WHITE, saturate(white) * worn);
  c = mix(c, YELLOW, saturate(yellow) * worn);
  return Coat(c, 0.88);
}

fn concrete(p: vec3f, u: f32, dy: f32, upright: f32, t: vec3f) -> Coat {
  // Stains over a metre and ten; on upright faces they run down.
  let flat_to = vec2f(p.x + p.z, mix(p.z - p.x, p.y * 2.0, upright));
  var c = vec3f(0.27, 0.262, 0.245) * (0.7 + 0.35 * grains(flat_to, 7.0, t.z) + 0.25 * grains(flat_to, 0.9, t.z));
  c *= 1.0 - 0.45 * lines(u, 24.0, 0.07, t.x);
  let drip = mix(smoothstep(0.55, 0.85, noise(vec2f(u * 2.3, p.y * 0.12))), 0.16, smoothstep(0.15, 0.6, t.x));
  c *= 1.0 - 0.5 * upright * drip * (0.45 + 0.55 * saturate(-dy));
  return Coat(c, 0.88);
}

fn steel(p: vec3f, u: f32, dy: f32, part: u32, t: vec3f) -> Coat {
  // One colour over whole neighbourhoods; posts are always green.
  let rusty = smoothstep(0.56, 0.62, noise(p.xz / 350.0 + 5.0)) * f32(part != POST);
  var c = mix(vec3f(0.05, 0.095, 0.065), vec3f(0.17, 0.08, 0.042), rusty);
  let patchy = grains(vec2f(p.x + p.z, p.y * 1.7), 2.5, t.z);
  c = mix(c, vec3f(0.13, 0.055, 0.025), smoothstep(0.6, 0.78, patchy) * 0.7) * (0.75 + 0.5 * patchy);
  if part == GIRDER {
    // Stiffeners and two rows of rivets.
    c *= 1.0 + 0.5 * lines(u, 1.5, 0.09, t.x) - 0.4 * lines(u - 0.1, 1.5, 0.08, t.x);
    let rows = within(dy, -1.12, -1.07, t.y) + within(dy, -0.1, -0.05, t.y);
    c *= 1.0 + 0.9 * rows * lines(u, 0.16, 0.06, t.x);
    c *= 1.0 + 0.35 * (within(dy, -1.2, -1.02, t.y) + within(dy, -0.15, 0.08, t.y));
  }
  return Coat(c, 0.55);
}

fn surface(in: Varying) -> Surface {
  let kind = in.look & 0xffu;
  let width = f32((in.look >> 8u) & 0xffu) * 0.25;
  let part = (in.look >> 16u) & 0x7u;
  let europe = (in.look & 0x80000u) != 0u;
  let u = in.object.x;
  let v = in.object.y;
  let dy = in.object.z;
  // Widths of a pixel: along, across or up, and on the whole.
  let px = length(fwidth(in.world));
  let flat_face = abs(in.normal.y) > 0.5;
  let t = max(vec3f(fwidth(u), select(fwidth(dy), fwidth(v), flat_face), px * 0.7), vec3f(1e-4));
  let top = in.normal.y > 0.5;
  let upright = 1.0 - smoothstep(0.3, 0.7, abs(in.normal.y));
  let rail = kind == RAIL;
  material = materials[0];
  var coat: Coat;
  if part == DECK && top && !rail && europe {
    coat = europe_top(in.world.xz, u, v, width * 0.5, kind, t);
  } else if part == DECK && top && !rail {
    coat = asphalt_top(in.world.xz, u, v, width * 0.5, kind, t);
  } else if (part == PARAPET && europe && !rail) || part == PAVED {
    // The pavement: flags behind a kerb.
    coat = concrete(in.world, u, dy, upright, t);
    if top {
      let d = abs(v) - width * 0.5;
      let row = floor(d / 0.4);
      let joint = max(lines(d, 0.4, 0.015, t.y), lines(u + 0.3 * row, 0.6, 0.015, t.x));
      let own = mix(hash2(vec2i(vec2f(floor((u + 0.3 * row) / 0.6), row))), 0.5, smoothstep(0.1, 0.3, t.z));
      let c = 0.23 * (0.9 + 0.2 * own + 0.3 * (grains(in.world.xz, 8.0, t.z) - 0.5)) * (1.0 - 0.3 * joint);
      coat.base = mix(vec3f(0.99, 0.985, 0.96) * c, vec3f(0.34, 0.33, 0.31), within(d, -1.0, 0.18, t.y));
    }
  } else if part == DECK && top {
    // Sleepers over the dark of the open structure, two rails.
    let bed = within(abs(v), -1.0, 1.3, t.y);
    let sleeper = lines(u, 0.61, 0.24, t.x) * bed;
    let line = lines(abs(v) - 0.72, 100.0, 0.09, t.y);
    var c = vec3f(0.028, 0.025, 0.022) * (0.6 + 0.8 * grains(in.world.xz, 1.0, t.z));
    c = mix(c, vec3f(0.095, 0.072, 0.052), sleeper);
    c = mix(c, vec3f(0.27, 0.23, 0.2), line);
    coat = Coat(c, mix(0.92, 0.35, line));
  } else if rail {
    coat = steel(in.world, u, dy, part, t);
  } else {
    coat = concrete(in.world, u, dy, upright, t);
    if part == DECK && upright > 0.5 {
      // The shadow line under the edge of the slab.
      coat.base *= 1.0 - 0.35 * within(dy, -0.3, -0.18, t.y);
    }
  }
  var base = coat.base;
  var rough = coat.rough;
  let wet = g.wetness * select(0.5, 1.0, top);
  base *= 1.0 - 0.45 * wet;
  rough = mix(rough, select(0.45, 0.14, top), wet);
  if top && day.lying > 0.0 {
    let lies = smoothstep(0.35, 0.65, day.lying * 1.6 - 0.35 + 0.5 * (noise(in.world.xz * 0.4) - 0.5));
    base = mix(base, vec3f(0.8, 0.83, 0.88), lies * 0.95);
    rough = mix(rough, 0.75, lies);
  }
  let night = g.lamps;
  if top && part == DECK && !rail && night > 0.0 {
    // A lamp every 32 m, on one side and then the other.
    let k = floor(u / 32.0);
    let lamp = vec2f((k + 0.5) * 32.0, (1.0 - 2.0 * abs(k - 2.0 * floor(k * 0.5))) * width * 0.5);
    let d = vec2f(u, v) - lamp;
    let pool = mix(0.12 + 0.8 * exp(-dot(d, d) / 90.0), 0.34, smoothstep(8.0, 24.0, px));
    // The colours of the ground's lamps (streets.wgsl).
    let warm = mix(vec3f(1.0, 0.86, 0.68), vec3f(1.0, 0.6, 0.27), smoothstep(0.55, 0.7, noise(in.world.xz / 330.0)));
    material.emissive = base * warm * pool * night * 2.6;
  }
  let n = normalize(in.normal);
  return Surface(base, 0.0, n, widen(rough, dpdx(n), dpdy(n)), vec3f(0.04), 1.0, 0.05, 0.0);
}

@vertex
fn vs_deck(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  var out = vary(deck_vertex(vertex, instance));
  out.previous_clip = g.prev_view_proj * vec4f(out.world, 1.0);
  return out;
}
