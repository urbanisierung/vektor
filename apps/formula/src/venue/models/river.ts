/**
 * What stands around an island in a big river: a pavilion left over from a world's fair that never was, a steel bridge, a city across the water,
 * grain silos, a lake freighter, sailing boats and the buoys of a rowing course. All of our own design, no building of a real city.
 */
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { cast, CAST, DARK, glass, type Kit, type Model, paint, type Stuff, WHITE } from "../kit";
import { dice } from "../plan";

const TURN = Math.PI * 2;
/** Whatever floats is placed on the bed; the surface lies this much higher where the water is deep (country.py). */
export const DEEP = 1.6;

const lamps = (emissive: Stuff["emissive"]): Stuff => ({
  baseColor: [0.5, 0.5, 0.48],
  roughness: 0.5,
  emissive: emissive!,
  atNight: true,
});
const BULBS = lamps([6, 4.4, 2.4]);
const COOL = lamps([1.2, 3.2, 6]);

/** Metres: the basket of straight tubes leans out over a narrow waist. */
export const PAVILION = { foot: 25, top: 33, high: 62, twist: 2.35, tubes: 28, deck: 48 } as const;
const PANELS = [
  paint([0.72, 0.07, 0.03], 0.35),
  paint([0.8, 0.42, 0.03], 0.35),
  paint([0.02, 0.28, 0.46], 0.35),
  paint([0.6, 0.62, 0.6], 0.35),
] as const;

/** On tube `i` of the ones that lean one way or the other, 0..1 of the way up. */
function tube(i: number, way: 1 | -1, t: number): V3 {
  const { foot, top, high, twist, tubes } = PAVILION;
  const a = (i / tubes) * TURN;
  const b = a + way * twist;
  return [
    Math.cos(a) * foot * (1 - t) + Math.cos(b) * top * t,
    high * t,
    Math.sin(a) * foot * (1 - t) + Math.sin(b) * top * t,
  ];
}
const girth = (t: number): number => {
  const [x, , z] = tube(0, 1, t);
  return Math.hypot(x, z);
};
const closed = (path: V3[]): V3[] => [...path, path[0]!];
const angle = (t: number): number => {
  const [x, , z] = tube(0, 1, t);
  return Math.atan2(z, x);
};
function pavilion(kit: Kit, level: 0 | 1): void {
  const { high, twist, tubes, deck } = PAVILION;
  const white = kit.of(WHITE);
  const near = level === 0 && !kit.lean;
  for (let i = 0; i < tubes; i++)
    for (const way of [1, -1] as const) white.bar(tube(i, way, -0.02), tube(i, way, 1), 0.62);
  const ring = (t: number, grow = 0): V3[] =>
    circle(0, 0, girth(t) + grow, near ? 56 : 28).map(([x, z]): V3 => [x, high * t, z]);
  for (const t of near ? [0.14, 0.28, 0.42, 0.56, 0.7, 0.84] : [0.28, 0.56, 0.84])
    white.bars(closed(ring(t)), 0.32);
  white.bars(closed(ring(1)), 1.5, 1.1);
  kit.of(BULBS).bars(closed(ring(1, 0.9)), 0.3);
  kit.of(COOL).bars(closed(ring(0.42, 0.4)), 0.28);
  // Coloured sails in some of the diamonds between the tubes: where a tube that leans left crosses one that leans right.
  const step = TURN / tubes;
  const roll = dice(67);
  const crossing: number[] = [];
  // Tube i leaning right meets tube i + k leaning left where both have turned half of k steps.
  for (let k = 0; k < (twist / step) * 2; k++) {
    let [a, b] = [0, 1];
    for (let n = 0; n < 24; n++) {
      const t = (a + b) / 2;
      const turned = (angle(t) + TURN) % TURN;
      if (turned < (k * step) / 2) a = t;
      else b = t;
    }
    crossing.push(a);
  }
  const at = (i: number, k: number): V3 => {
    const t = crossing[k]!;
    const a = i * step + (k * step) / 2;
    const r = girth(t) - 0.15;
    return [Math.cos(a) * r, high * t, Math.sin(a) * r];
  };
  for (let k = 1; k + 2 < crossing.length; k++) {
    const t = crossing[k + 1]!;
    if (t < 0.5 || t > 0.94) continue;
    for (let i = 0; i < tubes; i++) {
      if (roll() > 0.42) continue;
      const shape = kit.of(PANELS[Math.floor(roll() * PANELS.length)]!);
      const kite: V3[] = [at(i, k), at(i, k + 1), at(i - 1, k + 2), at(i - 1, k + 1)];
      const out: V3 = [kite[0]![0], 0, kite[0]![2]];
      shape.facing(kite, out);
      shape.facing(kite, [-out[0], 0, -out[2]]);
    }
  }
  // The core with its lifts, and the round glass room on it.
  const round = near ? 28 : 14;
  kit.of(CAST).lathe(
    [0, 0, 0],
    [
      [-3, 4.4],
      [deck - 7, 3.6],
      [deck, 15],
    ],
    round,
  );
  kit.of(glass).walls(circle(0, 0, 17, round), { from: deck, to: deck + 5, top: false });
  white.lathe(
    [0, 0, 0],
    [
      [deck - 0.6, 15],
      [deck - 0.4, 18],
      [deck, 18],
      [deck, 16.6],
    ],
    round,
  );
  white.lathe(
    [0, 0, 0],
    [
      [deck + 5, 18.4],
      [deck + 5.7, 18.4],
      [deck + 7.4, 0.4],
      [deck + 24, 0.12],
    ],
    round,
  );
  kit
    .of(BULBS)
    .bars(closed(circle(0, 0, 18.2, round).map(([x, z]): V3 => [x, deck - 0.8, z])), 0.24);
  // A ramp that winds up to it.
  const turns = 4;
  const n = near ? 128 : 56;
  const ramp = Array.from({ length: n + 1 }, (_, i): V3 => {
    const t = i / n;
    const a = t * turns * TURN;
    const r = 7.5 + 3 * Math.abs(2 * t - 0.9);
    return [Math.cos(a) * r, 0.6 + t * (deck - 1.4), Math.sin(a) * r];
  });
  white.bars(ramp, 2.4, 0.5);
  if (near)
    for (let i = 0; i < n; i += 4) {
      const [x, y, z] = ramp[i]!;
      const r = Math.hypot(x, z);
      white.bar([(x / r) * 3.8, y - 0.8, (z / r) * 3.8], [x, y - 0.2, z], 0.24);
    }
  // The round terrace, and pointed umbrellas of concrete on it.
  kit.of(CAST).lathe(
    [0, 0, 0],
    [
      [-5, 41],
      [0.5, 38],
      [0.5, 0],
    ],
    near ? 40 : 20,
  );
  for (let i = 0; i < 9; i++) {
    const [x, z] = circle(0, 0, 33.5, 9, 0.2)[i]!;
    const roof = kit.of(CAST);
    roof.lathe(
      [x, 0, z],
      [
        [0.4, 0.4],
        [4, 0.5],
        [6.6, 4.6],
        [6.9, 4.6],
        [6.6, 0.1],
      ],
      near ? 12 : 6,
    );
  }
}

const TRUSS = paint([0.06, 0.125, 0.13], 0.7);
/** Metres: from x = -SPAN to SPAN between the towers; the deck lies at `deck` over the bed. */
export const BRIDGE = { span: 165, side: 165, deck: 50, wide: 9, west: -1240, east: 1230 } as const;
/** Upper edge of the truss over the deck, by metres from the middle. */
const upper = (x: number): number => {
  const { span, side } = BRIDGE;
  const a = Math.abs(x);
  const t = a < span ? (span - a) / span : (a - span) / side;
  return a < span ? 11 + 41 * (1 - t) ** 2.1 : 10 + 42 * (1 - t) ** 1.6;
};
/** The road falls to the far bank. */
const roadway = (x: number): number =>
  BRIDGE.deck -
  39 * Math.max(0, (x - 560) / 670) ** 1.15 -
  24 * Math.max(0, (-x - 640) / 600) ** 1.2;
function bridge(kit: Kit, level: 0 | 1): void {
  const { span, side, wide, west, east } = BRIDGE;
  const steel = kit.of(TRUSS);
  const cross = level === 0 && !kit.lean;
  const panels = cross ? 33 : 22;
  const end = span + side;
  const xs = Array.from({ length: panels * 2 + 1 }, (_, i) => -end + (i * end) / panels);
  for (const z of [-wide, wide]) {
    const top = xs.map((x): V3 => [x, roadway(x) + upper(x), z]);
    const low = xs.map((x): V3 => {
      // Under the deck an arch to each tower.
      const reach = Math.abs(Math.abs(x) - span) / (Math.abs(x) < span ? span : side);
      return [x, roadway(x) - 2 - 15 * Math.max(0, 1 - reach) ** 2, z];
    });
    steel.bars(top, 1.3, 1.5);
    steel.bars(low, 1.2, 1.4);
    xs.forEach((_, i) => {
      steel.bar(low[i]!, top[i]!, i % 2 ? 0.6 : 0.9);
      if (i) steel.bar(i % 2 ? low[i - 1]! : top[i - 1]!, i % 2 ? top[i]! : low[i]!, 0.75);
    });
  }
  if (cross)
    for (const x of xs)
      if (upper(x) > 9)
        steel.bar([x, roadway(x) + upper(x), -wide], [x, roadway(x) + upper(x), wide], 0.6);
  // Towers with their crowns, on piers of stone.
  for (const x of [-span, span]) {
    for (const z of [-wide, wide]) {
      steel.bar([x, 18, z * 1.15], [x, roadway(x) + upper(x) + 7, z], 2.4, 2.4, true);
      steel.bar([x, roadway(x) + upper(x) + 7, z], [x, roadway(x) + upper(x) + 14, z], 0.8);
    }
    for (const y of [roadway(x) + 12, roadway(x) + 34, roadway(x) + upper(x) + 5])
      steel.bar([x, y, -wide], [x, y, wide], 1.4);
    kit.of(CAST).walls(rect(x, 0, 14, 34), {
      from: -8,
      to: 19,
      into: rect(x, 0, 10, 28),
    });
  }
  // The deck, and girders on piers beyond the truss.
  const road: number[] = [];
  for (let x = west; x <= east; x += 47.5) road.push(x);
  const slab = kit.of(CAST);
  for (let i = 1; i < road.length; i++) {
    const [a, b] = [road[i - 1]!, road[i]!];
    slab.bar([a, roadway(a) - 0.6, 0], [b, roadway(b) - 0.6, 0], 21, 1);
    for (const z of [-10.4, 10.4])
      steel.bar([a, roadway(a) + 0.7, z], [b, roadway(b) + 0.7, z], 0.25, 1.3);
    if (Math.abs(a) < end && Math.abs(b) < end) continue;
    for (const z of [-7, 7]) {
      steel.bar([a, roadway(a) - 5.4, z], [b, roadway(b) - 5.4, z], 0.8);
      const n = cross ? 3 : 0;
      for (let k = 0; k < n; k++) {
        const [p, q] = [a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n];
        steel.bar(
          [p, roadway(p) - (k % 2 ? 1 : 5.4), z],
          [q, roadway(q) - (k % 2 ? 5.4 : 1), z],
          0.45,
        );
      }
      slab.bar([a, -8, z * 0.85], [a, roadway(a) - 5.6, z * 0.85], 3, 3);
    }
    slab.bar([a, roadway(a) - 7, -8], [a, roadway(a) - 7, 8], 3, 3, true);
  }
  // Lamps along the road and up the towers.
  const light = kit.of(BULBS);
  for (let i = 1; i < xs.length; i++)
    for (const z of [-wide, wide]) {
      const [a, b] = [xs[i - 1]!, xs[i]!];
      kit.of(COOL).bar([a, roadway(a) + upper(a) + 1, z], [b, roadway(b) + upper(b) + 1, z], 0.35);
    }
  for (const x of road)
    for (const z of cross ? [-10, 10] : [10]) light.box([x, roadway(x) + 8, z], [1, 0.5, 1], false);
}

const FRONTS: readonly Stuff[] = [
  { ...glass, baseColor: [0.62, 0.72, 0.8] },
  { ...glass, baseColor: [0.36, 0.42, 0.48] },
  { ...glass, baseColor: [1.1, 1.0, 0.86] },
  { ...glass, baseColor: [0.8, 0.6, 0.46] },
];
/** Metres to each side of the middle of the city. */
export const CITY = { half: 1500, deep: 700, most: 214 } as const;
/** Towers across the water: highest in the middle, ever lower to both sides. */
function skyline(kit: Kit): void {
  const { half, deep, most } = CITY;
  const roll = dice(1967);
  const roof = kit.of(cast([0.3, 0.3, 0.31]));
  const taken: [number, number, number][] = [];
  const count = kit.lean ? 120 : 190;
  for (let i = 0; i < count; i++) {
    const tall = i < 62;
    // Two groups of towers with a gap between them, and lower blocks everywhere.
    const group = roll() < 0.68 ? 130 : -620;
    const spread = (roll() + roll() + roll() - 1.5) * (group > 0 ? 520 : 330);
    const x = tall ? group + spread : (roll() * 2 - 1) * half;
    const z = tall ? 90 + roll() * (deep - 200) : roll() * deep;
    const w = tall ? 26 + roll() * 24 : 34 + roll() * 46;
    const d = tall ? 26 + roll() * 20 : 24 + roll() * 30;
    if (taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < (r + w) * 0.62)) continue;
    taken.push([x, z, w]);
    const near = Math.max(0, 1 - Math.abs(spread) / (group > 0 ? 560 : 400));
    const high = tall
      ? 52 + (most - 62) * near ** 1.2 * (0.45 + 0.55 * roll()) * (group > 0 ? 1 : 0.72)
      : 14 + 30 * roll() ** 2;
    const front = kit.of(FRONTS[Math.floor(roll() * FRONTS.length)]!);
    const shape = roll();
    const top = high;
    if (!tall || shape < 0.4) front.walls(rect(x, z, w, d), { from: -16, to: top, top: false });
    else if (shape < 0.6) {
      // Set back twice.
      front.walls(rect(x, z, w, d), { from: -16, to: top * 0.62 });
      front.walls(rect(x, z, w * 0.76, d * 0.76), { from: top * 0.62, to: top * 0.86 });
      front.walls(rect(x, z, w * 0.5, d * 0.5), { from: top * 0.86, to: top, top: false });
    } else if (shape < 0.8) {
      const c = w * 0.24;
      const cut: P2[] = [
        [x - w / 2 + c, z - d / 2],
        [x + w / 2 - c, z - d / 2],
        [x + w / 2, z - d / 2 + c],
        [x + w / 2, z + d / 2 - c],
        [x + w / 2 - c, z + d / 2],
        [x - w / 2 + c, z + d / 2],
        [x - w / 2, z + d / 2 - c],
        [x - w / 2, z - d / 2 + c],
      ];
      front.walls(cut, { from: -16, to: top, top: false });
    } else {
      // A roof that leans, as they liked it around 1990.
      front.walls(rect(x, z, w, d), { from: -16, to: top * 0.88, top: false });
      roof.walls(rect(x, z, w, d), { from: top * 0.88, to: top, into: rect(x, z, w * 0.96, 2) });
      continue;
    }
    const s = tall && shape >= 0.4 && shape < 0.6 ? 0.5 : 1;
    roof.flat(rect(x, z, w * s, d * s), top);
    if (tall) roof.box([x + w * 0.05, top + 2.5, z], [w * s * 0.5, 5, d * s * 0.5], false);
    if (tall && roll() < 0.22) {
      kit.of(WHITE).bar([x, top, z], [x, top + 14 + 16 * roll(), z], 0.9);
      kit.of(lamps([7, 0.4, 0.2])).box([x, top + 6, z], [2, 2, 2]);
    }
  }
}

/** A grain elevator of the harbour: two rows of silos with a long house on top. */
function silos(kit: Kit): void {
  const grey = kit.of(cast([0.4, 0.385, 0.35]));
  const n = 13;
  const sides = kit.lean ? 8 : 12;
  for (let i = 0; i < n; i++)
    for (const z of [5, 14.4])
      grey.lathe(
        [(i - (n - 1) / 2) * 9.4, 0, z],
        [
          [-6, 4.7],
          [36, 4.7],
          [36, 0],
        ],
        sides,
      );
  grey.box([0, 40, 9.7], [n * 9.4 - 4, 8, 13]);
  grey.box([(n / 2) * 9.4 + 9, 27, 9.7], [18, 66, 19], false);
  grey.box([(n / 2) * 9.4 + 9, 63, 9.7], [10, 7, 10], false);
  const dark = kit.of(DARK);
  for (let i = 0; i < n * 2 - 2; i++)
    dark.box([-n * 4.7 + 6 + i * 4.7, 40, 3.2], [2.2, 2.8, 0.1], false);
  // The arm that reached out to the ships.
  const rust = kit.of(paint([0.3, 0.09, 0.045], 0.75));
  rust.bar([-20, 36, 2], [-20, 27, -22], 2.6, 2.6, true);
  for (const x of [-22, -18]) rust.bar([x, -6, -8], [x, 32, -8], 0.6);
}

/** A crane of the port on its four legs. */
function crane(kit: Kit): void {
  const red = kit.of(paint([0.5, 0.1, 0.035], 0.5));
  for (const x of [-7, 7])
    for (const z of [0, 14]) red.bar([x, -6, z], [x * 0.8, 30, z * 0.9 + 0.7], 1.1);
  for (const y of [12, 29]) {
    red.box([0, y, 0.7], [13, 1.2, 1.2]);
    red.box([0, y, 13.3], [13, 1.2, 1.2]);
    for (const x of [-6, 6]) red.box([x, y, 7], [1.2, 1.2, 13]);
  }
  red.box([0, 33, 9], [6, 5, 10]);
  for (const x of [-2, 2]) {
    red.bar([x, 32, 16], [x * 0.5, 41, -36], 0.8, 1.3);
    red.bar([x, 50, 7], [x * 0.5, 41, -34], 0.35);
    red.bar([x, 34, 12], [x, 50, 7], 0.6);
  }
  kit.of(DARK).bar([0, 40, -34], [0, 8, -34], 0.18);
}

/** A ship of the great lakes: long, straight-sided, its bridge far aft, hatches in a row. Along x, its bow to the right. */
export const SHIP = { long: 196, wide: 23 } as const;
const hull = (grow: number, a = SHIP.long / 2, b = SHIP.wide / 2): P2[] => [
  [-a, -b * 0.7 * grow],
  [-a + 8, -b * grow],
  [a - 20, -b * grow],
  [a - 7, -b * 0.62 * grow],
  [a + 1 * grow, 0],
  [a - 7, b * 0.62 * grow],
  [a - 20, b * grow],
  [-a + 8, b * grow],
  [-a, b * 0.7 * grow],
];
function freighter(kit: Kit, level: 0 | 1): void {
  const { long } = SHIP;
  const a = long / 2;
  const water = DEEP;
  const rust = kit.of(paint([0.27, 0.05, 0.03], 0.6));
  rust.walls(hull(0.99), { from: water - 4, to: water + 3.2, top: false });
  kit
    .of(paint([0.03, 0.045, 0.07], 0.5))
    .walls(hull(1), { from: water + 3.2, to: water + 9.4, top: false });
  kit.of(paint([0.32, 0.1, 0.05], 0.8)).flat(hull(1), water + 9);
  const hatch = kit.of(paint([0.42, 0.4, 0.34], 0.7));
  const n = level === 0 ? 22 : 11;
  for (let i = 0; i < n; i++)
    hatch.box(
      [-a + 40 + ((long - 70) * (i + 0.5)) / n, water + 9.8, 0],
      [((long - 70) / n) * 0.72, 1.6, 15],
      false,
    );
  const white = kit.of(WHITE);
  white.box([-a + 19, water + 13.5, 0], [17, 9, 20], false);
  white.box([-a + 20, water + 20.5, 0], [11, 5, 17], false);
  white.box([-a + 22, water + 24.6, 0], [7, 3.2, 23], false);
  kit.of(DARK).box([-a + 22.1, water + 24.9, 0], [7.2, 1.3, 22], false);
  kit.of(PANELS[0]).box([-a + 12.5, water + 23, 0], [6, 9, 6], false);
  white.bar([-a + 21, water + 26, 0], [-a + 21, water + 36, 0], 0.5);
  white.bar([a - 12, water + 9, 0], [a - 12, water + 20, 0], 0.6);
  if (level === 1) return;
  // The boom that unloads it, laid down along the hatches.
  const boom = kit.of(paint([0.6, 0.42, 0.06], 0.5));
  for (const z of [-1.4, 1.4]) boom.bar([-a + 32, water + 13, z], [a - 58, water + 13.4, z], 0.5);
  boom.bar([-a + 32, water + 15.4, 0], [a - 58, water + 14.6, 0], 0.5);
  for (let i = 0; i < 12; i++) {
    const x = -a + 32 + (i * (long - 90)) / 12;
    for (const z of [-1.4, 1.4])
      boom.bar([x, water + 13, z], [x + (long - 90) / 24, water + 15.2, 0], 0.25);
  }
  boom.box([-a + 34, water + 11, 0], [5, 4, 5], false);
}

const boat = (w: number): P2[] => [
  [-4.4, -w * 0.7],
  [1, -w],
  [5.6, 0],
  [1, w],
  [-4.4, w * 0.7],
];
/** Along x too: hull, cabin, mast and two sails a little to leeward. */
function sailboat(kit: Kit): void {
  const y = DEEP;
  const white = kit.of(WHITE);
  white.walls(boat(1.05), { from: y - 0.5, to: y + 1.05, into: boat(1.5) });
  kit.of(PANELS[2]).walls(boat(1.53), { from: y + 0.7, to: y + 0.86, top: false });
  white.box([-0.4, y + 1.35, 0], [3.4, 0.65, 1.6], false);
  white.bar([0.9, y + 1, 0], [0.9, y + 13, 0], 0.14);
  white.bar([0.8, y + 2.1, 0], [-4, y + 2, -0.9], 0.12);
  const cloth = kit.of(paint([0.8, 0.79, 0.74], 0.8));
  for (const sail of [
    [
      [0.85, y + 2.3, 0],
      [-3.8, y + 2.2, -0.9],
      [-1.6, y + 7.6, -0.75],
      [0.85, y + 12.8, 0],
    ],
    [
      [5.3, y + 1.4, 0],
      [1.3, y + 1.9, -0.8],
      [1, y + 11.6, 0],
    ],
  ] as V3[][]) {
    cloth.facing(sail, [0, 0, 1]);
    cloth.facing(sail, [0, 0, -1]);
  }
}

/** A hundred metres of a rowing course along x: buoys on the lines between the lanes, red every fourth. */
export const COURSE = { long: 100, lines: 7, apart: 12.5, every: 12.5 } as const;
function course(kit: Kit): void {
  const { long, lines, apart, every } = COURSE;
  const y = DEEP;
  for (let l = 0; l < lines; l++)
    for (let i = 0; i < long / every; i++) {
      const [x, z] = [(i + 0.5) * every - long / 2, (l - (lines - 1) / 2) * apart];
      const kind = l === 0 || l === lines - 1 ? PANELS[0] : i % 4 === 0 ? PANELS[1] : WHITE;
      const r = 0.34;
      kit.of(kind).lathe(
        [x, y, z],
        [
          [-0.1, r],
          [0.2, r * 0.9],
          [0.4, 0],
        ],
        5,
      );
    }
}

const levels = (to: readonly number[], build: (kit: Kit, level: 0 | 1) => void): Model => ({
  levels: to.map((end, level) => ({ to: end, build: (kit) => build(kit, level as 0 | 1) })),
});
/** Kilometres away: shadows of it would cost for nothing. */
const distant = (model: Model): Model => ({ ...model, castsShadow: false });
export const RIVER: Readonly<Record<string, Model>> = {
  pavilion: levels([420, 6000], pavilion),
  "steel-bridge": distant(levels([900, 9000], bridge)),
  "river-skyline": distant(levels([12000], skyline)),
  silos: distant(levels([7000], silos)),
  "port-crane": distant(levels([6000], crane)),
  freighter: levels([500, 6000], freighter),
  sailboat: levels([1800], sailboat),
  "rowing-course": distant(levels([700], course)),
};
