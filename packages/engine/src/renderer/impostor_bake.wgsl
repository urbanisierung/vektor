// Takes the pictures: the parts from 32 sides, twice as large as kept, then reduced (impostor.ts).
// After vertex.wgsl and surface.wgsl.
struct Shot {
  right: vec3f,
  radius: f32,
  up: vec3f,
  tall: f32,
  toward: vec3f,
  sphere: f32,
  centre: vec3f,
  material: u32,
}
@group(2) @binding(0) var<storage, read> shots: array<Shot>;

struct Taken {
  @builtin(position) clip: vec4f,
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) @interpolate(flat) shot: u32,
}

@vertex
fn vs_shot(
  @location(0) position: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f,
  @builtin(instance_index) shot: u32,
) -> Taken {
  let s = shots[shot];
  let d = position - s.centre;
  let clip = vec4f(
    dot(d, s.right) / s.radius, dot(d, s.up) / s.tall, 0.5 + 0.5 * dot(d, s.toward) / s.sphere, 1.0,
  );
  return Taken(clip, position, normal, uv, shot);
}

struct Targets {
  @location(0) albedo: vec4f, // coverage in alpha
  @location(1) normal: vec4f, // occlusion in alpha
  @location(2) depth: vec4f,
}

@fragment
fn fs_shot(taken: Taken, @builtin(front_facing) front: bool) -> Targets {
  let s = shots[taken.shot];
  var in: Varying;
  in.clip = taken.clip;
  in.world = taken.position;
  in.object = taken.position;
  in.normal = taken.normal;
  in.object_normal = taken.normal;
  in.uv = taken.uv;
  in.axis_x = vec3f(1.0, 0.0, 0.0);
  in.axis_y = vec3f(0.0, 1.0, 0.0);
  in.axis_z = vec3f(0.0, 0.0, 1.0);
  if !cut_kept(albedo_map, material_sampler, taken.uv, s.material, taken.clip.xy, 0.0) {
    discard;
  }
  material = materials[s.material];
  material.porosity = 0.0; // dry
  let seen = surface(two_sided(in, front, material.translucency));
  return Targets(
    vec4f(seen.base, 1.0),
    vec4f(seen.normal, seen.occlusion),
    vec4f(dot(taken.position - s.centre, s.toward) / s.sphere),
  );
}

@group(1) @binding(5) var albedo_in: texture_2d<f32>;
@group(1) @binding(6) var normal_in: texture_2d<f32>;
@group(1) @binding(7) var depth_in: texture_2d<f32>;

@vertex
fn vs_full(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0);
}

// One level down: what covers counts, so that empty texels take no part.
@fragment
fn fs_pull(@builtin(position) at: vec4f) -> Targets {
  var albedo = vec4f(0.0);
  var normal = vec4f(0.0);
  var depth = 0.0;
  for (var i = 0u; i < 4u; i++) {
    let origin = vec2u(at.xy) * 2u + vec2u(i & 1u, i >> 1u);
    let a = textureLoad(albedo_in, origin, 0);
    albedo += vec4f(a.rgb * a.a, a.a);
    normal += textureLoad(normal_in, origin, 0) * a.a;
    depth += textureLoad(depth_in, origin, 0).r * a.a;
  }
  let w = max(albedo.a, 1e-8);
  return Targets(vec4f(albedo.rgb / w, albedo.a * 0.25), normal / w, vec4f(depth / w));
}

struct Kept {
  @location(0) albedo: vec4f,
  @location(1) data: vec4f, // octahedral normal, depth, occlusion
}

// A level of the pictures from the same level of the pulled ones (all mips bound). Empty texels take
// the colour of the nearest level that has one, so that no dark fringe appears.
override level: u32 = 0u;
@fragment
fn fs_keep(@builtin(position) at: vec4f) -> Kept {
  var origin = vec2u(at.xy);
  var mip = level;
  let coverage = textureLoad(albedo_in, origin, mip).a;
  while textureLoad(albedo_in, origin, mip).a == 0.0 && mip + 1u < textureNumLevels(albedo_in) {
    origin /= 2u;
    mip++;
  }
  let albedo = textureLoad(albedo_in, origin, mip).rgb;
  let normal = textureLoad(normal_in, origin, mip);
  var n = normal.xyz / max(abs(normal.x) + abs(normal.y) + abs(normal.z), 1e-5);
  if n.z < 0.0 {
    n = vec3f((1.0 - abs(n.yx)) * select(vec2f(-1.0), vec2f(1.0), n.xy >= vec2f(0.0)), n.z);
  }
  let depth = textureLoad(depth_in, origin, mip).r;
  return Kept(vec4f(albedo, coverage), vec4f(n.xy * 0.5 + 0.5, depth * 0.5 + 0.5, normal.a));
}
