struct Particle {
  pos: vec3f,
  age: f32,
  vel: vec3f,
  life: f32,
  light: vec3f, // radiance of the strongest lamp around
  seed: f32,
  ldir: vec3f, // towards it
  size: f32,
  tint: vec3f, // radiance of the most coloured other lamp
  kind: u32,
  tdir: vec3f, // towards it
  bounced: u32,
  fill: vec3f, // all remaining lamps
  shadow: f32, // smoke: share of the key light that gets through the cloud
  clump: f32, // smoke: density of the burst this puff came out in
  open: f32, // smoke: share of the surrounding light that reaches it
  pad: vec2f,
}
struct Sim {
  dt: f32,
  emissions: u32,
  start: u32,
  total: u32,
  capacity: u32,
  high_water: u32,
  rain_count: u32,
  pad: u32,
}
struct Drop {
  pos: vec3f,
  pad0: f32,
  color: vec3f,
  pad1: f32,
}
