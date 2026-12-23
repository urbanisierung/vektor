// The impostors' depth passes: the prepass, and the sun's. After impostor.wgsl.
struct SunView {
  x: vec4f,
  y: vec4f,
  depth: vec4f,
}
@group(2) @binding(0) var<uniform> sun_view: SunView;

@vertex
fn vs_prepass(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  return vary(pull(vertex, instance));
}

struct Prepass {
  @location(0) normal: vec4f,
  @location(1) velocity: vec2f,
}

@fragment
fn fs_prepass(input: Varying) -> Prepass {
  let in = two_sided(input, true, 0.0);
  material = materials[0];
  let s = surface(in);
  if !covered(seen) || faded(in.word, in.clip.xy, f32(g.frame % 64u)) {
    discard;
  }
  let previous = transforms[in.matrix + arrayLength(&transforms) / 2u];
  let before = g.prev_view_proj * previous * vec4f(seen.point, 1.0);
  var velocity = vec2f(0.0);
  if before.w > 0.0 && previous[3].w != 0.0 {
    // The point seen lies on the pixel's ray.
    velocity = in.clip.xy / g.resolution - g.jitter - (before.xy / before.w * vec2f(0.5, -0.5) + 0.5);
  }
  return Prepass(vec4f(s.normal, s.roughness), velocity);
}

struct Cast {
  @builtin(position) clip: vec4f,
  @location(0) object: vec3f,
  @location(1) @interpolate(flat) toward: vec3f, // the sun, object space
  @location(2) @interpolate(flat) matrix: u32,
  @location(3) @interpolate(flat) word: u32,
}

@vertex
fn vs_sun(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Cast {
  let in = pull(vertex, instance);
  let m = transforms[in.matrix];
  let toward = normalize(inward(m, sun_view.depth.xyz));
  let p = quad(toward, 0.0, in.at);
  let world = m * vec4f(p, 1.0);
  let clip = vec4f(dot(sun_view.x, world), dot(sun_view.y, world), 0.5, 1.0);
  return Cast(clip, p, toward, in.matrix, in.word);
}

// How much farther from the sun the map has the tree than its picture: as a share of its size. The
// pictures do not agree to the last leaf, and the crown would shade itself.
const BIAS = 0.04;

@fragment
fn fs_sun(in: Cast) -> @builtin(frag_depth) f32 {
  let shown = look(in.object, -in.toward, in.toward, vec2f(0.5), mip_of(fwidth(in.object)));
  // The same noise on the same texel as the mesh that fades out (sun.wgsl).
  if !covered(shown) || faded(in.word, in.clip.xy, 0.0) {
    discard;
  }
  let p = shown.point - in.toward * (BIAS * impostor.sphere);
  return clamp(dot(sun_view.depth, transforms[in.matrix] * vec4f(p, 1.0)), 0.0, 1.0);
}
