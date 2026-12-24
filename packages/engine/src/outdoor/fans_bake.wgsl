// Takes the pictures of the bodies: which share of a texel is what, and which way it faces.
struct Shot {
  @builtin(position) clip: vec4f,
  @location(0) normal: vec3f, // x to the right of the picture, y up, z towards the viewer
  @location(1) @interpolate(flat) part: u32,
  @location(2) open: f32,
}
override bare: bool = false; // short sleeves
const SPAN = vec3f(1.2, 2.4, 2.4); // CARD in fans_draw.wgsl: metres across and up

// The instance: pose + VIEWS_AROUND * ... see fans.ts: pose | view << 8.
@vertex
fn vs_shot(v: Vertex, @builtin(instance_index) which: u32) -> Shot {
  let pose = poses[which & 0xffu];
  let b = bent(v, pose, 0.0, 0.0, true);
  // View 0 sees the face, 4 the back; those between see the left side of the body.
  let around = -f32(which >> 8u) * 0.785398163 + 3.14159265;
  let p = rot_y(b.p, around);
  let n = rot_y(b.n, around);
  let tilt = 0.14;
  let q = rot_x(p, tilt);
  let m = rot_x(n, tilt);
  var out: Shot;
  out.clip = vec4f(p.x / (0.5 * SPAN.x), (q.y - rot_x(vec3f(0.0), tilt).y) / (0.5 * SPAN.y) - 1.0 + 0.04, 0.5 + q.z * 0.25, 1.0);
  out.normal = m;
  out.part = v.bones.w;
  out.open = v.normal.w;
  return out;
}
struct Picture {
  @location(0) shares: vec4f, // skin, hair and dark things, top, legs
  @location(1) more: vec4f, // normal x and y, accent, light
}
@fragment
fn fs_shot(in: Shot) -> Picture {
  var shares = vec4f(0.0);
  var accent = 0.0;
  switch in.part {
    case 0u: { shares.x = 1.0; }
    case 1u, 5u, 9u, 10u: { shares.y = 1.0; }
    case 2u: { shares.z = 1.0; }
    case 3u: { shares.w = 1.0; }
    case 4u: { shares = select(vec4f(0.0, 0.0, 1.0, 0.0), vec4f(1.0, 0.0, 0.0, 0.0), bare); }
    default: { accent = 1.0; }
  }
  let n = normalize(in.normal);
  return Picture(shares, vec4f(n.xy * 0.5 + 0.5, accent, in.open));
}

@group(0) @binding(0) var source_shares: texture_2d<f32>;
@group(0) @binding(1) var source_more: texture_2d<f32>;
@vertex
fn vs_half(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, 1.0 - f32(i & 2u) * 2.0, 0.0, 1.0);
}
@fragment
fn fs_half(@builtin(position) at: vec4f) -> Picture {
  let p = vec2i(at.xy) * 2;
  var out: Picture;
  for (var i = 0; i < 4; i++) {
    let q = p + vec2i(i & 1, i >> 1);
    out.shares += textureLoad(source_shares, q, 0) * 0.25;
    out.more += textureLoad(source_more, q, 0) * 0.25;
  }
  return out;
}
