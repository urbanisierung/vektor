// What the water of harbour.wgsl looks like: small waves out of one tiling picture, resolved where they are larger than
// a pixel and roughness where they are not, so that the sun's path is as wide from 500 m as from a pier.
// After streets_pages.wgsl and the helpers of surface.wgsl.
@group(1) @binding(1) var wave_map: texture_2d<f32>;
@group(1) @binding(2) var wave_sampler: sampler;
// How rivers flow, -1..1 along x and z; in a flood also where it gets to, 1 or 0. One picture: a stage has but 16.
@group(1) @binding(4) var flow_map: texture_2d<f32>;
@group(1) @binding(3) var skyline_map: texture_2d<f32>; // mean height of the roofs / 510 m, 16 m a texel

override SKYLINE_STEPS: i32 = 12;
const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, -1.0, 1.0, 0.0, 0.0, 0.0),
);
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}

// Pictures whose first sample lies on the land's corner and the last on the other.
fn over_land(map: texture_2d<f32>, xz: vec2f) -> vec4f {
  let side = f32(textureDimensions(map).x);
  let at = (xz + paging.half) / (2.0 * paging.half) * (side - 1.0) + 0.5;
  return textureSampleLevel(map, linear_clamp, at / side, 0.0);
}

// Size of a copy of the picture in metres, and its share of the slopes' variance.
const WAVES = array<vec2f, 4>(vec2f(2.3, 0.36), vec2f(8.9, 0.32), vec2f(37.0, 0.22), vec2f(131.0, 0.1));
const PICTURE_VARIANCE = 0.19;

fn surface(in: Varying) -> Surface {
  let xz = in.object.xz;
  let dx = dpdx(xz);
  let dy = dpdy(xz);
  let foot = max(min(length(dx), length(dy)), max(length(dx), length(dy)) * 0.125);
  var ground = painted(xz, dx, dy);
  var stream = vec2f(0.0);
  if paging.natural > 0.0 {
    // The sea goes on where the map ends.
    let off = max(abs(xz.x), abs(xz.y)) - paging.half;
    let deep = mix(vec3f(0.01, 0.028, 0.027), vec3f(0.024, 0.038, 0.026), 0.5);
    ground.look = mix(ground.look, vec4f(sqrt(deep), 1.0), smoothstep(-200.0, 0.0, off));
    ground.more.r *= 1.0 - smoothstep(-200.0, 0.0, off);
    let flow = over_land(flow_map, xz);
    if harbour.level > 0.0 {
      let dry = 1.0 - ground.look.a;
      if off < 0.0 && dry > 0.5 && flow.z < 0.5 {
        discard; // behind a dike
      }
      // A flood is brown everywhere, and shallow over fields and streets.
      let silt = sqrt(vec3f(0.105, 0.078, 0.042));
      ground.look = vec4f(mix(ground.look.rgb, silt, max(dry, 0.7 * saturate(harbour.level))), 1.0);
      ground.more.r = mix(ground.more.r, 0.2, dry);
    }
    if harbour.flow > 0.0 && off < 0.0 {
      stream = flow.xy * harbour.flow;
    }
  }
  let fast = length(stream);
  let near_land = ground.more.r * step(0.02, ground.look.a);
  let speed = length(harbour.wind);
  let along = select(vec2f(1.0, 0.0), harbour.wind / speed, speed > 0.1);
  let windward = vec2f(dot(xz, along), dot(xz, vec2f(-along.y, along.x)));

  // Gusts press dark patches into the water, between them it lies smooth; long streaks run with the wind.
  let gust = noise(windward * vec2f(0.0016, 0.0031) - vec2f(g.time * 0.004, 0.0));
  let streak = noise(windward * vec2f(0.0023, 0.021) + 31.0);
  let slick = smoothstep(0.62, 0.8, noise(windward * vec2f(0.0009, 0.0062) + 77.0));
  var force = (0.45 + 0.95 * gust + 0.35 * (streak - 0.5)) * (1.0 - 0.7 * slick) * (1.0 - 0.55 * near_land);
  var paw = 0.0;
  if day.vista > 0.0 {
    // Cat's paws: gusts that run over the water, ragged at their front.
    let at = windward * vec2f(0.0052, 0.0083) - vec2f(g.time * 0.018, 0.0);
    paw = smoothstep(0.5, 0.78, noise(at) * 0.7 + 0.3 * noise(at * 4.3 + 11.0)) * saturate(speed / 5.0);
    force = force * (0.75 + 1.3 * paw);
  }
  // Slopes of open water by its wind (Cox and Munk), a little less in a river.
  // What flows is never smooth.
  let variance = (0.002 + 0.0046 * speed) * max(force, 0.08) + 0.006 * min(fast * fast, 4.0);

  var tilt = vec2f(0.0);
  var left = 0.0;
  var lace = 0.0;
  var list = WAVES;
  // The long waves' pictures repeat within sight of a flight: pushed about by more than half their size they do not.
  let push = day.vista * vec2f(noise(xz * 0.0071 + 3.0) - 0.5, noise(xz * 0.0063 + 57.0) - 0.5);
  for (var i = 0u; i < 4u; i++) {
    let size = list[i].x;
    let seen = 1.0 - smoothstep(size / 40.0, size / 5.0, foot);
    left += list[i].y * (1.0 - seen * seen);
    if seen > 0.0 {
      let c = select(vec2f(0.8, 0.6), vec2f(1.0, 0.0), i % 2u == 0u);
      // Turned into the wind, every other copy a little across it.
      let axis = vec2f(along.x * c.x - along.y * c.y, along.x * c.y + along.y * c.x);
      let turn = mat2x2f(axis.x, -axis.y, axis.y, axis.x);
      let drift = vec2f(sqrt(1.3 * size) * 0.4 * g.time, 0.0);
      var w = vec4f(0.0);
      if fast < 0.03 || i == 3u {
        w = textureSampleGrad(wave_map, wave_sampler, (turn * xz - drift) / size + push * select(0.0, 1.2, i > 1u), turn * dx / size, turn * dy / size);
      } else {
        // Carried along for some seconds, then taken from the start again, two at a time that hide each other's jump.
        let lasts = 2.0 + size * 0.35;
        for (var k = 0u; k < 2u; k++) {
          let part = fract(g.time / lasts + 0.5 * f32(k));
          let moved = turn * (xz - stream * (part - 0.5) * lasts) + 0.37 * size * f32(k);
          w += (1.0 - abs(2.0 * part - 1.0))
            * textureSampleGrad(wave_map, wave_sampler, (moved - 0.4 * drift) / size, turn * dx / size, turn * dy / size);
        }
      }
      tilt += (w.xy * turn) * seen * sqrt(list[i].y * variance / PICTURE_VARIANCE);
      lace = max(lace, w.z * f32(i == 1u));
    }
  }
  if g.rain > 0.0 && foot < 0.05 {
    tilt += g.rain * 0.25 * ripples(xz, g.time);
  }
  left = left * variance + g.rain * 0.004;
  let eye = normalize(g.camera - in.world);
  // Seen along the water, the slopes that face away hide: the mean one leans towards the eye.
  let sigma = sqrt(0.5 * left);
  let lean = sigma * (1.0 - smoothstep(0.0, 4.0 * sigma + 0.02, eye.y));
  let n = normalize(vec3f(in.normal.x, 0.0, in.normal.z) + vec3f(-tilt.x, 1.0, -tilt.y)
    + vec3f(eye.x, 0.0, eye.z) * lean);

  // Silt: what the pages say, moving in slow clouds; greener where the bay is open.
  let cloud = 0.6 * noise(windward * 0.0041 + 9.0) + 0.4 * noise(windward * 0.017);
  var base = ground.look.rgb * ground.look.rgb * (0.7 + 0.6 * cloud);
  base = mix(base, vec3f(0.05, 0.05, 0.034), 0.45 * near_land);
  if day.vista > 0.0 {
    // More light comes back out of it than from a page, most where the bottom is near; a gust darkens it.
    let bank = near_land * (1.0 - near_land) * 4.0;
    // A low sun lights it from the side, far below the surface.
    let low = 1.0 - smoothstep(0.08, 0.45, day.sun_direction.y);
    base = base * (1.65 + 1.3 * low - 0.45 * paw) + vec3f(0.006, 0.017, 0.016) * (0.45 + bank)
      + vec3f(0.012, 0.026, 0.034) * low;
  }
  var rough = sqrt(sqrt(left + 0.0009));
  // Foam where waves run against a wall or a pile, and crests that break in a strong wind.
  let run = 0.5 + 0.5 * sin(g.time * 0.9 + 6.0 * noise(xz * 0.11));
  let edge = smoothstep(0.72, 1.0, near_land + 0.12 * run) * smoothstep(0.2, 0.75, lace + 0.25 * run);
  let crest = smoothstep(6.0, 13.0, speed) * smoothstep(0.72, 0.9, noise(windward * vec2f(0.21, 0.07) - vec2f(g.time * 0.5, 0.0)));
  let seen_lace = mix(0.35, smoothstep(0.35, 0.7, lace), 1.0 - smoothstep(0.2, 1.2, foot));
  let foam = saturate(edge * 0.7 + crest * seen_lace * 0.8 * (1.0 - near_land));
  base = mix(base, vec3f(0.62, 0.64, 0.63), foam);
  rough = mix(rough, 0.8, foam);

  material = materials[0];
  if day.vista > 0.0 {
    // By night the eye still makes out the water under the city's sky.
    material.emissive = vec3f(0.0052, 0.0068, 0.0105) * g.lamps * (0.55 + 0.6 * cloud + 0.35 * slick) * (1.0 - foam);
  }
  var out: Surface;
  out.base = base;
  out.metallic = 0.0;
  out.normal = n;
  out.roughness = widen(clamp(rough, 0.05, 1.0), dpdx(n), dpdy(n));
  // From high above small waves of every slope mirror more of the sky than one level sheet.
  out.f0 = vec3f(mix(0.02, 0.045, day.vista));
  out.occlusion = 1.0;
  out.coat_roughness = 0.05;
  out.puddle = 0.0;
  return out;
}

// What the water mirrors where the screen has no answer: the sky, and before it the city as blocks out of a coarse
// map of its roofs, followed with a cone as wide as the water is rough. By night with its windows.
fn skyline(p: vec3f, r: vec3f, rough: f32) -> vec3f {
  let open = environment_radiance(p, r, rough);
  let level = max(length(r.xz), 1e-3);
  let dir = r.xz / level;
  let up = max(r.y, 0.0) / level;
  // A slope turns what is mirrored by twice as much.
  // Lamps are drawn out into streaks by every wave on the way.
  let wide = max(rough * rough * 1.7, mix(0.05, 0.34, g.lamps));
  var clear = 1.0;
  var lit = vec3f(0.0);
  let facing = saturate(-dot(dir, day.sun_direction.xz)) * day.sun_on;
  let wall = 0.24 * (day.sun_color * facing * 0.55 / 3.14159 + sky_irradiance(vec3f(-dir.x, 0.0, -dir.y)));
  var t = 12.0 * (1.0 + 0.5 * noise(p.xz * 3.7));
  // As far as 5 km in any number of steps.
  let grow = pow(420.0, 1.0 / f32(SKYLINE_STEPS));
  for (var i = 0; i < SKYLINE_STEPS; i++) {
    let y = t * up;
    let cone = 2.0 + t * wide;
    if y - cone > 480.0 || clear < 0.03 {
      break;
    }
    let at = p.xz + dir * t;
    let roof = textureSampleLevel(skyline_map, linear_clamp, (at + paging.half) / (2.0 * paging.half), min(log2(max(cone / 12.0, 1.0)), 3.0)).r * 510.0;
    let take = clear * saturate(0.5 + 0.5 * (roof - y) / cone) * smoothstep(3.0, 9.0, roof) * exp(-t * day.haze);
    if take > 0.0 {
      var glow = vec3f(0.0);
      if g.lamps > 0.0 {
        let own = hash2(vec2i(floor(at / 48.0)));
        let warm = mix(vec3f(1.0, 0.62, 0.3), vec3f(0.8, 0.9, 1.0), step(0.7, fract(own * 7.3)));
        // Windows, and the street along the shore.
        glow = g.lamps * warm * (0.14 + 0.9 * own * own + 1.1 * exp(-y / 9.0));
        if day.vista > 0.0 {
          // Single bright lamps with dark between them: each draws its own streak towards the eye.
          let lamp = hash2(vec2i(floor(at / 21.0)) + 91);
          let one = mix(vec3f(1.0, 0.72, 0.42), vec3f(0.9, 0.95, 1.0), step(0.62, fract(lamp * 13.7)));
          glow = glow * 0.9 + g.lamps * one * 7.0 * pow(lamp, 5.0) * exp(-y / 40.0);
        }
      }
      lit += take * (wall + glow);
      clear -= take;
    }
    t *= grow;
  }
  return lit + open * clear;
}
