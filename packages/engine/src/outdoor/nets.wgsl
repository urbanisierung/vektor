// Nets of cord. The meshes are drawn by coverage, so that far away they fade to an even veil. Premultiplied
// over the finished picture.
struct Net {
  color: vec3f,
  cord: f32, // diameter, metres
  size: f32, // of a mesh, metres
  columns: u32,
  rows: u32,
  sway: f32, // metres per metre a second of wind
  cells: vec2f, // meshes per quad
  wind: vec2f,
}
@group(1) @binding(0) var<uniform> net: Net;
@group(1) @binding(1) var<storage, read> points: array<f32>;
@group(1) @binding(2) var fog_volume: texture_3d<f32>;

struct Seen {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) along_u: vec3f,
  @location(2) along_v: vec3f,
  @location(3) uv: vec2f, // metres of cloth
}

fn point(i: u32, j: u32) -> vec3f {
  let at = (j * net.columns + i) * 3u;
  return vec3f(points[at], points[at + 1u], points[at + 2u]);
}

@vertex
fn vs(@builtin(vertex_index) vertex: u32) -> Seen {
  let i = vertex % net.columns;
  let j = vertex / net.columns;
  var p = point(i, j);
  let tu = point(min(i + 1u, net.columns - 1u), j) - point(max(i, 1u) - 1u, j);
  let tv = point(i, min(j + 1u, net.rows - 1u)) - point(i, max(j, 1u) - 1u);
  let blow = length(net.wind);
  if net.sway > 0.0 && blow > 0.0 {
    // The edges are held, the middle gives.
    let n = normalize(cross(tu, tv) + vec3f(0.0, 1e-6, 0.0));
    let free = sin(PI * f32(i) / f32(net.columns - 1u)) * sin(PI * f32(j) / f32(net.rows - 1u));
    let gust = 0.6 * sin(g.time * 1.7 + p.x * 0.9 + p.z * 1.3) + 0.4 * sin(g.time * 2.9 + p.y * 2.1 + p.z * 2.3)
      + 0.5 * dot(net.wind, n.xz) / blow;
    p += n * (net.sway * blow * free * gust);
  }
  let uv = vec2f(f32(i), f32(j)) * net.cells * net.size;
  return Seen(g.view_proj * vec4f(p, 1.0), p, tu, tv, uv);
}

// Length of cord from 0 to x; one cord centred on 0. nets.ts holds a copy.
fn cord_to(x: vec2f) -> vec2f {
  let y = x + 0.5 * net.cord;
  let n = floor(y / net.size);
  return n * net.cord + min(y - n * net.size, vec2f(net.cord));
}
// Share of a pixel `w` wide that the cords across each axis cover.
fn line_cover(x: vec2f, w: vec2f) -> vec2f {
  let box_ = (cord_to(x + 0.5 * w) - cord_to(x - 0.5 * w)) / w;
  return mix(box_, vec2f(net.cord / net.size), smoothstep(vec2f(0.5), vec2f(1.0), w / net.size));
}

// Light on a thread from `l`: some of it at any angle, half from behind the cloth.
fn threaded(n: vec3f, l: vec3f) -> f32 {
  let c = dot(n, l);
  return 0.3 + 0.7 * select(-0.5 * c, c, c > 0.0);
}

@fragment
fn fs(in: Seen) -> @location(0) vec4f {
  let w = max(fwidth(in.uv), vec2f(1e-5));
  let cover = line_cover(in.uv, w);
  var alpha = 1.0 - (1.0 - cover.x) * (1.0 - cover.y);
  // Near by: a round thread with knots.
  let off = in.uv - round(in.uv / net.size) * net.size;
  let wide = max(w.x, w.y);
  let detail = saturate(net.cord / wide - 0.7);
  let knot = saturate((net.cord * 0.9 - length(off)) / wide + 0.5) * detail;
  alpha = max(alpha, knot);
  if alpha < 0.002 {
    discard;
  }

  let v = normalize(g.camera - in.world);
  var n = normalize(cross(in.along_u, in.along_v) + vec3f(0.0, 1e-6, 0.0));
  if dot(n, v) < 0.0 {
    n = -n;
  }
  // The cord that runs along v is rounded across u.
  let upright = cover.x > cover.y;
  let across = normalize(select(in.along_v, in.along_u, upright));
  let t = clamp(2.0 * select(off.y, off.x, upright) / net.cord, -0.95, 0.95) * detail;
  let skin = normalize(n * sqrt(1.0 - t * t) + across * t);

  var light = indirect_light(in.world, skin);
  if day.sun_on > 0.0 {
    light += day.sun_color * sun_shadow(in.world, vec3f(0.0)) * (threaded(skin, day.sun_direction) / PI);
  }
  let list = lights_near(in.world);
  for (var i = 0u; i < list.count; i++) {
    let lamp = unshadowed_light(light_index(list, i), in.world);
    light += lamp.radiance * (threaded(skin, lamp.to_light) / PI);
  }
  // Threads have no side that lies in the dark: the shadow is looked up as for a face towards the lamp.
  for (var i = 0u; i < floods.count; i++) {
    let lamp = flood_light(i, in.world);
    light += lamp.radiance * (flood_shadow(i, in.world, lamp.to_light, lamp.to_light) * threaded(skin, lamp.to_light) / PI);
  }
  // Knots are a little darker at their rim.
  let color = net.color * light * (1.0 - 0.25 * knot * saturate(length(off) / net.cord)) * alpha;
  let air = air_to(in.world);
  let fog = fog_at(fog_volume, in.clip.xy / g.resolution, view_distance(in.clip.z));
  let lit = color * air.through + air.light * alpha;
  return vec4f(lit * (1.0 - fog.a) + fog.rgb * alpha, alpha);
}
