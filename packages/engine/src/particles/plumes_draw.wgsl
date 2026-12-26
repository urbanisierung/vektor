@group(1) @binding(0) var<storage, read> plumes: array<Plume>;
@group(1) @binding(1) var<storage, read> lists: array<u32>;
@group(1) @binding(2) var<uniform> tick: Step;
@group(1) @binding(3) var<storage, read> looks: array<Look>;
@group(1) @binding(4) var scene_depth: texture_depth_2d;
@group(1) @binding(5) var noise: texture_2d<f32>;
@group(1) @binding(6) var repeat: sampler;
@group(1) @binding(7) var fog: texture_3d<f32>;

fn corner(v: u32) -> vec2f {
  var c = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
    vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0),
  );
  return c[v];
}

struct Blended {
  @location(0) accum: vec4f,
  @location(1) reveal: vec4f,
}
// As in draw.wgsl: both go into the same two targets.
fn weighted(color: vec3f, alpha: f32, distance: f32) -> Blended {
  let w = clamp(0.03 / (1e-5 + pow(distance / 40.0, 4.0)), 0.02, 30.0);
  return Blended(vec4f(color * alpha, alpha) * w, vec4f(alpha));
}

struct Cloud {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
  @location(1) turned: vec2f,
  @location(2) distance: f32,
  @location(3) @interpolate(flat) shape: vec4f, // radius, opacity, seed, age 0..1
  @location(4) @interpolate(flat) light: vec3f,
  @location(5) @interpolate(flat) toward: vec3f, // view space
  @location(6) @interpolate(flat) color: vec3f,
}

@vertex
fn cloud_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Cloud {
  let p = plumes[lists[i]];
  let look = looks[p.look];
  let t = p.age / p.life;
  let radius = (look.size + look.grows * (1.0 - exp(-2.5 * t))) * (0.7 + 0.6 * p.seed);
  // The same dust over more room.
  let thin = pow(look.size / max(look.size, radius), 0.45);
  let view = g.view * vec4f(p.pos + vec3f(0.0, radius * 0.45, 0.0), 1.0);
  let distance = -view.z;
  // Who stands in it sees a veil, no discs.
  let near = saturate((distance - 0.4) / (radius * 1.2 + 0.6));
  let opacity = look.thick * p.pad.x * thin * near * smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.3, 1.0, t));
  if opacity < 0.004 {
    return Cloud();
  }
  let c = corner(v);
  let a = p.seed * 6.283 + p.age * (p.seed - 0.5) * 0.9;
  let turned = vec2f(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a));
  let place = view + vec4f(c * vec2f(1.25, 0.9) * radius, 0.0, 0.0);
  return Cloud(
    g.proj * place, c, turned, distance, vec4f(radius, opacity, p.seed, t), p.light,
    (g.view * vec4f(p.toward, 0.0)).xyz, look.color,
  );
}

@fragment
fn cloud_fs(in: Cloud) -> Blended {
  let r2 = dot(in.uv, in.uv);
  let at = in.turned * 0.17 + vec2f(in.shape.z * 7.31, in.shape.z * 3.17);
  let coarse = textureSample(noise, repeat, at);
  let fine = textureSample(noise, repeat, in.turned * 0.47 - at.yx + (coarse.gb - 0.5) * 0.15);
  let scene = textureLoad(scene_depth, vec2u(in.clip.xy), 0);
  let behind = select(1e4, view_distance(scene) - in.distance, scene > 0.0);
  let bent = in.uv + (coarse.gb - 0.5) * 0.5 + (fine.gb - 0.5) * 0.25;
  let body = (1.0 - dot(bent, bent)) + (coarse.r * 0.6 + fine.r * 0.4 - 0.55) * 2.2 - in.shape.w * 0.35;
  let density = smoothstep(-0.05, 1.2, body) * (1.0 - smoothstep(0.35, 1.0, r2))
    * saturate(behind / (in.shape.x * 0.7) + 0.02);
  let alpha = saturate(density * in.shape.y);
  if alpha < 0.003 {
    discard;
  }
  let bulge = sqrt(saturate(1.0 - r2));
  let n = normalize(vec3f(in.uv * 0.7 + (coarse.gb - 0.5) * 1.2, bulge + 0.3));
  let l = in.toward / max(length(in.toward), 1e-4);
  let ray = normalize(vec3f(
    (in.clip.x / g.resolution.x * 2.0 - 1.0) / g.proj[0][0],
    (1.0 - in.clip.y / g.resolution.y * 2.0) / g.proj[1][1],
    -1.0,
  ));
  // Lit from the front it is chalk, with the sun behind it it glows.
  let wrap = saturate((dot(n, l) + 0.5) / 1.5);
  let through = pow(saturate(dot(ray, l)), 6.0) * (1.0 - 0.6 * density);
  let up = vec3f(g.view[0].y, g.view[1].y, g.view[2].y);
  // What has gone through it from all sides is whiter than the blue overhead.
  let above = ambient_light(vec3f(0.0, 1.0, 0.0));
  let white = vec3f(dot(above, vec3f(0.3, 0.5, 0.2)));
  let sky = mix(above, white, 0.65) * (0.75 + 0.35 * dot(n, up));
  let shade = mix(0.45, 1.2, smoothstep(0.25, 0.75, coarse.r * 0.5 + fine.r * 0.5));
  // Light goes through many drops or grains before it comes out: more of it than off a wall.
  let lit = (in.light * (wrap * 0.5 + through * 1.3) + sky * 2.3) * in.color * shade;
  let haze = fog_at(fog, in.clip.xy / g.resolution, in.distance);
  return weighted(lit * (1.0 - haze.a) + haze.rgb, alpha, in.distance);
}

// ---- chips and trails: thin quads along the way they go ----

struct Thin {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f, // across -1..1, along 0..1
  @location(1) distance: f32,
  @location(2) @interpolate(flat) color: vec3f,
  @location(3) @interpolate(flat) opacity: f32,
  @location(4) @interpolate(flat) form: u32,
}

@vertex
fn thin_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Thin {
  let p = plumes[lists[tick.capacity + i]];
  let look = looks[p.look];
  let t = p.age / p.life;
  let trail = look.form == 2u;
  let radius = look.size * select(0.5 + 0.8 * p.seed, 1.0, trail) + look.grows * t;
  // A shutter of 1/90 s for what flies.
  let back = select(p.vel * min(p.age, 0.011), p.vel * p.reach, trail);
  let a = g.view_proj * vec4f(p.pos - back, 1.0);
  let b = g.view_proj * vec4f(p.pos, 1.0);
  if min(a.w, b.w) < g.near * 2.0 {
    return Thin();
  }
  var along = (b.xy / b.w - a.xy / a.w) * g.resolution * 0.5;
  let len = length(along);
  along = select(vec2f(0.0, 1.0), along / len, len > 1e-3);
  let c = corner(v);
  let end = c.y * 0.5 + 0.5;
  var clip = mix(a, b, end);
  let pixels = radius * g.proj[1][1] * g.resolution.y * 0.5 / clip.w;
  let half_width = max(pixels, 0.7);
  let ends = select(1.0, 0.0, trail);
  let offset = (vec2f(-along.y, along.x) * c.x + along * c.y * ends) * half_width;
  clip += vec4f(offset * 2.0 / g.resolution * clip.w, 0.0, 0.0);
  let fade = select(1.0 - smoothstep(0.8, 1.0, t), (1.0 - t) * (1.0 - t), trail);
  // Smeared over its way, a chip hides less of it.
  // Trails that end at the camera would be bars across the picture.
  let near = select(1.0, smoothstep(3.0, 10.0, clip.w), trail);
  let smear = select(2.0 * half_width / (2.0 * half_width + len), 1.0, trail);
  let sun = select(0.32, 0.45, trail);
  return Thin(
    clip, vec2f(c.x, end), clip.w,
    look.color * (p.light * sun + ambient_light(vec3f(0.0, 1.0, 0.0))),
    look.thick * p.pad.x * fade * near * min(pixels / half_width, 1.0) * max(smear, 0.25), look.form,
  );
}

@fragment
fn thin_fs(in: Thin) -> Blended {
  let edge = 1.0 - in.uv.x * in.uv.x;
  let alpha = saturate(in.opacity * select(smoothstep(0.0, 0.5, edge), edge * edge, in.form == 2u));
  if alpha < 0.004 {
    discard;
  }
  let haze = fog_at(fog, in.clip.xy / g.resolution, in.distance);
  return weighted(in.color * (1.0 - haze.a) + haze.rgb, alpha, in.distance);
}
