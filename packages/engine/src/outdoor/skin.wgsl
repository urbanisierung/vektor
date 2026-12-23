// Bends skinned copies (geometry.ts) by their bones, one dispatch per copy. See skin.ts.
const BEND = 0u;
const FRESH = 1u; // nothing drawn last frame to take over: previous is current
const SETTLE = 2u; // not bent any more: previous becomes current
struct Job {
  sphere: vec4f, // around all bent vertices, relative to the root
  shift: vec3f, // FRESH: how far the root has moved since the transforms were last written
  mode: u32,
  rest: u32, // word offsets into geometry: the mesh's vertices
  skin: u32, // joints and weights, a u32 each per vertex
  target_at: u32, // the copy's vertices
  previous_at: u32, // and their last positions
  vertices: u32,
  matrices: u32, // the first bone's
  records: u32, // the copy's cluster records
  clusters: u32,
}

@group(1) @binding(0) var<storage, read_write> geometry: array<u32>;
@group(1) @binding(1) var<storage, read> bones: array<mat4x4f>; // rest pose to world minus root
@group(1) @binding(2) var<uniform> job: Job;

fn load3(at: u32) -> vec3f {
  return bitcast<vec3f>(vec3u(geometry[at], geometry[at + 1u], geometry[at + 2u]));
}

fn store3(at: u32, value: vec3f) {
  let bits = bitcast<vec3u>(value);
  geometry[at] = bits.x;
  geometry[at + 1u] = bits.y;
  geometry[at + 2u] = bits.z;
}

fn bytes(word: u32) -> vec4u {
  return (vec4u(word) >> vec4u(0u, 8u, 16u, 24u)) & vec4u(255u);
}

@compute @workgroup_size(64)
fn cs(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if job.mode != SETTLE && i < job.clusters {
    let record = job.records + i * 12u;
    store3(record, job.sphere.xyz);
    geometry[record + 3u] = bitcast<u32>(job.sphere.w);
  }
  if i >= job.vertices {
    return;
  }
  let out = job.target_at + i * 8u;
  let previous = job.previous_at + i * 3u;
  if job.mode != FRESH {
    store3(previous, load3(out));
  }
  if job.mode == SETTLE {
    return;
  }
  let joints = bytes(geometry[job.skin + i * 2u]) + job.matrices;
  let weights = vec4f(bytes(geometry[job.skin + i * 2u + 1u])) / 255.0;
  let m = bones[joints.x] * weights.x + bones[joints.y] * weights.y
    + bones[joints.z] * weights.z + bones[joints.w] * weights.w;
  let rest = job.rest + i * 8u;
  let position = (m * vec4f(load3(rest), 1.0)).xyz;
  store3(out, position);
  store3(out + 3u, normalize((m * vec4f(load3(rest + 3u), 0.0)).xyz));
  geometry[out + 6u] = geometry[rest + 6u];
  geometry[out + 7u] = geometry[rest + 7u];
  if job.mode == FRESH {
    store3(previous, position + job.shift);
  }
}
