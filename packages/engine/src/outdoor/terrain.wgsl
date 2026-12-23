// Vertices of the ground's patches, for all its passes. terrainplan.ts mirrors `ground_vertex` and explains it.
// Defines what opaque.wgsl expects of vertex.wgsl: Varying, materials, material, pull, vary.
struct LandView {
  planes: array<vec4f, 6>, // inside where dot(xyz, p) + w >= 0
  eye: vec3f, // levels of detail are measured from here
  history: u32,
  matrix: mat4x4f, // cull: last frame's view_proj; sun: the rows of SunView
  now: mat4x4f, // cull: this frame's view_proj
  resolution: vec2f,
}
@group(1) @binding(0) var<uniform> land: Land;
@group(1) @binding(1) var<uniform> land_view: LandView;
@group(1) @binding(2) var ground_heights: texture_2d<f32>;
@group(1) @binding(3) var<storage, read> patches: array<u32>; // level << 24 | j << 12 | i

const PATCH = 16u;
const MORPH = 0.7;

fn ground_sample(at: vec2u) -> vec3f {
  let xz = land.origin + vec2f(at) * land.spacing;
  return vec3f(xz.x, textureLoad(ground_heights, at, 0).r, xz.y);
}

struct GroundVertex {
  position: vec3f,
  at: vec2u, // the sample it belongs to
  level: u32,
}
fn ground_vertex(vertex: u32, instance: u32) -> GroundVertex {
  let node = patches[instance];
  var level = node >> 24u;
  let corner = vec2u(node & 0xfffu, (node >> 12u) & 0xfffu) * PATCH;
  var at = (corner + vec2u(vertex % (PATCH + 1u), vertex / (PATCH + 1u))) << vec2u(level);
  var p = ground_sample(at);
  while level + 1u < land.levels {
    let range = land.finest * f32(1u << level);
    let sink = saturate((distance(p, land_view.eye) / range - MORPH) / (1.0 - MORPH));
    let low = at & vec2u(~((2u << level) - 1u));
    if sink < 1.0 {
      if any(low != at) && sink > 0.0 {
        // Onto the coarser edge that it lies on, halfway between two of its ends.
        let coarse = 0.5 * (ground_sample(low).y + ground_sample(low + 2u * (at - low)).y);
        p.y += (coarse - p.y) * sink;
      }
      break;
    }
    if any(low != at) {
      at = low;
      p = ground_sample(at);
    }
    level++;
  }
  return GroundVertex(p, at, level);
}
