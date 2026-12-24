// Pictures of far trees that take light (impostor.ts): a quad per instance, turned to the viewer, that
// shows one of the four nearest pictures. After the MaterialData struct and the helpers of surface.wgsl,
// whose textures are the picture's here: albedo and coverage; normal (octahedral), depth, shade.
// The prepass and the opaque pass (opaque.wgsl) both place and pick through these functions.
struct Impostor {
  centre: vec3f, // of the pictures, object space
  radius: f32, // half a picture's width
  height: f32, // half the height of the parts
  sphere: f32, // the stored depth spans this far either side
  cell: f32, // texels of a picture's side
}
@group(1) @binding(0) var<uniform> impostor: Impostor;
@group(1) @binding(1) var<storage, read> transforms: array<mat4x4f>; // current half, previous half
@group(1) @binding(2) var<storage, read> visible: array<vec2u>; // matrix, fade word
@group(1) @binding(3) var<storage, read> materials: array<MaterialData>; // one
var<private> material: MaterialData;

const FADE_SHIFT = 16u;
const FADE_IN = 1u << 24u;
const AZIMUTHS = 8.0;
const LEVELS = vec4f(0.0, 0.34906585, 0.78539816, 1.30899694); // 0, 20, 45, 75 degrees
// What opaque.wgsl asks of pieces.
const MATERIAL = 0u;

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f, // on the quad
  @location(3) @interpolate(flat) material: u32,
  @location(4) @interpolate(flat) eye: vec3f, // the camera, object space
  @location(5) @interpolate(flat) matrix: u32,
  @location(6) @interpolate(flat) word: u32,
}

struct Corner {
  at: vec2f, // -1..1
  matrix: u32,
  word: u32,
}

fn pull(vertex: u32, instance: u32) -> Corner {
  let corners = array(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
    vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0),
  );
  let it = visible[instance];
  return Corner(corners[vertex], it.x, it.y);
}

fn cofactor(m: mat4x4f) -> mat3x3f {
  return mat3x3f(
    cross(m[1].xyz, m[2].xyz),
    cross(m[2].xyz, m[0].xyz),
    cross(m[0].xyz, m[1].xyz),
  );
}

// A direction or an offset from the world, in the instance's space.
fn inward(m: mat4x4f, v: vec3f) -> vec3f {
  let c = cofactor(m);
  return v * c / dot(m[0].xyz, c[0]);
}

// A point of the quad that faces along `toward`. `far`: distance of the camera, 0 for a view without
// perspective. The quad stands towards the camera, smaller by as much, so that the ground does not
// cut off its lower edge.
fn quad(toward: vec3f, far: f32, at: vec2f) -> vec3f {
  let right = normalize(cross(vec3f(0.0, 1.0, 0.0), toward) + vec3f(1e-5, 0.0, 0.0));
  let up = cross(toward, right);
  let tall = impostor.height * sqrt(max(1.0 - toward.y * toward.y, 0.0)) + impostor.radius * abs(toward.y);
  let push = min(0.7 * impostor.radius, 0.5 * far);
  let shrink = 1.0 - push / max(far, 1e-4);
  return impostor.centre + toward * push
    + (right * at.x * impostor.radius + up * at.y * tall) * select(1.0, shrink, far > 0.0);
}

fn vary(in: Corner) -> Varying {
  let m = transforms[in.matrix];
  let eye = inward(m, g.camera - m[3].xyz);
  let origin = eye - impostor.centre;
  let p = quad(normalize(origin), length(origin), in.at);
  let world = m * vec4f(p, 1.0);
  var out: Varying;
  out.clip = g.view_proj * world;
  out.world = world.xyz;
  out.normal = vec3f(0.0, 1.0, 0.0);
  out.object = p;
  out.material = 0u;
  out.eye = eye;
  out.matrix = in.matrix;
  out.word = in.word;
  return out;
}

// As in vertex.wgsl: the levels of the mesh cross over by the same noise.
fn gradient_noise(p: vec2f) -> f32 {
  return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
}

fn faded(word: u32, pixel: vec2f, turn: f32) -> bool {
  let fade = (word >> FADE_SHIFT) & 0xffu;
  if fade == 0u {
    return false;
  }
  let below = gradient_noise(pixel + 5.588238 * turn) < f32(fade) / 256.0;
  return below != ((word & FADE_IN) != 0u);
}

fn octahedral(e: vec2f) -> vec3f {
  var n = vec3f(e, 1.0 - abs(e.x) - abs(e.y));
  if n.z < 0.0 {
    n = vec3f((1.0 - abs(n.yx)) * select(vec2f(-1.0), vec2f(1.0), n.xy >= vec2f(0.0)), n.z);
  }
  return normalize(n);
}

struct Look {
  albedo: vec4f, // coverage in alpha
  normal: vec3f, // object space
  occlusion: f32,
  point: vec3f, // of the surface seen, object space
  mip: f32,
}

// Where the ray from `origin` along `ray` meets the plane `depth` in front of the centre, on the picture
// that looks along `toward`.
fn met(origin: vec3f, ray: vec3f, toward: vec3f, depth: f32) -> vec3f {
  let slant = min(dot(ray, toward), -0.2);
  return origin + ray * ((depth - dot(origin - impostor.centre, toward)) / slant);
}

fn mapped(p: vec3f, right: vec3f, up: vec3f, tall: f32, cell: vec2f, inset: f32) -> vec2f {
  let d = p - impostor.centre;
  let uv = vec2f(0.5 + 0.5 * dot(d, right) / impostor.radius, 0.5 - 0.5 * dot(d, up) / tall);
  return (cell + clamp(uv, vec2f(inset), vec2f(1.0 - inset))) / vec2f(8.0, 4.0);
}

// The picture in `column` of 8 and `row` of 4 as the ray sees it.
fn picture(origin: vec3f, ray: vec3f, column: f32, row: u32, mip: f32) -> Look {
  let a = column / AZIMUTHS * 6.28318531;
  let e = LEVELS[row];
  let side = vec2f(sin(a), cos(a));
  let right = vec3f(side.y, 0.0, -side.x);
  let up = vec3f(-side.x * sin(e), cos(e), -side.y * sin(e));
  let back = vec3f(side.x * cos(e), sin(e), side.y * cos(e));
  let tall = impostor.height * cos(e) + impostor.radius * sin(e);
  let cell = vec2f(column, f32(row));
  let inset = 0.5 * exp2(ceil(mip)) / impostor.cell;
  // One step of parallax with the stored depth.
  let flat_uv = mapped(met(origin, ray, back, 0.0), right, up, tall, cell, inset);
  let first = textureSampleLevel(surface_map, material_sampler, flat_uv, 0, mip).z;
  let p = met(origin, ray, back, (first * 2.0 - 1.0) * impostor.sphere);
  let uv = mapped(p, right, up, tall, cell, inset);
  let data = textureSampleLevel(surface_map, material_sampler, uv, 0, mip);
  var albedo = textureSampleLevel(albedo_map, material_sampler, uv, 0, mip);
  // Beyond the picture's edge there is nothing.
  let d = met(origin, ray, back, 0.0) - impostor.centre;
  if abs(dot(d, right)) > impostor.radius || abs(dot(d, up)) > tall {
    albedo.a = 0.0;
  }
  return Look(albedo, octahedral(data.xy * 2.0 - 1.0), data.w, p, mip);
}

// `toward`: from the centre to the viewer. `pick` (0..1 each) chooses among the four nearest pictures
// by their weights: 0.5 takes the nearest. The coverage is blended from the two sides of the chosen
// height, so that outlines do not flicker between pictures.
fn look(origin: vec3f, ray: vec3f, toward: vec3f, pick: vec2f, mip: f32) -> Look {
  let turns = atan2(toward.x, toward.z) / 6.28318531 * AZIMUTHS + AZIMUTHS;
  let rise = clamp(asin(clamp(toward.y, -1.0, 1.0)), 0.0, LEVELS.w);
  var row = 0u;
  while row < 2u && rise > LEVELS[row + 1u] {
    row++;
  }
  // Only near the middle between two pictures are both shown: elsewhere the leaves would blur.
  if pick.y < smoothstep(0.2, 0.8, (rise - LEVELS[row]) / (LEVELS[row + 1u] - LEVELS[row])) {
    row++;
  }
  let one = picture(origin, ray, floor(turns) % AZIMUTHS, row, mip);
  let two = picture(origin, ray, (floor(turns) + 1.0) % AZIMUTHS, row, mip);
  let coverage = mix(one.albedo.a, two.albedo.a, fract(turns));
  var chosen = one;
  var other = two;
  if pick.x < smoothstep(0.2, 0.8, fract(turns)) {
    chosen = two;
    other = one;
  }
  // Where the chosen one has nothing, the other shows what covers.
  if chosen.albedo.a < 0.25 && other.albedo.a > chosen.albedo.a {
    chosen = other;
  }
  chosen.albedo.a = coverage;
  return chosen;
}

// By the longer side of a texel: by the width alone a fir, tall and narrow, would be a smooth bottle.
fn mip_of(across: vec3f) -> f32 {
  let size = 2.0 * max(impostor.radius, impostor.height);
  return clamp(log2(max(length(across) * impostor.cell / size, 1e-4)), 0.0, 5.0);
}

// Mips average the coverage away, as for cut-outs (vertex.wgsl).
fn covered(seen: Look) -> bool {
  return seen.albedo.a * (1.0 + 0.25 * seen.mip) > 0.5;
}

var<private> seen: Look;

// The picture as this pixel sees it: `object` and `eye` are of the Varying, `pixel` its position.
fn gaze(object: vec3f, eye: vec3f, pixel: vec2f) -> Look {
  let mip = mip_of(fwidth(object));
  // Moves from frame to frame: the temporal filter blends the four.
  let turn = 5.588238 * f32(g.frame % 64u);
  let pick = vec2f(
    gradient_noise(pixel.yx + vec2f(47.0, 17.0) + turn),
    gradient_noise(pixel + vec2f(113.0, 71.0) + turn),
  );
  return look(eye, normalize(object - eye), normalize(eye - impostor.centre), pick, mip);
}

fn kept_uncut(in: Varying) -> bool {
  return true; // the prepass has cut them
}

// The maps shade the picture as one sheet. How far the light has come through the crown, taken as an
// ellipsoid, in radii: from `p` towards the sun.
const DENSE = 0.3;
fn inside(p: vec3f, sun: vec3f) -> f32 {
  let size = vec3f(impostor.radius, impostor.height, impostor.radius);
  let o = (p - impostor.centre) / size;
  let d = sun / size;
  let a = dot(d, d);
  let b = dot(o, d);
  let root = b * b - a * (dot(o, o) - 1.0);
  return max(sqrt(max(root, 0.0)) - b, 0.0) / a / impostor.radius;
}

// opaque.wgsl's one hook before `surface`: here the quad's pixel becomes the point of the tree that it
// shows, which lighting and shadows are looked up for.
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  seen = gaze(in.object, in.eye, in.clip.xy);
  let m = transforms[in.matrix];
  var out = in;
  out.world = (m * vec4f(seen.point, 1.0)).xyz;
  out.normal = normalize(cofactor(m) * seen.normal);
  // Where light grazes the crown, one tuft shades the next: the picture's normals know nothing of that.
  let grazing = 1.0 - smoothstep(0.0, 0.7, abs(dot(out.normal, day.sun_direction)));
  crown_light = exp(-DENSE * inside(seen.point, normalize(inward(m, day.sun_direction))))
    * (1.0 - 0.5 * grazing);
  return out;
}

// What screen-space occlusion finds between the leaves of a mesh: the quad is flat and has none.
const CREVICES = 0.95;

fn surface(in: Varying) -> Surface {
  let n = in.normal;
  // ponytail: does not get wet; leaves and bark at this distance.
  let rough = widen(material.roughness, dpdx(n), dpdy(n));
  return Surface(
    seen.albedo.rgb, 0.0, n, rough, vec3f(0.04), seen.occlusion * CREVICES, widen(0.05, dpdx(n), dpdy(n)), 0.0,
  );
}
