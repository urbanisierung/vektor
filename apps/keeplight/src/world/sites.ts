/** Where the islands lie, how they are shaped and what stands where. Nothing here knows of the engine. */
import { ISLANDS, PER_ISLAND } from "../cards/set";
import { dice, hills, smooth } from "./noise";

/** Samples a side of the whole sea, and metres between them. */
export const SIDE = 1025;
export const SPACING = 2;
/** Samples a side of the square that an island takes. */
export const PATCH = 165;
const HALF = ((PATCH - 1) / 2) * SPACING;
/** Bed of the sea, metres. */
export const BED = -15;
export const LAMP_SPACE = 11;

export const Ground = { turf: 0, wood: 1, rock: 2, sand: 3, path: 4, gravel: 5, heath: 6 } as const;

export interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}
export interface Plant extends Spot {
  kind: number;
  scale: number;
}
export interface Land {
  x: number;
  z: number;
  height(x: number, z: number): number;
  /** PATCH squared, rows along x, from x - HALF and z - HALF on. */
  heights: Float32Array;
  cover: Uint8Array;
  /** How thick the grass stands, 0..255. */
  grass: Uint8Array;
  lamps: Spot[];
  houses: Spot[];
  trees: Plant[];
  rocks: Plant[];
  sheep: Spot[];
  /** On top of a rock in the sea. */
  find: Spot;
}

const even = (v: number): number => Math.round(v / SPACING) * SPACING || 0;

/** Six near the lighthouse, ten around them. */
export const SITES: readonly { x: number; z: number }[] = Array.from(
  { length: ISLANDS },
  (_, i) => {
    const near = i < 6;
    const angle = near ? (i / 6) * Math.PI * 2 + 0.35 : ((i - 6) / 10) * Math.PI * 2 + 0.1;
    const away = near ? 265 + 22 * Math.sin(i * 2.3) : 590 + 45 * Math.sin(i * 1.7);
    return { x: even(Math.sin(angle) * away), z: even(-Math.cos(angle) * away) };
  },
);

/** The lighthouse stands at the origin; ships come to the jetty in the south. */
export const HOME = { x: 0, z: 0, reach: 95, jetty: { x: 14, z: 74 } } as const;

const TAU = Math.PI * 2;
/** 1 in the middle of a sector, 0 outside of it. */
const sector = (angle: number, middle: number, half: number): number => {
  const d = Math.abs(((angle - middle + TAU * 1.5) % TAU) - Math.PI);
  return 1 - smooth(half * 0.55, half, d);
};

interface Shape {
  seed: number;
  reach: number;
  /** Direction of the cliff, and how high it is. */
  cliff: number;
  high: number;
  tops: readonly { x: number; z: number; wide: number; high: number }[];
  stack?: { x: number; z: number; high: number };
}

function shaped(s: Shape): (x: number, z: number) => number {
  return (x, z) => {
    const angle = Math.atan2(z, x);
    const away = Math.hypot(x, z);
    const [cx, cz] = [Math.cos(angle), Math.sin(angle)];
    const coast =
      s.reach *
      (1 + 0.17 * hills(cx * 1.6 + 7, cz * 1.6, s.seed) + 0.07 * hills(cx * 5, cz * 5, s.seed + 1));
    const t = away / coast;
    const steep = sector(angle, s.cliff, 0.95);
    // Beach and shallow water; under a cliff the sea is deep at once.
    let y = 2.6 * (1 - smooth(0.78, 1, t)) + BED * smooth(0.98, 1.62 - 0.35 * steep, t);
    y += steep * s.high * (1 - smooth(0.86, 0.95, t)) * smooth(0.05, 0.75, t);
    const inland = 1 - smooth(0.5, 0.95, t);
    for (const top of s.tops) {
      const d = Math.hypot(x - top.x, z - top.z) / top.wide;
      y += inland * top.high * Math.exp(-d * d * 1.6);
    }
    y += inland * (1.7 * hills(x / 26, z / 26, s.seed + 2) + 0.5 * hills(x / 9, z / 9, s.seed + 3));
    y += (1 - inland) * 0.7 * hills(x / 14, z / 14, s.seed + 4) * smooth(0, 1.2, t);
    if (s.stack) {
      const d = Math.hypot(x - s.stack.x, z - s.stack.z);
      const rough = 1 + 0.16 * hills(x / 5, z / 5, s.seed + 5);
      const rock = (s.stack.high - BED) * (1 - smooth(5.5, 13, d * rough)) + BED;
      y = Math.max(y, rock);
    }
    return y;
  };
}

function patch(x0: number, z0: number, local: (x: number, z: number) => number): Float32Array {
  const heights = new Float32Array(PATCH * PATCH);
  for (let j = 0; j < PATCH; j++)
    for (let i = 0; i < PATCH; i++)
      heights[j * PATCH + i] = local(i * SPACING - HALF + x0, j * SPACING - HALF + z0);
  return heights;
}

/** Of the two triangles of a cell, as the engine draws them. */
export function between(heights: Float32Array, side: number, u: number, v: number): number {
  const i = Math.min(side - 2, Math.max(0, Math.floor(u)));
  const j = Math.min(side - 2, Math.max(0, Math.floor(v)));
  const [a, b] = [Math.min(1, Math.max(0, u - i)), Math.min(1, Math.max(0, v - j))];
  const k = j * side + i;
  const [p, q, r, s] = [heights[k]!, heights[k + 1]!, heights[k + side]!, heights[k + side + 1]!];
  return a > b ? p + (q - p) * a + (s - q) * b : p + (s - r) * a + (r - p) * b;
}

const slope = (h: (x: number, z: number) => number, x: number, z: number, step = 2.5): number =>
  Math.hypot(h(x + step, z) - h(x - step, z), h(x, z + step) - h(x, z - step)) / (2 * step);

/** The shortest net that joins all spots, as pairs. */
function joined(spots: readonly Spot[]): [Spot, Spot][] {
  const rest = new Set(spots.slice(1));
  const best = new Map(spots.slice(1).map((s) => [s, spots[0]!]));
  const far = (a: Spot, b: Spot): number => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
  const net: [Spot, Spot][] = [];
  while (rest.size) {
    let next: Spot | undefined;
    for (const s of rest) if (!next || far(s, best.get(s)!) < far(next, best.get(next)!)) next = s;
    rest.delete(next!);
    net.push([best.get(next!)!, next!]);
    for (const s of rest) if (far(s, next!) < far(s, best.get(s)!)) best.set(s, next!);
  }
  return net;
}

interface Dressing {
  x: number;
  z: number;
  heights: Float32Array;
  height(x: number, z: number): number;
  paths: readonly [Spot, Spot][];
  /** Nothing grows within so many metres. */
  bare: readonly { x: number; z: number; r: number }[];
  seed: number;
}

/** What the ground is made of, and where grass grows. */
function dress({ x, z, heights, height, paths, bare, seed }: Dressing) {
  const cover = new Uint8Array(PATCH * PATCH);
  const grass = new Uint8Array(PATCH * PATCH);
  for (let j = 0; j < PATCH; j++) {
    for (let i = 0; i < PATCH; i++) {
      const k = j * PATCH + i;
      const y = heights[k]!;
      const [wx, wz] = [x + i * SPACING - HALF, z + j * SPACING - HALF];
      const patchy = hills(wx / 17, wz / 17, seed + 9);
      const steep = y > -3 ? slope(height, wx, wz) : 0;
      let kind: number =
        steep > 0.95 || (y < -4 && patchy > 0.3)
          ? Ground.rock
          : y < 1.7 + 0.5 * patchy
            ? patchy > 0.35
              ? Ground.gravel
              : Ground.sand
            : patchy > 0.42
              ? Ground.heath
              : Ground.turf;
      if (kind === Ground.turf || kind === Ground.heath)
        grass[k] = Math.round(255 * smooth(1.5, 2.8, y) * (1 - smooth(0.6, 0.95, steep)));
      if (y > 1.6 && steep < 0.95)
        for (const [a, b] of paths) {
          const [dx, dz] = [b.x - a.x, b.z - a.z];
          const t = Math.min(
            1,
            Math.max(0, ((wx - a.x) * dx + (wz - a.z) * dz) / (dx * dx + dz * dz || 1)),
          );
          const bend = 1.6 * hills(wx / 7, wz / 7, seed + 12);
          const d = Math.hypot(
            wx - a.x - dx * t + bend * Math.sin(t * Math.PI),
            wz - a.z - dz * t + bend * Math.sin(t * Math.PI),
          );
          if (d < 1.25) {
            kind = Ground.path;
            grass[k] = 0;
            break;
          }
        }
      for (const b of bare) if (Math.hypot(wx - b.x, wz - b.z) < b.r) grass[k] = 0;
      cover[k] = kind;
    }
  }
  return { cover, grass };
}

/** Everything about the island at a site. */
export function island(site: number): Land {
  const { x, z } = SITES[site]!;
  const roll = dice(site + 11);
  const reach = 88 + 6 * Math.sin(site * 3.1);
  const cliff = roll(0, TAU);
  const back = cliff + Math.PI + roll(-0.7, 0.7);
  const apart = reach * 1.3;
  const stackAt = cliff + roll(0.95, 1.25) * (roll() < 0.5 ? 1 : -1);
  const stack = { x: Math.cos(stackAt) * apart, z: Math.sin(stackAt) * apart, high: roll(42, 50) };
  const local = shaped({
    seed: site * 40 + 3,
    reach,
    cliff,
    high: roll(13, 19),
    tops: [
      { x: Math.cos(cliff) * 34, z: Math.sin(cliff) * 34, wide: 42, high: roll(8, 13) },
      { x: Math.cos(back) * 38, z: Math.sin(back) * 38, wide: 30, high: roll(6, 11) },
    ],
    stack,
  });
  const heights = patch(0, 0, local);
  const height = (wx: number, wz: number): number =>
    between(heights, PATCH, (wx - x + HALF) / SPACING, (wz - z + HALF) / SPACING);

  /** The candidate that is farthest from all others wins, so they spread evenly. */
  const place = (
    count: number,
    apartBy: number,
    others: readonly { x: number; z: number }[],
    clear: number,
    fits: (x: number, y: number, z: number, steep: number) => boolean,
    even_ = 24,
  ): Spot[] => {
    const made: Spot[] = [];
    for (let tries = 0; made.length < count && tries < 60; tries++) {
      let best: Spot | undefined;
      let most = apartBy;
      for (let k = 0; k < even_; k++) {
        const a = roll(0, TAU);
        const d = Math.sqrt(roll()) * reach * 1.1;
        const [wx, wz] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
        const y = height(wx, wz);
        if (y < 1.6 || !fits(wx, y, wz, slope(height, wx, wz))) continue;
        if (others.some((o) => Math.hypot(o.x - wx, o.z - wz) < clear)) continue;
        const gap = Math.min(...made.map((m) => Math.hypot(m.x - wx, m.z - wz)), 1e3);
        if (gap >= most) [best, most] = [{ x: wx, y, z: wz, yaw: roll(0, TAU) }, gap];
      }
      if (best) made.push(best);
    }
    return made;
  };

  const houses = place(4, 24, [], 0, (_x, y, _z, s) => y > 2.6 && s < 0.32);
  for (const h of houses) h.yaw = Math.atan2(x - h.x, z - h.z) + roll(-0.5, 0.5);
  // Closer together only if there is no other way.
  let lamps: Spot[] = [];
  for (let gap = 16; lamps.length < PER_ISLAND && gap >= LAMP_SPACE; gap -= 0.5)
    lamps = place(PER_ISLAND, gap, houses, 9, (_x, y, _z, s) => y > 1.9 && s < 0.75, 70);
  // From the beach inwards: an island grows lamp by lamp, neighbours follow each other.
  const chain: Spot[] = [];
  const left = new Set(lamps);
  let here: { x: number; z: number } = {
    x: x + Math.cos(back) * reach,
    z: z + Math.sin(back) * reach,
  };
  while (left.size) {
    let next: Spot | undefined;
    for (const l of left)
      if (
        !next ||
        Math.hypot(l.x - here.x, l.z - here.z) < Math.hypot(next.x - here.x, next.z - here.z)
      )
        next = l;
    left.delete(next!);
    chain.push((here = next!) as Spot);
  }
  const things = [...chain, ...houses.map((h) => ({ ...h }))];
  const wood = (wx: number, wz: number): number => hills(wx / 38, wz / 38, site + 70);
  const trees = place(
    46,
    3.6,
    things,
    5.2,
    (wx, y, wz, s) => y > 2.4 && s < 0.7 && wood(wx, wz) > -0.25,
    8,
  ).map((s): Plant => ({ ...s, kind: roll() < 0.72 ? 1 : 0, scale: roll(0.5, 0.95) }));
  const rocks = place(26, 5, things, 5, (_x, _y, _z, s) => s > 0.12, 3).map((s): Plant => {
    const scale = roll(0.35, 1.1);
    return { ...s, y: s.y - 0.25 * scale, kind: 4, scale };
  });
  const sheep = place(9, 4, things, 4, (_x, y, _z, s) => y > 2.6 && s < 0.4, 2);
  const paths = joined([...chain, ...houses]);
  const { cover, grass } = dress({
    x,
    z,
    heights,
    height,
    paths,
    bare: [...houses.map((h) => ({ ...h, r: 5.5 })), ...chain.map((l) => ({ ...l, r: 1.8 }))],
    seed: site * 40,
  });
  const [fx, fz] = [x + stack.x, z + stack.z];
  return {
    x,
    z,
    height,
    heights,
    cover,
    grass,
    lamps: chain,
    houses,
    trees,
    rocks,
    sheep,
    find: { x: fx, y: height(fx, fz), z: fz, yaw: roll(0, TAU) },
  };
}

/** The keeper's island. */
export function homeland(): Land {
  const local = shaped({
    seed: 901,
    reach: 62,
    cliff: -Math.PI / 2,
    high: 9,
    tops: [
      { x: 0, z: 0, wide: 26, high: 15 },
      { x: -26, z: 14, wide: 18, high: 3 },
    ],
  });
  // Level where the tower stands.
  const top = local(0, 0);
  const heights = patch(0, 0, (x, z) => {
    const flat = 1 - smooth(9, 17, Math.hypot(x, z));
    const y = local(x, z);
    return y + (top - y) * flat;
  });
  const height = (x: number, z: number): number =>
    between(heights, PATCH, (x + HALF) / SPACING, (z + HALF) / SPACING);
  const on = (x: number, z: number, yaw: number): Spot => ({ x, y: height(x, z), z, yaw });
  const roll = dice(5);
  const way = [on(4, 5, 0), on(15, 18, 0), on(6, 30, 0), on(15, 44, 0), on(14, 58, 0)];
  const house = on(-24, 15, 1.1);
  const trees: Plant[] = [];
  for (let k = 0; trees.length < 14 && k < 400; k++) {
    const [a, d] = [roll(0, TAU), roll(20, 52)];
    const s = on(Math.cos(a) * d, Math.sin(a) * d, roll(0, TAU));
    if (s.y < 2.6 || slope(height, s.x, s.z) > 0.7) continue;
    if ([house, ...way].some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 10)) continue;
    if (trees.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 4)) continue;
    trees.push({ ...s, kind: roll() < 0.7 ? 1 : 0, scale: roll(0.5, 0.8) });
  }
  const rocks = Array.from({ length: 40 }, (_, k): Plant => {
    const s = on(Math.cos(k * 2.4) * roll(48, 68), Math.sin(k * 2.4) * roll(48, 68), roll(0, TAU));
    const scale = roll(0.4, 1.4);
    return { ...s, y: s.y - 0.3 * scale, kind: 4, scale };
  }).filter((r) => r.y > -4 && Math.hypot(r.x - HOME.jetty.x, r.z - 60) > 16);
  const paths = way.slice(1).map((b, i): [Spot, Spot] => [way[i]!, b]);
  paths.push([way[0]!, on(-20, 13, 0)]);
  const { cover, grass } = dress({
    x: 0,
    z: 0,
    heights,
    height,
    paths,
    bare: [
      { x: 0, z: 0, r: 7 },
      { x: house.x, z: house.z, r: 6 },
    ],
    seed: 900,
  });
  return {
    x: 0,
    z: 0,
    height,
    heights,
    cover,
    grass,
    lamps: [],
    houses: [house],
    trees,
    rocks,
    sheep: [],
    find: on(0, 0, 0),
  };
}
