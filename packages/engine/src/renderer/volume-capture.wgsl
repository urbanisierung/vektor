// What each capture of the bounce light sees: colour, normal and distance, six small faces side by side
// in an atlas. All captures of a pass come from one draw, as in shadow.wgsl.
const FACE_X = array<vec3f, 6>(
  vec3f(0.0, 0.0, -1.0), vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0),
  vec3f(1.0, 0.0, 0.0), vec3f(1.0, 0.0, 0.0), vec3f(-1.0, 0.0, 0.0),
);
const FACE_Y = array<vec3f, 6>(
  vec3f(0.0, 1.0, 0.0), vec3f(0.0, 1.0, 0.0), vec3f(0.0, 0.0, -1.0),
  vec3f(0.0, 0.0, 1.0), vec3f(0.0, 1.0, 0.0), vec3f(0.0, 1.0, 0.0),
);
const FACE_Z = array<vec3f, 6>(
  vec3f(1.0, 0.0, 0.0), vec3f(-1.0, 0.0, 0.0), vec3f(0.0, 1.0, 0.0),
  vec3f(0.0, -1.0, 0.0), vec3f(0.0, 0.0, 1.0), vec3f(0.0, 0.0, -1.0),
);
const NEAR = 0.05;

@group(3) @binding(0) var albedo_map: texture_2d_array<f32>;
@group(3) @binding(2) var cut_sampler: sampler;
@group(2) @binding(0) var<uniform> first: vec4u; // capture of view 0

struct Seen {
  @builtin(position) position: vec4f,
  @location(0) away: vec3f, // from the capture
  @location(1) normal: vec3f,
  @location(2) @interpolate(flat) material: u32,
  @location(3) @interpolate(flat) tile: vec2f,
  @location(4) uv: vec2f,
  CLIP_FIELD
}

@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Seen {
  let in = pull(vertex, instance);
  var out: Seen;
  if !in.valid {
    return out;
  }
  let m = transforms[in.transform];
  let capture = first.x + in.view / 6u;
  let face = in.view % 6u;
  let count = day.volume_count;
  let cell = vec3u(capture % count.x, (capture / count.x) % count.y, capture / (count.x * count.y));
  out.away = piece_position(in, m, frame_time()).xyz - (day.volume_min + vec3f(cell) * day.volume_step);
  out.normal = cofactor(m) * in.normal;
  // What discards needs the fade as well.
  out.material = select(in.material, in.word, from_end);
  out.uv = in.uv;
  out.tile = vec2f(vec2u(capture % day.volume_columns * 3u + face % 3u,
    capture / day.volume_columns * 2u + face / 3u)) * FACE;
  let local = vec4f(dot(out.away, FACE_X[face]), dot(out.away, FACE_Y[face]), NEAR, dot(out.away, FACE_Z[face]));
  // From the face's own square to its tile of the atlas.
  let centre = (2.0 * out.tile + FACE) / ATLAS * vec2f(1.0, -1.0) + vec2f(-1.0, 1.0);
  out.position = vec4f(local.xy * FACE / ATLAS + local.w * centre, local.z, local.w);
  CLIP_WRITE
  return out;
}

struct Stored {
  @location(0) albedo: vec4f, // a: 1 seen from the front
  @location(1) shape: vec4f, // octahedral normal, distance, brightness of its own glow
}

@fragment
fn fs(
  @builtin(position) position: vec4f,
  @location(0) away: vec3f,
  @location(1) normal: vec3f,
  @location(2) @interpolate(flat) which: u32,
  @location(3) @interpolate(flat) tile: vec2f,
  @location(4) uv: vec2f,
) -> Stored {
  if cut_discard && !cut_kept(albedo_map, cut_sampler, uv, which, position.xy, 0.0) {
    discard;
  }
  let inside = position.xy - tile;
  if any(inside < vec2f(0.0)) || any(inside > vec2f(FACE)) {
    discard;
  }
  let seen = materials[which & MATERIAL];
  let sheet = (which & CUT) != 0u; // not a solid that only fades
  var albedo = seen.base;
  if seen.layer >= 0.0 {
    // The texture's mean colour: a texel here is far wider than any pattern.
    let last = textureNumLevels(albedo_map) - 1u;
    albedo *= textureLoad(albedo_map, vec2u(0u), i32(seen.layer), last).rgb;
  }
  var n = normalize(normal);
  // A cut card has no inside: either side of it counts as its front.
  if sheet && seen.translucency == 0.0 && dot(away, n) > 0.0 {
    n = -n;
  }
  let glow = dot(seen.emissive, vec3f(0.2126, 0.7152, 0.0722));
  return Stored(
    vec4f(min(albedo, vec3f(0.9)), select(0.0, 1.0, sheet || dot(away, n) < 0.0)),
    vec4f(oct_encode(n), length(away), glow),
  );
}
