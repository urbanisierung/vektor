/** Works that somebody could have built, for pictures: every piece could be set by hand. */
import { B, T } from "./core/blocks";
import { cellOf, disc, HIGH, inside, ring, SEA } from "./core/grid";
import type { World } from "./core/world";

/** The most level ground within `reach` of a column, about `layer` high, for a circle of `radius`. */
function site(w: World, from: number, radius: number, layer: number, reach: number): number {
  let [best, least] = [from, Infinity];
  for (const c of disc(from, reach)) {
    if (!inside(c)) continue;
    let cost = 0;
    for (const n of disc(c, radius)) cost += Math.min(30, (w.land.ground[n]! - layer) ** 2);
    if (cost < least) [best, least] = [c, cost];
  }
  return best;
}
function clear(w: World, c: number, from: number): void {
  if (w.thing[c]) w.setThing(c, T.none);
  for (let y = from; y < HIGH - 3; y++) if (w.blocks[cellOf(c, y)]) w.set(cellOf(c, y), B.air);
}
function fill(w: World, c: number, from: number, to: number, block: number): void {
  for (let y = from; y < to; y++) w.set(cellOf(c, y), block);
}
/** Ground inside of a round dike, below the night's sea, with a house, a mill and a garden on it. */
function polder(w: World): number {
  const round = 7;
  const floor = SEA + 1;
  const crest = SEA + 7;
  const m = site(w, w.land.spawn, round + 1, floor, 26);
  for (const c of disc(m, round - 1)) {
    clear(w, c, floor);
    fill(w, c, floor - 3, floor, B.soil);
    w.set(cellOf(c, floor - 1), B.polder);
  }
  for (const c of ring(m, round)) {
    clear(w, c, crest);
    fill(w, c, floor - 3, crest, B.dike);
  }
  for (const c of ring(m, round + 1)) {
    clear(w, c, crest - 2);
    fill(w, c, Math.min(floor, w.topOf(c)), crest - 2, B.palestone);
  }
  // The house, a little beside the middle.
  const h = ring(m, 2)[4]!;
  const wall = ring(h, 2);
  for (const c of disc(h, 1)) w.set(cellOf(c, floor - 1), B.plank);
  for (const [i, c] of wall.entries()) {
    fill(w, c, floor - 1, floor + 5, i % 2 ? B.limewash : B.brick);
    if (i % 2) fill(w, c, floor + 5, floor + 6, B.limewash);
    if (i === 1 || i === 5 || i === 11) fill(w, c, floor + 2, floor + 4, B.glass);
    if (i === 3) {
      w.set(cellOf(c, floor), B.door, 1);
      w.set(cellOf(c, floor + 1), B.door, 1);
      for (const y of [floor + 2, floor + 3]) w.set(cellOf(c, y), B.door, 1);
    }
  }
  for (const [i, r] of [3, 2, 1, 0].entries())
    for (const c of r ? ring(h, r) : [h]) fill(w, c, floor + 6 + i, floor + 7 + i, B.rooftile);
  fill(w, ring(h, 1)[0]!, floor + 8, floor + 11, B.brick);
  w.set(cellOf(h, floor), B.lamp);
  w.set(cellOf(ring(h, 1)[3]!, floor), B.bed, 2);
  // Outside: a mill with its pump, lamps on the dike, a garden.
  const outer = ring(m, round);
  const yard = ring(m, 5);
  for (const i of [0, 9, 17, 25, 33]) w.set(cellOf(outer[i]!, crest), B.lamp);
  w.set(cellOf(outer[13]!, crest), B.windmill, 1);
  w.set(cellOf(yard[10]!, floor), B.pump, 2);
  w.set(cellOf(outer[29]!, crest), B.flag, 0);
  for (const i of [2, 3, 4, 5, 6]) w.set(cellOf(yard[i]!, floor), B.fence);
  for (const i of [20, 22, 24]) w.set(cellOf(yard[i]!, floor), B.pot);
  for (const c of disc(m, round - 1)) {
    if (w.blocks[cellOf(c, floor)] || w.blocks[cellOf(c, floor - 1)] !== B.polder) continue;
    const luck = (c * 0.618034) % 1;
    if (luck < 0.3) w.setThing(c, T.flower, floor);
    else if (luck < 0.42) w.setThing(c, T.flax, floor);
    else if (luck < 0.48) w.setThing(c, T.bush, floor);
  }
  w.loose.clear();
  return m;
}
/** A room under the sea with panes towards it. */
function cellar(w: World): number {
  const roof = SEA - 1;
  const m = site(w, w.land.spawn, 5, SEA - 3, 40);
  for (const c of disc(m, 3)) {
    clear(w, c, SEA - 6);
    fill(w, c, SEA - 7, SEA - 6, B.plank);
  }
  for (const [i, c] of ring(m, 3).entries()) {
    clear(w, c, SEA - 6);
    fill(w, c, SEA - 6, roof, i % 3 ? B.glass : B.brick);
    if (i % 3) w.set(cellOf(c, SEA - 6), B.brick);
  }
  for (const c of disc(m, 3)) fill(w, c, roof, roof + 1, B.brick);
  for (const c of ring(m, 4)) if (w.topOf(c) > SEA - 6) clear(w, c, SEA - 6);
  w.set(cellOf(ring(m, 2)[0]!, SEA - 6), B.lamp);
  w.set(cellOf(ring(m, 2)[6]!, SEA - 6), B.bed, 3);
  w.set(cellOf(ring(m, 2)[8]!, SEA - 6), B.pot);
  w.set(cellOf(ring(m, 2)[3]!, SEA - 6), B.bench, 3);
  w.loose.clear();
  w.water.pool.fill(0);
  return m;
}
/** Builds it, and says around which column. */
export const build = (w: World, what: string): number =>
  what === "cellar" ? cellar(w) : polder(w);
