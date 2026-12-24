// Reflection probes: what surfaces and glass see where the screen has no answer. Group 2 bindings 2
// to 4 (probeLayoutEntries in probes.ts).
struct Probe {
  position: vec3f,
  valid: f32, // 0 until captured
  lo: vec3f,
  hi: vec3f,
}
struct ProbeSet {
  count: u32,
  rough_lod: f32, // the mip of roughness 1; the one after it holds irradiance / PI
  list: array<Probe, 8>,
}
@group(2) @binding(2) var<uniform> probe_set: ProbeSet;
@group(2) @binding(3) var probe_maps: texture_cube_array<f32>;
@group(2) @binding(4) var probe_sampler: sampler;

// Fade outside a box, metres. Up and down it is a slab's thickness, so storeys do not leak.
const PROBE_FADE = vec3f(1.5, 0.3, 1.5);

// Radiance along r from p in the probes around it (rgb), and how much of the answer they cover (a).
// The picture is taken to lie on the probe's box, which keeps reflections in place. probes.ts mirrors
// the geometry.
fn probe_lookup(p: vec3f, r: vec3f, lod: f32) -> vec4f {
  var sum = vec3f(0.0);
  var total = 0.0;
  let parallel = abs(r) < vec3f(1e-5);
  let inverse = 1.0 / select(r, vec3f(1e-5), parallel);
  for (var i = 0u; i < probe_set.count; i++) {
    let probe = probe_set.list[i];
    let beyond = max(max(probe.lo - p, p - probe.hi), vec3f(0.0)) / PROBE_FADE;
    let weight = probe.valid * (1.0 - smoothstep(0.0, 1.0, length(beyond)));
    if weight <= 0.0 {
      continue;
    }
    let q = clamp(p, probe.lo, probe.hi);
    let exit = max((probe.lo - q) * inverse, (probe.hi - q) * inverse);
    let hit = q + r * min(exit.x, min(exit.y, exit.z));
    sum += weight * textureSampleLevel(probe_maps, probe_sampler, hit - probe.position, i, lod).rgb;
    total += weight;
  }
  return vec4f(sum / max(total, 1.0), min(total, 1.0));
}

// The bounce light of this pixel, kept so that it is looked up once: ask for irradiance first.
var<private> seen_near: bool;
var<private> near_light: vec4f;
var<private> near_normal: vec3f;

// Radiance arriving from direction r at a surface of this roughness.
fn environment_radiance(p: vec3f, r: vec3f, rough: f32) -> vec3f {
  let found = probe_lookup(p, r, rough * probe_set.rough_lod);
  if day.sky == 0.0 {
    return found.rgb + g.ambient * (1.0 - found.a);
  }
  if found.a >= 1.0 {
    return found.rgb;
  }
  var open = sky_radiance(r, rough);
  if day.volume_on > 0.0 {
    // Under a roof the sky is not what a surface mirrors: scale it to the light that does arrive.
    if !seen_near {
      near_light = volume_irradiance(p, r);
      near_normal = r;
    }
    let here = dot(near_light.rgb, vec3f(0.333)) / max(dot(sky_irradiance(near_normal), vec3f(0.333)), 1e-5);
    open *= mix(1.0, min(here, 1.0), near_light.a);
  }
  if day.land_size > 0.0 {
    open *= land_open(p, vec3f(0.0));
  }
  return found.rgb + open * (1.0 - found.a);
}

// Indirect diffuse light (irradiance / PI) on a surface facing n. Without a sky the ambient colour is
// its floor.
fn environment_irradiance(p: vec3f, n: vec3f) -> vec3f {
  if day.sky == 0.0 {
    return g.ambient + probe_lookup(p, n, probe_set.rough_lod + 1.0).rgb;
  }
  let near = volume_irradiance(p, n);
  near_light = near;
  near_normal = n;
  seen_near = true;
  if near.a >= 1.0 {
    return near.rgb;
  }
  let found = probe_lookup(p, n, probe_set.rough_lod + 1.0);
  return mix(found.rgb + open_light(p, n) * (1.0 - found.a), near.rgb, near.a);
}
