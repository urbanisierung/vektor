// Lists, for every cell of the world grid, the lights that can reach it. The tests may keep a light
// too many, never one too few.
@group(1) @binding(0) var<storage, read_write> cells: array<u32>;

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
  if light.range <= 0.0 || all(light.color <= vec3f(0.0)) {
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

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let cell = id.x;
  if cell >= GRID.x * GRID.y * GRID.z {
    return;
  }
  let c = vec3u(cell % GRID.x, cell / GRID.x % GRID.y, cell / (GRID.x * GRID.y));
  let centre = g.grid_min + (vec3f(c) + 0.5) * g.grid_cell;
  // The margin covers rounding where a point on a face is assigned to this cell.
  let half_box = 0.5 * g.grid_cell + 0.001;
  let first = cell * (CELL_LIGHTS + 1u);
  var count = 0u;
  // In index order, so that sums over a list do not flicker.
  for (var i = 0u; i < g.light_count && count < CELL_LIGHTS; i++) {
    if reaches(lights[i], centre, half_box) {
      count++;
      cells[first + count] = i;
    }
  }
  cells[first] = count;
}
