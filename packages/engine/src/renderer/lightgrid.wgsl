// Lists, for every cell of the world grid, the lights that can reach it. The tests may keep a light
// too many, never one too few.
@group(1) @binding(0) var<storage, read_write> cells: array<u32>;
@group(1) @binding(1) var<storage, read_write> hidden: array<u32>; // 8 words per cell, a bit a light

// Sample points in a cell are at most this far apart, and reach a little past its faces.
const PROBE_SPACING = 1.25;
const PROBE_MARGIN = 0.3;

// The segment a..b against the box grown by `reach`, and against the box's bounding sphere.
fn tube_reaches(centre: vec3f, half_box: vec3f, a: vec3f, b: vec3f, reach: f32) -> bool {
  let d = b - a;
  let inverse = 1.0 / select(d, vec3f(1e-6), abs(d) < vec3f(1e-6));
  let t0 = (centre - half_box - reach - a) * inverse;
  let t1 = (centre + half_box + reach - a) * inverse;
  let near = min(t0, t1);
  let far = max(t0, t1);
  let enter = max(max(near.x, near.y), max(near.z, 0.0));
  let leave = min(min(far.x, far.y), min(far.z, 1.0));
  let t = saturate(dot(centre - a, d) / max(dot(d, d), 1e-8));
  return enter <= leave && distance(centre, a + d * t) <= reach + length(half_box);
}

fn reaches(light: Light, centre: vec3f, half_box: vec3f) -> bool {
  if light.range <= 0.0 {
    return false;
  }
  if light.kind > 1.5 {
    let end = light.direction * light.shape;
    return tube_reaches(centre, half_box, light.position - end, light.position + end, light.range);
  }
  let outside = max(abs(light.position - centre) - half_box, vec3f(0.0));
  if dot(outside, outside) > light.range * light.range {
    return false;
  }
  if light.kind != 1.0 {
    return true;
  }
  // Spot: the cone against the cell's bounding sphere.
  let v = centre - light.position;
  let along = dot(v, light.direction);
  let across = sqrt(max(dot(v, v) - along * along, 0.0));
  let sine = sqrt(max(1.0 - light.shape * light.shape, 0.0));
  let radius = length(half_box);
  return light.shape * across - sine * along <= radius && (light.shape <= 0.0 || along >= -radius);
}

// Whether the static map of light `index` blocks it from every sample point of the box. Points
// outside a spot's map are outside its cone and do not count, unless there are only such points.
fn occluded(index: u32, centre: vec3f, half_box: vec3f) -> bool {
  let light = lights[index];
  let size = shadows.slots[index].static_size;
  let near = shadows.slots[index].near;
  let side = f32(textureDimensions(static_shadows).x);
  var mapped = false;
  let probes = vec3u(clamp(ceil(2.0 * half_box / PROBE_SPACING) + 1.0, vec3f(2.0), vec3f(6.0)));
  for (var i = 0u; i < probes.x * probes.y * probes.z; i++) {
    let at = vec3u(i % probes.x, i / probes.x % probes.y, i / (probes.x * probes.y));
    let p = centre + (vec3f(at) / vec3f(probes - 1u) * 2.0 - 1.0) * half_box;
    let q = shadow_point(light, shadows.slots[index].scale, size, p);
    if q.z <= near {
      if distance(p, light.position) <= near * 2.0 {
        return false;
      }
      continue;
    }
    if any(q.uv < vec2f(0.0)) || any(q.uv > vec2f(1.0)) {
      continue;
    }
    mapped = true;
    let texel = tile_uv(shadow_tile(index, q.face), size, q.uv, side) * side;
    if near / max(q.z - 0.05, near) >= textureLoad(static_shadows, vec2u(texel), 0) {
      return false;
    }
  }
  return mapped;
}

fn cell_coords(cell: u32) -> vec3u {
  return vec3u(cell % GRID.x, cell / GRID.x % GRID.y, cell / (GRID.x * GRID.y));
}

// Run only when the static maps or the cells have changed.
@compute @workgroup_size(64)
fn visibility(@builtin(global_invocation_id) id: vec3u) {
  let cell = id.x;
  if cell >= GRID.x * GRID.y * GRID.z {
    return;
  }
  let centre = g.grid_min + (vec3f(cell_coords(cell)) + 0.5) * g.grid_cell;
  let half_box = 0.5 * g.grid_cell + PROBE_MARGIN;
  var words = array<u32, 8>();
  for (var i = 0u; i < g.light_count; i++) {
    if shadows.slots[i].static_size > 0.0 && reaches(lights[i], centre, half_box)
      && occluded(i, centre, half_box) {
      words[i >> 5u] |= 1u << (i & 31u);
    }
  }
  for (var w = 0u; w < 8u; w++) {
    hidden[cell * 8u + w] = words[w];
  }
}

// The lights that reach a block of 4 x 4 x 4 cells: its cells test these only.
var<workgroup> near_block: array<atomic<u32>, 8>;

@compute @workgroup_size(4, 4, 4)
fn main(
  @builtin(global_invocation_id) id: vec3u,
  @builtin(workgroup_id) block: vec3u,
  @builtin(local_invocation_index) thread: u32,
) {
  let block_half = 2.0 * g.grid_cell + 0.001;
  let block_centre = g.grid_min + (vec3f(block) * 4.0 + 2.0) * g.grid_cell;
  for (var i = thread; i < g.light_count; i += 64u) {
    if any(lights[i].color > vec3f(0.0)) && lights[i].unseen == 0.0 && reaches(lights[i], block_centre, block_half) {
      atomicOr(&near_block[i >> 5u], 1u << (i & 31u));
    }
  }
  workgroupBarrier();
  let cell = id.x + GRID.x * (id.y + GRID.y * id.z);
  let centre = g.grid_min + (vec3f(cell_coords(cell)) + 0.5) * g.grid_cell;
  // The margin covers rounding where a point on a face is assigned to this cell.
  let half_box = 0.5 * g.grid_cell + 0.001;
  let first = cell * CELL_WORDS;
  var count = 0u;
  var four = 0u; // indices not yet written
  // In index order, so that sums over a list do not flicker.
  for (var w = 0u; w < 8u; w++) {
    var left = atomicLoad(&near_block[w]);
    while left != 0u && count < CELL_LIGHTS {
      let i = w * 32u + firstTrailingBit(left);
      left &= left - 1u;
      // A bit counts only while the light has a map: a light that left it may be anywhere.
      if shadows.slots[i].static_size > 0.0 && (hidden[cell * 8u + w] & (1u << (i & 31u))) != 0u {
        continue;
      }
      if reaches(lights[i], centre, half_box) {
        four |= i << ((count & 3u) * 8u);
        count++;
        if (count & 3u) == 0u {
          cells[first + count / 4u] = four;
          four = 0u;
        }
      }
    }
  }
  if (count & 3u) != 0u {
    cells[first + count / 4u + 1u] = four;
  }
  cells[first] = count;
}
