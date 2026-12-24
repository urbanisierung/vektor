// Bodies of supporters: eleven bones, bent by the vertex shader between two poses. Shared by the pictures that are taken
// of them and by those who are drawn as they are.
struct Pose {
  body: vec4f, // hips up, hips back, lean, turn
  left: vec4f, // forward, out, elbow, twist
  right: vec4f,
  legs: vec4f, // left thigh, left knee, right thigh, right knee
  more: vec4f, // nod, height of a held scarf, what is held, unused
}
@group(1) @binding(0) var<storage, read> poses: array<Pose>;

struct Vertex {
  @location(0) position: vec3f,
  @location(1) normal: vec4f, // w: how open to the light, 0..1
  @location(2) bones: vec4u, // two of them, share of the second, part
}
// A supporter to draw, written by fans_act.wgsl.
struct Instance {
  @location(3) at: vec4u, // place as float bits; pose | second pose << 5 | share of it << 10 (8 bits) | fade << 18 (6) | direction << 24 | type << 25 | light << 27
  @location(4) look: vec4u, // yaw << 0 (12) | height << 12 (8) | girth << 20 (6) | pattern << 26 (3) | staff << 29; top | second << 16; legs | accent << 16; skin (3) | hair << 3 (4) | scarf << 7 | head << 8 (8) | sway << 16 (8) | seed << 24
}
const HIPS = 0u;
const CHEST = 1u;
const HEAD = 2u;
const PART_HELD = 8u;
const PART_SCARF = 7u;
const PART_PHONE = 9u;
const PART_CAMERA = 10u;
const NECK_AT = vec3f(0.0, 1.47, 0.0);
const WAIST_AT = vec3f(0.0, 1.0, 0.0);
const HAND_AT = vec3f(0.224, 0.8, 0.0);

fn rot_x(v: vec3f, a: f32) -> vec3f {
  let s = sin(a);
  let c = cos(a);
  return vec3f(v.x, c * v.y - s * v.z, s * v.y + c * v.z);
}
fn rot_y(v: vec3f, a: f32) -> vec3f {
  let s = sin(a);
  let c = cos(a);
  return vec3f(c * v.x + s * v.z, v.y, c * v.z - s * v.x);
}
fn rot_z(v: vec3f, a: f32) -> vec3f {
  let s = sin(a);
  let c = cos(a);
  return vec3f(c * v.x - s * v.y, s * v.x + c * v.y, v.z);
}

struct Bent {
  p: vec3f,
  n: vec3f,
}
fn blend_poses(a: Pose, b: Pose, t: f32) -> Pose {
  return Pose(mix(a.body, b.body, t), mix(a.left, b.left, t), mix(a.right, b.right, t), mix(a.legs, b.legs, t), mix(a.more, b.more, t));
}

// A point and a normal of the resting body, moved by one bone. `head`: turned to the left; `sway`: leaning to the side.
fn moved(p: vec3f, n: vec3f, bone: u32, pose: Pose, head: f32, sway: f32) -> Bent {
  var q = p;
  var m = n;
  if bone >= 7u {
    let left = bone < 9u;
    let side = select(1.0, -1.0, left);
    let angles = select(pose.legs.zw, pose.legs.xy, left);
    if (bone & 1u) == 0u {
      let knee = vec3f(0.092 * side, 0.48, 0.0);
      q = rot_x(q - knee, -angles.y) + knee;
      m = rot_x(m, -angles.y);
    }
    let hip = vec3f(0.09 * side, 0.9, 0.0);
    q = rot_x(q - hip, angles.x) + hip;
    m = rot_x(m, angles.x);
  } else {
    if bone >= 3u {
      let left = bone < 5u;
      let side = select(1.0, -1.0, left);
      let arm = select(pose.right, pose.left, left);
      if (bone & 1u) == 0u {
        let elbow = vec3f(0.215 * side, 1.11, 0.0);
        q = rot_x(q - elbow, arm.z) + elbow;
        m = rot_x(m, arm.z);
      }
      let shoulder = vec3f(0.19 * side, 1.4, 0.0);
      q = rot_x(rot_z(rot_y(q - shoulder, arm.w * side), arm.y * side), arm.x) + shoulder;
      m = rot_x(rot_z(rot_y(m, arm.w * side), arm.y * side), arm.x);
    } else if bone == HEAD {
      q = rot_y(rot_x(q - NECK_AT, -pose.more.x), head) + NECK_AT;
      m = rot_y(rot_x(m, -pose.more.x), head);
    }
    if bone >= CHEST {
      q = rot_z(rot_y(rot_x(q - WAIST_AT, -pose.body.z), pose.body.w), sway) + WAIST_AT;
      m = rot_z(rot_y(rot_x(m, -pose.body.z), pose.body.w), sway);
    }
  }
  return Bent(q + vec3f(0.0, pose.body.x, pose.body.y), m);
}

// `scarf`: whether this one wears a scarf.
fn bent(v: Vertex, pose: Pose, head: f32, sway: f32, scarf: bool) -> Bent {
  let part = v.bones.w;
  if part == PART_HELD {
    let left = moved(HAND_AT * vec3f(-1.0, 1.0, 1.0), vec3f(0.0), 4u, pose, head, sway).p;
    let right = moved(HAND_AT, vec3f(0.0), 6u, pose, head, sway).p;
    let along = v.position.x;
    var p = mix(left, right, mix(-0.12, 1.12, along));
    p.y += pose.more.y * (v.position.y - 0.5) - pose.more.y * 0.9 * along * (1.0 - along);
    return Bent(p, normalize(v.normal.xyz));
  }
  var gone = part == PART_SCARF && !scarf;
  gone = gone || (part == PART_PHONE && abs(pose.more.z - 1.0) > 0.4);
  gone = gone || (part == PART_CAMERA && pose.more.z < 1.6);
  if gone {
    return Bent(vec3f(0.0), vec3f(0.0, 1.0, 0.0));
  }
  var out = moved(v.position, v.normal.xyz, v.bones.x, pose, head, sway);
  if v.bones.z > 0u {
    let other = moved(v.position, v.normal.xyz, v.bones.y, pose, head, sway);
    let t = f32(v.bones.z) / 255.0;
    out = Bent(mix(out.p, other.p, t), mix(out.n, other.n, t));
  }
  return Bent(out.p, normalize(out.n));
}
