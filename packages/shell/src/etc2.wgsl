// Packs a mip of rgba8 layers into ETC2 with alpha: 16 bytes for 4x4 texels. etc2.ts does the same on the CPU.
@group(0) @binding(0) var source: texture_2d_array<f32>;
@group(0) @binding(1) var<storage, read_write> blocks: array<vec4u>;
@group(0) @binding(2) var<uniform> row: vec4u; // blocks in a row of the buffer

const STEPS = array<vec2f, 8>(
  vec2f(2.0, 8.0), vec2f(5.0, 17.0), vec2f(9.0, 29.0), vec2f(13.0, 42.0),
  vec2f(18.0, 60.0), vec2f(24.0, 80.0), vec2f(33.0, 106.0), vec2f(47.0, 183.0));
// The three smaller of the four distances below zero, and the greatest; above zero each is one less.
const ALPHA = array<vec4f, 16>(
  vec4f(3.0, 6.0, 9.0, 15.0), vec4f(3.0, 7.0, 10.0, 13.0), vec4f(2.0, 5.0, 8.0, 13.0), vec4f(2.0, 4.0, 6.0, 13.0),
  vec4f(3.0, 6.0, 8.0, 12.0), vec4f(3.0, 7.0, 9.0, 11.0), vec4f(4.0, 7.0, 8.0, 11.0), vec4f(3.0, 5.0, 8.0, 11.0),
  vec4f(2.0, 6.0, 8.0, 10.0), vec4f(2.0, 5.0, 8.0, 10.0), vec4f(2.0, 4.0, 8.0, 10.0), vec4f(2.0, 5.0, 7.0, 10.0),
  vec4f(3.0, 4.0, 7.0, 10.0), vec4f(1.0, 2.0, 3.0, 10.0), vec4f(4.0, 6.0, 8.0, 9.0), vec4f(3.0, 5.0, 7.0, 9.0));

fn swap(v: u32) -> u32 {
  return (v >> 24u) | ((v >> 8u) & 0xff00u) | ((v << 8u) & 0xff0000u) | (v << 24u);
}

struct Half {
  table: u32,
  bits: u32,
  error: f32,
}

/** The best step table for the texels of one half around its colour. Texels count down the columns. */
fn shade(texels: ptr<function, array<vec4f, 16>>, flip: bool, second: bool, base: vec3f) -> Half {
  var best = Half(0u, 0u, 1e9);
  for (var t = 0u; t < 8u; t++) {
    var steps = STEPS;
    let step = steps[t];
    var bits = 0u;
    var error = 0.0;
    for (var i = 0u; i < 16u; i++) {
      let at = select(i >> 2u, i & 3u, flip);
      if ((at >= 2u) != second) {
        continue;
      }
      let off = dot((*texels)[i].rgb - base, vec3f(1.0 / 3.0));
      let large = abs(off) > (step.x + step.y) * 0.5;
      let miss = abs(off) - select(step.x, step.y, large);
      error += miss * miss;
      bits |= (select(0u, 1u, off < 0.0) << (i + 16u)) | (select(0u, 1u, large) << i);
    }
    if (error < best.error) {
      best = Half(t, bits, error);
    }
  }
  return best;
}

fn colour(texels: ptr<function, array<vec4f, 16>>) -> vec2u {
  var least = 1e9;
  var out = vec2u(0u);
  for (var f = 0u; f < 2u; f++) {
    let flip = f == 1u;
    var a = vec3f(0.0);
    var b = vec3f(0.0);
    for (var i = 0u; i < 16u; i++) {
      if (select(i >> 2u, i & 3u, flip) < 2u) {
        a += (*texels)[i].rgb / 8.0;
      } else {
        b += (*texels)[i].rgb / 8.0;
      }
    }
    let a5 = vec3i(round(a * 31.0 / 255.0));
    let b5 = vec3i(round(b * 31.0 / 255.0));
    let near = all(b5 - a5 >= vec3i(-4)) && all(b5 - a5 <= vec3i(3));
    var high: u32;
    var qa: vec3f;
    var qb: vec3f;
    if (near) {
      let u = vec3u(a5);
      let d = vec3u(b5 - a5) & vec3u(7u);
      high = (u.x << 27u) | (d.x << 24u) | (u.y << 19u) | (d.y << 16u) | (u.z << 11u) | (d.z << 8u) | 2u;
      qa = vec3f((a5 << vec3u(3u)) | (a5 >> vec3u(2u)));
      qb = vec3f((b5 << vec3u(3u)) | (b5 >> vec3u(2u)));
    } else {
      let u = vec3u(round(a / 17.0));
      let v = vec3u(round(b / 17.0));
      high = (u.x << 28u) | (v.x << 24u) | (u.y << 20u) | (v.y << 16u) | (u.z << 12u) | (v.z << 8u);
      qa = vec3f(u) * 17.0;
      qb = vec3f(v) * 17.0;
    }
    let one = shade(texels, flip, false, qa);
    let two = shade(texels, flip, true, qb);
    var error = one.error + two.error;
    for (var i = 0u; i < 16u; i++) {
      let second = select(i >> 2u, i & 3u, flip) >= 2u;
      let d = (*texels)[i].rgb - select(qa, qb, second);
      let grey = d - dot(d, vec3f(1.0 / 3.0));
      error += dot(grey, grey) / 3.0;
    }
    if (error < least) {
      least = error;
      out = vec2u(high | (one.table << 5u) | (two.table << 2u) | f, one.bits | two.bits);
    }
  }
  return out;
}

fn height(texels: ptr<function, array<vec4f, 16>>) -> vec2u {
  var low = 255.0;
  var top = 0.0;
  for (var i = 0u; i < 16u; i++) {
    low = min(low, (*texels)[i].a);
    top = max(top, (*texels)[i].a);
  }
  var least = 1e9;
  var out = vec2u(0u);
  for (var t = 0u; t < 16u; t++) {
    var tables = ALPHA;
    let table = tables[t];
    let times = clamp(round((top - low) / (2.0 * table.w - 1.0)), 1.0, 15.0);
    let base = clamp(round((low + top + times) * 0.5), 0.0, 255.0);
    var error = 0.0;
    var bits = vec2u(0u);
    for (var i = 0u; i < 16u; i++) {
      let off = (*texels)[i].a - base;
      var code = 0u;
      var miss = 1e9;
      for (var k = 0u; k < 8u; k++) {
        let step = select(-table[k & 3u], table[k & 3u] - 1.0, k >= 4u) * times;
        let m = abs(clamp(base + step, 0.0, 255.0) - base - off);
        if (m < miss) {
          miss = m;
          code = k;
        }
      }
      error += miss * miss;
      // 48 bits, the first texel on top.
      let at = 45u - 3u * i;
      if (at < 32u) {
        bits.y |= code << at;
        if (at == 30u) {
          bits.x |= code >> 2u;
        }
      } else {
        bits.x |= code << (at - 32u);
      }
    }
    if (error < least) {
      least = error;
      out = vec2u((u32(base) << 24u) | (u32(times) << 20u) | (t << 16u) | bits.x, bits.y);
    }
  }
  return out;
}

@compute @workgroup_size(8, 8)
fn pack(@builtin(global_invocation_id) id: vec3u) {
  let dim = textureDimensions(source);
  let across = (dim + 3u) / 4u;
  if (any(id.xy >= across)) {
    return;
  }
  var texels: array<vec4f, 16>;
  for (var i = 0u; i < 16u; i++) {
    let p = min(id.xy * 4u + vec2u(i >> 2u, i & 3u), dim - 1u);
    texels[i] = round(textureLoad(source, p, id.z, 0) * 255.0);
  }
  let a = height(&texels);
  let c = colour(&texels);
  blocks[(id.z * across.y + id.y) * row.x + id.x] = vec4u(swap(a.x), swap(a.y), swap(c.x), swap(c.y));
}
