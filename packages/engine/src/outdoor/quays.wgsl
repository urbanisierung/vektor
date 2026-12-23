// The walls of the shore: every piece of `StreetTileDesc.shores` is two quads pulled from a storage buffer, a wall
// and its coping, or for sand one slope into the water. After land.wgsl and the corner bits of quays.ts.
struct QuayTile {
  origin: vec2f, // x and z of the tile's corner
}
@group(1) @binding(0) var<uniform> tile: QuayTile;
@group(1) @binding(1) var<storage, read> pieces: array<u32>;
@group(1) @binding(2) var<uniform> land: Land;
@group(1) @binding(3) var ground_heights: texture_2d<f32>;

const SAND = 4u;
const PIER = 7u;
/** Deeper than the troughs of the waves. */
const FOOT = -1.5;
const COPING = 0.35;
const LIP = 0.12;
const BEACH = 9.0;

fn ground_height(xz: vec2f) -> f32 {
  let last = f32(land.side - 1u);
  let q = clamp(ground_at(xz), vec2f(0.0), vec2f(last));
  let i = min(vec2u(q), vec2u(land.side - 2u));
  let f = q - vec2f(i);
  let a = mix(textureLoad(ground_heights, i, 0).r, textureLoad(ground_heights, i + vec2u(1u, 0u), 0).r, f.x);
  let b = mix(textureLoad(ground_heights, i + vec2u(0u, 1u), 0).r, textureLoad(ground_heights, i + vec2u(1u), 0).r, f.x);
  return mix(a, b, f.y);
}
fn pair(v: u32) -> vec2f {
  return vec2f(vec2i(i32(v << 16u) >> 16u, i32(v) >> 16u));
}

struct QuayVertex {
  position: vec3f,
  normal: vec3f,
  object: vec2f, // metres along the shore, and out towards the water
  look: u32, // the kind of the land behind
}

fn quay_vertex(vertex: u32, instance: u32) -> QuayVertex {
  let none = QuayVertex(vec3f(0.0), vec3f(0.0, 1.0, 0.0), vec2f(0.0), 0u);
  let at = instance * 3u;
  let a = tile.origin + pair(pieces[at]) * 0.125;
  let b = tile.origin + pair(pieces[at + 1u]) * 0.125;
  let kind = pieces[at + 2u];
  let second = vertex >= 6u;
  let length = distance(a, b);
  if length < 0.05 || (second && kind == SAND) {
    return none;
  }
  let dir = (b - a) / length;
  let out = vec2f(-dir.y, dir.x); // water is on the right of the way
  let corner = vertex % 6u;
  let t = f32((ALONG >> corner) & 1u);
  let s = f32((ACROSS >> corner) & 1u);
  // The drawn land is never lower than a metre.
  let top = max(ground_height(select(a, b, t > 0.5)), 1.0);
  var reach = 0.0;
  var height = mix(top + LIP, FOOT, s);
  var normal = vec3f(out.x, 0.0, out.y);
  if kind == SAND {
    reach = BEACH * s;
    height = mix(top, -0.5, s);
    let drop = top + 0.5;
    normal = normalize(vec3f(out.x * drop, BEACH, out.y * drop));
  } else if second {
    reach = COPING * (s - 1.0);
    height = top + LIP;
    normal = vec3f(0.0, 1.0, 0.0);
  }
  // A little past both ends, to hide cracks.
  let xz = select(a - dir * 0.05, b + dir * 0.05, t > 0.5) + out * reach;
  return QuayVertex(vec3f(xz.x, height, xz.y), normal, vec2f(dot(xz, dir), reach), kind);
}

// ---- at a pixel, with the helpers of surface.wgsl ----

const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, -1.0, 1.0, 0.0, 0.0, 0.0),
);

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f, // see QuayVertex
  @location(3) @interpolate(flat) material: u32, // always 0
  @location(4) @interpolate(flat) look: u32,
  @location(5) previous_clip: vec4f, // prepass only
}
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}

// Share of a pixel of width `t` around x (metres) inside a..b.
fn within(x: f32, a: f32, b: f32, t: f32) -> f32 {
  return saturate((min(x + 0.5 * t, b) - max(x - 0.5 * t, a)) / t);
}
// The same for a line of `width` at every multiple of `period`.
fn lines(x: f32, period: f32, width: f32, t: f32) -> f32 {
  let q = (fract(x / period + 0.5) - 0.5) * period;
  let fine = within(q, -0.5 * width, 0.5 * width, t);
  return mix(fine, width / period, smoothstep(0.35, 0.7, t / period));
}
// Noise of features `size` metres wide, flat once a pixel is as large.
fn grain(p: vec2f, size: f32, t: f32) -> f32 {
  let turned = mat2x2f(0.8, 0.6, -0.6, 0.8) * p / size;
  return mix(noise(turned + size * 17.0), 0.5, smoothstep(0.3, 1.0, t / size));
}
fn grains(p: vec2f, size: f32, t: f32) -> f32 {
  return 0.5 * grain(p, size, t) + 0.3 * grain(p, size * 0.41, t) + 0.2 * grain(p, size * 0.17, t);
}

// Granite blocks in courses, here and there poured concrete.
fn stone(p: vec3f, u: f32, t: vec2f, px: f32) -> vec3f {
  let course = floor(p.y / 0.5);
  let along = u - course * 0.67;
  let cell = vec2i(i32(floor(along / 1.6)), i32(course));
  let own = mix(hash2(cell), 0.5, smoothstep(0.35, 0.7, max(t.x / 1.6, t.y / 0.5)));
  let poured = smoothstep(0.52, 0.6, noise(p.xz / 190.0));
  var c = mix(vec3f(0.24, 0.228, 0.213) * (0.82 + 0.36 * own), vec3f(0.27, 0.262, 0.245), poured);
  c *= 0.8 + 0.4 * grains(vec2f(u, p.y * 2.0), 1.1, px);
  let joints = max(lines(p.y, 0.5, 0.03, t.y), lines(along, 1.6, 0.03, t.x) * (1.0 - poured));
  return c * (1.0 - 0.45 * joints);
}

fn surface(in: Varying) -> Surface {
  let u = in.object.x;
  let y = in.world.y;
  let px = max(length(fwidth(in.world)) * 0.7, 1e-4);
  let t = max(vec2f(fwidth(u), fwidth(y)), vec2f(1e-4));
  material = materials[0];
  var n = normalize(in.normal);
  var base: vec3f;
  var rough = 0.85;
  // Where the waves reach, and the splashes over them.
  let soaked = 1.0 - smoothstep(0.35, 0.6, y + 0.25 * (noise(in.world.xz * 0.9) - 0.5));
  if in.look == SAND {
    // As the ground's sand (streets_paint.wgsl).
    base = vec3f(0.47, 0.39, 0.275) * (0.72 + 0.4 * grains(in.world.xz, 19.0, px) + 0.14 * grains(in.world.xz, 0.8, px));
    let damp = 1.0 - smoothstep(0.45, 0.65, y + 0.2 * (grains(in.world.xz, 3.0, px) - 0.5));
    base *= 1.0 - 0.5 * damp;
    rough = mix(rough, 0.35, damp);
  } else {
    let upright = n.y < 0.5;
    if in.look == PIER && upright {
      // Round timber piles with dark between them.
      let pile = lines(u, 0.6, 0.46, t.x);
      let x = clamp((fract(u / 0.6 + 0.5) - 0.5) * 0.6 / 0.23, -1.0, 1.0);
      let seen = 1.0 - smoothstep(0.15, 0.4, t.x / 0.6);
      let wood = vec3f(0.125, 0.097, 0.072) * (0.6 + 0.8 * grains(vec2f(u * 4.0, y * 0.7), 1.0, px * 4.0));
      base = mix(vec3f(0.012, 0.01, 0.008), wood, pile);
      let dir = vec3f(n.z, 0.0, -n.x);
      n = normalize(n + dir * (0.9 * x * pile * seen));
    } else if in.look == PIER {
      base = vec3f(0.14, 0.11, 0.085) * (0.7 + 0.6 * grains(in.world.xz, 1.3, px)) * (1.0 - 0.4 * lines(u, 0.3, 0.02, t.x));
    } else if upright {
      base = stone(in.world, u, t, px);
    } else {
      base = vec3f(0.27, 0.26, 0.242) * (0.75 + 0.5 * grains(in.world.xz, 1.3, px)) * (1.0 - 0.4 * lines(u, 1.6, 0.03, t.x));
    }
    // Algae up to about 0.9 m, in tongues.
    let algae = 1.0 - smoothstep(0.55, 1.15, y + 0.6 * (grains(vec2f(u, y), 1.4, px) - 0.5));
    base = mix(base, vec3f(0.035, 0.048, 0.022) * (0.7 + 0.6 * grains(vec2f(u, y * 2.0), 0.5, px)), algae * 0.85);
    base *= 1.0 - 0.45 * soaked;
    rough = mix(rough, 0.35, soaked);
  }
  let top = in.normal.y > 0.5;
  let wet = g.wetness * select(0.5, 1.0, top);
  base *= 1.0 - 0.45 * wet;
  rough = mix(rough, select(0.45, 0.14, top), wet);
  if top && day.lying > 0.0 {
    let lies = smoothstep(0.35, 0.65, day.lying * 1.6 - 0.35 + 0.5 * (noise(in.world.xz * 0.4) - 0.5));
    base = mix(base, vec3f(0.8, 0.83, 0.88), lies * 0.95 * smoothstep(0.3, 0.9, in.world.y));
    rough = mix(rough, 0.75, lies);
  }
  return Surface(base, 0.0, n, widen(rough, dpdx(n), dpdy(n)), vec3f(0.04), 1.0, 0.05, 0.0);
}

@vertex
fn vs_quay(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  let at = quay_vertex(vertex, instance);
  var out: Varying;
  out.clip = g.view_proj * vec4f(at.position, 1.0);
  out.world = at.position;
  out.normal = at.normal;
  out.object = vec3f(at.object, 0.0);
  out.look = at.look;
  out.previous_clip = g.prev_view_proj * vec4f(at.position, 1.0);
  return out;
}
