// Glass with rain, dust and scratches, and the blur of blades. Premultiplied over the finished picture.
struct Pane {
  m: mat4x4f, // w of the first three columns: the place from the camera, or 0
  color: vec3f,
  opacity: f32,
  wet: f32,
  speed: f32,
  worn: f32,
  inside: f32,
  mirrored: vec4f,
  crept: vec4f,
}
@group(1) @binding(0) var<storage, read> panes: array<Pane>;
@group(1) @binding(1) var last_picture: texture_2d<f32>;
@group(1) @binding(2) var fog_volume: texture_3d<f32>;

struct Seen {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) local: vec3f,
  @location(4) @interpolate(flat) pane: u32,
}

@vertex
fn vs(
  @location(0) position: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f,
  @builtin(instance_index) index: u32,
) -> Seen {
  let m = panes[index].m;
  let turned = (m * vec4f(position, 0.0)).xyz;
  let world = turned + m[3].xyz;
  let near = vec3f(m[0].w, m[1].w, m[2].w);
  var clip = g.view_proj * vec4f(world, 1.0);
  if any(near != vec3f(0.0)) {
    clip = g.view_proj * vec4f(turned + near, 0.0) + vec4f(0.0, 0.0, g.near, 0.0);
  }
  return Seen(clip, world, (m * vec4f(normal, 0.0)).xyz, uv, position, index);
}

fn hash4(cell: vec2f, seed: f32) -> vec4f {
  var p = fract(vec4f(cell.xyxy) * vec4f(0.1031, 0.1030, 0.0973, 0.1099) + seed * 0.137);
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}
fn soft_noise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = p - i;
  let u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash4(i, 1.0).x, hash4(i + vec2f(1.0, 0.0), 1.0).x, u.x),
    mix(hash4(i + vec2f(0.0, 1.0), 1.0).x, hash4(i + vec2f(1.0, 1.0), 1.0).x, u.x),
    u.y,
  );
}

// ---- water ----

struct Drop {
  slope: vec2f, // of the water's skin, along u and v
  cover: f32,
}
fn richer(a: Drop, b: Drop) -> Drop {
  if b.cover > a.cover {
    return b;
  }
  return a;
}
// A bead at `d` (metres from its middle), `r` across; long along v by `long`.
fn bead(d: vec2f, r: f32, long: f32, px: f32) -> Drop {
  let q = d / vec2f(r, r * long);
  let l = length(q);
  let cover = saturate((1.0 - l) * r / max(px, 1e-5) + 0.5);
  return Drop(q * smoothstep(0.0, 1.0, l) * 1.3, cover * step(1e-6, r));
}
// Beads that sit where they fell, one per cell. They come, grow a little and are blown off.
fn beads(uv: vec2f, cell: f32, wet: f32, still: f32, seed: f32, px: f32) -> Drop {
  let p = uv / cell;
  let i = floor(p);
  let h = hash4(i, seed);
  let life = g.time * (0.10 + 0.25 * h.w) / max(still, 0.15) + h.z * 7.0;
  let k = hash4(i, seed + 3.0 + floor(life));
  let age = fract(life);
  let there = step(k.x, wet) * smoothstep(0.0, 0.04, age) * smoothstep(1.0, 0.75, age);
  let r = cell * mix(0.12, 0.36, k.w * k.w) * there;
  let at = 0.36 + 0.28 * k.yz;
  return bead((p - i - at) * cell, r, 1.0 + 0.5 * h.x, px);
}
// Runs: a head creeping along v by fits and starts, thinning behind it to a thread that breaks into beads.
fn runs(uv: vec2f, wide: f32, wet: f32, crept: f32, speed: f32, seed: f32, px: f32) -> Drop {
  let column = floor(uv.x / wide);
  let h = hash4(vec2f(column, 7.0), seed);
  let long = 0.22 + 0.2 * h.x;
  // The air drives them; what is left in the wake stays.
  let along = uv.y / long - crept * (0.6 + 0.8 * h.y) / long + h.z * 13.0;
  let row = floor(along);
  let k = hash4(vec2f(column, row), seed + 1.0);
  if k.x > wet {
    return Drop(vec2f(0.0), 0.0);
  }
  let wander = (soft_noise(vec2f(column * 17.0, uv.y * 24.0)) - 0.5) * wide * 0.5;
  let middle = (column + 0.5) * wide + (k.y - 0.5) * wide * 0.35 + wander;
  // Stick and slip: the head's place within its row.
  let t = g.time * 0.7 + k.z * 6.0;
  let head = 0.8 + 0.08 * sin(t) * sin(t * 2.3 + k.w * 6.0);
  let behind = (head - fract(along)) * long; // metres
  let r = wide * mix(0.10, 0.2, k.w) / (1.0 + speed * 0.012);
  var out = bead(vec2f(uv.x - middle, -behind), r, 1.25 + speed * 0.012, px);
  if behind > 0.0 {
    let thread = r * 0.55 * (1.0 - behind / long) * smoothstep(0.0, r, behind);
    let d = uv.x - middle;
    let cover = saturate((thread - abs(d)) / max(px, 1e-5) + 0.5) * step(1e-5, thread);
    out = richer(out, Drop(vec2f(d / max(thread, 1e-5), 0.0) * 0.8, cover * 0.85));
    let step_ = r * 3.4;
    let n = floor(behind / step_);
    let b = hash4(vec2f(column + n * 3.0, row), seed + 5.0);
    let left = r * mix(0.0, 0.5, b.x) * (1.0 - behind / long);
    out = richer(out, bead(vec2f(d + (b.y - 0.5) * r, (fract(behind / step_) - 0.5) * step_), left, 1.2, px));
  }
  return out;
}
fn water_on(uv: vec2f, pane: Pane, px: f32) -> Drop {
  let still = 1.0 / (1.0 + pane.speed * 0.05);
  var d = beads(uv, 0.007, pane.wet * 0.75, still, 2.0, px);
  d = richer(d, beads(uv + 0.31, 0.016, pane.wet * 0.55, still, 11.0, px));
  d = richer(d, runs(uv, 0.032, pane.wet * 0.8, pane.crept.x, pane.speed, 21.0, px));
  return richer(d, runs(uv + 0.017, 0.055, pane.wet * 0.7, pane.crept.x * 1.3, pane.speed, 31.0, px));
}

// A visor right before the eye, its mesh around it with -z ahead. Share of the drops that stay at `at`, metres across and up from
// the middle of the view: the wind clears where one looks, and low down, over the instruments, there are hardly any.
fn visor_field(at: vec2f, speed: f32) -> f32 {
  let free = exp(-dot(at / vec2f(0.075, 0.04), at / vec2f(0.075, 0.04)));
  let low = mix(0.06, 1.0, smoothstep(-0.045, -0.005, at.y));
  return low * (1.0 - free * mix(0.45, 0.95, saturate(speed / 30.0)));
}
fn visor_beads(uv: vec2f, up: f32, cell: f32, share: f32, still: f32, speed: f32, seed: f32, px: f32) -> Drop {
  // The cell's middle decides, or drops would be cut in two.
  let middle = (floor(uv / cell) + 0.5) * cell;
  let at = vec2f(middle.x, up + uv.y - middle.y);
  return beads(uv, cell, share * visor_field(at, speed), still, seed, px);
}
// `up`: metres over the middle of the view.
fn water_on_visor(uv: vec2f, up: f32, pane: Pane, px: f32) -> Drop {
  let still = 1.0 / (1.0 + pane.speed * 0.05);
  var d = visor_beads(uv, up, 0.0045, pane.wet * 0.16, still, pane.speed, 2.0, px);
  d = richer(d, visor_beads(uv, up, 0.0095, pane.wet * 0.09, still, pane.speed, 11.0, px));
  // Runs keep to the sides and get thinner towards the middle.
  let room = smoothstep(0.35, 0.9, visor_field(vec2f(uv.x, up), pane.speed));
  if room > 0.0 {
    var run = runs(uv, 0.034, pane.wet * 0.3, pane.crept.x, pane.speed + 60.0, 21.0, px);
    run.cover *= room;
    d = richer(d, run);
  }
  return d;
}

// ---- wear ----

// Light that fine scratches throw at the eye: only those that lie across the way to the light glint, so
// that they form rings around it. `to`: the light's direction along the pane, u and v.
fn scratched(uv: vec2f, cell: f32, to: vec2f, px: f32, seed: f32) -> f32 {
  let p = uv / cell;
  let i = floor(p);
  var sum = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let c = i + vec2f(f32(x), f32(y));
      let h = hash4(c, seed);
      let angle = h.z * PI;
      let line = vec2f(cos(angle), sin(angle));
      let glint = 1.0 - abs(dot(line, to));
      if glint < 0.55 {
        continue;
      }
      let d = p - c - h.xy;
      let t = clamp(dot(d, line), -0.8, 0.8);
      // Slightly bent, as from a cloth.
      let bow = vec2f(-line.y, line.x) * (t * t - 0.3) * (h.w - 0.5) * 0.5;
      let away = length(d - line * t - bow) * cell;
      let width = 0.00006;
      // Thinner than a pixel: as bright as its share of it.
      let cover = saturate(1.0 - away / max(px, width)) * min(1.0, width / px * 2.0);
      sum += cover * pow(glint, 5.0) * (0.3 + h.w);
    }
  }
  return sum;
}

fn screen_uv(clip: vec4f) -> vec2f {
  return clip.xy / g.resolution;
}
fn seen_through_air(color: vec4f, in: Seen) -> vec4f {
  let air = air_to(in.world);
  let fog = fog_at(fog_volume, screen_uv(in.clip), view_distance(in.clip.z));
  let lit = color.rgb * air.through + air.light * color.a;
  return vec4f(lit * (1.0 - fog.a) + fog.rgb * color.a, color.a);
}

// What the pane mirrors for the pilot: the panel's top in the sun, and darkness.
fn mirrored_cabin(in: Seen, pane: Pane, r: vec3f, up_light: vec3f) -> vec3f {
  let m = pane.m;
  let ray = vec3f(dot(r, m[0].xyz), dot(r, m[1].xyz), dot(r, m[2].xyz));
  let shade = 0.05 * up_light;
  if ray.y >= -1e-3 {
    return shade;
  }
  let t = (pane.mirrored.x - in.local.y) / ray.y;
  let hit = in.local + ray * t;
  let ends = smoothstep(pane.mirrored.y - 0.03, pane.mirrored.y + 0.03, hit.z)
    * smoothstep(pane.mirrored.z + 0.03, pane.mirrored.z - 0.03, hit.z);
  if t <= 0.0 || ends <= 0.0 {
    return shade;
  }
  let up = normalize(m[1].xyz);
  let sun = sun_light_on(in.world + r * t, up);
  let cloth = 0.045 * (0.8 + 0.4 * soft_noise(hit.xz * 60.0));
  let lit = cloth * (sun.radiance * max(dot(up, sun.to_light), 0.0) / PI + up_light);
  let glow = pane.mirrored.w * vec3f(1.0, 0.62, 0.34) * smoothstep(pane.mirrored.y, pane.mirrored.z, hit.z);
  return mix(shade, lit + glow, ends);
}

@fragment
fn fs_glass(in: Seen, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let pane = panes[in.pane];
  let du = dpdx(in.uv);
  let dv = dpdy(in.uv);
  let along_u = dpdx(in.world) * dv.y - dpdy(in.world) * du.y;
  let along_v = dpdy(in.world) * du.x - dpdx(in.world) * dv.x;
  let turn = du.x * dv.y - dv.x * du.y;
  let px = max(sqrt(abs(turn)), 1e-6);
  let v = normalize(g.camera - in.world);
  var n = normalize(in.normal);
  if dot(n, v) < 0.0 {
    n = -n;
  }
  let nv = max(dot(n, v), 1e-3);
  let within = pane.inside > 0.5;
  let up_light = open_light(in.world, vec3f(0.0, 1.0, 0.0));
  let faces = 2.0 / (1.0 + fresnel(vec3f(0.04), nv).x);
  let mirror = faces * fresnel(vec3f(0.04), nv).x;
  let r = reflect(-v, n);

  var color: vec3f;
  if within {
    color = mirror * mirrored_cabin(in, pane, r, up_light);
  } else {
    color = mirror * sky_radiance(r, 0.03);
  }
  color += pane.opacity * pane.color * up_light * 0.5;
  var alpha = 1.0 - (1.0 - pane.opacity) * (1.0 - mirror);

  // The sun: its image, and what dust and scratches make of it.
  var sun = vec3f(0.0);
  if day.sun_on > 0.0 {
    sun = day.sun_color * sun_shadow(in.world, vec3f(0.0));
    let source = sun_disk(r);
    if !within {
      color += sun * fresnel(vec3f(0.04), nv) * ggx(n, v, source.to_light, 0.05, source);
    }
    let towards = saturate(dot(-v, day.sun_direction));
    let veil = 0.35 * pow(towards, 6.0) + 0.9 * pow(towards, 60.0);
    let smear = soft_noise(in.uv * vec2f(9.0, 3.0)) * 0.6 + soft_noise(in.uv * 41.0) * 0.4;
    let edge = normalize(vec2f(
      dot(day.sun_direction, normalize(along_u)), dot(day.sun_direction, normalize(along_v)),
    ) + 1e-5) * sign(turn);
    let fine = scratched(in.uv, 0.021, edge, px, 5.0) + scratched(in.uv + 3.7, 0.05, edge, px, 9.0);
    color += sun * pane.worn * (0.022 * veil * (0.35 + smear * smear) + 0.55 * fine * veil);
    alpha = max(alpha, pane.worn * 0.03 * smear);
  }

  if pane.wet > 0.0 {
    let visor = pane.crept.y > 0.5;
    var drop: Drop;
    if visor {
      drop = water_on_visor(in.uv, in.local.y, pane, px);
    } else {
      drop = water_on(in.uv, pane, px);
    }
    if drop.cover > 0.0 {
      // One metre along u and v, in the picture.
      let to_u = vec2f(dv.y, -du.y) / turn;
      let to_v = vec2f(-dv.x, du.x) / turn;
      let bent = normalize(to_u) * drop.slope.x + normalize(to_v) * drop.slope.y;
      // A drop is a strong lens: it shows the view upside down, the sky at its foot.
      // On a visor, a hand's breadth from the eye, it is a blur that hides little; as a lens it would show only the dark cockpit.
      let lens = smoothstep(0.2, 0.35, distance(g.camera, in.world));
      let at = clamp(screen_uv(in.clip) - bent * vec2f(0.16, 0.22) * mix(0.2, 1.0, lens), vec2f(0.01), vec2f(0.99));
      var through = textureSampleLevel(last_picture, linear_clamp, at, 0.0).rgb;
      let rim = saturate(dot(drop.slope, drop.slope) * 0.6);
      if visor {
        // So close to the eye its edge gathers the light of the whole sky.
        through = mix(through, up_light * 0.75, 0.12 + 0.5 * rim);
      } else {
        through *= mix(1.12, 1.0, lens) - mix(0.3, 0.55, lens) * rim;
      }
      let t1 = normalize(along_u) * sign(turn);
      let t2 = normalize(along_v) * sign(turn);
      let skin = normalize(n + (t1 * drop.slope.x + t2 * drop.slope.y) * 0.9);
      let source = sun_disk(reflect(-v, skin));
      through += sun * 0.05 * ggx(skin, v, source.to_light, 0.12, source);
      let solid = mix(0.7, 1.0, lens);
      color = mix(color, through * solid, drop.cover);
      alpha = mix(alpha, solid, drop.cover);
    }
  }
  return seen_through_air(vec4f(color, alpha), in);
}

// ---- blades ----

// The eye and a camera gather light for this long.
const SHUTTER = 0.011;

@fragment
fn fs_blades(in: Seen) -> @location(0) vec4f {
  let pane = panes[in.pane];
  let count = max(pane.inside, 1.0);
  let radius = in.uv.x;
  let between = 2.0 * PI / count;
  // Wide in the middle, rounded off at the tip, a thin shank at the root.
  let shape = smoothstep(0.02, 0.2, radius) * mix(0.55, 1.0, smoothstep(0.1, 0.45, radius))
    * sqrt(saturate((1.0 - radius) * 14.0));
  let wide = min(pane.worn * shape / max(radius, 0.06), between * 0.9);
  // A photograph of blades at work shows each one smeared, not an even disc: never more than this of a gap.
  let swept = clamp(pane.speed * 2.0 * PI * SHUTTER, 1e-3, between * 0.6);
  // Share of the time that a blade covers this angle.
  let angle = in.uv.y * 2.0 * PI - pane.mirrored.x;
  let phase = (fract(angle / between + 0.5) - 0.5) * between; // from the nearest blade's end of sweep
  var smear = 0.0;
  var late = 0.0;
  for (var k = -1; k <= 1; k++) {
    let from_ = phase + f32(k) * between;
    let low = max(-0.5 * wide, from_);
    smear += max(min(0.5 * wide, from_ + swept) - low, 0.0);
    late += max(min(0.5 * wide, from_ + swept * 0.3) - low, 0.0);
  }
  // Where it was last it is darkest; the whole circle has a little of it.
  let cover = smear / swept + 0.7 * late / (swept * 0.3) + 0.6 * wide / between;
  let v = normalize(g.camera - in.world);
  var n = normalize(in.normal);
  let forward = n;
  let seen_from = dot(n, v);
  // Seen edge on, the blades' depth fills the gaps.
  let band = pane.crept.w;
  var ring = 0.0;
  if band > 0.0 {
    ring = smoothstep(1.0 - band - 0.01, 1.0 - band, radius) * smoothstep(0.995, 0.985, radius);
  }
  // Painted tips stay bright enough to draw a ring.
  let alpha = min(pane.opacity * cover * (1.0 + 0.8 * ring) / max(abs(seen_from), 0.25), 0.92);

  let r_ = normalize(dpdx(in.world) * dpdy(in.uv).y - dpdy(in.world) * dpdx(in.uv).y);
  let outward = normalize(r_ - forward * dot(r_, forward)) * sign(dpdx(in.uv).x * dpdy(in.uv).y - dpdy(in.uv).x * dpdx(in.uv).y);
  let across = cross(forward, outward);
  let twist = mix(pane.mirrored.y, pane.mirrored.z, sqrt(radius));
  n = normalize(forward * cos(twist) + across * sin(twist));
  if dot(n, v) < 0.0 {
    n = -n;
  }
  let base = mix(pane.color, pane.crept.xyz, ring);
  var color = base * open_light(in.world, n);
  color += 0.04 * sky_radiance(reflect(-v, n), 0.35);
  if day.sun_on > 0.0 {
    let sun = day.sun_color * sun_shadow(in.world, vec3f(0.0));
    let source = sun_disk(reflect(-v, n));
    color += sun * (base * max(dot(n, day.sun_direction), 0.0) / PI
      + fresnel(vec3f(0.06), max(dot(n, v), 0.0)) * ggx(n, v, source.to_light, 0.3, source));
  }
  return seen_through_air(vec4f(color * alpha, alpha), in);
}
