// Sows the grass around the camera each frame. First the tiles of ground in view are listed, per ring;
// then every place of a ring's lattice in those tiles decides whether a blade grows there. All of it hangs
// on the place alone, so that the same blade stands there whenever one looks. After land.wgsl and
// grass_field.wgsl.
struct Dispatch {
  x: atomic<u32>,
  y: u32,
  z: u32,
  pad: u32,
}
struct Work {
  args: array<Dispatch, 3>,
  tiles: array<u32>,
}
struct Listed {
  args: array<vec4u, 3>,
  tiles: array<u32>,
}
struct Draw {
  index_count: u32,
  instance_count: atomic<u32>,
  first_index: u32,
  base_vertex: u32,
  first_instance: u32,
}
@group(0) @binding(0) var<uniform> field: Field;
@group(0) @binding(1) var<uniform> land: Land;
@group(0) @binding(2) var ground_heights: texture_2d<f32>;
@group(0) @binding(3) var ground_map: texture_2d_array<f32>;
@group(0) @binding(4) var density_map: texture_2d<f32>;
@group(0) @binding(5) var<uniform> kinds: array<Kind, 16>;
@group(0) @binding(6) var<storage, read_write> work: Work;
@group(0) @binding(7) var<storage, read> listed: Listed;
@group(0) @binding(8) var<storage, read_write> blades: array<Blade>;
@group(0) @binding(9) var<storage, read_write> draws: array<Draw, 3>;
@group(0) @binding(10) var smoothly: sampler;

override RING: u32 = 0u;

// Keep in step with grassplan.ts.
fn thinned(r: Ring, d: f32) -> f32 {
  return mix(1.0, r.least, smoothstep(r.thin.x, r.thin.y, d));
}
fn keep_at(r: Ring, d: f32) -> f32 {
  return thinned(r, d) * smoothstep(r.fade_in.x, r.fade_in.y, d)
    * (1.0 - smoothstep(r.fade_out.x, r.fade_out.y, d));
}

fn outside(centre: vec3f, radius: f32) -> bool {
  for (var i = 0u; i < 6u; i++) {
    let plane = field.planes[i];
    if dot(plane.xyz, centre) + plane.w < -radius * length(plane.xyz) {
      return true;
    }
  }
  return false;
}

@compute @workgroup_size(1)
fn cs_reset() {
  for (var r = 0u; r < 3u; r++) {
    atomicStore(&work.args[r].x, 0u);
    work.args[r].y = 1u;
    work.args[r].z = 1u;
    atomicStore(&draws[r].instance_count, 0u);
  }
}

@compute @workgroup_size(64)
fn cs_tiles(@builtin(global_invocation_id) id: vec3u) {
  let n = u32(ceil(2.0 * field.rings[2].fade_out.y / TILE)) + 2u;
  if id.x >= n * n {
    return;
  }
  let tile = vec2i(floor(field.eye.xz / TILE)) - i32(n / 2u) + vec2i(vec2u(id.x % n, id.x / n));
  let low = vec2f(tile) * TILE;
  let at = ground_at(low);
  let across = TILE / land.spacing;
  let last = f32(land.side - 1u);
  if any(at + across <= vec2f(0.0)) || any(at >= vec2f(last)) {
    return;
  }
  var least = 1e9;
  var most = -1e9;
  for (var i = 0u; i < 9u; i++) {
    let p = clamp(at + vec2f(vec2u(i % 3u, i / 3u)) * 0.5 * across, vec2f(0.0), vec2f(last));
    let h = textureLoad(ground_heights, vec2u(p), 0).r;
    least = min(least, h);
    most = max(most, h);
  }
  let lo = vec3f(low.x, least - 1.0, low.y);
  let hi = vec3f(low.x + TILE, most + 2.5, low.y + TILE);
  let middle = 0.5 * (lo + hi);
  if outside(middle, length(hi - lo) * 0.5) {
    return;
  }
  let near = length(max(max(lo - field.eye, field.eye - hi), vec3f(0.0)));
  let far = length(max(abs(field.eye - lo), abs(field.eye - hi)));
  let packed = (u32(tile.x + 32768) << 16u) | u32(tile.y + 32768);
  for (var r = 0u; r < 3u; r++) {
    let ring = field.rings[r];
    if far > ring.fade_in.x && near < ring.fade_out.y {
      let slot = atomicAdd(&work.args[r].x, ring.groups) / ring.groups;
      if slot < TILE_CAP {
        work.tiles[r * TILE_CAP + slot] = packed;
      }
    }
  }
}

fn height_at(at: vec2f) -> f32 {
  let cell = min(vec2u(at), vec2u(land.side - 2u));
  let f = at - vec2f(cell);
  // The ground's two triangles, split from the first corner to the last.
  let step = select(vec2u(0u, 1u), vec2u(1u, 0u), f.x > f.y);
  let a = textureLoad(ground_heights, cell, 0).r;
  let b = textureLoad(ground_heights, cell + step, 0).r;
  let c = textureLoad(ground_heights, cell + vec2u(1u), 0).r;
  return a + (b - a) * max(f.x, f.y) + (c - b) * min(f.x, f.y);
}

@compute @workgroup_size(64)
fn cs_sow(
  @builtin(workgroup_id) group: vec3u,
  @builtin(local_invocation_index) local: u32,
) {
  let ring = field.rings[RING];
  let slot = group.x / ring.groups;
  let i = (group.x % ring.groups) * 64u + local;
  if slot >= TILE_CAP || i >= ring.side * ring.side {
    return;
  }
  let packed = listed.tiles[RING * TILE_CAP + slot];
  let tile = vec2i(i32(packed >> 16u), i32(packed & 0xffffu)) - 32768;
  let cell = tile * i32(ring.side) + vec2i(vec2u(i % ring.side, i / ring.side));
  let r = rand4(seed_of(cell, RING));
  var xz = (vec2f(cell) + r.xy) * (TILE / f32(ring.side));
  if RING < 2u {
    let tuft = tuft_of(xz);
    xz = mix(xz, tuft.centre, select(0.45, 0.55, RING == 0u) * tuft.own.z);
  }
  // The distance in space is at least the level one.
  let level = distance(xz, field.eye.xz);
  if level >= ring.fade_out.y || r.z >= thinned(ring, level) {
    return;
  }
  let at = ground_at(xz);
  if any(at < vec2f(0.0)) || any(at >= vec2f(f32(land.side - 1u))) {
    return;
  }
  let p = vec3f(xz.x, height_at(at), xz.y);
  let d = distance(p, field.eye);
  let keep = keep_at(ring, d);
  if r.z >= keep || outside(p + vec3f(0.0, 0.4, 0.0), 1.2) {
    return;
  }
  // Borders between covers wander, as the ground's do.
  let wander = vec2f(noise(xz * 0.31), noise(xz * 0.31 + 19.0)) * 1.5 - 0.75
    + (r.xy - 0.5) * 0.7;
  let nearest = vec2u(clamp(at + wander + 0.5, vec2f(0.0), vec2f(f32(land.side - 1u)))) / land.map_step;
  let index = layer_of(u32(textureLoad(ground_map, nearest, 0, 0).a + 0.5));
  let kind = kinds[index];
  if kind.grows == 0.0 {
    return;
  }
  let shape = textureSampleLevel(ground_map, smoothly, ground_uv(xz), 0, 0.0);
  if dot(shape.xy, shape.xy) > 0.5 {
    return; // steeper than 45 degrees
  }
  let water = shape.b;
  let reed = kind.reeds > 0.0 && water > -0.3 && water < 0.8 && noise(xz / 2.3) > 0.55;
  if !reed && water > 0.02 {
    return;
  }
  // Ragged edges: where the density is read wanders by less than a sample.
  let ragged = vec2f(noise(xz * 1.3 + 3.0), noise(xz * 1.3 + 41.0)) * 1.6 - 0.8;
  let sown = textureSampleLevel(density_map, smoothly, ground_uv(xz + ragged), 0.0).rg;
  var thick = sown.r;
  if reed {
    thick = 0.18;
  } else {
    // Bare spots.
    thick *= smoothstep(0.02, 0.22, 0.7 * noise(xz / 2.1 + 5.0) + 0.3 * noise(xz / 0.7));
  }
  if fract(r.w + r.x * 7.0) >= thick {
    return;
  }
  // Where it thins out, towards a path or a bare cover, it also stays short.
  let grow = saturate((keep - r.z) / (0.2 * keep)) * mix(0.35, 1.0, saturate(thick * 4.0))
    * select(sown.g, 1.0, reed)
    * (1.0 - smoothstep(field.rings[2].fade_out.x, field.rings[2].fade_out.y, d));
  let wider = 1.0 / thinned(ring, d);
  let normal = vec2u(saturate(shape.xy / 1.5 + 0.5) * 63.0 + 0.5);
  let info = index | (u32(reed) << 4u) | (u32(grow * 127.0) << 5u)
    | (u32(saturate((wider - 1.0) / 4.0) * 255.0) << 12u) | (normal.x << 20u) | (normal.y << 26u);
  let n = atomicAdd(&draws[RING].instance_count, 1u);
  if n < ring.cap {
    blades[ring.base + n] = Blade(p, info);
  }
}

// What did not fit is not drawn.
@compute @workgroup_size(1)
fn cs_clamp() {
  for (var r = 0u; r < 3u; r++) {
    let n = atomicLoad(&draws[r].instance_count);
    atomicStore(&draws[r].instance_count, min(n, field.rings[r].cap));
  }
}
