/** Where a camera can be and what it sees from there: the land with all that stands on it, as heights every two metres. */
import type { Road } from "@vektor/formula-wasm";
import type { Ground, Growth } from "../part";
import { builtIn } from "../land/walks";
import { TREES } from "../land/read";
import { bankingIn, lift, OVER, WIDE } from "../venue/banking";
import { type Crossing, planBridge, shadeOf } from "../road/bridge";
import { groupsIn, heightAt } from "../venue/ground";
import { TRIBUNE_DEPTH } from "../venue/places";
import { BAY, behindWall, outOf, sign, type Spot, spotAt, type Venue, wallAt } from "../venue/plan";

const CELL = 2;
/** Metres around the road that are looked at; beyond it only the land counts. */
const AROUND = 220;
/** A step of the heights, metres. */
const STEP = 0.25;
/** Radius of the crown and height of a full grown tree, in the order of `TREES`. */
const GROWN: Readonly<Record<(typeof TREES)[number], readonly [number, number, number]>> = {
  // The last: metres that it needs for itself, as in land/trees.ts.
  spruce: [3.6, 28, 2.5],
  larch: [3.6, 26, 2.5],
  beech: [6, 17, 2.5],
  small: [3.2, 8, 2.5],
  bush: [1.6, 3, 2.5],
  spruces: [11, 30, 9],
  mixed: [11, 30, 9],
  beeches: [11, 27, 9],
  palm: [3, 12, 2.5],
  oil: [4.5, 9, 2.5],
  grove: [18, 9, 9],
};
const STAND = { main: 21.5, roofed: 15, open: 10.5 } as const;
/** Things that stand alone: width, depth, height; their front is at the origin. */
const THINGS: Readonly<Record<string, readonly [number, number, number]>> = {
  screen: [12, 3, 13],
  recovery: [9, 5, 4],
  ambulance: [8, 5, 3.5],
  "camera-tower": [3, 3, 8],
  lookout: [16, 16, 39],
  stage: [36, 18, 14],
  "water-tower": [18, 16, 44],
  windpump: [4, 3, 13],
  "riviera-palace": [66, 44, 24],
  "riviera-fountain": [10, 10, 5],
  "basket-tower": [26, 13, 43],
  shade: [10, 7, 8],
  "travellers-palm": [9, 2, 9],
};
/** Of the barriers over the road's edge. */
const RAIL = 1.35;

/** The banked bridge of an old oval: from its lowest beam to the rail on its high side. */
const BRIDGE = 9;

/** Something over the road: a spot whose x runs across it, half its width, half its depth, its lower and its upper edge. */
interface Slab extends Spot {
  half: number;
  deep: number;
  low: number;
  high: number;
}

export interface Air {
  /** Top of what stands there, or the land. */
  top(x: number, z: number): number;
  /** Whether nothing solid is between two places; the first `near` metres do not count. */
  clear(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    near?: number,
  ): boolean;
}

export function createAir(
  road: Road,
  ground: Ground,
  venue: Venue,
  growth: Growth | null,
  crosses?: Crossing,
): Air {
  const bridge = crosses && planBridge(road, crosses);
  const bridged = bridge ? shadeOf(bridge) : null;
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { pos } of road.nodes) {
    x0 = Math.min(x0, pos[0] - AROUND);
    x1 = Math.max(x1, pos[0] + AROUND);
    z0 = Math.min(z0, pos[2] - AROUND);
    z1 = Math.max(z1, pos[2] + AROUND);
  }
  const [wide, deep] = [Math.ceil((x1 - x0) / CELL), Math.ceil((z1 - z0) / CELL)];
  const tops = new Uint8Array(wide * deep);
  const land = (x: number, z: number): number => heightAt(ground, x, z);
  /** At least so high there; `high` is over the land, or with `level` over that. */
  const raise = (x: number, z: number, high: number, level?: number): void => {
    const [i, k] = [Math.floor((x - x0) / CELL), Math.floor((z - z0) / CELL)];
    if (i < 0 || k < 0 || i >= wide || k >= deep) return;
    const over = level === undefined ? high : level + high - land(x, z);
    const o = k * wide + i;
    tops[o] = Math.max(tops[o]!, Math.min(255, Math.ceil(over / STEP)));
  };
  const box = (
    spot: Spot,
    [left, right, front, back]: readonly [number, number, number, number],
    high: number,
  ): void => {
    for (let r = left; r <= right + 0.01; r += CELL / 2)
      for (let b = front; b <= back + 0.01; b += CELL / 2) {
        const [x, z] = outOf(spot, r, b);
        raise(x, z, high, spot.y);
      }
  };

  if (growth) {
    const { trees, free } = growth;
    for (let i = 0; i < trees.count; i++) {
      const [x, z] = [trees.x[i]!, trees.z[i]!];
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      const [crown, high, needs] = GROWN[TREES[trees.kind[i]!]!];
      if (!free(x, z, needs)) continue;
      const size = trees.size[i]!;
      const r = crown * size;
      for (let dx = -r; dx <= r; dx += CELL)
        for (let dz = -r; dz <= r; dz += CELL)
          if (dx * dx + dz * dz <= r * r) raise(x + dx, z + dz, high * size);
    }
  }
  for (let s = 0; s < road.length; s += 1) {
    // Rails on a bridge hide nothing below it.
    if (bridge && s > bridge.tight.from && s < bridge.tight.to) continue;
    for (const side of ["left", "right"] as const) {
      const { x, y, z } = spotAt(road, s, sign(side) * wallAt(road, s, side));
      raise(x, z, RAIL, y);
    }
  }
  for (const group of groupsIn(ground)) {
    const { kind } = group.tribune;
    const half = (group.bays * BAY) / 2;
    box(group, [-half, half, 0, TRIBUNE_DEPTH[kind]], STAND[kind]);
  }
  for (const { from, to, side, near, deep: far } of venue.banks)
    for (let s = from; s < to; s += 1.5) {
      const wall = wallAt(road, s, side);
      for (let d = near; d < near + far; d += 1.5) {
        const { x, z } = spotAt(road, s, sign(side) * (wall + d));
        raise(x, z, 1.9);
      }
    }
  for (const { model, s, side, behind, turn } of venue.things) {
    const size = THINGS[model];
    if (!size) continue;
    const spot = behindWall(road, s, side, behind, turn);
    spot.y = land(spot.x, spot.z);
    box(spot, [-size[0] / 2, size[0] / 2, -0.5, size[1]], size[2]);
  }
  for (const [x, z, y] of builtIn(ground).solid) raise(x, z, 0.5, y);
  // The marshals' hut, and the light panel on its pole.
  for (const [s, side] of venue.posts) box(behindWall(road, s, side, 1), [-4, 5, -1, 3], 5);
  const { pits } = venue;
  const out = sign(pits.side);
  for (let i = -1; i <= 11; i++) {
    const s = pits.first + i * pits.bay;
    const doors = spotAt(road, s, out * pits.doors);
    box(doors, [-pits.bay / 2, pits.bay / 2, -1.6, 19], i > 9 ? 29 : 15);
    // Lorries and houses of the paddock.
    box(doors, [-pits.bay / 2, pits.bay / 2, 22, pits.back - pits.doors], 9);
    box(spotAt(road, s, out * (pits.lane - 3.95)), [-3, 3, -1.2, 1.2], 3.6);
  }

  const slabs: Slab[] = venue.bridges.map(({ s }) => {
    const spot = spotAt(road, s, 0.01);
    const over = { ...spot, yaw: spot.yaw + Math.PI / 2 };
    for (const x of [-27, 27]) box(over, [x - 1, x + 1, -1.5, 1.5], 10);
    return { ...over, half: 28, deep: 2.2, low: 6.2, high: 9.9 };
  });
  const banking = bankingIn(ground);
  if (banking) {
    const { rows, crossing } = banking;
    for (const r of rows) {
      if (r.t > crossing.from && r.t < crossing.to) continue;
      const bank = r.bank > 0.12 ? 1.4 : 0;
      for (let w = 0; w <= WIDE + 1; w += 1)
        for (const along of [-1.5, 0.5])
          raise(
            r.x + r.out[0] * w - r.out[1] * along,
            r.z + r.out[1] * w + r.out[0] * along,
            lift(Math.min(w, WIDE), r.bank) + (w > 8 ? bank : 0),
            r.y,
          );
    }
    const over = rows.reduce((a, b) =>
      Math.abs(a.t - crossing.at) < Math.abs(b.t - crossing.at) ? a : b,
    );
    slabs.push({
      x: over.x + over.out[0] * (WIDE / 2),
      y: road.at([crossing.s, 0])[1]!,
      z: over.z + over.out[1] * (WIDE / 2),
      yaw: Math.atan2(-over.out[1], over.out[0]) + Math.PI / 2,
      half: (crossing.to - crossing.from) / 2 + 2,
      deep: WIDE / 2 + 0.6,
      low: OVER - 0.3,
      high: OVER + BRIDGE,
    });
  }
  const gantry = spotAt(road, 14, 0.01);
  slabs.push({
    ...gantry,
    yaw: gantry.yaw + Math.PI / 2,
    half: 18,
    deep: 0.9,
    low: 5.7,
    high: 9.8,
  });
  const [middle, far] = [slabs.map((s) => [Math.cos(s.yaw), Math.sin(s.yaw)] as const), 60];

  const top = (x: number, z: number): number => {
    const [i, k] = [Math.floor((x - x0) / CELL), Math.floor((z - z0) / CELL)];
    const over = i < 0 || k < 0 || i >= wide || k >= deep ? 0 : tops[k * wide + i]! * STEP;
    return land(x, z) + over;
  };
  return {
    top,
    clear(ax, ay, az, bx, by, bz, near = 0) {
      const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
      const long = Math.hypot(dx, dz) || 1;
      for (let i = 0; i < slabs.length; i++) {
        const slab = slabs[i]!;
        const [c, s] = middle[i]!;
        if (Math.abs(ax - slab.x) > long + far && Math.abs(az - slab.z) > long + far) continue;
        const [px, pz] = [ax - slab.x, az - slab.z];
        // Its own axes: r along it, b through it.
        const [ra, ba] = [c * px - s * pz, s * px + c * pz];
        const [rd, bd] = [c * dx - s * dz, s * dx + c * dz];
        for (const face of [-slab.deep, 0, slab.deep]) {
          const t = (face - ba) / (Math.abs(bd) < 1e-6 ? 1e-6 : bd);
          if (t <= 0 || t >= 1) continue;
          const y = ay + dy * t - slab.y;
          if (Math.abs(ra + rd * t) < slab.half && y > slab.low && y < slab.high) return false;
        }
      }
      if (bridged?.([ax, ay, az], [bx, by, bz])) return false;
      const step = CELL * 0.75;
      for (let at = Math.max(step, near); at < long; at += step) {
        const t = at / long;
        if (ay + dy * t < top(ax + dx * t, az + dz * t) - 0.05) return false;
      }
      return true;
    },
  };
}
