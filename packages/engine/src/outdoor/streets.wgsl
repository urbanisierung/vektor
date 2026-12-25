// What a city's ground looks like at a pixel: the pages that streets_paint.wgsl has painted, read where the table
// says, with fine grain, wet, snow and the light of street lamps on top. After terrain.wgsl's vertices and the helpers of
// surface.wgsl; stands in for terrain_shade.wgsl.
@group(1) @binding(4) var ground_map: texture_2d_array<f32>;

const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, -1.0, 1.0, 0.0, 0.0, 0.0),
);

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f,
  @location(3) @interpolate(flat) material: u32,
  @location(4) previous_clip: vec4f, // prepass only
}
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}
fn pull(vertex: u32, instance: u32) -> GroundVertex {
  return ground_vertex(vertex, instance);
}
fn vary(in: GroundVertex) -> Varying {
  let shape = textureLoad(ground_map, min(in.at >> vec2u(in.level),
    textureDimensions(ground_map, in.level) - 1u), 0, in.level);
  var out: Varying;
  out.clip = g.view_proj * vec4f(in.position, 1.0);
  out.world = in.position;
  out.object = in.position;
  out.normal = vec3f(shape.x, sqrt(max(1.0 - dot(shape.xy, shape.xy), 0.0025)), shape.y);
  return out;
}

// A little snow lies first on lawns, last where cars drive.
fn snow_on(soft: f32, xz: vec2f) -> f32 {
  if day.lying <= 0.0 {
    return 0.0;
  }
  let patchy = 0.6 * noise(xz * 0.13) + 0.4 * noise(xz * 0.9);
  return smoothstep(0.35, 0.65, day.lying * 1.7 - (1.0 - soft) * 0.85 + 0.5 * (patchy - 0.5));
}
fn bumps(p: vec2f, size: f32) -> vec2f {
  let e = 0.35;
  let q = p / size;
  let h = noise(q);
  return vec2f(h - noise(q + vec2f(e, 0.0)), h - noise(q + vec2f(0.0, e))) / e;
}

// Lakes in parks lie higher than the harbour: still water, painted on the ground.
fn pond_tilt(xz: vec2f, foot: f32) -> vec2f {
  let way = vec2f(g.time * 0.31, g.time * 0.17);
  return (1.0 - smoothstep(0.1, 0.6, foot)) * 0.03 * (bumps(xz + way, 0.7) + bumps(xz * 0.8 - way, 2.1));
}

fn surface(in: Varying) -> Surface {
  let dx = dpdx(in.world.xz);
  let dy = dpdy(in.world.xz);
  let geo = normalize(in.normal);
  let xz = in.world.xz;
  let ground = painted(xz, dx, dy);
  material = materials[0];
  let lake = ground.look.a > 0.5;
  if lake && (ground.more.g < 0.6 || in.world.y < 2.5) {
    discard; // here the harbour shows, which lies below
  }
  var base = ground.look.rgb * ground.look.rgb;
  var rough = ground.more.r;
  let soft = ground.more.g;
  var tilt = vec2f(0.0);
  let foot = max(length(dx), length(dy));
  let close = 1.0 - smoothstep(0.02, 0.09, foot);
  if close > 0.0 {
    let fine = noise(xz * 47.0);
    base *= 1.0 + close * (0.5 * (fine - 0.5) + 0.3 * (noise(xz * 11.0) - 0.5));
    tilt = close * mix(0.16, 0.5, soft) * (bumps(xz, 0.05) + bumps(xz, 0.21));
  }
  // Beyond the last trees that stand, crowns are painted on what is green.
  let green = smoothstep(0.03, 0.09, base.g - max(base.r, base.b)) * smoothstep(2200.0, 3300.0, distance(in.world, g.camera));
  if paging.natural > 0.0 {
    // Rock has edges.
    let rocky = saturate(1.0 - abs(soft - 0.7) * 9.0);
    if rocky > 0.0 {
      tilt += rocky * ((1.0 - smoothstep(0.4, 1.6, foot)) * 0.5 * bumps(xz, 2.3)
        + (1.0 - smoothstep(1.5, 5.0, foot)) * 0.55 * bumps(xz, 8.0));
    }
    // Tufts of grass throw the light about.
    if soft > 0.89 && soft < 0.95 && foot < 1.6 {
      tilt += (1.0 - smoothstep(0.15, 0.6, foot)) * 0.17 * bumps(xz, 0.8) + (1.0 - smoothstep(0.5, 1.6, foot)) * 0.1 * bumps(xz, 2.9);
    }
    // Crowns are painted by streets_natural.wgsl; they only have to look round.
    let crowns = smoothstep(0.96, 0.99, soft) * (1.0 - smoothstep(1.2, 4.0, foot)) * smoothstep(0.12, 0.5, foot);
    tilt += crowns * 0.6 * bumps(xz, 8.5);
  } else {
    base *= 1.0 - green * (0.3 + 0.35 * smoothstep(0.3, 0.6, noise(xz / 45.0)));
  }
  let wet = g.wetness * smoothstep(0.4, 0.9, geo.y);
  if wet > 0.0 {
    let hard = 1.0 - smoothstep(0.45, 0.8, soft);
    let low = 0.6 * noise(xz * 0.23) + 0.4 * noise(xz * 1.1 + 5.0);
    let puddle = hard * smoothstep(0.62 - 0.22 * wet, 0.68 - 0.18 * wet, low) * smoothstep(0.3, 0.8, wet);
    base *= mix(1.0, 0.52, wet);
    rough = mix(rough, mix(0.62, 0.32, hard), wet);
    rough = mix(rough, 0.06, puddle);
    tilt *= 1.0 - puddle;
    if g.rain > 0.0 && foot < 0.05 {
      tilt += puddle * g.rain * 0.4 * ripples(xz, g.time);
    }
  }
  let snow = snow_on(soft, xz);
  if snow > 0.0 {
    base = mix(base, vec3f(0.8, 0.83, 0.88) * (0.9 + 0.1 * noise(xz * 0.7)), snow * 0.96);
    rough = mix(rough, 0.75, snow);
  }
  if paging.lamps > 0.0 {
    // Some lamps are old and yellow, most new and white.
    let warm = mix(vec3f(1.0, 0.86, 0.68), vec3f(1.0, 0.6, 0.27), smoothstep(0.55, 0.7, noise(xz / 330.0)));
    material.emissive = base * warm * ground.more.a * paging.lamps * 4.0;
  }
  if lake {
    base = ground.look.rgb * ground.look.rgb * 0.8;
    rough = 0.13;
    tilt = pond_tilt(xz, foot);
    material.emissive = vec3f(0.0);
  }
  let n = normalize(select(geo, vec3f(0.0, 1.0, 0.0), lake) + vec3f(tilt.x, 0.0, tilt.y));
  var out: Surface;
  out.base = min(base, vec3f(0.95));
  out.metallic = 0.0;
  out.normal = n;
  out.roughness = widen(clamp(rough, 0.05, 1.0), dpdx(n), dpdy(n));
  out.f0 = vec3f(select(0.04, 0.02, lake));
  out.occlusion = select(ground.more.b, 1.0, lake);
  out.coat_roughness = 0.05;
  out.puddle = 0.0;
  return out;
}
