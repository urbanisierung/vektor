// Breath in the cold (breath.ts): soft puffs that grow, thin out and shine against the lamps. `common` is prepended.
struct Puff {
  at: vec4f, // w: seconds since the mouth
  going: vec4f, // w: whose
}
@group(1) @binding(0) var<uniform> puffs: array<Puff, 96>;
const LIFE = 1.5;

struct Out {
  @builtin(position) clip: vec4f,
  @location(0) at: vec2f,
  @location(1) @interpolate(flat) color: vec4f, // premultiplied
  @location(2) @interpolate(flat) seed: f32,
}

@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) i: u32) -> Out {
  var out: Out; // all zero: draws nothing
  let puff = puffs[i];
  let old = puff.at.w / LIFE;
  let rel = puff.at.xyz - g.camera;
  let distance = length(rel);
  if old >= 1.0 || distance < 0.3 {
    return out;
  }
  let size = mix(0.045, 0.24, sqrt(old));
  // Of no use when it is smaller than a few pixels.
  let pixels = size * g.resolution.y * g.proj[1][1] / distance;
  let alpha = 0.3 * smoothstep(0.0, 0.06, old) * pow(1.0 - old, 1.6) * smoothstep(3.0, 9.0, pixels);
  if alpha <= 0.002 {
    return out;
  }
  var light = sky_irradiance(vec3f(0.0, 1.0, 0.0)) / PI;
  let ray = rel / distance;
  let k = 0.55;
  if day.sun_on > 0.0 {
    let c = dot(ray, day.sun_direction);
    light += day.sun_color * sun_shadow(puff.at.xyz, vec3f(0.0))
      * (1.0 - k * k) / (4.0 * PI * pow(1.0 + k * k - 2.0 * k * c, 1.5));
  }
  for (var j = 0u; j < floods.count; j++) {
    let lamp = flood_light(j, puff.at.xyz);
    let c = dot(ray, lamp.to_light);
    light += lamp.radiance * (0.08 + (1.0 - k * k) / (4.0 * PI * pow(1.0 + k * k - 2.0 * k * c, 1.5)));
  }
  var corners = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  out.at = corners[vertex];
  let centre = g.view_proj * vec4f(puff.at.xyz, 1.0);
  out.clip = centre + vec4f(out.at * size * vec2f(g.proj[0][0], g.proj[1][1]), 0.0, 0.0);
  out.color = vec4f(light, 1.0) * alpha;
  out.seed = f32(i) * 1.7 + puff.going.w;
  return out;
}

@fragment
fn fs(in: Out) -> @location(0) vec4f {
  // Lumps from two waves across each other: enough for something this small.
  let p = in.at * 2.6 + in.seed;
  let lumps = 0.75 + 0.25 * sin(p.x * 1.9 + 1.7 * sin(p.y * 1.3)) * sin(p.y * 2.3 + 1.1 * sin(p.x));
  let d = dot(in.at, in.at);
  let soft = saturate(1.0 - d);
  return in.color * soft * soft * lumps;
}
