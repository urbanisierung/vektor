// Depth passes into the atlases and the rain cover. All views of a pass come from one draw: the
// vertex stage moves each into its tile.
struct ShadowView {
  origin: vec3f,
  near: f32,
  right: vec3f, // scaled by the projection
  ortho: f32, // nonzero: forward is scaled so that it gives depth directly
  up: vec3f, // scaled
  forward: vec3f,
  tile: vec4f, // x, y, size in texels, side of the atlas
}
@group(2) @binding(0) var<storage, read> shadow_views: array<ShadowView>;

// Clip position within the view's own square.
fn view_position(view: ShadowView, world: vec3f) -> vec4f {
  let v = world - view.origin;
  let along = dot(v, view.forward);
  let ortho = view.ortho != 0.0;
  return vec4f(
    dot(v, view.right),
    dot(v, view.up),
    select(view.near, along, ortho),
    select(along, 1.0, ortho),
  );
}

fn tile_position(tile: vec4f, local: vec4f) -> vec4f {
  let scale = tile.z / tile.w;
  let x = (2.0 * tile.x + tile.z) / tile.w - 1.0;
  let y = 1.0 - (2.0 * tile.y + tile.z) / tile.w;
  return vec4f(local.x * scale + local.w * x, local.y * scale + local.w * y, local.z, local.w);
}

struct Caster {
  local: vec4f,
  view: u32,
  valid: bool,
}

fn caster(vertex: u32, instance: u32) -> Caster {
  let in = pull(vertex, instance);
  let world = world_position(transforms[in.transform], in.position).xyz;
  return Caster(view_position(shadow_views[in.view], world), in.view, in.valid);
}

// Where the device cannot clip to the tile, fragments outside it are dropped instead.
struct Tiled {
  @builtin(position) position: vec4f,
  @location(0) @interpolate(flat) tile: vec4f,
}

@vertex
fn vs_discard(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Tiled {
  let c = caster(vertex, instance);
  let tile = shadow_views[c.view].tile;
  return Tiled(select(vec4f(0.0), tile_position(tile, c.local), c.valid), tile);
}

@fragment
fn fs_discard(in: Tiled) {
  let at = in.position.xy - in.tile.xy;
  if any(at < vec2f(0.0)) || any(at > vec2f(in.tile.z)) {
    discard;
  }
}

// Resets the tiles about to be drawn again; the rest of the atlas keeps its maps.
@vertex
fn vs_clear(@builtin(vertex_index) vertex: u32, @builtin(instance_index) view: u32)
  -> @builtin(position) vec4f {
  let corner = vec2u((0x32u >> vertex) & 1u, (0x2cu >> vertex) & 1u);
  return tile_position(shadow_views[view].tile, vec4f(vec2f(corner) * 2.0 - 1.0, 0.0, 1.0));
}
