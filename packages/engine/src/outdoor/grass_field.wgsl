// What the placing and the drawing of the grass both know. grassplan.ts holds the numbers and grass.ts
// writes them.
const TILE = 4.0;
const TILE_CAP = 1024u;
const CLUMP = 0.45; // metres between tufts

struct Ring {
  fade_in: vec2f,
  thin: vec2f,
  fade_out: vec2f,
  least: f32,
  width: f32,
  side: u32, // blades along a tile's side
  groups: u32, // workgroups that sow a tile
  cap: u32,
  base: u32, // of its part of the blades
}
struct Field {
  planes: array<vec4f, 6>,
  eye: vec3f,
  time: f32,
  wind: vec2f,
  last_time: f32,
  pixels: f32, // per radian
  bend: vec4f, // x, y, z and radius of who walks through
  last_bend: vec4f,
  rings: array<Ring, 3>,
}
struct Kind {
  color: vec3f,
  height: f32,
  flower: vec3f,
  flowers: f32,
  dry: f32,
  frozen: f32,
  reeds: f32,
  grows: f32,
}
struct Blade {
  at: vec3f, // the root
  // kind 4 bits, reed 1, how far grown 7, how much wider 8, the ground's normal x and z 6 each
  info: u32,
}

fn scramble(x: u32) -> u32 {
  let s = x * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn seed_of(p: vec2i, salt: u32) -> u32 {
  return scramble(bitcast<u32>(p.x) + scramble(bitcast<u32>(p.y) + salt));
}
fn rand4(seed: u32) -> vec4f {
  let a = scramble(seed);
  let b = scramble(a);
  return vec4f(vec4u(a & 0xffffu, a >> 16u, b & 0xffffu, b >> 16u)) / 65536.0;
}
// Where the tuft of the cell that holds `xz` stands, and four numbers of its own.
struct Tuft {
  centre: vec2f,
  own: vec4f,
}
fn tuft_of(xz: vec2f) -> Tuft {
  // A turned lattice, so that no rows show along the axes one often looks down.
  let turn = mat2x2f(0.8, 0.6, -0.6, 0.8);
  let cell = floor(turn * xz / CLUMP);
  let own = rand4(seed_of(vec2i(cell), 911u));
  return Tuft((cell + own.xy) * CLUMP * turn, own);
}

// The value noise of surface.wgsl, so that the grass takes on the ground's patches.
fn hash2(p: vec2i) -> f32 {
  let q = bitcast<vec2u>(p) * vec2u(1597334673u, 3812015801u);
  let n = (q.x ^ q.y) * 1597334673u;
  return f32(n >> 8u) / 16777216.0;
}
fn noise(p: vec2f) -> f32 {
  let i = vec2i(floor(p));
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2i(1, 0)), u.x),
    mix(hash2(i + vec2i(0, 1)), hash2(i + vec2i(1, 1)), u.x),
    u.y,
  );
}
