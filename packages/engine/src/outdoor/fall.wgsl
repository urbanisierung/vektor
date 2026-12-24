// Falling rain and snow (fall.ts): per drop a quad along the way it moves while the shutter is open, no buffers.
// `common` is prepended.
struct Fall {
  streak: array<vec4f, 2>, // rain, snow: metres a drop smears over, the camera's flight included
  offset: array<vec4f, 6>, // per kind and cube: how far the drops have come against the cube, parts of a side
  cubes: array<vec4f, 3>, // where the middle is from the camera, metres a side
  radii: array<vec4f, 2>, // rain, snow: metres across per cube
}
@group(1) @binding(0) var<uniform> fall: Fall;

const MIN_WIDTH = 1.2; // pixels; thinner ones sparkle
const MOST_WIDTH = vec2f(5.0, 14.0); // pixels: rain, snow
const MOST_LENGTH = 0.14; // of the picture's height: at the edge of a fast flight streaks would be lines

struct Drop {
  @builtin(position) clip: vec4f,
  // Pixels along and across the streak, affine on screen.
  @location(0) @interpolate(linear) at: vec2f,
  @location(1) @interpolate(flat) half_size: vec2f, // of the middle line, and the width
  @location(2) @interpolate(flat) color: vec4f, // premultiplied
  @location(3) @interpolate(flat) snow: u32,
}

fn hashed(n: u32) -> u32 {
  let s = n * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn unit(n: u32) -> f32 {
  return f32(n >> 8u) / 16777216.0;
}

@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Drop {
  let snow = instance >> 16u;
  let i = instance & 0xffffu;
  let box = i % 3u;
  let side = fall.cubes[box].w;
  let h0 = hashed(instance);
  let h1 = hashed(h0);
  let h2 = hashed(h1);
  let h3 = hashed(h2);
  let place = vec3f(unit(h0), unit(h1), unit(h2));
  let random = unit(h3);
  var rel = (fract(place + fall.offset[snow * 3u + box].xyz) - 0.5) * side;
  var out: Drop; // all zero: draws nothing
  // Cubes have no seam as long as drops are gone before they reach a face.
  let edge = max(abs(rel.x), max(abs(rel.y), abs(rel.z))) / (0.5 * side);
  var fade = saturate((1.0 - edge) / 0.15);
  rel += fall.cubes[box].xyz;
  if snow == 1u {
    let phase = 2.0 * PI * vec2f(random, fract(random * 7.31));
    let rate = 1.3 + 1.7 * fract(random * 13.7);
    let swing = sin(vec2f(rate, rate * 0.83) * g.time + phase) * 0.12;
    rel += vec3f(swing.x, 0.0, swing.y);
  }
  let world = g.camera + rel;
  // Nothing falls from above the clouds, and none is in the cockpit.
  if day.cloud_top > 0.0 {
    fade *= saturate((day.cloud_top - world.y) / 60.0);
  }
  let distance = length(rel);
  fade *= smoothstep(0.4, 0.9, distance);
  if floods.on != 0u {
    // As far as it looks: a long lens brings the drops near, too.
    fade *= smoothstep(1.5, 9.0, distance * 1.7 / g.proj[1][1]);
  }
  let near = g.near * 1.001;
  let centre = g.view_proj * vec4f(world, 1.0);
  if fade <= 0.0 || centre.w < near {
    return out;
  }

  // The streak's ends, cut off before the camera where projecting turns inside out.
  let streak = fall.streak[snow].xyz * (0.5 * (0.8 + 0.4 * random));
  var a = g.view_proj * vec4f(world - streak, 1.0);
  var b = g.view_proj * vec4f(world + streak, 1.0);
  if a.w < near {
    a = mix(a, centre, (near - a.w) / (centre.w - a.w));
  }
  if b.w < near {
    b = mix(b, centre, (near - b.w) / (centre.w - b.w));
  }
  let along = (b.xy / b.w - a.xy / a.w) * 0.5 * g.resolution;
  let whole = length(along);
  let direction = select(vec2f(0.0, 1.0), along / whole, whole > 1e-3);
  let len = min(whole, MOST_LENGTH * g.resolution.y);
  let radius = fall.radii[snow][box];
  let wide = radius * g.resolution.y * g.proj[1][1] / centre.w;
  var most = MOST_WIDTH[snow];
  if floods.on != 0u && snow == 0u {
    most = max(MIN_WIDTH, 0.0018 * g.resolution.y); // threads, not ribbons, before faces
  }
  let width = clamp(wide, MIN_WIDTH, most);
  // Fainter instead of thinner.
  var alpha = fade * min(wide / MIN_WIDTH, 1.0);
  if snow == 1u {
    alpha *= (0.55 + 0.4 * random) * sqrt(width / (width + 0.3 * len));
  } else {
    alpha *= 0.18 + 0.14 * random;
  }

  // Light: the sky all around, and the sun from behind the drop.
  let up = vec3f(0.0, 1.0, 0.0);
  var light = sky_irradiance(up) * select(1.4, 1.1, snow == 1u);
  if day.sun_on > 0.0 {
    let k = 0.65;
    let c = dot(rel / max(distance, 1e-3), day.sun_direction);
    let forward = (1.0 - k * k) / (4.0 * PI * pow(1.0 + k * k - 2.0 * k * c, 1.5));
    let scatter = forward * select(0.6, 0.3, snow == 1u) + select(0.01, 0.12, snow == 1u);
    light += day.sun_color * sun_shadow(world, vec3f(0.0)) * scatter;
  }
  if floods.on != 0u {
    // Dry under the roofs. Drops shine against the lamps.
    alpha *= rain_at(world) * select(1.2, 1.0, snow == 1u);
    if alpha <= 0.0 {
      return Drop();
    }
    let ray = rel / max(distance, 1e-3);
    let k = select(0.8, 0.5, snow == 1u);
    for (var j = 0u; j < floods.count; j++) {
      let lamp = flood_light(j, world);
      let c = dot(ray, lamp.to_light);
      let forward = (1.0 - k * k) / (4.0 * PI * pow(1.0 + k * k - 2.0 * k * c, 1.5));
      // Whatever way one looks, a drop shows the lamps in it, small and upside down.
      light += lamp.radiance * (forward + select(0.3, 0.2, snow == 1u));
    }
  }
  out.color = vec4f(light * alpha, alpha);

  var corners = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let corner = corners[vertex];
  out.half_size = vec2f(0.5 * len, 0.5 * width);
  out.at = corner * vec2f(out.half_size.x + out.half_size.y, out.half_size.y);
  let pixels = direction * out.at.x + vec2f(-direction.y, direction.x) * out.at.y;
  out.clip = vec4f(centre.xy + pixels * 2.0 / g.resolution * centre.w, centre.zw);
  out.snow = snow;
  return out;
}

@fragment
fn fs(in: Drop) -> @location(0) vec4f {
  // A capsule around the middle line: a disc when the drop barely moves.
  let out_of = vec2f(max(abs(in.at.x) - in.half_size.x, 0.0), in.at.y);
  let d = length(out_of) / in.half_size.y;
  var soft = saturate(1.0 - d * d);
  if in.snow == 1u {
    soft = 1.0 - smoothstep(0.25, 1.0, d);
  }
  return in.color * soft;
}
