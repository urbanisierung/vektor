struct Segment {
  a: vec3f,
  strength_a: f32,
  b: vec3f,
  strength_b: f32,
  side_a: vec2f,
  side_b: vec2f,
  birth: f32,
  u_a: f32,
  u_b: f32,
  pad: f32,
}
@group(1) @binding(0) var<storage, read> segments: array<Segment>;
@group(1) @binding(1) var noise: texture_2d<f32>;
@group(1) @binding(2) var repeat: sampler;

struct Mark {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f, // metres along, -1..1 across
  @location(1) strength: f32,
}

@vertex
fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Mark {
  var ends = array<u32, 6>(0u, 1u, 1u, 0u, 1u, 0u);
  var sides = array<f32, 6>(-1.0, -1.0, 1.0, -1.0, 1.0, 1.0);
  let s = segments[i];
  let far = ends[v] == 1u;
  let side = select(s.side_a, s.side_b, far) * sides[v];
  let p = select(s.a, s.b, far) + vec3f(side.x, 0.012, side.y);
  // Fade between 30 and 34 seconds (SKID_HOLD, SKID_FADE).
  let fade = 1.0 - smoothstep(30.0, 34.0, g.time - s.birth);
  return Mark(
    g.view_proj * vec4f(p, 1.0),
    vec2f(select(s.u_a, s.u_b, far), sides[v]),
    select(s.strength_a, s.strength_b, far) * fade,
  );
}

// Multiplies what is there, so the rubber darkens the floor and its reflections alike.
@fragment
fn fs(in: Mark) -> @location(0) vec4f {
  let grain = textureSample(noise, repeat, vec2f(in.uv.x * 0.35, in.uv.y * 0.11)).r;
  let speckle = textureSample(noise, repeat, vec2f(in.uv.x * 1.9, in.uv.y * 0.53)).a;
  let edge = 1.0 - smoothstep(0.65, 1.0, abs(in.uv.y));
  let groove = 1.0 - 0.45 * (1.0 - smoothstep(0.05, 0.14, abs(abs(in.uv.y) - 0.34)));
  let dark = saturate(in.strength * edge * groove * (0.55 + 0.75 * grain) * (0.75 + 0.5 * speckle)) * 0.88;
  return vec4f(vec3f(1.0 - dark), 1.0);
}
