/** What was in the air in that second, and what has grown on it since. */
import { add, scale, unit, type V3 } from "@vektor/shell";
import { cloth, type Job, pole, rope } from "../kit/props-wood";
import { luck } from "../kit/ruin";
import type { Stock } from "../kit/stock";

const TURN = Math.PI * 2;
type Place = (x: number, y: number, z: number) => V3;

/** A spike with four sides; its own middle does not matter, so it has no foot. */
function spike(stock: Stock, foot: V3, tip: V3, r: number, sides = 4): void {
  const way = unit([tip[0] - foot[0], tip[1] - foot[1], tip[2] - foot[2]]);
  const side = unit(Math.abs(way[1]) > 0.9 ? [way[1], -way[0], 0] : [-way[2], 0, way[0]]);
  const top: V3 = [
    way[1] * side[2] - way[2] * side[1],
    way[2] * side[0] - way[0] * side[2],
    way[0] * side[1] - way[1] * side[0],
  ];
  const at = (i: number): V3 => {
    const a = (i / sides) * TURN;
    return add(foot, add(scale(side, Math.cos(a) * r), scale(top, Math.sin(a) * r)));
  };
  for (let i = 0; i < sides; i++)
    stock.face(
      [at(i), at(i + 1), tip],
      [
        [0, 0],
        [0.1, 0],
        [0.05, 0.3],
      ],
    );
}

/** Icicles under both eaves and the gables of a house, long where the roof sends its water. */
export function icicles(stock: Stock, [w, h, d]: V3, seed: number): void {
  const drop = h - 0.45 * 0.84 - 0.04;
  for (const side of [-1, 1])
    for (let x = -w / 2 - 0.25, i = 0; x < w / 2 + 0.25; i++) {
      const lump = 0.5 + 0.5 * Math.sin(x * 1.9 + seed * 20 + side);
      const long = 0.07 + 0.75 * lump ** 3 * luck(i, seed, side) + 0.1 * luck(i, seed);
      const z = side * (d / 2 + 0.43);
      const y = drop + 0.02 * luck(i, 5);
      spike(stock, [x, y, z], [x, y - long, z], 0.014 + long * 0.035);
      x += 0.06 + 0.16 * luck(i, seed, 2);
    }
}

/** A small star of rime needles. */
export function tuft(stock: Stock, at: V3, size: number, seed: number): void {
  stock.stand([0, 0, 0], 0);
  for (let i = 0; i < 4; i++) {
    const a = luck(seed, i, 11) * TURN;
    const lean = 0.25 + 0.7 * luck(seed, i, 12);
    const long = size * (0.6 + 0.6 * luck(seed, i, 13));
    const tip: V3 = [
      at[0] + Math.sin(a) * lean * long,
      at[1] + long,
      at[2] + Math.cos(a) * lean * long,
    ];
    spike(stock, at, tip, size * 0.09, 3);
  }
}

/** Washing between two posts, taken by the gust: straight out, one sheet already torn loose at a corner. */
export function linen(
  job: Job,
  [ax, , az]: V3,
  [bx, , bz]: V3,
  ground: (x: number, z: number) => V3,
  out: Place,
): void {
  const { luck: roll } = job;
  const high = 2.1;
  const [a, b] = [ground(ax, az), ground(bx, bz)];
  const wood = job.of("timber");
  wood.stock.stand([0, 0, 0], 0);
  for (const p of [a, b])
    pole(wood, add(p, [0, -0.3, 0]), add(p, [0, high + 0.1, 0]), 0.06, 0.045, 7, roll);
  const line = job.of("rope");
  line.stock.stand([0, 0, 0], 0);
  const [from, to] = [add(a, [0, high, 0]), add(b, [0, high, 0])];
  rope(line, from, to, 0.06, 10, roll);
  const sheet = job.of("linen");
  sheet.stock.stand([0, 0, 0], 0);
  // The gust comes down the slope, from the north: along local +z, and up a little.
  const o = out(0, 0, 0);
  const z1 = out(0, 0, 1);
  const wind: V3 = [z1[0] - o[0], 0, z1[2] - o[2]];
  const along = scale([to[0] - from[0], to[1] - from[1], to[2] - from[2]], 1);
  const long = Math.hypot(...along);
  const count = Math.max(2, Math.round(long / 1.7));
  // A line that runs with the wind blows its washing sideways and up instead.
  const runs = Math.abs((along[0] * wind[0] + along[2] * wind[2]) / long);
  const push: V3 =
    runs > 0.7 ? [wind[2] * 0.8 + wind[0] * 0.5, 0, -wind[0] * 0.8 + wind[2] * 0.5] : wind;
  for (let n = 0; n < count; n++) {
    const [u0, u1] = [(n + 0.08) / count, (n + 0.9) / count];
    const drop = 1.1 + 0.4 * roll();
    const phase = roll() * 6;
    const lift = 0.3 + 0.35 * roll();
    const loose = n === count - 1;
    cloth(sheet, 14, 12, 1.5, drop, (u, v) => {
      const t = u0 + (u1 - u0) * u;
      const p = add(from, scale(along, t));
      // From hanging to flying.
      const angle = 0.3 + lift * Math.sqrt(v) + 0.12 * Math.sin(u * 5 + phase);
      const flap = 0.09 * v * Math.sin(v * 9 - u * 3 + phase);
      const fly = v * drop;
      const free = loose ? Math.max(0, u - 0.45) * 1.1 : 0;
      return [
        p[0] + push[0] * (fly * Math.sin(angle) + free * 0.7),
        p[1] - fly * Math.cos(angle) + flap + free * 0.35,
        p[2] + push[2] * (fly * Math.sin(angle) + free * 0.7),
      ];
    });
  }
}

/** A flock that has just left the ridge, each bird in another part of its beat. */
export function birds(stock: Stock, from: V3, count: number): void {
  for (let i = 0; i < count; i++) {
    const t = luck(i, 21);
    const spread = 1.5 + 9 * t;
    const at = add(from, [
      (luck(i, 22) - 0.5) * spread + 5 * t,
      0.4 + 7 * t * t + 1.4 * luck(i, 23),
      (luck(i, 24) - 0.3) * spread + 7 * t,
    ]);
    const yaw = Math.PI + 0.6 + (luck(i, 25) - 0.5) * 1.6;
    const beat = Math.sin(luck(i, 26) * TURN);
    stock.stand(at, yaw);
    // Body, head and tail as one spindle.
    stock.lathe(
      [0, 0, 0],
      [
        [-0.03, 0.001],
        [0, 0.035],
        [0.03, 0.001],
      ],
      6,
      1,
    );
    spike(stock, [0, 0, 0.02], [0, 0.03, -0.17], 0.035, 5);
    spike(stock, [0, 0, -0.02], [0, -0.01, 0.2], 0.035, 5);
    for (const side of [-1, 1]) {
      const bend: V3 = [side * 0.17, 0.12 * beat + 0.03, -0.03];
      const tip: V3 = [side * 0.34, 0.3 * beat, 0.06];
      for (const flip of [0, 1]) {
        const inner: V3[] = [
          [side * 0.02, 0.01, -0.06],
          bend,
          [side * 0.16, 0.11 * beat + 0.02, 0.09],
          [side * 0.02, 0, 0.08],
        ];
        const outer: V3[] = [bend, tip, [side * 0.16, 0.11 * beat + 0.02, 0.09]];
        for (const f of [inner, outer]) {
          const points = flip ? f.toReversed() : f;
          stock.face(
            points,
            points.map((p) => [p[0], p[2]] as const),
          );
        }
      }
    }
  }
}

/** Leaves of one gust, along the street and up between the houses. */
export function leaves(
  stock: Stock,
  out: Place,
  land: (x: number, z: number) => number,
  level: number,
): void {
  stock.stand([0, 0, 0], 0);
  for (let i = 0; i < 420; i++) {
    const x = -52 + 74 * luck(i, 31);
    const z = (luck(i, 32) + luck(i, 33) - 1) * 13;
    const y = Math.max(0, land(x, z) - level) + 0.15 + 4.5 * luck(i, 34) ** 2;
    const p = out(x, y, z);
    const [a, b] = [luck(i, 35) * TURN, luck(i, 36) * TURN];
    const u: V3 = [Math.cos(a) * 0.045, Math.sin(b) * 0.03, Math.sin(a) * 0.045];
    const v: V3 = [-Math.sin(a) * 0.03, Math.cos(b) * 0.03, Math.cos(a) * 0.03];
    const corners: V3[] = [add(p, u), add(p, v), add(p, scale(u, -1)), add(p, scale(v, -1))];
    for (const f of [corners, corners.toReversed()])
      stock.face(
        f,
        f.map((q) => [q[0], q[2]] as const),
      );
  }
}

/** Dust and rime that hang in the air, thickest over the street. */
export function motes(stock: Stock, out: Place): void {
  stock.stand([0, 0, 0], 0);
  for (let i = 0; i < 2400; i++) {
    const p = out(
      -100 + 134 * luck(i, 41),
      0.3 + 7 * luck(i, 42) ** 1.5,
      17 * (luck(i, 43) + luck(i, 44) - 1),
    );
    const r = 0.004 + 0.011 * luck(i, 45) ** 3;
    const [l, k, t]: [V3, V3, V3] = [
      add(p, [r, 0, 0]),
      add(p, [-r * 0.5, 0, r]),
      add(p, [0, r * 1.6, 0]),
    ];
    const m = add(p, [-r * 0.5, 0, -r]);
    for (const f of [
      [l, m, t],
      [m, k, t],
      [k, l, t],
      [l, k, m],
    ])
      stock.face(f, [
        [0, 0],
        [0.01, 0],
        [0, 0.01],
      ]);
  }
}
