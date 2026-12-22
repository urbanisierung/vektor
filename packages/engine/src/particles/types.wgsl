struct Particle {
  pos: vec3f,
  age: f32,
  vel: vec3f,
  life: f32,
  light: vec3f, // radiance gathered around the particle
  seed: f32,
  ldir: vec3f, // mean direction to that light, length 0..1 by how directional it is
  size: f32,
  kind: u32,
  bounced: u32,
  pad: vec2u,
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
