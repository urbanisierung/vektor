// Stands in where a game brings no fronts of its own (`setCityFronts`): kinds from 78 on are then closed rows of flats.
fn own_grid(kind: u32) -> vec4f {
  return TOWN_GRIDS[BLOCK];
}
fn own_pane(kind: u32) -> vec4f {
  return TOWN_PANES[BLOCK];
}
fn own_front(in: Varying, kind: u32, seed: u32, w: vec2f) -> Front {
  return town_front(in, BLOCK, seed, w);
}
