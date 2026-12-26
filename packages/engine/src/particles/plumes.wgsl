// Plumes: dust, spray, chips and trails outdoors. What they look like stands in `looks`, one entry per
// kind, so that a particle needs only its number. plumes.ts has the same numbers.

struct Look {
  color: vec3f, // linear, of what it is made of
  thick: f32, // opacity when it is born
  size: f32, // metres
  grows: f32, // metres it gains at last
  life: f32,
  rise: f32, // m/s^2 upwards
  drag: f32,
  carry: f32, // share of its source's speed that it takes along
  spread: f32, // m/s to all sides
  form: u32, // 0 cloud, 1 chip, 2 trail
}
struct Plume {
  pos: vec3f,
  age: f32,
  vel: vec3f,
  life: f32,
  light: vec3f, // what falls on it
  seed: f32,
  toward: vec3f, // where most of it comes from
  look: u32,
  floor: f32,
  reach: f32, // trail: seconds of its way that it covers
  pad: vec2f,
}
struct Source {
  pos: vec3f,
  first: u32,
  vel: vec3f,
  count: u32,
  look: u32,
  floor: f32,
  thick: f32,
  pad: f32,
}
struct Step {
  dt: f32,
  sources: u32,
  start: u32,
  total: u32,
  capacity: u32,
  high_water: u32,
  pad0: u32,
  pad1: u32,
}

fn hash(n: u32) -> u32 {
  let s = n * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
