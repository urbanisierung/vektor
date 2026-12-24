/**
 * A stadium in numbers, before anything is moulded: where stands, seats, roof, lamps and screens are. Pure, so that workers of other
 * parts call `groundOf` and `seatsOf`, too, and get the same.
 */
import type { Club, Ground as Kind } from "../clubs/list";
import {
  type Front,
  horseshoe,
  locate,
  oval,
  rounded,
  type Spot,
  spot,
  straight,
  stretch,
} from "./front";

export type V3 = readonly [number, number, number];
/** Of a seat: where it is seen from the gantry. `far` is opposite, `left` is -x. */
export const SIDES = ["far", "right", "near", "left"] as const;

/** Metres from row to row. */
export const RUN = 0.8;
export const SEAT = 0.5;
export const AISLE = 1.2;
/** The turf ends here, half sizes. */
export const TURF = { x: 60.5, z: 42 } as const;

export interface Tier {
  /** Depth behind the front at which the first row begins. */
  d: number;
  /** Height of each row's tread. */
  y: readonly number[];
  /** Middles of the aisles along the front; blocks lie between them. An open tier begins and ends with one. */
  aisles: readonly number[];
  /** Openings in the middle of every such block: which rows they take away. */
  mouths: { from: number; rows: number; every: number } | null;
}
export interface Stand {
  front: Front;
  tiers: readonly Tier[];
  /** Where the roof lies over it; null: open to the sky. Depths and heights of its underside, by place along the front. */
  roof: Roof | null;
}
export interface Roof {
  /** Its edge over the pitch and its outer edge. */
  inner: number;
  outer: number;
  /** Height of the underside. */
  height(s: number, d: number): number;
}
/** Floodlights close together: `count` lamps of some 1.5 kW each. */
export interface Bank {
  at: V3;
  aim: V3;
  count: number;
  /** Metres across and up. */
  size: readonly [number, number];
}
export interface Screen {
  /** Its middle, and where it looks. */
  at: V3;
  yaw: number;
  /** Metres, 16 to 9. */
  width: number;
}
export interface Ground {
  kind: Kind;
  stands: readonly Stand[];
  banks: readonly Bank[];
  screens: readonly Screen[];
  gantry: V3;
  tunnel: V3;
  benches: readonly [V3, V3];
  /** Front of the stands in the middle of the sides. */
  free: { x: number; z: number; roof: number };
  top: number;
  radius: number;
  /** Height of the roof's underside over a point, null under the open sky: rain and snow do not fall there. */
  roofAt(x: number, z: number): number | null;
}

const EYE = 1.2;
/** Rows from which everybody sees the touchline `reach` metres away over the heads in front, `over` metres higher. */
function rake(reach: number, y: number, rows: number, over: number, most = 0.58): number[] {
  const out = [y];
  let eye = y + EYE;
  for (let i = 1; i < rows; i++) {
    const d = reach + (i - 1) * RUN;
    const next = Math.min(((eye + over) * (d + RUN)) / d, eye + most);
    // Steps are cast in steps of 5 mm.
    out.push(out[i - 1]! + Math.max(0.2, Math.round((next - eye) * 200) / 200));
    eye = out[i]! + EYE;
  }
  return out;
}

/** Aisles every 13 m or so, measured in the middle of the tier. */
function aisles(front: Front, d: number, wide = 13): number[] {
  const total = stretch(front, 0, front.length, d);
  const n = Math.max(2, Math.round(total / wide / 2) * 2);
  const steps = 720;
  const out: number[] = [];
  let sum = 0;
  let next = 0;
  for (let i = 0; i < steps; i++) {
    const [a, b] = [(i / steps) * front.length, ((i + 1) / steps) * front.length];
    const part = stretch(front, a, b, d);
    while (next < n && sum + part >= (next / n) * total) {
      out.push(a + ((b - a) * ((next / n) * total - sum)) / part);
      next++;
    }
    sum += part;
  }
  return [...out, front.length];
}

interface Shape {
  lower: number;
  upper: number;
}
const deep = (rows: number): number => rows * RUN;
/** Metres the upper tier reaches out over the lower one, and between their floors: the boxes are there. */
const OVER = 3.2;
const BOXES = 3.5;

function tiers(front: Front, toLine: number, { lower, upper }: Shape, over: number, y = 1): Tier[] {
  const first = rake(toLine + 0.5, y, lower, over);
  const list: Tier[] = [
    {
      d: 0,
      y: first,
      aisles: aisles(front, deep(lower) * 0.6),
      mouths: lower > 16 ? { from: Math.round(lower * 0.55), rows: 5, every: 2 } : null,
    },
  ];
  if (upper > 0) {
    const d = deep(lower) - OVER;
    list.push({
      d,
      y: rake(toLine + d + 0.5, first.at(-1)! + BOXES, upper, over),
      aisles: aisles(front, d + deep(upper) * 0.5),
      mouths: { from: 5, rows: 5, every: 2 },
    });
  }
  return list;
}
const endOf = (tier: Tier): number => tier.d + deep(tier.y.length);
/** The last row's end and height. */
export const crown = (stand: Stand): { d: number; y: number } => {
  const last = stand.tiers.at(-1)!;
  return { d: endOf(last), y: last.y.at(-1)! };
};

/** Between two depths, straight. */
const slope =
  (inner: number, outer: number, low: number, high: number) =>
  (_: number, d: number): number =>
    low + ((high - low) * (d - inner)) / (outer - inner);

const P: Spot = { x: 0, z: 0, nx: 0, nz: 0 };
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function bowl(shape: Shape): Stand[] {
  const front = oval(71, 50, 3.6);
  const list = tiers(front, 10, shape, 0.09);
  const { d, y } = crown({ front, tiers: list, roof: null });
  const [inner, outer] = [d * 0.42, d + 3];
  return [
    { front, tiers: list, roof: { inner, outer, height: slope(inner, outer, y + 7.5, y + 9.5) } },
  ];
}
function canopy(shape: Shape): Stand[] {
  const front = rounded(61.5, 43, 11);
  const list = tiers(front, 9, shape, 0.09);
  const { d, y } = crown({ front, tiers: list, roof: null });
  const [inner, outer] = [2, d + 7];
  // Sails between masts: high at every second aisle of the last tier, sagging between them.
  const n = CANOPY_MASTS;
  const height = (s: number, at: number): number => {
    const t = (at - inner) / (outer - inner);
    const wave = Math.cos((s / front.length) * n * Math.PI * 2);
    return (
      y + 6 + 5.5 * t - 3 * t * t + 2.4 * wave * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.8
    );
  };
  return [{ front, tiers: list, roof: { inner, outer, height } }];
}
/** Masts around the canopy. */
export const CANOPY_MASTS = 36;

function tight(shape: Shape): Stand[] {
  // Main stands with two tiers, one steep bank behind each goal.
  const rows = shape.lower + shape.upper;
  return (
    [
      [0, -1, 40.5, 54, shape],
      [1, 0, 59, 35, { lower: Math.round(rows * 0.82), upper: 0 }],
      [0, 1, 40.5, 54, shape],
      [-1, 0, 59, 35, { lower: Math.round(rows * 0.82), upper: 0 }],
    ] as const
  ).map(([nx, nz, at, half, size]) => {
    const front = straight(nx, nz, at, half);
    const list = tiers(front, 6.5, size, 0.12, 0.7);
    const { d, y } = crown({ front, tiers: list, roof: null });
    const [inner, outer] = [3, d + 2.5];
    return {
      front,
      tiers: list,
      roof: { inner, outer, height: slope(inner, outer, y + 7.2, y + 4.2) },
    };
  });
}
function harbour(shape: Shape): Stand[] {
  const front = horseshoe(61, 42.8, 12, 56);
  const list = tiers(front, 8.8, shape, 0.09);
  const { d, y } = crown({ front, tiers: list, roof: null });
  const [inner, outer] = [3, d + 5];
  const half = front.length / 2;
  const terrace = straight(1, 0, 61, 33);
  return [
    {
      front,
      tiers: list,
      roof: {
        inner,
        outer,
        // A wave that rises behind the goal and falls towards the water.
        height(s, at) {
          const t = (at - inner) / (outer - inner);
          const open = Math.abs(s - half) / half;
          return y + 9.5 - 3.4 * smooth(0.35, 1, open) + 2.6 * Math.sin(t * Math.PI * 0.9) - 2 * t;
        },
      },
    },
    { front: terrace, tiers: tiers(terrace, 8.5, { lower: 9, upper: 0 }, 0.06), roof: null },
  ];
}
const BUILD: Readonly<Record<Kind, (shape: Shape) => Stand[]>> = { bowl, tight, canopy, harbour };

/** Seats of a block's row between two aisles, with a gap for a mouth where there is one. */
export interface Run {
  /** Along the front. */
  from: number;
  to: number;
  seats: number;
}
const half = (front: Front, s: number, d: number): number => {
  // Metres along the front that make up one metre at depth d.
  const metre = stretch(front, s - 0.05, s + 0.05, d);
  return metre > 1e-6 ? 0.1 / metre : 1;
};
/** Half the width of a mouth. */
export const MOUTH = 1.3;
export const isMouth = (tier: Tier, block: number, row: number): boolean =>
  tier.mouths !== null &&
  block % tier.mouths.every === 0 &&
  row >= tier.mouths.from &&
  row < tier.mouths.from + tier.mouths.rows;
export function runsOf(front: Front, tier: Tier, row: number, block: number): Run[] {
  const d = tier.d + (row + 0.5) * RUN;
  const [a, b] = [tier.aisles[block]!, tier.aisles[block + 1]!];
  const inside = (s: number, by: number): number =>
    s + by * half(front, Math.min(front.length - 0.1, Math.max(0.1, s)), d);
  const [from, to] = [inside(a, AISLE / 2), inside(b, -AISLE / 2)];
  const make = (p: number, q: number): Run[] => {
    const long = stretch(front, p, q, d);
    const seats = Math.floor(long / SEAT);
    if (seats < 2) return [];
    // What is left over goes to both ends.
    const rest = (((long - seats * SEAT) / 2) * (q - p)) / long;
    return [{ from: p + rest, to: q - rest, seats }];
  };
  if (!isMouth(tier, block, row)) return make(from, to);
  const middle = (a + b) / 2;
  return [...make(from, inside(middle, -MOUTH - 0.2)), ...make(inside(middle, MOUTH + 0.2), to)];
}
export const blocksOf = ({ aisles: list }: Tier): number => list.length - 1;

export interface Seats {
  count: number;
  /** Per seat x, y (the floor under the feet), z, and yaw as in `Body.yaw`: 0 looks along -z, positive turns left. */
  place: Float32Array<ArrayBuffer>;
  /** Index in `SIDES`; 1 for the upper tier, 0 below; row from the front of its tier; block, counted over the whole ground. */
  side: Uint8Array<ArrayBuffer>;
  tier: Uint8Array<ArrayBuffer>;
  row: Uint8Array<ArrayBuffer>;
  block: Uint16Array<ArrayBuffer>;
  /** Seat in its row, counted along the block. */
  seat: Uint8Array<ArrayBuffer>;
}
export function sideOf(nx: number, nz: number): number {
  return Math.abs(nz) >= Math.abs(nx) ? (nz < 0 ? 0 : 2) : nx > 0 ? 1 : 3;
}
export function countSeats(stands: readonly Stand[]): number {
  let count = 0;
  for (const { front, tiers: list } of stands)
    for (const tier of list)
      for (let block = 0; block < blocksOf(tier); block++)
        for (let row = 0; row < tier.y.length; row++)
          for (const run of runsOf(front, tier, row, block)) count += run.seats;
  return count;
}
/** Every seat, block by block, row by row. */
export function seatsOf({ stands }: Pick<Ground, "stands">): Seats {
  const count = countSeats(stands);
  const place = new Float32Array(count * 4);
  const [side, tier, rows, seat] = [0, 1, 2, 3].map(() => new Uint8Array(count)) as [
    Uint8Array<ArrayBuffer>,
    Uint8Array<ArrayBuffer>,
    Uint8Array<ArrayBuffer>,
    Uint8Array<ArrayBuffer>,
  ];
  const block = new Uint16Array(count);
  let [i, blocks] = [0, 0];
  for (const { front, tiers: list } of stands)
    list.forEach((t, level) => {
      for (let b = 0; b < blocksOf(t); b++, blocks++) {
        for (let row = 0; row < t.y.length; row++) {
          let k = 0;
          for (const { from, to, seats } of runsOf(front, t, row, b))
            for (let n = 0; n < seats; n++, i++, k++) {
              spot(front, from + ((n + 0.5) / seats) * (to - from), t.d + (row + SIT) * RUN, P);
              place.set([P.x, t.y[row]!, P.z, Math.atan2(P.nx, P.nz)], i * 4);
              side[i] = sideOf(P.nx, P.nz);
              tier[i] = level;
              rows[i] = row;
              seat[i] = k;
              block[i] = blocks;
            }
        }
      }
    });
  return { count, place, side, tier, row: rows, block, seat };
}
/** Middle of a seat's pan, in rows. */
export const SIT = 0.62;

function banksOf(kind: Kind, stands: readonly Stand[]): Bank[] {
  if (kind === "tight")
    return [-1, 1].flatMap((x) =>
      [-1, 1].map((z): Bank => {
        const at: V3 = [x * MAST.x, MAST.y, z * MAST.z];
        return { at, aim: [x * 14, 0, z * 6], count: 60, size: [8.4, 6.4] };
      }),
    );
  // Along the roof's inner edge, over the long sides and around the corners, not behind the goals.
  const out: Bank[] = [];
  for (const { front, roof } of stands) {
    if (!roof) continue;
    const n = Math.round(stretch(front, 0, front.length, roof.inner) / 7);
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n) * front.length;
      const d = roof.inner + 0.8;
      spot(front, s, d, P);
      if (Math.abs(P.nx) > 0.9) continue;
      const y = roof.height(s, d) - 0.7;
      out.push({
        at: [P.x, y, P.z],
        aim: [P.x * 0.55, 0, P.z * -0.12],
        count: 10,
        size: [4.4, 0.9],
      });
    }
  }
  return out;
}
/** The corner masts of a tight ground. */
export const MAST = { x: 74, y: 44, z: 55.5 } as const;

function screensOf(kind: Kind, stands: readonly Stand[]): Screen[] {
  if (kind === "tight")
    return [
      { at: [66, 15.5, -47], yaw: Math.atan2(66, -47), width: 11.5 },
      { at: [-66, 15.5, 47], yaw: Math.atan2(-66, 47), width: 11.5 },
    ];
  const { front, roof } = stands[0]!;
  const ends: number[] = kind === "harbour" ? [-1] : [-1, 1];
  const list = ends.map((x): Screen => {
    const { s } = locate(front, x * 200, 0);
    spot(front, s, roof!.inner + 1.5, P);
    const y = roof!.height(s, roof!.inner + 1.5) - 5.2;
    return { at: [P.x, y, P.z], yaw: Math.atan2(P.nx, P.nz), width: 14.5 };
  });
  // On two legs beside the terrace, before the water.
  if (kind === "harbour") list.push({ at: [76, 15, -30], yaw: Math.atan2(76, -30), width: 13 });
  return list;
}

const known = new Map<string, Ground>();
export function groundOf({ stadium: { ground: kind, seats: wanted } }: Club): Ground {
  const key = `${kind} ${wanted}`;
  let ground = known.get(key);
  if (!ground) known.set(key, (ground = build(kind, wanted)));
  return ground;
}

function build(kind: Kind, wanted: number): Ground {
  // As many rows as the seats need, a little more than half of them below.
  let stands: Stand[] = [];
  let [few, many] = [24, 80];
  while (many - few > 1) {
    const rows = (few + many) >> 1;
    const lower = Math.min(34, Math.round(rows * 0.56));
    stands = BUILD[kind]({ lower, upper: rows - lower });
    const count = countSeats(stands);
    if (Math.abs(count / wanted - 1) < 0.015) break;
    if (count < wanted) few = rows;
    else many = rows;
  }
  const near = stands.find(({ front }) => {
    const { d } = locate(front, 0, 200);
    return d > 0 && d < 200;
  })!;
  const { d: beyond } = locate(near.front, 0, 200);
  const z = 200 - beyond;
  // Over the heads of a row some 78 m from the middle, or as far back as the stand goes.
  const d = Math.min(78 - z, crown(near).d - 4);
  const tier = near.tiers.findLast((t) => t.d <= d)!;
  const under = tier.y[Math.min(tier.y.length - 1, Math.floor((d - tier.d) / RUN))]!;
  const gantry: V3 = [0, Math.max(under + 4.4, (z + d) * 0.3), z + d];
  let [top, radius, roof] = [0, 0, Infinity];
  for (const stand of stands) {
    const end = crown(stand);
    const wide = (stand.roof?.outer ?? end.d) + 4;
    for (const { s: at } of stand.front.knots) {
      spot(stand.front, at, wide, P);
      radius = Math.max(radius, Math.hypot(P.x, P.z));
      if (!stand.roof) continue;
      for (const t of [0, 0.5, 1]) {
        const y = stand.roof.height(
          at,
          stand.roof.inner + (stand.roof.outer - stand.roof.inner) * t,
        );
        top = Math.max(top, y);
        roof = Math.min(roof, y);
      }
    }
  }
  top += { bowl: 9, canopy: 12, harbour: 6, tight: 6 }[kind];
  if (kind === "tight") top = Math.max(top, MAST.y + 6);
  const x = 200 - locate(stands[kind === "tight" ? 1 : 0]!.front, -200, 0).d;
  const side = kind === "tight" ? 59 : x;
  const bench = -z + 2.4;
  return {
    kind,
    stands,
    banks: banksOf(kind, stands),
    screens: screensOf(kind, stands),
    gantry,
    tunnel: [0, 0, -z - 0.5],
    benches: [
      [-14, 0, bench],
      [14, 0, bench],
    ],
    free: { x: side - 1, z: z - 1, roof: roof - 6 },
    top,
    radius,
    roofAt(px, pz) {
      for (const { front, roof: over } of stands) {
        if (!over) continue;
        const at = locate(front, px, pz);
        if (at.d >= over.inner && at.d <= over.outer) return over.height(at.s, at.d);
      }
      return null;
    },
  };
}
