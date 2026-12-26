// The output pass: sharpening, lens, bloom, exposure, AgX, grain. `SHARPEN` is prepended.
@group(1) @binding(0) var picture: texture_2d<f32>;
@group(1) @binding(1) var bloom: texture_2d<f32>;
@group(1) @binding(2) var<storage, read> adapted: f32;
// Lens: what the picture desk adds; all 0 changes nothing.
struct LensLook {
  shade: vec3f,
  contrast: f32,
  lit: vec3f,
  saturation: f32,
  cut: f32,
  rush: f32,
  heats: f32,
  heat: array<vec4f, 8>, // MAX_HEAT: place and radius
}
@group(1) @binding(3) var<uniform> look: LensLook;
@group(1) @binding(4) var velocity: texture_2d<f32>;
@group(1) @binding(5) var scene_depth: texture_depth_2d;

const BLOOM = 0.05;
// In the corner, of the picture height: 1.5 pixels at 1440p.
const FRINGE = 0.00104;
const VIGNETTE = 0.2;
// Makes up for AgX placing middle grey lower than the lighting was made for.
const EXPOSURE_BIAS = 1.3;
const LOOK_POWER = 1.25;
// By day: deeper shade under sunlit concrete, which the curve's shoulder keeps from washing out.
const DAY_LOOK_POWER = 1.6;
// Film for daylight: shade leans to the blue of the sky, sunlit surfaces to the sun.
const DAY_SHADE = vec3f(0.84, 0.98, 1.24);
const DAY_LIT = vec3f(1.04, 1.0, 0.94);
const LOOK_SATURATION = 1.35;
// How far saturated colours keep their hue instead of AgX's drift towards white.
const KEEP_HUE = 0.75;
const GRAIN = 1.5 / 255.0;

@vertex
fn vs(@builtin(vertex_index) i: u32) -> Fullscreen {
  return fullscreen(i);
}

fn luma(c: vec3f) -> f32 {
  return dot(c, vec3f(0.2126, 0.7152, 0.0722));
}

fn load(uv: vec2f) -> vec3f {
  return min(max(textureSampleLevel(picture, linear_clamp, uv, 0.0).rgb, vec3f(0.0)), vec3f(64000.0));
}

// Contrast-limited sharpening on x / (1 + x): never leaves the neighbourhood's range, so no halos.
fn sharpening(uv: vec2f, centre: vec3f) -> vec3f {
  let texel = 1.0 / vec2f(textureDimensions(picture));
  let e = centre / (1.0 + centre);
  var low = e;
  var high = e;
  var sum = vec3f(0.0);
  let around = array<vec2f, 4>(vec2f(-1.0, 0.0), vec2f(1.0, 0.0), vec2f(0.0, -1.0), vec2f(0.0, 1.0));
  for (var i = 0; i < 4; i++) {
    let c = load(uv + around[i] * texel);
    let t = c / (1.0 + c);
    low = min(low, t);
    high = max(high, t);
    sum += t;
  }
  let sharp = clamp(e + SHARPEN * (4.0 * e - sum), low, high);
  return sharp / max(1.0 - sharp, vec3f(1e-5)) - centre;
}

// AgX (Troy Sobotka), Benjamin Wrensch's minimal fit.
fn agx_curve(x: vec3f) -> vec3f {
  let v = saturate((log2(max(x, vec3f(1e-10))) + 12.47393) / (4.026069 + 12.47393));
  let v2 = v * v;
  let v4 = v2 * v2;
  return 15.5 * v4 * v2 - 40.14 * v4 * v + 31.96 * v4 - 6.868 * v2 * v + 0.4298 * v2 + 0.1191 * v - 0.00232;
}

// In a flight sun and moon trade places in the air: the film stays the same.
// A stadium has the same film by day and by night.
fn daylight() -> bool {
  return outdoors() || floods.on != 0u;
}

fn outdoors() -> bool {
  return day.sun_on > 0.0 || day.air_on > 0.0;
}

// Scene linear to display linear, with a punchy look.
fn tone_map(color: vec3f) -> vec3f {
  let inset = mat3x3f(
    0.842479062253094, 0.0423282422610123, 0.0423756549057051,
    0.0784335999999992, 0.878468636469772, 0.0784336,
    0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let outset = mat3x3f(
    1.19687900512017, -0.0528968517574562, -0.0529716355144438,
    -0.0980208811401368, 1.15190312639708, -0.0980434501171241,
    -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  let power = select(LOOK_POWER, DAY_LOOK_POWER, daylight()) * (1.0 + look.contrast);
  var v = pow(max(agx_curve(inset * color), vec3f(0.0)), vec3f(power));
  v = luma(v) + LOOK_SATURATION * (1.0 + look.saturation) * (v - luma(v));
  let agx = pow(saturate(outset * v), vec3f(2.2));

  let peak = max(max(color.r, color.g), max(color.b, 1e-6));
  let saturation = saturate(1.0 - min(color.r, min(color.g, color.b)) / peak);
  let level = pow(saturate(pow(max(agx_curve(vec3f(peak)).x, 0.0), power)), 2.2);
  return mix(agx, color / peak * level, KEEP_HUE * saturation * saturation * saturation);
}

fn hash(v: vec3u) -> vec2f {
  var h = v * 1664525u + 1013904223u;
  h.x += h.y * h.z;
  h.y += h.z * h.x;
  h.z += h.x * h.y;
  h ^= h >> vec3u(16u);
  h.x += h.y * h.z;
  h.y += h.z * h.x;
  return vec2f(h.xy >> vec2u(8u)) / 16777216.0;
}

fn inside(uv: vec2f) -> vec2u {
  let size = vec2f(textureDimensions(scene_depth));
  return vec2u(clamp(uv * size, vec2f(0.0), size - 1.0));
}

// How far hot air bends the ray of this pixel, in UV: only for what lies behind it.
fn shimmer(uv: vec2f) -> vec2f {
  var bent = vec2f(0.0);
  let aspect = g.resolution.x / g.resolution.y;
  for (var i = 0u; i < u32(look.heats); i++) {
    let source = look.heat[i];
    let clip = g.view_proj * vec4f(source.xyz, 1.0);
    if clip.w < 1.0 {
      continue;
    }
    let centre = vec2f(clip.x, -clip.y) / clip.w * 0.5 + 0.5;
    let radius = source.w * g.proj[1][1] * 0.5 / clip.w;
    let d = (uv - centre) * vec2f(aspect, 1.0) / radius;
    let near = saturate(1.0 - dot(d, d));
    if near <= 0.0 {
      continue;
    }
    let back = view_distance(textureLoad(scene_depth, inside(uv), 0)) - clip.w;
    // Waves that rise, of two sizes, in the measure of the source. Air bends light by an angle however near one stands: close by
    // the waves stay as fine and as low as from afar, or straight walls behind would look melted.
    let far = min(radius, 0.08);
    let p = d * vec2f(5.0, 3.5) * radius / far;
    let t = g.time * 9.0 + f32(i) * 2.1;
    let wave = vec2f(sin(p.y * 2.3 + t + sin(p.x * 1.7 + t * 0.6)), cos(p.x * 2.9 - t * 0.8 + sin(p.y * 3.1 + t)));
    bent += wave * near * near * far * 0.028 * saturate(back / 2.0);
  }
  return bent / vec2f(aspect, 1.0);
}

// Along the way that this place of the picture goes. What travels with the camera has no way, stays sharp, and
// gives no colour to what rushes by behind it.
fn rushing(uv: vec2f, r: f32, sharp: vec3f, pixel: vec2u) -> vec3f {
  let share = look.rush * smoothstep(0.3, 0.95, r);
  if share <= 0.0 {
    return sharp;
  }
  let way = textureLoad(velocity, inside(uv), 0).rg;
  let long = length(way * g.resolution);
  if long < 1.5 {
    return sharp;
  }
  // At most a twentieth of the picture: speed, not fog.
  let reach = way * min(share, 0.05 * g.resolution.x / long);
  let shift = hash(vec3u(pixel, g.frame + 104729u)).x;
  var sum = sharp;
  var total = 1.0;
  for (var i = 0; i < 8; i++) {
    let at = uv + reach * ((f32(i) + shift) / 8.0 - 0.5);
    let other = textureLoad(velocity, inside(at), 0).rg;
    let w = smoothstep(0.15, 0.5, length(other * g.resolution) / long);
    sum += load(at) * w;
    total += w;
  }
  return sum / total;
}

@fragment
fn fs(in: Fullscreen) -> @location(0) vec4f {
  let size = vec2f(textureDimensions(picture));
  let from_centre = (in.uv - 0.5) * size;
  let r = length(from_centre) / length(0.5 * size);
  // Red spreads outwards, blue inwards.
  let fringe = from_centre / max(length(from_centre), 1e-3) * FRINGE * size.y * r * r * r / size;
  var uv = in.uv;
  if look.heats > 0.0 {
    uv += shimmer(uv);
  }
  let centre = load(uv);
  var color = vec3f(load(uv - fringe).r, centre.g, load(uv + fringe).b);
  if look.rush > 0.0 {
    color = rushing(uv, r, color, vec2u(in.position.xy));
  }
  if SHARPEN > 0.0 {
    // Television sharpens more than film.
    color = max(color + sharpening(uv, centre) * select(1.0, 1.8, floods.on != 0u), vec3f(0.0));
  }
  color = mix(color, textureSampleLevel(bloom, linear_clamp, in.uv, 0.0).rgb, BLOOM);
  color *= g.exposure * adapted * EXPOSURE_BIAS * (1.0 - VIGNETTE * r * r);
  if outdoors() {
    color *= mix(DAY_SHADE, DAY_LIT, smoothstep(0.08, 0.8, luma(color)));
  }
  // Skipped at zero: `mix` of two ones need not be exactly one.
  if any(look.shade != vec3f(0.0)) || any(look.lit != vec3f(0.0)) {
    color *= mix(1.0 + look.shade, 1.0 + look.lit, smoothstep(0.08, 0.8, luma(color)));
  }

  let linear = saturate(tone_map(color));
  var srgb = select(1.055 * pow(linear, vec3f(1.0 / 2.4)) - 0.055, linear * 12.92, linear <= vec3f(0.0031308));
  let pixel = vec2u(in.position.xy);
  // Triangular noise: the grain (rms 0.41 of its amplitude), weaker in black and in highlights, and
  // one code value of dither against banding.
  let grain = hash(vec3u(pixel, g.frame));
  let dither = hash(vec3u(pixel.yx, g.frame + 7919u));
  let tone = luma(srgb);
  let strength = GRAIN / 0.41 * mix(0.35, 1.0, smoothstep(0.0, 0.1, tone)) * (1.0 - 0.6 * tone);
  srgb += (grain.x + grain.y - 1.0) * strength + (dither.x + dither.y - 1.0) / 255.0;
  return vec4f(srgb, 1.0);
}
