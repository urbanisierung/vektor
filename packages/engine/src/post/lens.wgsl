// Depth of field and motion blur on the TAA result. Sizes are in output pixels unless said.
// Order: tiles, neighbours; prefilter, gather, composite (depth of field); motion.
struct LensGlass {
  focus_inv: f32,
  coc_scale: f32, // 0: no depth of field
  coc_max: f32,
  motion_scale: f32, // 0: no motion blur
  motion_max: f32, // longest half streak
  reach: f32, // tiles around that `neighbours` looks at
  size: vec2f, // of the output
}
@group(1) @binding(0) var<uniform> glass: LensGlass;
@group(1) @binding(1) var source: texture_2d<f32>;
@group(1) @binding(2) var depth: texture_depth_2d;
@group(1) @binding(3) var velocity: texture_2d<f32>;
// xy: longest half streak, z: largest near radius.
@group(1) @binding(4) var tiles: texture_2d<f32>;
// Half resolution. near: colour, radius. far: colour, radius or -1 for none.
@group(1) @binding(5) var near_half: texture_2d<f32>;
@group(1) @binding(6) var far_half: texture_2d<f32>;
// Both premultiplied by their alpha.
@group(1) @binding(7) var near_blur: texture_2d<f32>;
@group(1) @binding(8) var far_blur: texture_2d<f32>;
@group(1) @binding(9) var out: texture_storage_2d<rgba16float, write>;
@group(1) @binding(10) var out_far: texture_storage_2d<rgba16float, write>;

override GATHER_TAPS: u32 = 16u;
override MOTION_TAPS: u32 = 12u;

const TILE = 20.0; // lensplan.ts has a copy
const GOLDEN = 2.39996323;

fn luma(c: vec3f) -> f32 {
  return dot(c, vec3f(0.2126, 0.7152, 0.0722));
}
fn clean(c: vec3f) -> vec3f {
  return min(max(c, vec3f(0.0)), vec3f(64000.0));
}
fn noise(p: vec2u) -> f32 {
  return fract(52.9829189 * fract(dot(vec2f(p), vec2f(0.06711056, 0.00583715))));
}

// The internal pixel under `uv`.
fn texel(uv: vec2f) -> vec2i {
  let size = vec2i(textureDimensions(depth));
  return clamp(vec2i(uv * vec2f(size)), vec2i(0), size - 1);
}

// Signed radius, negative before the focus (lensplan.ts `circleOfConfusion`). 1/distance = depth/near.
fn coc(z: f32) -> f32 {
  return clamp(glass.coc_scale * (glass.focus_inv - z / g.near), -glass.coc_max, glass.coc_max);
}

// Half the streak at internal pixel p. The sky writes no velocity: reproject its direction.
fn streak(p: vec2i, z: f32) -> vec2f {
  if glass.motion_scale == 0.0 {
    return vec2f(0.0);
  }
  var motion = textureLoad(velocity, p, 0).xy;
  if z == 0.0 {
    let uv = (vec2f(p) + 0.5) / vec2f(textureDimensions(depth));
    let at = uv + g.jitter;
    let direction = (g.inv_view_proj * vec4f(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0)).xyz;
    let clip = g.prev_view_proj * vec4f(direction, 0.0);
    motion = vec2f(0.0);
    if clip.w > 0.0 {
      motion = uv - (clip.xy / clip.w * vec2f(0.5, -0.5) + 0.5);
    }
  }
  let v = motion * glass.size * glass.motion_scale * 0.5;
  return v * min(1.0, glass.motion_max / max(length(v), 1e-4));
}

// The longest of what was seen so far.
fn longer(a: vec3f, b: vec3f) -> vec3f {
  let v = select(a.xy, b.xy, dot(b.xy, b.xy) > dot(a.xy, a.xy));
  return vec3f(v, max(a.z, b.z));
}

@compute @workgroup_size(8, 8)
fn tile_max(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= textureDimensions(out)) {
    return;
  }
  let inside = vec2f(textureDimensions(depth));
  let first = vec2i(floor(vec2f(id.xy) * TILE / glass.size * inside));
  let last = min(vec2i(ceil(vec2f(id.xy + 1u) * TILE / glass.size * inside)), vec2i(inside));
  var best = vec3f(0.0);
  for (var y = first.y; y < last.y; y++) {
    for (var x = first.x; x < last.x; x++) {
      let p = vec2i(x, y);
      let z = textureLoad(depth, p, 0);
      best = longer(best, vec3f(streak(p, z), max(-coc(z), 0.0)));
    }
  }
  textureStore(out, id.xy, vec4f(best, 0.0));
}

@compute @workgroup_size(8, 8)
fn neighbours(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2i(textureDimensions(tiles));
  if any(vec2i(id.xy) >= size) {
    return;
  }
  let reach = i32(glass.reach);
  var best = vec3f(0.0);
  for (var y = -reach; y <= reach; y++) {
    for (var x = -reach; x <= reach; x++) {
      let p = clamp(vec2i(id.xy) + vec2i(x, y), vec2i(0), size - 1);
      best = longer(best, textureLoad(tiles, p, 0).xyz);
    }
  }
  textureStore(out, id.xy, vec4f(best, 0.0));
}

// Near and far apart, so that neither takes the other's colour with it.
@compute @workgroup_size(8, 8)
fn prefilter(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= textureDimensions(out)) {
    return;
  }
  var near = vec4f(0.0);
  var far = vec4f(0.0);
  var near_total = 0.0;
  var far_total = 0.0;
  for (var i = 0u; i < 4u; i++) {
    let uv = (vec2f(id.xy * 2u + vec2u(i & 1u, i >> 1u)) + 0.5) / glass.size;
    let color = clean(textureSampleLevel(source, linear_clamp, uv, 0.0).rgb);
    let c = coc(textureLoad(depth, texel(uv), 0));
    // Only a little against fireflies: lamps stay bright.
    let calm = 1.0 / (1.0 + 0.05 * luma(color));
    if c < 0.0 {
      let w = -c * calm;
      near += vec4f(color, -c) * w;
      near_total += w;
    }
    if c >= 0.0 {
      // By radius: a sharp sample beside blurred ones hardly counts.
      let w = max(c, 0.02) * calm;
      far += vec4f(color, c) * w;
      far_total += w;
    }
  }
  textureStore(out, id.xy, near / max(near_total, 1e-6));
  textureStore(out_far, id.xy, select(vec4f(0.0, 0.0, 0.0, -1.0), far / far_total, far_total > 0.0));
}

fn spiral(i: u32, turn: f32) -> vec2f {
  let r = sqrt((f32(i) + 0.5) / f32(GATHER_TAPS));
  let a = f32(i) * GOLDEN + turn;
  return r * vec2f(cos(a), sin(a));
}

@compute @workgroup_size(8, 8)
fn gather(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2i(textureDimensions(out));
  if any(vec2i(id.xy) >= size) {
    return;
  }
  let p = vec2i(id.xy);
  let turn = noise(id.xy) * 2.0 * PI;

  // Far: a sample counts if it lies as far as this pixel or further, or if its own circle reaches it.
  let centre = textureLoad(far_half, p, 0);
  var far = vec4f(0.0);
  if centre.a > 0.5 {
    var sum = centre.rgb;
    var total = 1.0;
    for (var i = 0u; i < GATHER_TAPS; i++) {
      let d = spiral(i, turn) * centre.a;
      let q = clamp(vec2i(floor(vec2f(p) + 0.5 + d * 0.5)), vec2i(0), size - 1);
      let s = textureLoad(far_half, q, 0);
      if s.a >= 0.0 {
        let w = select(saturate(s.a - length(d) + 1.0), 1.0, s.a >= centre.a * 0.9);
        sum += s.rgb * w;
        total += w;
      }
    }
    far = vec4f(sum / total, 1.0);
  }

  // Near: spreads over what is sharp, as far as the widest circle around.
  let reach = textureLoad(tiles, min(vec2i(vec2f(p) * 2.0 / TILE), vec2i(textureDimensions(tiles)) - 1), 0).z;
  var near = vec4f(0.0);
  if reach > 0.5 {
    var sum = vec3f(0.0);
    var total = 0.0;
    var covered = 0.0;
    for (var i = 0u; i <= GATHER_TAPS; i++) {
      // The last one is this pixel itself, for the colour only.
      let own = i == GATHER_TAPS;
      var d = vec2f(0.0);
      if !own {
        d = spiral(i, turn) * reach;
      }
      let q = clamp(vec2i(floor(vec2f(p) + 0.5 + d * 0.5)), vec2i(0), size - 1);
      let s = textureLoad(near_half, q, 0);
      if s.a > 0.5 {
        // A circle's light is thinned over its area.
        let w = saturate(s.a - length(d) + 1.0) * (reach * reach) / max(s.a * s.a, 1.0);
        sum += s.rgb * w;
        total += w;
        if !own {
          covered += w;
        }
      }
    }
    if total > 0.0 {
      let a = saturate(covered / f32(GATHER_TAPS));
      // Kept above zero, so that the near colour of this pixel is known.
      near = vec4f(sum / total, 1.0) * max(a, 0.004);
    }
  }
  textureStore(out, id.xy, near);
  textureStore(out_far, id.xy, far);
}

// Four bilinear taps: smooths the grain of the gather.
fn soft(t: texture_2d<f32>, uv: vec2f) -> vec4f {
  let d = 0.5 / vec2f(textureDimensions(t));
  return 0.25 * (textureSampleLevel(t, linear_clamp, uv - d, 0.0)
    + textureSampleLevel(t, linear_clamp, uv + d, 0.0)
    + textureSampleLevel(t, linear_clamp, uv + vec2f(d.x, -d.y), 0.0)
    + textureSampleLevel(t, linear_clamp, uv + vec2f(-d.x, d.y), 0.0));
}

@compute @workgroup_size(8, 8)
fn composite(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= textureDimensions(out)) {
    return;
  }
  let uv = (vec2f(id.xy) + 0.5) / glass.size;
  var color = clean(textureSampleLevel(source, linear_clamp, uv, 0.0).rgb);
  let c = coc(textureLoad(depth, texel(uv), 0));
  let far = soft(far_blur, uv);
  if far.a > 0.0 {
    color = mix(color, far.rgb / far.a, smoothstep(0.5, 2.0, c));
  }
  let near = soft(near_blur, uv);
  if near.a > 0.0 {
    color = mix(color, near.rgb / near.a, max(saturate(near.a), smoothstep(0.5, 2.0, -c)));
  }
  textureStore(out, id.xy, vec4f(color, 1.0));
}

fn cone(d: f32, r: f32) -> f32 {
  return saturate(1.0 - d / max(r, 0.5));
}
fn cylinder(d: f32, r: f32) -> f32 {
  return 1.0 - smoothstep(0.95 * r, 1.05 * r + 0.01, d);
}

// McGuire et al.: along the longest streak around, weighted by who is in front and how far each moves.
@compute @workgroup_size(8, 8)
fn motion(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= textureDimensions(out)) {
    return;
  }
  let uv = (vec2f(id.xy) + 0.5) / glass.size;
  var color = clean(textureSampleLevel(source, linear_clamp, uv, 0.0).rgb);
  let tile = min(vec2i(vec2f(id.xy) / TILE), vec2i(textureDimensions(tiles)) - 1);
  let longest = textureLoad(tiles, tile, 0).xy;
  let reach = length(longest);
  if reach > 0.5 {
    let p = texel(uv);
    let z = textureLoad(depth, p, 0);
    let own = length(streak(p, z));
    let distance = g.near / max(z, 1e-7);
    let thickness = max(0.03 * distance, 0.1);
    var total = 1.0 / max(own, 0.5);
    var sum = color * total;
    let shift = noise(id.xy);
    for (var i = 0u; i < MOTION_TAPS; i++) {
      let t = (f32(i) + shift) / f32(MOTION_TAPS) * 2.0 - 1.0;
      let at = uv + longest * t / glass.size;
      let q = texel(at);
      let zq = textureLoad(depth, q, 0);
      let other = length(streak(q, zq));
      let d = abs(t) * reach;
      let away = (g.near / max(zq, 1e-7) - distance) / thickness;
      let w = saturate(1.0 - away) * cone(d, other) + saturate(1.0 + away) * cone(d, own)
        + 2.0 * cylinder(d, other) * cylinder(d, own);
      sum += clean(textureSampleLevel(source, linear_clamp, at, 0.0).rgb) * w;
      total += w;
    }
    color = sum / total;
  }
  textureStore(out, id.xy, vec4f(color, 1.0));
}
