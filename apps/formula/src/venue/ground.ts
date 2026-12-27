/** Makes room for the venue in the land: level ground under what is built, and a map of what is taken. */
import type { Road } from "@vektor/formula-wasm";
import type { Ground } from "../part";
import { bed } from "./banking";
import { bedBowls } from "./bowl";
import { TRIBUNE_DEPTH } from "./places";
import {
  BAY,
  behindWall,
  outOf,
  sign,
  type Bank,
  type Spot,
  spotAt,
  type Tribune,
  type Venue,
  wallAt,
} from "./plan";

/** What `prepare` answers per sample of the land. */
export const Taken = { free: 0, built: 1, people: 2 } as const;
/** Metres over which level ground meets the land. */
const MEETS = 14;
/** How far the land lies under paved ground. */
const UNDER = 0.35;

/** Height of the land as it is drawn: each cell is split from its first corner to its last. */
export function heightAt({ side, spacing, heights }: Ground, x: number, z: number): number {
  const half = ((side - 1) * spacing) / 2;
  const u = Math.min(side - 1.001, Math.max(0, (x + half) / spacing));
  const v = Math.min(side - 1.001, Math.max(0, (z + half) / spacing));
  const [i, k] = [Math.floor(u), Math.floor(v)];
  const [a, b] = [u - i, v - k];
  const o = k * side + i;
  const first = heights[o]!;
  const last = heights[o + side + 1]!;
  return a > b
    ? first + (heights[o + 1]! - first) * a + (last - heights[o + 1]!) * b
    : first + (heights[o + side]! - first) * b + (last - heights[o + side]!) * a;
}

/** Calls `hit` for all samples around a turned rectangle, with metres outside of it (0 within). */
function around(
  { side, spacing }: Ground,
  spot: Spot,
  /** Its left, right, front and back edge in the spot's own axes. */
  [left, right, front, back]: readonly [number, number, number, number],
  margin: number,
  hit: (index: number, outside: number) => void,
): void {
  const half = ((side - 1) * spacing) / 2;
  const corners = [left - margin, right + margin].flatMap((r) =>
    [front - margin, back + margin].map((b) => outOf(spot, r, b)),
  );
  const range = (axis: 0 | 1): [number, number] => {
    const all = corners.map((c) => (c[axis] + half) / spacing);
    return [
      Math.max(0, Math.ceil(Math.min(...all))),
      Math.min(side - 1, Math.floor(Math.max(...all))),
    ];
  };
  const [[i0, i1], [k0, k1]] = [range(0), range(1)];
  const [c, s] = [Math.cos(spot.yaw), Math.sin(spot.yaw)];
  for (let k = k0; k <= k1; k++)
    for (let i = i0; i <= i1; i++) {
      const [dx, dz] = [i * spacing - half - spot.x, k * spacing - half - spot.z];
      const [r, b] = [c * dx - s * dz, s * dx + c * dz];
      const out = Math.hypot(Math.max(left - r, r - right, 0), Math.max(front - b, b - back, 0));
      if (out <= margin) hit(k * side + i, out);
    }
}

/** Metres from a place to the nearest wall, of the road between `from` and `to`; negative on the road's side of it. */
export function clearOf(road: Road, x: number, z: number, from = 0, to = road.length): number {
  let best = Infinity;
  const { nodes, length } = road;
  const step = length / nodes.length;
  for (let n = Math.floor(from / step); n * step < to; n++) {
    const node = nodes[((n % nodes.length) + nodes.length) % nodes.length]!;
    const next = nodes[(((n + 1) % nodes.length) + nodes.length) % nodes.length]!;
    const [ax, az] = [next.pos[0] - node.pos[0], next.pos[2] - node.pos[2]];
    const [dx, dz] = [x - node.pos[0], z - node.pos[2]];
    const run = Math.hypot(ax, az);
    const along = (dx * ax + dz * az) / run;
    // Outside of a bend there is a gap between two pieces.
    if (along < -4 || along > run + 4) continue;
    const out = (dz * ax - dx * az) / run;
    const [a, b] = out > 0 ? [node.right.wall, next.right.wall] : [node.left.wall, next.left.wall];
    best = Math.min(best, Math.abs(out) - Math.max(a, b));
  }
  return best;
}

/** 0 up to the walls and just behind them, 1 from some metres on: what is built must not lift the ground beside the road. */
function freedom(road: Road, ground: Ground): Float32Array {
  const out = new Float32Array(ground.heights.length).fill(1);
  const step = road.length / road.nodes.length;
  road.nodes.forEach((node, n) => {
    const spot = spotAt(road, (n + 0.5) * step, 1);
    // It looks to the left.
    around(ground, spot, [-step, step, -node.left.wall - 1, node.right.wall - 1], 6, (i, far) => {
      out[i] = Math.min(out[i]!, Math.max(0, far - 1.5) / 4.5);
    });
  });
  return out;
}

export interface Group extends Spot {
  tribune: Tribune;
  bays: number;
}
/** The stands cut into pieces of one level each. `y` is where their foot stands. */
export function groupsOf(road: Road, ground: Ground, tribunes: readonly Tribune[]): Group[] {
  return tribunes.flatMap((tribune) => {
    const { s, side, behind, bays, level = bays, turn = 0 } = tribune;
    const middle = behindWall(road, s, side, behind, turn);
    // `behind` holds for every place along its front: in a bend it moves back.
    let lack = 0;
    const reach = bays * BAY;
    for (let k = 0; k <= bays; k++) {
      const [x, z] = outOf(middle, (k - bays / 2) * BAY, 0);
      lack = Math.max(lack, behind - clearOf(road, x, z, s - reach, s + reach));
    }
    [middle.x, middle.z] = outOf(middle, 0, lack);
    const count = Math.ceil(bays / level);
    return Array.from({ length: count }, (_, g): Group => {
      const own = Math.min(level, bays - g * level);
      const right = (g * level + own / 2 - bays / 2) * BAY;
      const [x, z] = outOf(middle, right, 0);
      let sum = 0;
      for (let k = 0; k < 5; k++) {
        const [px, pz] = outOf(middle, right + (k / 4 - 0.5) * own * BAY, 1);
        sum += heightAt(ground, px, pz) / 5;
      }
      return { x, y: sum, z, yaw: middle.yaw, tribune, bays: own };
    });
  });
}

/** Where the land was before anything was built, for whoever asks again: `prepare` may run once per page. */
const groups = new WeakMap<Ground["heights"], Group[]>();
export const groupsIn = (ground: Ground): Group[] => groups.get(ground.heights) ?? [];

/**
 * For land/: shapes `ground.heights` in place and says for each sample what is there (`Taken`). Nothing grows on 1; on 2 people sit
 * on short grass. Call it before `setTerrain` and before trees are placed.
 */
export function prepare(road: Road, venue: Venue, ground: Ground): Uint8Array<ArrayBuffer> {
  const taken = new Uint8Array(ground.side * ground.side);
  const { heights } = ground;
  const free = freedom(road, ground);
  const level = (spot: Spot, box: readonly [number, number, number, number], y: number): void =>
    around(ground, spot, box, MEETS, (i, out) => {
      const t = 1 - out / MEETS;
      heights[i] = heights[i]! + (y - heights[i]!) * t * t * (3 - 2 * t) * free[i]!;
      if (out < 3) taken[i] = Taken.built;
    });

  for (const bank of venue.banks) heap(road, bank, ground, free);
  const stands = groupsOf(road, ground, venue.tribunes);
  groups.set(heights, stands);
  for (const group of stands) {
    const wide = (group.bays * BAY) / 2;
    level(group, [-wide, wide, -1, TRIBUNE_DEPTH[group.tribune.kind] + 3], group.y - 0.05);
  }
  // On a steep road the bank of the next bay may bury this one: dug free again.
  for (const group of stands) {
    if (group.tribune.level !== 1) continue;
    const wide = (group.bays * BAY) / 2;
    const box = [-wide, wide, -1, TRIBUNE_DEPTH[group.tribune.kind]] as const;
    around(ground, group, box, 0, (i) => {
      const over = heights[i]! - group.y;
      if (Math.abs(over) > 0.35) heights[i] = heights[i]! - (over + 0.05) * free[i]!;
    });
  }
  for (const { s, side, behind, turn, pad } of venue.things) {
    const spot = behindWall(road, s, side, behind, turn);
    const [w, d] = pad ?? [4, 4];
    if (pad) level(spot, [-w / 2, w / 2, -d / 2, d / 2], heightAt(ground, spot.x, spot.z));
    else around(ground, spot, [-2, 2, -2, 2], 3, (i) => (taken[i] = Taken.built));
  }
  if (venue.bowls) bedBowls(venue.bowls, ground, taken, free);
  for (const [, x, z, yaw, wide] of venue.placed ?? []) {
    const spot = { x, z, yaw, y: heightAt(ground, x, z) };
    if (wide) level(spot, [-wide[0] / 2, wide[0] / 2, -wide[1] / 2, wide[1] / 2], spot.y);
  }
  const pad = behindWall(road, venue.helipad.s, venue.helipad.side, venue.helipad.behind);
  level(pad, [-14, 14, -14, 14], heightAt(ground, pad.x, pad.z));
  for (const { at, size, yaw } of venue.fields)
    around(
      ground,
      { x: at[0], y: 0, z: at[1], yaw },
      [-size[0] / 2, size[0] / 2, -size[1] / 2, size[1] / 2],
      2,
      (i) => (taken[i] = Taken.built),
    );

  pave(road, venue, ground, taken, free);
  if (venue.banking) bed(road, ground, venue.banking, taken, free);

  for (const { from, to, side, near, deep } of venue.banks)
    for (let s = from; s < to; s += 3) {
      const at = wallAt(road, s, side);
      for (let d = near; d < near + deep; d += 3) {
        const { x, z } = spotAt(road, s, sign(side) * (at + d));
        const half = ((ground.side - 1) * ground.spacing) / 2;
        const i =
          Math.round((z + half) / ground.spacing) * ground.side +
          Math.round((x + half) / ground.spacing);
        if (taken[i] === Taken.free) taken[i] = Taken.people;
      }
    }
  return taken;
}

/** How much of its height an earth wall has at 0..1 of its depth: a slope to sit on, a crest to stand on, down behind. */
const heaped = (t: number): number => {
  const v = Math.max(0, Math.min(1, t / 0.6, (1 - t) / 0.25));
  return v * v * (3 - 2 * v);
};
/** Metres along the road over which an earth wall begins and ends. */
const ENDS = 18;

function heap(
  road: Road,
  { from, to, side, near, deep, high = 0 }: Bank,
  { side: wide, spacing, heights }: Ground,
  free: Float32Array,
): void {
  if (!high) return;
  const half = ((wide - 1) * spacing) / 2;
  const lifts = new Map<number, number>();
  for (let s = from; s <= to; s += 1.5) {
    const wall = wallAt(road, s, side);
    const end = Math.min(1, (s - from) / ENDS, (to - s) / ENDS);
    for (let d = near; d < near + deep; d += 1.5) {
      const { x, z } = spotAt(road, s, sign(side) * (wall + d));
      const i = Math.round((z + half) / spacing) * wide + Math.round((x + half) / spacing);
      if (lifts.has(i)) continue;
      // Of the sample itself, not of the place that found it, or the slope would have steps.
      const [px, pz] = [(i % wide) * spacing - half, Math.floor(i / wide) * spacing - half];
      const own = clearOf(road, px, pz, s - 40, s + 40);
      lifts.set(i, high * heaped((own - near) / deep) * end * end * (3 - 2 * end));
    }
  }
  for (const [i, lift] of lifts) heights[i]! += lift * free[i]!;
}

/** The ground of pits and paddock follows the road's height along it and is level across. */
function pave(
  road: Road,
  { pits }: Venue,
  ground: Ground,
  taken: Uint8Array,
  free: Float32Array,
): void {
  const { heights } = ground;
  const across = sign(pits.side);
  const step = 6;
  for (let s = pits.from; s < pits.to; s += step) {
    const wall = wallAt(road, s, pits.side);
    const spot = spotAt(road, s + step / 2, across * (wall + 1));
    const { y } = spot;
    const box = [-step / 2, step / 2, 0, pits.back - wall - 1] as const;
    around(ground, spot, box, MEETS, (i, out) => {
      // Neighbours overlap: only from the ground's own edge outwards does it fade.
      const t = 1 - out / MEETS;
      if (taken[i] === Taken.built && out > 0) return;
      heights[i] = heights[i]! + (y - UNDER - heights[i]!) * t * t * (3 - 2 * t) * free[i]!;
      if (out === 0) taken[i] = Taken.built;
    });
  }
}
