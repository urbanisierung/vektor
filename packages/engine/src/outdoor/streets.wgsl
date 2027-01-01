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

// Walls of pale rock, debris under them, autumn grass and the first snow, by slope and height.
struct Alp {
  base: vec3f,
  tilt: vec3f,
  bare: f32, // how much of it is no longer what the pages have
}
fn alpine(p: vec3f, geo: vec3f, foot: f32, painted_base: vec3f, stony: f32, wood: f32) -> Alp {
  let wide = noise(p.xz / 310.0 + 5.0);
  let mid = noise(p.xz / 71.0 + 17.0);
  let small = mix(noise(p.xz / 14.0), 0.5, smoothstep(4.0, 14.0, foot));
  let rough = 0.5 * wide + 0.3 * mid + 0.2 * small - 0.5;
  // Along the wall and up it: a pattern laid on from above would be drawn out there.
  let flat_ = length(geo.xz);
  let along = select(vec2f(1.0, 0.0), vec2f(-geo.z, geo.x) / max(flat_, 1e-4), flat_ > 1e-3);
  let u = dot(p.xz, vec2f(0.78, -0.62)) + 0.35 * dot(p.xz, vec2f(0.62, 0.78));
  let steep = 1.0 - smoothstep(0.66, 0.86, geo.y);
  // Gullies and ribs down the wall, and ledges across it.
  var rib = 0.0;
  var fold = 0.0;
  var sizes = array<f32, 5>(290.0, 96.0, 37.0, 13.0, 4.7);
  for (var i = 0; i < 5; i++) {
    let size = sizes[i];
    let seen = 1.0 - smoothstep(size * 0.2, size * 0.6, foot);
    if seen <= 0.0 {
      continue;
    }
    let q = vec2f(u / size, p.y / (size * 3.5)) + 13.7 * f32(i);
    let h = noise(q);
    fold += seen * (h - noise(q + vec2f(0.3, 0.0))) / 0.3 * 0.55;
    rib += seen * (h - 0.5) * (0.5 - 0.08 * f32(i));
  }
  let bed = p.y / 27.0 + 2.6 * wide + 0.004 * u;
  let banded = mix(0.65 * noise(vec2f(bed, u / 700.0)) + 0.35 * noise(vec2f(bed * 3.3, u / 160.0)), 0.5, smoothstep(6.0, 22.0, foot));
  let warm = noise(vec2f(u / 420.0, p.y / 260.0 + 3.0));
  var rock = mix(vec3f(0.235, 0.228, 0.215), vec3f(0.34, 0.285, 0.225), warm);
  rock *= paging.rock * (0.62 + 0.75 * banded) * (1.0 + 1.1 * rib);
  // Rubble: grey, in runs of coarse and fine, with what grows between it.
  let runs = noise(vec2f(u / 47.0, dot(p.xz, vec2f(0.62, 0.78)) / 190.0));
  let blocks = mix(noise(p.xz / 4.3), 0.5, smoothstep(1.2, 4.0, foot));
  let scree = mix(vec3f(0.17, 0.162, 0.148), vec3f(0.285, 0.272, 0.248), 0.5 * runs + 0.3 * mid + 0.2 * wide) * (0.65 + 0.35 * small + 0.35 * blocks)
    * mix(vec3f(1.0), paging.rock, 0.7);

  let high = p.y + 260.0 * rough;
  let over = smoothstep(paging.trees - 60.0, paging.trees + 220.0, high);
  let grass = mix(vec3f(0.098, 0.082, 0.032), vec3f(0.135, 0.098, 0.05), mid) * (0.75 + 0.5 * small);
  let stones = max(over * smoothstep(0.94, 0.8, geo.y + 0.12 * rough), smoothstep(paging.trees + 250.0, paging.trees + 620.0, high));
  // Where the map has rubble as one sheet, meadows reach into it.
  let rubble = smoothstep(0.2, 0.75, stony * (0.55 + 1.5 * (mid + 0.6 * wide - 0.5) + 0.5 * (small - 0.5)));
  let meadow = mix(painted_base, grass, max(0.85 * over, stony));
  var base = mix(meadow, scree, 0.92 * max(stones, rubble * (0.6 + 0.4 * smoothstep(0.3, 0.6, runs))));
  // Under trees only what is truly steep is bare.
  let wall = 1.0 - smoothstep(0.7, 0.85, geo.y + 0.16 * rough + 0.12 * rib - 0.09 * stony + 0.13 * wood);
  base = mix(base, rock, wall);
  // It lies longer in the shade of the north and in gullies, and slides off what is steep.
  let lies = high - 240.0 * geo.z - 320.0 * rib * steep;
  let white = smoothstep(paging.snow - 90.0, paging.snow + 110.0, lies)
    * smoothstep(0.6, 0.8, geo.y - 0.22 * rib + 0.14 * (banded - 0.5));
  base = mix(base, vec3f(0.79, 0.82, 0.87) * (0.93 + 0.07 * small), white);
  let tilt = vec3f(along.x, 0.0, along.y) * fold * wall * (1.0 - 0.7 * white)
    + vec3f(0.0, (banded - 0.5) * 0.7 * wall * (1.0 - white), 0.0);
  return Alp(base, tilt, max(max(wall, white), max(over, max(stones, stony))));
}

/** Ice that flows: crevasses across the slope, grit along it and further down, snow on top. */
fn glacier(at: vec3f, geo: vec3f, foot: f32) -> vec3f {
  let steep = saturate((1.0 - geo.y) * 6.0);
  let down = normalize(geo.xz + vec2f(1e-4, 0.0));
  let near = 1.0 - smoothstep(3.0, 14.0, foot);
  // Four fixed directions, mixed by the slope: one pattern that turned with it would be torn.
  let bent = at.xz + 46.0 * vec2f(noise(at.xz / 88.0), noise(at.xz / 88.0 + 31.0))
    + 9.0 * vec2f(noise(at.xz / 21.0 + 5.0), noise(at.xz / 21.0 + 53.0));
  var gap = 0.0;
  var grit = 0.0;
  var sum = 0.0;
  for (var i = 0; i < 4; i++) {
    let turn = 0.7853982 * f32(i);
    let dir = vec2f(cos(turn), sin(turn));
    let fits = pow(abs(dot(dir, down)), 10.0);
    if fits < 0.02 {
      continue;
    }
    let along = dot(bent, dir);
    let across = dot(bent, vec2f(-dir.y, dir.x));
    gap += fits * smoothstep(0.62, 0.78, noise(vec2f(along / 11.0, across / 52.0)));
    grit += fits * smoothstep(0.4, 0.8, noise(vec2f(along / 260.0, across / 31.0)));
    sum += fits;
  }
  gap = gap / sum * smoothstep(0.5, 0.8, noise(at.xz / 240.0 + 3.0) + 0.35 * steep);
  grit = 0.45 * grit / sum + 0.55 * noise(at.xz / 57.0 + 11.0);
  let low = 1.0 - smoothstep(-900.0, -100.0, at.y - paging.snow);
  var ice = mix(vec3f(0.55, 0.66, 0.72), vec3f(0.24, 0.23, 0.215), saturate(0.25 + 0.6 * grit) * low);
  let snow = smoothstep(-250.0, 250.0, at.y - paging.snow + 260.0 * (noise(at.xz / 90.0) - 0.5));
  ice = mix(ice, vec3f(0.8, 0.83, 0.88), snow);
  return mix(ice, vec3f(0.1, 0.24, 0.33), gap * mix(0.25, 0.75, near) * mix(1.0, 0.5, snow));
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
  var heave = 0.0;
  if paging.snow > 0.0 && !lake {
    // From afar a wood is the dark of its conifers, where no single tree is drawn any more.
    let wood = smoothstep(0.955, 0.968, soft) * (1.0 - smoothstep(0.978, 0.99, soft));
    // It begins where trees are only small cards, so that no meadow shines through between them.
    let afar = wood * smoothstep(600.0, 1600.0, distance(in.world, g.camera));
    let crowns = mix(0.55 * noise(xz / 23.0) + 0.45 * noise(xz / 130.0), noise(xz / 7.0), 0.45 * (1.0 - smoothstep(3.0, 9.0, foot)));
    tilt += afar * (1.0 - smoothstep(5.0, 16.0, foot)) * 0.5 * bumps(xz, 13.0);
    base = mix(base, mix(vec3f(0.008, 0.017, 0.009), vec3f(0.027, 0.036, 0.013), crowns), afar);
    let alp = alpine(in.world, geo, foot, base, saturate(1.0 - abs(soft - 0.6) * 8.0), wood);
    // Roads and squares stay what they are.
    let wild = smoothstep(0.35, 0.65, soft);
    // Its paint is blue: where rock meets a wood, `soft` passes through 0.8 as well.
    let icy = (1.0 - smoothstep(0.02, 0.07, abs(soft - 0.8))) * smoothstep(0.03, 0.09, base.b - base.r);
    base = mix(mix(base, alp.base, wild), glacier(in.world, geo, foot), icy);
    rough = mix(rough, 0.92, wild * alp.bare * (1.0 - icy));
    tilt += alp.tilt.xz * wild * (1.0 - icy);
    heave = alp.tilt.y * wild * (1.0 - icy);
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
    // From high above a street is a line of light: the lamps themselves, which are not drawn there, are in it.
    material.emissive *= 1.0 + day.vista * 4.0 * smoothstep(0.25, 2.5, foot);
  }
  if lake {
    base = ground.look.rgb * ground.look.rgb * 0.8;
    rough = 0.13;
    tilt = pond_tilt(xz, foot);
    material.emissive = vec3f(0.0);
  }
  let n = normalize(select(geo, vec3f(0.0, 1.0, 0.0), lake) + vec3f(tilt.x, heave, tilt.y));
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
