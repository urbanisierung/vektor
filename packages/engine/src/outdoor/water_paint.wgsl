// The one texture of all water, 512 x 512, tiling: slope x and y of small waves, foam, crystals of frost.
@group(0) @binding(0) var out: texture_storage_2d<rgba16float, write>;
@group(0) @binding(1) var finer: texture_2d<f32>;

const TAU = 6.2831853;

fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn rand3(cell: vec2i, period: i32, seed: u32) -> vec3f {
  let c = vec2u(((cell % period) + period) % period);
  let h = pcg(c.x + pcg(c.y + pcg(seed)));
  return vec3f(vec3u(h, h >> 10u, h >> 20u) & vec3u(1023u)) / 1023.0;
}

struct Near {
  first: f32,
  second: f32,
  away: vec2f,
  rand: vec3f,
}
fn cells(uv: vec2f, period: i32, seed: u32) -> Near {
  let q = uv * f32(period);
  let base = vec2i(floor(q));
  var n = Near(9.0, 9.0, vec2f(0.0), vec3f(0.0));
  for (var i = 0; i < 9; i++) {
    let cell = base + vec2i(i % 3, i / 3) - 1;
    let r = rand3(cell, period, seed);
    let away = q - vec2f(cell) - 0.1 - 0.8 * r.xy;
    let d = length(away);
    if d < n.first {
      n = Near(d, n.first, away, r);
    } else {
      n.second = min(n.second, d);
    }
  }
  return n;
}

// Waves with whole periods, so that they tile: longer ones higher, all directions, some more than others.
fn waves(uv: vec2f) -> vec3f {
  var slope = vec2f(0.0);
  var height = 0.0;
  for (var i = 0u; i < 56u; i++) {
    let r = rand3(vec2i(i32(i), 7), 1024, 3u);
    let size = 2.0 + 34.0 * pow(f32(i) / 56.0, 1.6);
    let angle = (r.x + r.y - 1.0) * 2.3;
    let k = round(vec2f(cos(angle), sin(angle)) * size);
    let steep = 0.12 / (1.0 + 0.02 * size);
    let phase = TAU * (dot(k, uv) + r.z);
    // Crests sharper than troughs.
    slope += normalize(k + 1e-4) * steep * (cos(phase) - 0.35 * sin(2.0 * phase));
    height += steep / size * sin(phase);
  }
  return vec3f(slope, height);
}

// Frost as it grows on a pane: a bent stem per cell with barbs on both sides, and barbs on those, until it
// meets its neighbours.
fn fern(n: Near) -> f32 {
  let turn = n.rand.z * TAU;
  let p = vec2f(cos(turn) * n.away.x + sin(turn) * n.away.y, cos(turn) * n.away.y - sin(turn) * n.away.x);
  let off = abs(p.y + (n.rand.x - 0.5) * 1.1 * p.x * p.x);
  let along = p.x - 0.6 * off;
  let stem = 1.0 - smoothstep(0.006, 0.035, off);
  let barb = smoothstep(0.35, 1.0, abs(fract(along * 8.0 + 0.7 * n.rand.y) - 0.5) * 2.0) * exp(-1.5 * off);
  let hair = smoothstep(0.2, 1.0, abs(fract((off + 0.35 * p.x) * 23.0) - 0.5) * 2.0) * exp(-1.2 * off);
  return max(stem, max(0.8 * barb, 0.5 * hair)) * (0.35 + 0.65 * smoothstep(0.0, 0.16, n.second - n.first));
}

@compute @workgroup_size(8, 8)
fn paint(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2f(textureDimensions(out));
  let uv = (vec2f(id.xy) + 0.5) / size;
  let w = waves(uv);
  // Foam: bubbles of three sizes, open in the middle, thick where they meet.
  let bent = uv + w.xy * 0.012;
  let a = cells(bent, 7, 11u);
  let b = cells(bent, 17, 12u);
  let c = cells(bent, 43, 13u);
  let lace = 1.0 - smoothstep(0.02, 0.32, a.second - a.first);
  let fine = 1.0 - smoothstep(0.02, 0.35, b.second - b.first);
  let froth = 1.0 - smoothstep(0.0, 0.5, c.second - c.first);
  let foam = saturate(0.55 * lace + 0.35 * fine + 0.25 * froth - 0.12);
  let frost = saturate(max(fern(cells(bent, 4, 21u)), 0.8 * fern(cells(bent + 0.31, 9, 22u))));
  textureStore(out, id.xy, vec4f(w.xy, foam, frost));
}

@compute @workgroup_size(8, 8)
fn shrink(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= textureDimensions(out)) {
    return;
  }
  var sum = vec4f(0.0);
  for (var i = 0u; i < 4u; i++) {
    sum += textureLoad(finer, id.xy * 2u + vec2u(i & 1u, i >> 1u), 0);
  }
  textureStore(out, id.xy, 0.25 * sum);
}
