// The ground from wall to wall: one sheet along the road. After track.wgsl.
@group(1) @binding(4) var<storage, read> points: array<vec4f>; // two each: place and d, normal and s
struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f,
  @location(3) @interpolate(flat) material: u32,
  @location(4) place: vec2f, // d, s
  @location(5) previous_clip: vec4f, // prepass only
}
fn sheet(vertex: u32) -> Varying {
  let a = points[vertex * 2u];
  let b = points[vertex * 2u + 1u];
  var out: Varying;
  out.world = a.xyz;
  out.clip = g.view_proj * vec4f(a.xyz, 1.0);
  out.normal = b.xyz;
  out.object = a.xyz;
  out.place = vec2f(a.w, b.w);
  return out;
}
@vertex
fn vs_track(@builtin(vertex_index) vertex: u32) -> Varying {
  return sheet(vertex);
}
@vertex
fn vs_track_prepass(@builtin(vertex_index) vertex: u32) -> Varying {
  var out = sheet(vertex);
  out.previous_clip = g.prev_view_proj * vec4f(out.world, 1.0);
  return out;
}

const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0),
);
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}

struct Stuff {
  base: vec3f,
  rough: f32,
  tilt: vec2f, // of the normal, along x and z
  height: f32,
  open: f32,
  shine: f32,
}
fn blend(a: Stuff, b: Stuff, t: f32) -> Stuff {
  return Stuff(
    mix(a.base, b.base, t), mix(a.rough, b.rough, t), mix(a.tilt, b.tilt, t), mix(a.height, b.height, t),
    mix(a.open, b.open, t), mix(a.shine, b.shine, t),
  );
}

fn add(a: Stuff, b: Stuff, w: f32) -> Stuff {
  return Stuff(
    a.base + b.base * w, a.rough + b.rough * w, a.tilt + b.tilt * w, a.height + b.height * w, a.open + b.open * w, a.shine + b.shine * w,
  );
}

struct Spot {
  xz: vec2f,
  dx: vec2f, // of xz, over the pixel
  dy: vec2f,
  s: f32,
  d: f32,
  long: f32, // metres of road that the pixel covers, along and across
  wide: f32,
  foot: f32, // its shorter side
  right: vec2f, // unit, in the world
  beyond: f32,
  line: vec4f,
  state: vec4f,
}

// A texture as relief: its colours as shares of its mean, so that the tone is ours.
fn relief(p: Spot, which: i32) -> Texel {
  material.layer = track.layers[which];
  let k = 1.0 / track.repeats[which];
  var t: Texel;
  if lean {
    t = texel(p.xz * k, p.dx * k, p.dy * k);
  } else {
    t = texel_varied(p.xz * k, p.dx * k, p.dy * k);
  }
  let mean = textureSampleLevel(albedo_map, material_sampler, vec2f(0.5), i32(material.layer), 20.0);
  t.albedo = vec4f(t.albedo.rgb / max(mean.rgb, vec3f(1e-3)), t.albedo.a);
  return t;
}

// Seven strokes; bit 0 top, then clockwise, 6 the middle. p: 0..1 across and up.
fn digit(n: u32, p: vec2f, wide: vec2f) -> f32 {
  var strokes = array<u32, 10>(0x3fu, 0x06u, 0x5bu, 0x4fu, 0x66u, 0x6du, 0x7du, 0x07u, 0x7fu, 0x6fu);
  let on = strokes[n % 10u];
  let q = p - 0.5;
  var ink = 0.0;
  let h = vec2f(0.1, 0.06); // half a stroke, across and up
  for (var i = 0u; i < 7u; i++) {
    if (on & (1u << i)) == 0u {
      continue;
    }
    var c = 0.0;
    if i == 0u || i == 3u || i == 6u {
      let y = select(select(0.0, -0.44, i == 3u), 0.44, i == 0u);
      c = band(q.y - y, h.y, wide.y) * band(q.x, 0.4, wide.x);
    } else {
      let x = select(-0.4, 0.4, i < 3u);
      let y = select(-0.22, 0.22, i == 1u || i == 5u);
      c = band(q.x - x, h.x, wide.x) * band(q.y - y, 0.22 + h.y, wide.y);
    }
    ink = max(ink, c);
  }
  return ink;
}

struct Marks {
  white: f32,
  black: f32, // of the finish line's squares
  burnt: f32,
}
// The finish line and the places of the grid.
fn marks_at(p: Spot, half_width: f32) -> Marks {
  var m = Marks(0.0, 0.0, 0.0);
  let on_road = 1.0 - within(p.beyond + track.line, p.wide);
  let s = select(p.s, p.s - track.length, p.s > 0.5 * track.length);
  if s > 14.0 || s < -(track.grid.x + track.grid.y * track.places + 6.0) {
    return m;
  }
  // Squares of 25 cm, four deep, between two white lines.
  if s > -1.5 && s < 3.0 {
    let depth = band(s - 0.5, 0.5, p.long);
    let cell = vec2f(p.d, s) / 0.25;
    let w = vec2f(p.wide, p.long) / 0.25;
    let i = 2.0 * (abs(fract((cell - 0.5 * w) * 0.5) - 0.5) - abs(fract((cell + 0.5 * w) * 0.5) - 0.5)) / max(w, vec2f(1e-3));
    m.black = depth * (0.5 - 0.5 * i.x * i.y) * on_road;
    m.white = max(depth, max(band(s + 0.2, 0.1, p.long), band(s - 1.2, 0.1, p.long))) * on_road;
  }
  let back = -s - track.grid.x;
  // From the last metre before a place to a dozen metres after it.
  for (var k = 0; k < 2; k++) {
    let slot = round(back / track.grid.y) + f32(k);
    if slot < 0.0 || slot >= track.places {
      continue;
    }
    let odd = u32(slot) & 1u;
    let middle = track.grid.z * track.grid.w * select(1.0, -1.0, odd == 1u);
    let u = p.d - middle;
    let v = slot * track.grid.y - back; // metres ahead of the car's middle
    // Black strips where the rear wheels have spun.
    let strips = band(abs(u) - 0.78, 0.17, p.wide + 0.05);
    m.burnt = max(m.burnt, strips * smoothstep(-2.1, -1.6, v) * (1.0 - smoothstep(0.0, 5.5 + 6.0 * random(i32(slot), 5), v)));
    if k > 0 {
      continue;
    }
    m.white = max(m.white, band(v - 2.9, 0.08, p.long) * band(u, 1.3, p.wide));
    m.white = max(m.white, band(v - 2.42, 0.48, p.long) * band(abs(u) - 1.22, 0.08, p.wide));
    // Its number stands on the outer side, to be read by who drives up to it.
    let outwards = sign(middle);
    let number = u32(slot) + 1u;
    let q = vec2f(u - outwards * 1.95, v - 2.0);
    if abs(q.x) < 0.7 && abs(q.y) < 0.8 {
      let size = vec2f(0.36, 1.1);
      let w = vec2f(p.wide, p.long) / size;
      let y = q.y / size.y + 0.5;
      if number >= 10u {
        m.white = max(m.white, digit(number / 10u, vec2f((q.x + 0.27) / size.x + 0.5, y), w));
        m.white = max(m.white, digit(number, vec2f((q.x - 0.27) / size.x + 0.5, y), w));
      } else {
        m.white = max(m.white, digit(number, vec2f(q.x / size.x + 0.5, y), w));
      }
    }
  }
  return m;
}

// Asphalt with its history. `racing`: 1 on the road itself, 0 beside it.
fn asphalt(p: Spot, half_width: f32, racing: f32) -> Stuff {
  let t = relief(p, 0);
  let grain = seen(0.02, p.foot);
  // Sheets were laid in lanes, and long pieces of road were laid anew in other years.
  let lane_at = (p.d + 0.05 * (noise(vec2f(p.s * 0.4, 3.0)) - 0.5)) / 4.1 + 20.5;
  let lane = i32(floor(lane_at));
  let along = p.s + 240.0 * random(lane, 3);
  let piece = i32(floor(along / 240.0));
  let year = i32(floor((p.s + 90.0) / 610.0));
  var age = saturate(0.55 * random(year, 17) + 0.45 * random(piece, lane * 7) + 0.15);
  age = mix(0.9, age, racing);
  let broad = noise(p.xz / 11.0) * 0.6 + noise(p.xz / 3.1 + 40.0) * 0.4;
  var tone = mix(0.047, 0.098, age) * (0.86 + 0.28 * broad);
  var rough = mix(0.76, 0.9, age);
  var tar = 0.0;

  // Seams between the lanes and across them, poured with bitumen here and there.
  let seam = abs(fract(lane_at) - 0.5) - 0.5;
  let poured = smoothstep(0.45, 0.6, noise(vec2f(p.s * 0.06, f32(lane) * 3.1)));
  let wander = 0.02 * (noise(vec2f(p.s * 2.0, 1.0)) - 0.5);
  tar = max(tar, band(seam * 4.1 + wander, mix(0.006, 0.03, poured), p.wide) * mix(0.5, 0.95, poured));
  let joint = (fract(along / 240.0) - 0.5);
  tar = max(tar, band((0.5 - abs(joint)) * 240.0 + wander, 0.025, p.long) * 0.8);
  if !lean {
    // Pieces sawn out and filled.
    let cell = i32(floor(p.s / 33.0));
    let pick = random(cell, lane * 3 + 50);
    if pick < 0.16 {
      let size = vec2f(0.7 + 0.9 * random(cell, lane + 90), 1.0 + 5.0 * random(cell, lane + 70));
      let centre = vec2f(0.5 + 0.1 * (pick / 0.16 - 0.5), 0.25 + 0.5 * random(cell, lane + 30));
      let q = abs(vec2f(fract(lane_at) - centre.x, fract(p.s / 33.0) - centre.y) * vec2f(4.1, 33.0)) - size;
      let inside = within(-q.x, p.wide) * within(-q.y, p.long);
      tone = mix(tone, mix(0.04, 0.085, random(cell, lane + 11)), inside * 0.85);
      let rim = max(
        band(q.x, 0.028, p.wide) * within(0.03 - q.y, p.long), band(q.y, 0.028, p.long) * within(0.03 - q.x, p.wide),
      );
      tar = max(tar, rim * 0.95);
    }
    // A crack here and there, along the road or across it, some sealed with a brush.
    let part = i32(floor(p.s / 26.0));
    let luck = random(part, lane * 5 + 400);
    if luck < 0.045 * age {
      let u = fract(p.s / 26.0) * 26.0 - 13.0;
      let v = (fract(lane_at) - 0.5) * 4.1;
      let across = random(part, lane + 420) > 0.6;
      let run = select(u, v, across);
      let long = select(3.0 + 6.0 * random(part, lane + 440), 1.6, across);
      let bent = (noise(vec2f(run * 0.7, luck * 900.0)) - 0.5) * 1.1 + (noise(vec2f(run * 3.7, luck * 700.0)) - 0.5) * 0.16;
      let gap = select(v, u, across) - bent * select(1.0, 0.5, across);
      let fades = 1.0 - smoothstep(0.7 * long, long, abs(run));
      let brushed = random(part, lane + 460) > 0.6;
      tar = max(tar, band(gap, select(0.003, 0.009, brushed), p.foot) * fades * select(0.7, 0.5, brushed));
    }
  }
  var base = vec3f(tone) * mix(vec3f(0.95, 0.985, 1.05), vec3f(1.06, 1.0, 0.92), 0.65 * age + 0.35 * broad);
  // Stones show where the bitumen is worn off.
  base *= mix(vec3f(1.0), t.albedo.rgb, 0.85);
  base = mix(base, vec3f(0.016, 0.016, 0.018), tar);
  rough = max(rough, mix(rough, 0.86, tar));

  // Rubber: a dark groove on the ideal line, broadest and blackest where they brake and turn.
  let off = p.d - p.line.x;
  let turn = saturate(abs(p.line.w) * 55.0);
  let brake = p.line.z;
  let loaded = saturate(0.34 + 0.5 * brake + 0.4 * turn);
  let ragged = noise(vec2f(p.d * 2.1, p.s * 0.035)) - 0.5;
  let streaks = noise(vec2f(p.d * 13.0, p.s * 0.09)) * 0.55 + noise(vec2f(p.d * 31.0 + 7.0, p.s * 0.21)) * 0.45;
  let reach = mix(1.25, 2.1, max(brake, turn));
  let groove = exp(-pow(abs(off + ragged * 0.9) / reach, 2.4));
  let tracks = 0.72 + 0.28 * exp(-pow((abs(off) - 0.78) / 0.32, 2.0));
  var rubber = groove * tracks * loaded * (0.6 + 0.8 * mix(0.5, streaks, seen(0.08, p.wide))) * (0.8 + 0.4 * p.state.z);
  if !lean || p.foot < 0.2 {
    // Locked and sliding tyres: pairs that begin suddenly and bend out of the line.
    for (var k = 0; k < 4; k++) {
      let cell_long = 37.0 + 11.0 * f32(k);
      let at = p.s / cell_long + 0.37 * f32(k);
      let id = i32(floor(at));
      let r = random(id, 200 + k * 9);
      if r > 0.25 + 0.75 * max(brake, 0.8 * turn) {
        continue;
      }
      let u = fract(at) * cell_long;
      let from_ = 2.0 + 8.0 * random(id, 210 + k);
      let long = 7.0 + (cell_long - 16.0) * random(id, 220 + k);
      let share = (u - from_) / long;
      let bow = (random(id, 230 + k) - 0.5) * 2.6 + (random(id, 240 + k) - 0.5) * 2.2 * share * share;
      let x = off - bow;
      // One wheel, or both of an axle.
      let both = random(id, 250 + k) > 0.45;
      let strip = select(x - 0.78, abs(x) - 0.78, both);
      let ink = band(strip, 0.15, p.wide + 0.03) * smoothstep(0.0, 0.02, share) * (1.0 - smoothstep(0.55, 1.0, share));
      let ribs = 0.75 + 0.25 * cos(strip * 62.0) * seen(0.08, p.wide);
      rubber = max(rubber, rubber * 0.5 + ink * ribs * (0.35 + 0.5 * r + 0.25 * brake));
    }
  }
  rubber = saturate(rubber) * racing;
  // Slid over the stones, not into the gaps between them.
  rubber *= mix(1.0, 0.72 + 0.45 * t.albedo.a, grain);
  base = mix(base, vec3f(0.0145, 0.0145, 0.016), 0.88 * rubber);
  // Never smoother than the asphalt: against a low sun a smooth streak glares white.
  rough = max(rough, mix(rough, 0.88, rubber));

  // Crumbs of tyres lie where nobody drives, outside of the bends.
  let outer = -sign(p.line.w) * off;
  let crumbs = racing * saturate(turn * smoothstep(1.7, 3.0, outer) + 0.25 * smoothstep(2.6, 4.2, abs(off)) * brake + p.state.w * 0.3);
  let far_crumbs = 0.16 * crumbs;
  var speck = 0.0;
  if p.foot < 0.03 && crumbs > 0.02 {
    let q = p.xz / 0.055;
    let c = vec2i(floor(q));
    let h = hash2(c + 5);
    let at = fract(q) - vec2f(0.3 + 0.4 * hash2(c + 91), 0.3 + 0.4 * hash2(c + 191));
    let r = length(at * vec2f(1.0, 1.8)) - (0.1 + 0.16 * h);
    speck = step(1.0 - 0.5 * crumbs, h) * within(-r, p.foot / 0.055) * seen(0.045, p.foot);
  }
  base = mix(base, vec3f(0.02), max(speck, far_crumbs * (1.0 - seen(0.045, p.foot) * 0.7)));
  // Dust blown to the edges, and carried back by wheels that were beside the road.
  let edge = exp(-abs(p.beyond) / 0.55) * (0.35 + 0.5 * broad);
  base = mix(base, vec3f(0.155, 0.125, 0.09), edge * mix(0.5, 0.32, racing));

  let bumps = vec2f(noise(p.xz / 1.9), noise(p.xz / 1.9 + 60.0)) - 0.5;
  let worn = 1.0 - 0.3 * rubber - 0.4 * tar;
  let tilt = slope(t.data) * mix(0.75, 1.0, age) * worn + bumps * 0.016;
  return Stuff(base, rough, tilt, t.albedo.a, mix(1.0, t.data.a, 0.7), 1.0 - 0.65 * max(rubber, tar));
}

// Paint on asphalt: chipped, grey from tyres.
fn painted(under: Stuff, p: Spot, color: vec3f, cover: f32, dirt: f32) -> Stuff {
  let chips = noise(p.xz * 9.0) * 0.5 + noise(p.xz * 31.0) * 0.25 + 0.25 * under.height;
  let left = cover * mix(0.93, smoothstep(0.2, 0.36, chips + 0.12 * (1.0 - dirt)), 0.8 * seen(0.1, p.foot) + 0.1);
  let grime = 1.0 - dirt * (0.35 + 0.35 * noise(p.xz * vec2f(1.3, 1.1)));
  var out = under;
  out.base = mix(under.base, color * grime * (0.93 + 0.1 * under.height), left);
  out.rough = mix(under.rough, 0.55, left);
  out.tilt = under.tilt * (1.0 - 0.55 * left);
  return out;
}

fn gravel(p: Spot) -> Stuff {
  let t = relief(p, 1);
  let coarse = noise(p.xz / 0.9) * 0.5 + noise(p.xz / 5.0 + 20.0) * 0.5;
  // Raked along the road, not quite straight.
  let swing = 0.22 * (noise(vec2f(p.s * 0.11, p.beyond * 0.2)) - 0.5);
  let phase = 6.2832 * (p.beyond + swing) / 0.46;
  let furrow = seen(0.4, p.wide) * (0.55 + 0.45 * coarse);
  let rise = sin(phase);
  var base = track.gravel * (0.8 + 0.4 * coarse) * t.albedo.rgb;
  base *= 1.0 + 0.2 * rise * furrow;
  let across = 0.42 * cos(phase) * furrow;
  return Stuff(base, 0.93, slope(t.data) - p.right * across, t.albedo.a, mix(0.55, 1.0, t.data.a) * (1.0 + 0.2 * min(rise, 0.0) * furrow), 0.45);
}

fn grass(p: Spot, hard: f32, from_eye: vec3f) -> Stuff {
  let t = relief(p, 2);
  var base = grass_color(p.xz, p.beyond) * mix(vec3f(1.0), t.albedo.rgb, 0.8);
  let load = saturate(abs(p.line.w) * 45.0 + 0.5 * p.line.z);
  let torn = torn_at(p.xz, p.beyond, hard, load);
  let clods = 0.65 + 0.7 * noise(p.xz * 6.0) * mix(1.0, 1.5 * t.albedo.a, seen(0.05, p.foot));
  base *= 1.0 - 0.3 * blades_at(vec3f(p.xz.x, g.camera.y - 1.0, p.xz.y));
  base = mix(base, SOIL * clods, torn * 0.9);
  return Stuff(base, 0.92, slope(t.data) * 0.8, t.albedo.a, mix(0.6, 1.0, t.data.a), mix(0.35, 0.6, torn) * low_down(from_eye));
}

fn concrete(p: Spot) -> Stuff {
  let t = relief(p, 3);
  let slab = max(band(abs(fract(p.s / 5.0) - 0.5) - 0.5, 0.0025, p.long / 5.0), 0.0);
  let stains = 0.8 + 0.35 * noise(p.xz / 2.7);
  return Stuff(vec3f(0.3, 0.29, 0.265) * stains * t.albedo.rgb * (1.0 - 0.7 * slab), 0.85, slope(t.data) * 0.7, t.albedo.a, 1.0, 1.0);
}

// Precast blocks in two colours, with ribs that tyres hum on.
fn kerb(p: Spot, high: f32) -> Stuff {
  let t = relief(p, 3);
  let block = p.s / 2.0;
  let which = i32(floor(block));
  let w = p.long / 2.0;
  let first = band(abs(fract(block * 0.5) - 0.5) - 0.5, 0.25, w * 0.5);
  let joint = band(abs(fract(block) - 0.5) - 0.5, 0.004, w);
  let share = p.beyond / track.kerb;
  // Ribs: a slow rise and a steep fall every 20 cm, only on the climbing side.
  let rib = fract(p.s / 0.2);
  let ribs = seen(0.2, p.long) * smoothstep(0.02, 0.1, share) * (1.0 - smoothstep(0.55, 0.62, share));
  let climb = select(0.14, -0.75, rib > 0.84) * ribs;
  let old = 0.75 + 0.35 * random(which, 300);
  var color = mix(track.kerb_b, track.kerb_a, first) * old;
  // Tyres have wiped the inner half black; paint has gone where they land.
  let load = saturate(0.25 + abs(p.line.w) * 50.0);
  let smear = noise(vec2f(p.beyond * 9.0, p.s * 0.22)) * 0.6 + noise(vec2f(p.beyond * 23.0, p.s * 0.7)) * 0.4;
  let wiped = load * smoothstep(0.3, 0.8, smear + 0.25 - 0.55 * share);
  let chips = noise(p.xz * 7.0) * 0.6 + noise(p.xz * 27.0) * 0.4;
  let bare = smoothstep(0.68, 0.76, chips + 0.12 * load * (1.0 - share)) * seen(0.12, p.foot);
  color = mix(color, vec3f(0.27, 0.26, 0.24) * t.albedo.rgb, bare);
  color = mix(color, vec3f(0.03, 0.03, 0.032), 0.72 * wiped * (1.0 - 0.3 * ribs));
  color *= 1.0 - 0.75 * joint;
  color *= 1.0 - 0.45 * ribs * smoothstep(0.8, 0.84, rib) * (1.0 - smoothstep(0.92, 1.0, rib));
  // Dirt in the corner behind the crown.
  color = mix(color, SOIL * 1.2, 0.5 * smoothstep(0.8, 1.02, share) * smoothstep(0.3, 0.7, smear));
  let ahead = vec2f(p.right.y, -p.right.x);
  return Stuff(color, mix(0.52, 0.8, max(bare, wiped)), slope(t.data) * 0.4 - ahead * climb, 0.6, 1.0, 1.0);
}

// The share of a pixel that is this ground, out of its softened share of the map.
fn cut(share: f32, change: f32) -> f32 {
  return saturate((share - 0.5) / max(change, 0.01) + 0.5);
}

fn guide_color(p: Spot) -> vec4f {
  let ahead = fract((p.s - track.own_s) / track.length + 0.02) * track.length - 0.02 * track.length;
  let there = smoothstep(5.0, 14.0, ahead) * (1.0 - smoothstep(160.0, 260.0, ahead));
  if there <= 0.0 {
    return vec4f(0.0);
  }
  let x = abs(p.d - p.line.x);
  let arrow = band(fract((p.s + 0.9 * x) / 3.0) - 0.5, 0.27, p.long / 3.0);
  // Too fast for the place by how much, after braking as hard as one can on the way there.
  let v = track.own_speed;
  let arrives = sqrt(max(v * v - 2.0 * 34.0 * max(ahead - 8.0, 0.0), 0.0));
  let much = max(arrives / max(p.line.y, 1.0) - 1.0, 0.0) * 9.0 + p.line.z * smoothstep(0.93, 1.0, v / max(p.line.y, 1.0)) * 0.9;
  let color = mix(mix(vec3f(0.03, 0.62, 0.12), vec3f(0.9, 0.55, 0.02), saturate(much)), vec3f(0.85, 0.03, 0.015), saturate(much - 1.0));
  return vec4f(color, there * arrow * within(0.42 - x, p.wide) * 0.8 * track.guide);
}

fn surface(in: Varying) -> Surface {
  let geo = normalize(in.normal);
  let from_eye = normalize(in.world - g.camera);
  material = materials[0];
  var p: Spot;
  p.xz = in.world.xz;
  p.d = in.place.x;
  p.s = in.place.y;
  // Derivatives come first: what follows branches.
  p.dx = dpdx(p.xz);
  p.dy = dpdy(p.xz);
  let d_step = vec2f(dpdx(p.d), dpdy(p.d));
  let s_step = vec2f(dpdx(p.s), dpdy(p.s));
  p.wide = abs(d_step.x) + abs(d_step.y);
  p.long = abs(s_step.x) + abs(s_step.y);
  let sides = vec2f(length(p.dx), length(p.dy));
  p.foot = max(min(sides.x, sides.y), max(sides.x, sides.y) * 0.125);
  let det = p.dx.x * p.dy.y - p.dx.y * p.dy.x;
  let rise = vec2f(d_step.x * p.dy.y - d_step.y * p.dx.y, d_step.y * p.dx.x - d_step.x * p.dy.x) * sign(det);
  p.right = rise * inverseSqrt(max(dot(rise, rise), 1e-20));

  let is_right = p.d >= 0.0;
  let shape = fact(p.s, 0);
  let half_width = select(shape.x, shape.y, is_right);
  let high = select(shape.z, shape.w, is_right);
  p.beyond = abs(p.d) - half_width;
  p.line = fact(p.s, 1);
  p.state = state_at(p.s);
  // No edge between two grounds is straight.
  let fringe = (noise(p.xz * 1.1) - 0.5) * 0.34 + (noise(p.xz * 6.1) - 0.5) * 0.14;
  let shares = cover_at(p.s, p.beyond, is_right);
  let change = min(fwidth(shares), vec4f(0.5));
  let hard = shares.r + shares.b + shares.a;
  let hard_change = min(fwidth(hard), 0.5);

  let on_road = 1.0 - within(p.beyond, p.wide);
  let kerbed = within(p.beyond, p.wide) * (1.0 - within(p.beyond - track.kerb, p.wide)) * step(0.004, high);
  var out_stuff = Stuff(vec3f(0.0), 0.9, vec2f(0.0), 0.5, 1.0, 1.0);
  var paint_here = 0.0;
  if on_road < 1.0 && kerbed < 1.0 {
    let soft = shares.g;
    var w = vec3f(
      cut(hard, hard_change),
      cut(soft + 0.10 * fringe, change.g),
      cut(1.0 - hard - soft + 0.16 * fringe, hard_change + change.g),
    );
    w /= max(w.x + w.y + w.z, 1e-3);
    var sum = Stuff(vec3f(0.0), 0.0, vec2f(0.0), 0.0, 0.0, 0.0);
    if w.x > 0.004 {
      var s = asphalt(p, half_width, 0.0);
      if shares.a > 0.02 {
        s = blend(s, concrete(p), cut(shares.a, change.a));
      }
      paint_here = cut(shares.b, change.b);
      if paint_here > 0.0 {
        let u = (p.s + 0.75 * p.beyond) / 3.2;
        let stripe = band(abs(fract(u) - 0.5) - 0.5, 0.25, (p.long + 0.75 * p.wide) / 3.2);
        s = painted(s, p, mix(track.paint_b, track.paint_a, stripe), paint_here, 0.6);
      }
      // Stones thrown onto it.
      let thrown = shares.g * 2.0;
      if thrown > 0.02 && p.foot < 0.04 {
        let q = p.xz / 0.07;
        let c = vec2i(floor(q));
        let h = hash2(c + 400);
        let r = length(fract(q) - 0.5) - 0.14 - 0.2 * h;
        s = blend(s, Stuff(track.gravel * (0.7 + 0.6 * h), 0.9, vec2f(0.0), 0.8, 1.0, 0.6), step(1.0 - 0.3 * thrown, hash2(c + 33)) * within(-r, p.foot / 0.07) * seen(0.06, p.foot));
      }
      sum = add(sum, s, w.x);
    }
    if w.y > 0.004 {
      sum = add(sum, gravel(p), w.y);
    }
    if w.z > 0.004 {
      sum = add(sum, grass(p, saturate(hard + 0.5 * shares.g + select(0.0, 0.5 * exp(-max(p.beyond - track.kerb, 0.0) / 0.5), high > 0.004)), from_eye), w.z);
    }
    out_stuff = sum;
  }
  if on_road > 0.0 {
    var road = asphalt(p, half_width, 1.0);
    let marks = marks_at(p, half_width);
    road.base = mix(road.base, vec3f(0.016), 0.75 * marks.burnt);
    // Lines along both edges: worn by those who cut, bright on the straights.
    let load = saturate(abs(p.line.w) * 40.0) * step(0.004, high);
    let close = exp(-pow((p.d - p.line.x) / 1.6, 2.0));
    let line = band(p.beyond + 0.5 * track.line, 0.5 * track.line, p.wide);
    road = painted(road, p, WHITE, line, saturate(0.25 + 0.6 * load + 0.4 * close));
    road = painted(road, p, WHITE * (1.0 - 0.97 * saturate(marks.black / max(marks.white, 0.01))), marks.white, 0.3 + 0.5 * marks.burnt);
    out_stuff = blend(out_stuff, road, on_road);
  }
  if kerbed > 0.0 {
    out_stuff = blend(out_stuff, kerb(p, high), kerbed);
  }

  let hint = guide_color(p);
  var base = mix(out_stuff.base, hint.rgb * 0.8, hint.a);
  material.emissive = hint.rgb * hint.a * 0.35;
  var rough = out_stuff.rough;
  var tilt = out_stuff.tilt;
  var n = geo;
  var puddle = 0.0;

  // Water. Asphalt, paint and kerbs carry a film, grass and gravel swallow it.
  let sealed = saturate(on_road + kerbed + cut(hard, hard_change));
  let dry_line = exp(-pow(abs(p.d - p.line.x + 0.8 * fringe) / 1.75, 4.0)) * on_road;
  let water = mix(p.state.x, p.state.y, dry_line);
  if water > 0.0 {
    let damp = smoothstep(0.0, 0.32, water + 0.12 * (noise(p.xz / 1.4) - 0.5) - 0.05);
    let steep = 1.0 - geo.y * geo.y;
    // Low places: hollows, and the lower edge of the road.
    let hollows = 0.6 * noise(p.xz / 5.2 + 80.0) + 0.27 * noise(p.xz / 1.5) + 0.13 * noise(vec2f(p.d * 1.7, p.s * 0.25));
    let level = hollows + (out_stuff.height - 0.5) * 0.12 * seen(0.05, p.foot) + 3.0 * steep
      - 0.1 * exp(-abs(p.beyond + 0.9) / 0.9);
    let filled = mix(0.02, 0.47, smoothstep(0.25, 1.0, water));
    let soft = 0.012 + 0.1 * p.foot;
    puddle = (1.0 - smoothstep(filled - soft, filled + soft, level)) * sealed * (1.0 - kerbed) * smoothstep(0.2, 0.3, water);
    base *= mix(1.0, mix(0.72, 0.5, sealed), damp);
    rough = mix(rough, mix(rough * 0.8, 0.4 - 0.16 * smoothstep(0.4, 1.0, water), sealed), damp);
    // The film fills the gaps between the stones.
    tilt *= 1.0 - 0.72 * damp * sealed * smoothstep(0.1, 0.7, water);
    base *= mix(1.0, 0.72, puddle);
    rough = mix(rough, 0.045, puddle);
    tilt *= 1.0 - 0.97 * puddle;
    if g.rain > 0.0 && p.foot < 0.05 {
      tilt += ripples(p.xz, g.time) * 0.3 * g.rain * mix(0.2 * damp * sealed, 1.0, puddle) * (1.0 - smoothstep(0.012, 0.05, p.foot));
    }
  }
  n = normalize(geo + vec3f(tilt.x, 0.0, tilt.y));

  shine = mix(out_stuff.shine, 1.0, puddle);
  var out: Surface;
  out.base = base;
  out.metallic = 0.0;
  out.normal = n;
  out.roughness = widen(rough, dpdx(n), dpdy(n));
  out.f0 = mix(vec3f(0.04), vec3f(0.022), puddle);
  out.occlusion = mix(out_stuff.open, 1.0, puddle);
  out.coat_roughness = 0.05;
  out.puddle = puddle;
  return out;
}
