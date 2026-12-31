/** Builds one garden out of its maze: ground, hedges, walls, beds, ponds, what lies around, and the lanterns. */
import type { Mesher } from "@vektor/shell";
import { breathe } from "@vektor/shell";
import type { GardenName } from "../core/levels";
import { beside, Edge, Ground, type Maze } from "../core/maze";
import type { World } from "../core/world";
import { type Held, type Kit, luck, Model, place } from "./kit";
import { clipped, hedge } from "./leaves";
import { CELL, Lie } from "./lie";
import type { Palette } from "./palette";
import * as props from "./props";

export const HEDGE = 0.92;
const DEEP = 0.5;
export interface Lamp {
  x: number;
  y: number;
  z: number;
  colour: readonly [number, number, number];
  gain: number;
  range: number;
}
export interface GardenLook {
  lie: Lie;
  lamps: Lamp[];
  /** Places for moths and fog. */
  half: readonly [number, number];
  /** A hedge falls: where it stood nothing stands any more. */
  fall(cell: number, d: number): void;
}

/** Fine squares of the ground of each cell, along its slopes. */
function ground(kit: Kit, maze: Maze, lie: Lie): void {
  const model = new Model();
  const turf = model.round(kit.of("turf", 0xffffff, {}, 1));
  const cuts = [-0.5, -0.33, -0.16, 0.16, 0.33, 0.5];
  const flat = lie.rows.every((v) => v === 0);
  for (let c = 0; c < maze.w * maze.h; c++) {
    if (maze.ground[c] === Ground.pond) continue;
    const [x, y] = [c % maze.w, Math.floor(c / maze.w)];
    const some = flat ? [-0.5, 0.5] : cuts;
    turf.grid(some.map((v) => [0.5, -0.5].map((u): [number, number, number] => [lie.x(x + u), lie.y(x + u * 0.9, y + v * 0.999) - 0.004, lie.z(y + v)]))); // prettier-ignore
  }
  kit.stand(model, [[0, 0, 0]], false);
}

export async function buildGarden(
  kit: Kit,
  world: World,
  name: GardenName,
  look: Palette,
): Promise<GardenLook> {
  // prettier-ignore
  const { maze } = world;
  const lie = new Lie(maze, name === "terraces");
  const { w, h } = maze;
  const lamps: Lamp[] = [];
  const half = [(w * CELL) / 2, (h * CELL) / 2] as const;
  ground(kit, maze, lie);
  await breathe();

  // Hedges: three shapes, one place each.
  const leaves = name === "glasshouse" ? kit.leaf(look.hedge, { translucency: 0.45 }, "twigs") : kit.leaf(look.hedge); // prettier-ignore
  const heart = kit.plain(look.heart, 1);
  const dense = kit.lean ? 0.62 : 1.15;
  const size = kit.lean ? 0.3 : 0.22;
  const thin: { cell: number; d: number }[] = [];
  const walls: { cell: number; d: number; outer: boolean }[] = [];
  const stairs: number[] = [];
  const drops: number[] = [];
  for (let c = 0; c < w * h; c++)
    for (const d of [0, 1, 2, 3]) {
      const o = beside(maze, c, d);
      const e = maze.edge[c * 4 + d]!;
      if (o < 0) {
        walls.push({ cell: c, d, outer: true });
        continue;
      }
      if (d > 1) continue;
      if (e === Edge.hedge) thin.push({ cell: c, d });
      else if (
        e === Edge.wall &&
        (maze.ground[c] === Ground.grass || maze.ground[o] === Ground.grass)
      )
        walls.push({ cell: c, d, outer: false }); // prettier-ignore
      else if (e === Edge.stairs) stairs.push(c * 4 + d);
      else if (e === Edge.drop) drops.push(c * 4 + d);
    }
  const between = (cell: number, d: number): [number, number, number, number] => {
    const [x, y] = [cell % w, Math.floor(cell / w)];
    const [cx, cy] = [x + [0.5, 0, -0.5, 0][d]!, y + [0, 0.5, 0, -0.5][d]!];
    return [lie.x(cx), lie.y(x, y), lie.z(cy), d % 2 ? 0 : Math.PI / 2];
  };
  const r = luck(world.night.seed + 3);
  const held: Held = kit.hold(thin.length);
  const slots = new Map<number, number>();
  const kinds = kit.lean ? 2 : 3;
  thin.forEach(({ cell, d }, i) => {
    const [x, y, z, yaw] = between(cell, d);
    place(held.matrices, i, x, y, z, yaw + (r() < 0.5 ? Math.PI : 0), 0, 0, 1, r(0.95, 1.04), 1);
    slots.set(cell * 4 + d, i);
  });
  held.write();
  for (let k = 0; k < kinds; k++) {
    await breathe();
    const model = new Model();
    hedge(model, leaves, heart, CELL + DEEP * 0.92, HEDGE, DEEP, size, dense, 50 + k, name === "glasshouse" ? "beech" : "bush"); // prettier-ignore
    const mine = Uint32Array.from(thin.keys()).filter((i) => i % kinds === k);
    if (mine.length > 0) for (const [material, data] of model.each()) kit.batch(kit.mesh(data), material, held, mine); // prettier-ignore
  }
  await breathe();

  // Walls: of the garden's kind; between two terraces they hold the upper one.
  const inner: number[][] = [];
  const retain: number[][] = [];
  const border: number[][] = [];
  for (const { cell, d, outer } of walls) {
    const [x, y, z, yaw] = between(cell, d);
    const o = beside(maze, cell, d);
    const other = o < 0 ? y : lie.rows[Math.floor(o / w)]!;
    if (outer)
      border.push([x + [0.12, 0, -0.12, 0][d]!, y, z + [0, 0.12, 0, -0.12][d]!, yaw, 0, 0, 1, d === 1 ? 0.62 : 1, 1]); // prettier-ignore
    else if (other !== y) retain.push([x, Math.min(y, other), z, yaw]);
    else inner.push([x, y, z, yaw, 0, 0, 1, 1, 1]);
  }
  const wall = new Model();
  if (look.wall === "hedge") {
    hedge(wall, leaves, heart, CELL + 0.6, 1.35, 0.72, size * 1.15, dense, 91);
    kit.stand(wall, border);
    const low = new Model();
    props.balustrade(kit, low, look, CELL);
    kit.stand(low, inner);
  } else {
    props.wall(kit, wall, look, CELL, 1.15);
    kit.stand(wall, border);
    const low = new Model();
    props.wall(kit, low, look, CELL, 0.7);
    kit.stand(low, inner);
  }
  if (retain.length > 0) {
    const m = new Model();
    props.retaining(kit, m, look, CELL, 0.62);
    kit.stand(m, retain);
  }
  const step = new Model();
  props.steps(kit, step, look, CELL, 0.62);
  // Stairs lie between their two rows; turned to go down towards +z.
  kit.stand(step, stairs.map((s) => {
    const c = Math.floor(s / 4);
    const [x, , z] = between(c, 1);
    return [x, lie.rows[Math.floor(c / w) + 1] ?? 0, z, 0];
  })); // prettier-ignore
  const slide = new Model();
  props.slide(kit, slide, CELL, 0.62);
  kit.stand(slide, drops.map((s) => {
    const c = Math.floor(s / 4);
    const [x, , z] = between(c, 1);
    return [x, lie.rows[Math.floor(c / w) + 1] ?? 0, z, 0];
  })); // prettier-ignore
  await breathe();

  // Beds and ponds: what nobody rides on.
  const beds: number[] = [];
  const ponds: number[] = [];
  for (let c = 0; c < w * h; c++) {
    if (maze.ground[c] === Ground.none) beds.push(c);
    if (maze.ground[c] === Ground.pond) ponds.push(c);
  }
  await props.beds(kit, name, look, maze, lie, beds, lamps);
  if (ponds.length > 0) props.ponds(kit, look, maze, lie, ponds);
  await breathe();

  // Lanterns at corners where hedges meet, far from each other.
  const posts: [number, number][] = [];
  const most = kit.lean ? 5 : 9;
  const spots: [number, number, number][] = [];
  for (let y = 1; y < h; y++)
    for (let x = 1; x < w; x++) {
      const c = y * w + x;
      const solid = [maze.edge[c * 4 + 2], maze.edge[c * 4 + 3], maze.edge[(c - 1) * 4 + 3], maze.edge[(c - w) * 4 + 2]].filter((e) => e === Edge.hedge).length; // prettier-ignore
      if (solid >= 2 && lie.rows[y] === lie.rows[y - 1]) spots.push([x - 0.5, y - 0.5, r()]);
    }
  spots.sort((a, b) => a[2] - b[2]);
  for (const [x, y] of spots)
    if (posts.length < most && posts.every(([a, b]) => Math.abs(a - x) + Math.abs(b - y) > 4.4)) posts.push([x, y]); // prettier-ignore
  const lantern = new Model();
  props.lantern(kit, lantern, look, name);
  kit.stand(lantern, posts.map(([x, y]) => [lie.x(x), lie.y(Math.round(x), Math.ceil(y)), lie.z(y), 0.4])); // prettier-ignore
  for (const [x, y] of posts)
    lamps.push({ x: lie.x(x), y: lie.y(Math.round(x), Math.ceil(y)) + 1.62, z: lie.z(y), colour: look.lamp, gain: 9, range: 6.5 }); // prettier-ignore

  await around(kit, name, look, lie, half, lamps);
  return {
    lie,
    lamps,
    half,
    fall(cell, d) {
      const slot = slots.get(d < 2 ? cell * 4 + d : beside(maze, cell, d) * 4 + d - 2);
      if (slot === undefined) return;
      held.matrices.fill(0, slot * 16, slot * 16 + 16);
      held.write();
    },
  };
}

/** The estate: a path, dark lawns, clipped cones, trees, and the house with its lit windows. */
async function around(
  kit: Kit,
  name: GardenName,
  look: Palette,
  lie: Lie,
  half: readonly [number, number],
  lamps: Lamp[],
): Promise<void> {
  // prettier-ignore
  const [hx, hz] = half;
  const top = lie.rows[0]!;
  const model = new Model();
  const path = model.round(kit.of(look.path, look.pathColour, {}, look.path === "gravel" ? 0.8 : 0.7)); // prettier-ignore
  const wide = 2.6;
  /** Level planes, a ring in four pieces. On the terraces they go down beside the garden. */
  const y = (z: number): number => lie.y(0, Math.min(lie.rows.length - 1, Math.max(0, lie.cy(z))));
  const strip = (m: Mesher, x0: number, x1: number, z0: number, z1: number, sink: number): void => {
    const n = top > 0 ? Math.max(1, Math.ceil((z1 - z0) / 0.4)) : 1;
    m.grid(Array.from({ length: n + 1 }, (_, i) => {
      const z = z0 + ((z1 - z0) * i) / n;
      return [x1, x0].map((x): [number, number, number] => [x, smooth(y, z) - sink, z]);
    })); // prettier-ignore
  };
  strip(path, -hx - wide, hx + wide, -hz - wide, -hz, 0.02);
  strip(path, -hx - wide, hx + wide, hz, hz + wide, 0.02);
  strip(path, -hx - wide, -hx, -hz, hz, 0.02);
  strip(path, hx, hx + wide, -hz, hz, 0.02);
  const far = model.round(kit.of("turf", 0xffffff, {}, 1.2));
  const R = 70;
  strip(far, -R, R, -hz - wide - R, -hz - wide, 0.05);
  strip(far, -R, R, hz + wide, hz + wide + R, 0.05);
  strip(far, -R, -hx - wide, -hz - wide, hz + wide, 0.05);
  strip(far, hx + wide, R, -hz - wide, hz + wide, 0.05);
  kit.stand(model, [[0, 0, 0]], false);
  await breathe();

  const r = luck(name.length * 71);
  const cone = new Model();
  const leaves = kit.leaf(look.hedge);
  const heart = kit.plain(look.heart, 1);
  const d = kit.lean ? 0.6 : 0.9;
  clipped(cone, leaves, heart, [
    { at: [0, 0.55, 0], r: [0.75, 0.6, 0.75] },
    { at: [0, 1.35, 0], r: [0.52, 0.45, 0.52] },
    { at: [0, 2.0, 0], r: [0.32, 0.34, 0.32] },
  ], 0.34, d, 7); // prettier-ignore
  const spots: number[][] = [];
  for (let i = 0; i < 9; i++) {
    const t = (i / 8 - 0.5) * 2;
    if (i % 2 === 0) spots.push([t * hx, top - 0.03, -hz - wide - 1.1, r(0, 6), 0, 0, r(0.9, 1.1)]);
    for (const s of [-1, 1]) if (i % 2) spots.push([s * (hx + wide + 1.1), smooth(y, t * hz) - 0.03, t * hz, r(0, 6), 0, 0, r(0.85, 1.05)]); // prettier-ignore
  }
  kit.stand(cone, spots);
  await breathe();
  // A border of low cushions and flowers before the garden, where one looks over it.
  const low = new Model();
  clipped(low, leaves, heart, [{ at: [0, 0.2, 0], r: [0.6, 0.42, 0.55] }], 0.27, d, 17);
  props.flowers(kit, low, [0.95, 0.12, 0], 0.42, 22, look.petal);
  const rows: number[][] = [];
  for (let x = -hx; x <= hx; x += 1.9)
    rows.push([x, -0.05, hz + wide + 0.7, 0, 0, 0, r(0.85, 1.1)]);
  kit.stand(low, rows);
  await breathe();
  // Rounder things behind them, down to the dark.
  const bush = new Model();
  clipped(bush, kit.leaf([look.hedge[0] * 0.55, look.hedge[1] * 0.55, look.hedge[2] * 0.6]), heart, [
    { at: [0, 1.4, 0], r: [2.1, 1.7, 1.9] },
    { at: [1.3, 0.9, 0.7], r: [1.4, 1.1, 1.3] },
    { at: [-1.2, 2.2, -0.3], r: [1.3, 1.2, 1.2] },
  ], 0.75, d * 0.8, 9, "beech"); // prettier-ignore
  const wild: number[][] = [];
  for (let i = 0; i < 26; i++) {
    const s = i % 3;
    const a = r(-1.25, 1.25);
    const out = r(4.5, 12);
    const p = s === 0 ? [a * hx * 1.3, -hz - wide - out - 5] : [(s === 1 ? 1 : -1) * (hx + wide + out), a * hz]; // prettier-ignore
    const size = r(0.8, 1.7);
    if (name === "glasshouse" && out < 6) continue;
    wild.push([
      p[0]!,
      smooth(y, p[1]!) - 0.2,
      p[1]!,
      r(0, 6),
      0,
      0,
      size,
      size * r(0.8, 1.4),
      size,
    ]);
  }
  kit.stand(bush, wild, false);
  await breathe();
  await props.surroundings(kit, name, look, hx, hz, top, lamps);
}
function smooth(y: (z: number) => number, z: number): number {
  return (y(z - 0.5) + y(z) + y(z + 0.5)) / 3;
}
