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
  @location(2) ground: vec2f,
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
    p.xz,
  );
}

// Multiplies what is there, so the rubber darkens the floor and its reflections alike.
@fragment
fn fs(in: Mark) -> @location(0) vec4f {
  // Rubber smears along the direction of travel: slow noise along, fast across.
  let smear = textureSample(noise, repeat, vec2f(in.uv.x * 0.09, in.uv.y * 0.47)).r;
  let fine = textureSample(noise, repeat, vec2f(in.uv.x * 0.21, in.uv.y * 1.6)).a;
  // Patches where the tyre bit or skipped, tied to the floor so the four wheels differ.
  let patchy = textureSample(noise, repeat, in.ground * 0.31).r;
  let grit = textureSample(noise, repeat, in.ground * 1.3).a;
  let ragged = abs(in.uv.y) + (grit - 0.5) * 0.16;
  let edge = 1.0 - smoothstep(0.82, 1.0, ragged);
  // Four ribs with three grooves between them; the loaded shoulders lay down most rubber. Far away,
  // where a groove is under a pixel, the bands give way to their mean.
  let across = in.uv.y * 2.0 + (smear - 0.5) * 0.18;
  let far = saturate(fwidth(in.uv.y) * 4.0 - 0.3);
  let groove = mix(smoothstep(0.07, 0.17, abs(across - round(across))), 0.85, far);
  let shoulder = 0.85 + 0.45 * smoothstep(0.4, 0.75, abs(in.uv.y));
  let tread = mix(0.12, 1.0, groove) * shoulder * (0.6 + 0.8 * smoothstep(0.3, 0.7, fine));
  let body = in.strength * mix(0.45, 1.0, smoothstep(0.2, 0.75, patchy * 0.6 + smear * 0.4));
  let dark = saturate(body * edge * tread * (0.75 + 0.5 * grit) * 1.35) * 0.95;
  return vec4f(vec3f(1.0 - dark), 1.0);
}
