/** The island of the lesson: a hollow at the shore with a dike around it that has one gap. */
import { B, T } from "./blocks";
import type { Land } from "./gen";
import { cellOf, columnAt, disc, HIGH, inside, ring, SEA, xOf, zOf } from "./grid";
import { DAY } from "./tide";
import { World } from "./world";

export const LESSON_SEED = 3;
export interface Lesson {
  world: World;
  /** The hollow's middle, and the columns of the gap in its dike. */
  middle: number;
  gap: number[];
  /** Low side of the gap, where the sea comes from. */
  way: number;
}
/** Layers that the dike reaches over the middle of the tide, and that tonight's tide does. */
export const CREST = SEA + 4;
const ROUND = 3;

export function createLessonWorld(land: Land): Lesson {
  const world = new World(land, "quiet");
  // The most level place near the landing that lies a little over the mean water.
  const from = land.spawn;
  let middle = from;
  let best = Infinity;
  for (const c of disc(from, 16)) {
    if (!inside(c)) continue;
    let cost = 0;
    for (const n of disc(c, ROUND + 1)) cost += Math.abs(land.ground[n]! - (SEA + 1)) ** 2;
    cost += Math.hypot(xOf(c) - xOf(from), zOf(c) - zOf(from)) * 0.8;
    if (cost < best) [best, middle] = [cost, c];
  }
  const floor = SEA + 1;
  for (const c of disc(middle, ROUND)) {
    if (world.thing[c]) world.setThing(c, T.none);
    const o = cellOf(c, 0);
    for (let y = floor; y < HIGH - 4; y++) if (world.blocks[o + y]) world.set(o + y, B.air);
    for (let y = floor - 4; y < floor; y++) if (!world.blocks[o + y]) world.set(o + y, B.sand);
  }
  // The gap lies towards the sea: where the ground beyond is lowest.
  const wall = ring(middle, ROUND);
  const beyond = (i: number): number => land.ground[columnAt(xOf(middle) + (xOf(wall[i]!) - xOf(middle)) * 1.8, zOf(middle) + (zOf(wall[i]!) - zOf(middle)) * 1.8)]!; // prettier-ignore
  let way = 0;
  for (let i = 0; i < wall.length; i++) if (beyond(i) < beyond(way)) way = i;
  const gap = [wall[way]!, wall[(way + 1) % wall.length]!];
  for (const c of wall) if (!gap.includes(c)) for (let y = floor; y < CREST; y++) world.set(cellOf(c, y), B.dike); // prettier-ignore
  world.set(cellOf(middle, floor), B.lamp);
  // This ground was always there: the sea does not take it.
  world.loose.clear();
  world.hour = Math.round(DAY * 0.3);
  world.tide = { high: 3, low: 2, spring: false, weather: "clear" };
  world.water.settle(world.seaLevel());
  world.stand(ring(middle, 1)[0]!);
  world.input.yaw = Math.atan2(world.x - xOf(gap[0]!), world.z - zOf(gap[0]!));
  world.eventCount = 0;
  return { world, middle, gap, way: wall[way]! };
}
/** Whether the sea cannot come through any more. */
export const closed = ({ world, gap }: Lesson): boolean =>
  gap.every((c) => {
    const y = world.topOf(c);
    return y >= SEA + 3 && world.blocks[cellOf(c, y - 1)] === B.dike;
  });
