// Depth of the casters as the sun sees them, one cascade per pass, and the colour of the glass between.
struct SunView {
  x: vec4f, // map coordinates -1..1, y up
  y: vec4f,
  depth: vec4f,
}
@group(2) @binding(0) var<uniform> sun_view: SunView;

fn place(world: vec4f) -> vec4f {
  // What stands above the scene's box still casts: it is pressed onto the near plane.
  return vec4f(dot(sun_view.x, world), dot(sun_view.y, world), min(dot(sun_view.depth, world), 1.0), 1.0);
}

@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32)
  -> @builtin(position) vec4f {
  let in = pull(vertex, instance);
  let world = world_position(transforms[in.transform], in.position);
  return select(vec4f(0.0), place(world), in.valid);
}

// The cut list: cut-out leaves and fading levels, by the same test as in the other passes.
@group(3) @binding(0) var cut_map: texture_2d_array<f32>;
@group(3) @binding(2) var cut_sampler: sampler;
struct Cut {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) word: u32,
}
@vertex
fn vs_cut(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Cut {
  let in = pull(vertex, instance);
  let world = world_position(transforms[in.transform], in.position);
  return Cut(select(vec4f(0.0), place(world), in.valid), in.uv, in.word);
}
@fragment
fn fs_cut(in: Cut) {
  if !cut_kept(cut_map, cut_sampler, in.uv, in.word, in.clip.xy, 0.0) {
    discard;
  }
}

struct Pane {
  @builtin(position) clip: vec4f,
  @location(0) @interpolate(flat) material: u32,
  @location(1) normal: vec3f,
}

@vertex
fn vs_glass(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Pane {
  let in = pull(vertex, instance);
  let m = transforms[in.transform];
  let clip = place(world_position(m, in.position));
  return Pane(select(vec4f(0.0), clip, in.valid), in.material, cofactor(m) * in.normal);
}

// Colours multiply, the depth keeps the topmost pane. Only faces towards the sun are drawn.
@fragment
fn fs_glass(in: Pane) -> @location(0) vec4f {
  let pane = materials[in.material];
  let slant = abs(dot(normalize(in.normal), normalize(sun_view.depth.xyz)));
  let passed = 1.0 - (0.04 + 0.96 * pow(1.0 - slant, 5.0));
  let colour = mix(vec3f(1.0), pane.base * 0.9, pow(pane.opacity, 0.7));
  return vec4f(colour * passed, in.clip.z);
}
