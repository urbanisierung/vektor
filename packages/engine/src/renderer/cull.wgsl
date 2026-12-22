// Tests every piece against every view and appends the survivors to one list, drawn indirectly.
struct View {
  planes: array<vec4f, 6>, // inside where dot(xyz, p) + w >= 0
  camera: vec3f,
  cone: f32, // nonzero: reject clusters facing away from `camera`
  required: u32, // batch flags that must all be set
  forbidden: u32,
  pad: vec2u,
}
struct Arguments {
  vertex_count: u32,
  instance_count: atomic<u32>,
  first_vertex: u32,
  first_instance: u32,
  survivors: atomic<u32>, // may exceed the list, instance_count may not
  rejected: atomic<u32>, // first view only: by frustum or cone
}

@group(1) @binding(0) var<storage, read> geometry: array<u32>;
@group(1) @binding(1) var<storage, read> transforms: array<mat4x4f>;
@group(1) @binding(2) var<storage, read> pieces: array<vec4u>;
@group(1) @binding(3) var<storage, read> batch_flags: array<u32>;
@group(1) @binding(4) var<storage, read> views: array<View>;
@group(1) @binding(5) var<storage, read_write> visible: array<u32>;
@group(1) @binding(6) var<storage, read_write> arguments: Arguments;
@group(1) @binding(7) var<uniform> piece_count: u32;

fn vector(at: u32) -> vec4f {
  return bitcast<vec4f>(vec4u(geometry[at], geometry[at + 1u], geometry[at + 2u], geometry[at + 3u]));
}

// `cluster` is its record's word offset: sphere, then normal cone (see meshlets.ts).
fn seen(view: u32, cluster: u32, m: mat4x4f, scale: vec3f) -> bool {
  let sphere = vector(cluster);
  let centre = (m * vec4f(sphere.xyz, 1.0)).xyz;
  let largest = max(scale.x, max(scale.y, scale.z));
  let radius = sphere.w * largest;
  for (var i = 0u; i < 6u; i++) {
    let plane = views[view].planes[i];
    if dot(plane.xyz, centre) + plane.w < -radius {
      return false;
    }
  }
  // The cone holds only under rotation and uniform scale.
  let uniform_scale = largest - min(scale.x, min(scale.y, scale.z)) <= 1e-3 * largest;
  if views[view].cone == 0.0 || !uniform_scale || dot(m[0].xyz, cross(m[1].xyz, m[2].xyz)) <= 0.0 {
    return true;
  }
  let cone = vector(cluster + 4u);
  let axis = (m * vec4f(cone.xyz, 0.0)).xyz / largest;
  let away = centre - views[view].camera;
  return dot(away, axis) < cone.w * length(away) + radius;
}

@compute @workgroup_size(64)
fn cs(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= piece_count {
    return;
  }
  let piece = pieces[id.x];
  let flags = batch_flags[piece.w];
  let view = id.y;
  if (flags & views[view].required) != views[view].required || (flags & views[view].forbidden) != 0u {
    return;
  }
  let m = transforms[piece.y];
  let scale = vec3f(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz));
  if all(scale == vec3f(0.0)) {
    return;
  }
  if !seen(view, piece.x, m, scale) {
    if view == 0u {
      atomicAdd(&arguments.rejected, 1u);
    }
    return;
  }
  let slot = atomicAdd(&arguments.survivors, 1u);
  if slot < arrayLength(&visible) {
    visible[slot] = id.x | (view << 24u);
    atomicMax(&arguments.instance_count, slot + 1u);
  }
}
