// Glowing lines through dusty air, added onto the picture: per beam a quad along it (vertices 0..5)
// and a dot of light where it lands (6..11).
struct Beam {
  start: vec3f,
  radius: f32,
  end: vec3f,
  veil: f32, // 1: a ray of an aurora, wide and soft, without dust or dot; below 0: a line without the dot
  color: vec3f,
}
@group(1) @binding(0) var<storage, read> beams: array<Beam>;
@group(1) @binding(1) var fog_volume: texture_3d<f32>; // main view only

const MIN_CORE = 0.75; // pixels; thinner lines break up
const SPREAD = 4.0; // quad to core: room for the skirt
const DOT_RADII = 4.0;
const MIN_DOT = 2.5; // pixels
const DOT_GAIN = 2.5; // all the light lands there, the air only shows a little of it
const DOT_PULL = 0.03; // metres towards the camera, so the wall behind does not cut the dot
const FINE = 0.12; // metres, the dust's two sizes
const COARSE = 0.7;

struct Ray {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  // In screen space, both affine over the trapezoid. Line: signed distance from the middle and the
  // projected radius, in pixels. Dot: the corner, -1..1.
  @location(1) @interpolate(linear) across: vec2f,
  @location(2) @interpolate(flat) beam: u32,
  @location(3) @interpolate(flat) spot: f32, // the dot's brightness; negative on the line
  @location(4) along: f32, // 0 at the start, 1 at the end
}

// Screen pixels per metre at view distance 1.
fn focal() -> f32 {
  return 0.5 * g.resolution.y * g.proj[1][1];
}

fn shift(clip: vec4f, pixels: vec2f) -> vec4f {
  return vec4f(clip.xy + pixels * 2.0 / g.resolution * clip.w, clip.zw);
}

@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Ray {
  let beam = beams[instance];
  // Two triangles: x picks the end, y the side.
  var corners = array<vec2f, 6>(
    vec2f(0.0, -1.0), vec2f(1.0, -1.0), vec2f(0.0, 1.0),
    vec2f(0.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let corner = corners[vertex % 6u];
  let near = g.near * 1.001;
  var out: Ray; // all zero: draws nothing
  out.beam = instance;

  if vertex >= 6u {
    if beam.veil != 0.0 {
      return out;
    }
    let world = beam.end + normalize(g.camera - beam.end) * DOT_PULL;
    let clip = g.view_proj * vec4f(world, 1.0);
    if clip.w < near {
      return out;
    }
    let wanted = DOT_RADII * beam.radius * focal() / clip.w;
    let size = max(wanted, MIN_DOT);
    out.across = vec2f(2.0 * corner.x - 1.0, corner.y);
    out.clip = shift(clip, out.across * size);
    out.world = world;
    // Dimmer far away, but never lost: it is what one looks for.
    out.spot = DOT_GAIN * max(wanted / size, 0.5);
    return out;
  }

  var a = g.view_proj * vec4f(beam.start, 1.0);
  var b = g.view_proj * vec4f(beam.end, 1.0);
  if max(a.w, b.w) < near {
    return out;
  }
  // Cut off what is behind the camera, where projecting turns inside out.
  var p = beam.start;
  var q = beam.end;
  let t = (near - a.w) / (b.w - a.w);
  var ends = vec2f(0.0, 1.0);
  if a.w < near {
    p = mix(p, q, t);
    ends.x = t;
    a = mix(a, b, t);
  } else if b.w < near {
    q = mix(p, q, t);
    ends.y = t;
    b = mix(a, b, t);
  }
  let along = (b.xy / b.w - a.xy / a.w) * g.resolution;
  let len = length(along);
  let direction = select(vec2f(1.0, 0.0), along / len, len > 1e-4);
  let far = corner.x > 0.5;
  var clip = a;
  out.world = p;
  out.along = select(ends.x, ends.y, far);
  if far {
    clip = b;
    out.world = q;
  }
  let radius = beam.radius * focal() / clip.w;
  let side = corner.y * SPREAD * max(radius, MIN_CORE);
  out.across = vec2f(side, radius);
  out.clip = shift(clip, vec2f(-direction.y, direction.x) * side);
  out.spot = -1.0;
  return out;
}

fn hash(p: vec3u) -> f32 {
  var h = (p.x * 0x8da6b343u) ^ (p.y * 0xd8163841u) ^ (p.z * 0xcb1ab31fu);
  h = (h ^ (h >> 16u)) * 0x7feb352du;
  h = (h ^ (h >> 15u)) * 0x846ca68bu;
  return f32(h >> 8u) / 16777216.0;
}

fn value_noise(p: vec3f) -> f32 {
  let i = vec3u(vec3i(floor(p)));
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let x0 = mix(hash(i), hash(i + vec3u(1u, 0u, 0u)), u.x);
  let x1 = mix(hash(i + vec3u(0u, 1u, 0u)), hash(i + vec3u(1u, 1u, 0u)), u.x);
  let x2 = mix(hash(i + vec3u(0u, 0u, 1u)), hash(i + vec3u(1u, 0u, 1u)), u.x);
  let x3 = mix(hash(i + vec3u(0u, 1u, 1u)), hash(i + vec3u(1u, 1u, 1u)), u.x);
  return mix(mix(x0, x1, u.y), mix(x2, x3, u.y), u.z);
}

// How much the dust in the air at p lights up, 1 on average.
fn dust(p: vec3f, distance: f32) -> f32 {
  let drift = vec3f(0.05, -0.02, 0.03) * g.time;
  // Grain under two pixels would sparkle: fade to its mean.
  let shown = saturate(FINE * focal() / distance - 1.0);
  let fine = mix(0.5, value_noise((p + drift) / FINE), shown);
  let coarse = value_noise((p - drift * 2.0) / COARSE);
  return 0.55 + 0.9 * mix(coarse, fine, 0.5);
}

// The beam's light at this fragment, before fog.
fn glow(in: Ray) -> vec3f {
  let color = beams[in.beam].color;
  if beams[in.beam].veil > 0.0 {
    // Sharp below, fading upwards, as the air gets thinner.
    let width = max(in.across.y, MIN_CORE);
    let x = in.across.x / width;
    let edge = saturate(1.0 - x * x / (SPREAD * SPREAD));
    let up = smoothstep(0.0, 0.12, in.along) * pow(saturate(1.0 - in.along), 1.7);
    return color * exp(-0.5 * x * x) * edge * up * in.across.y / width;
  }
  var core: f32;
  var skirt = 0.0;
  var strength: f32;
  if in.spot >= 0.0 {
    let x2 = dot(in.across, in.across);
    core = saturate((exp(-3.0 * x2) - exp(-3.0)) / (1.0 - exp(-3.0)));
    strength = in.spot;
  } else {
    let width = max(in.across.y, MIN_CORE);
    let x = in.across.x / width;
    core = exp(-1.5 * x * x);
    // Faint and wide, down to nothing at the quad's edge.
    skirt = 0.12 * exp(-0.3 * x * x) * saturate(1.0 - x * x / (SPREAD * SPREAD));
    // A line widened to the minimum is dimmed as much, so far is never brighter than near.
    strength = in.across.y / width * dust(in.world, distance(g.camera, in.world));
  }
  // Where the core is bright it burns towards white; the skirt keeps the colour.
  let peak = max(color.r, max(color.g, color.b));
  let hot = 0.7 * core * core * saturate(0.2 * peak * strength * g.exposure);
  return (mix(color, vec3f(peak), hot) * core + color * skirt) * strength;
}

// Alpha is not blended into the target.
fn added(light: vec3f) -> vec4f {
  return vec4f(clamp(light, vec3f(0.0), vec3f(64000.0)), 0.0);
}

@fragment
fn fs(in: Ray) -> @location(0) vec4f {
  let fog = fog_at(fog_volume, in.clip.xy / g.resolution, view_distance(in.clip.z));
  return added(glow(in) * (1.0 - fog.a));
}

// The fog volume belongs to the main view.
@fragment
fn fs_mirrored(in: Ray) -> @location(0) vec4f {
  return added(glow(in));
}
