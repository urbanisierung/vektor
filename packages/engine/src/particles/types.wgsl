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
  floor: f32, // height of what it came off
  pad: f32,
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
  flight: vec4f, // metres that the camera flies while the shutter is open
}
// Rain: falling drops from the front of the array, splashes from its back.
struct Drop {
  pos: vec3f,
  splash: f32, // 0: falling; else the age of its splash, 0..1
  color: vec3f,
  len: f32, // of the streak, metres
}
