/**
 * Hudson Yards, 2019. 30 Hudson Yards: a leaning glass tower of 395 m with a slanted top, and the Edge, a three-cornered deck that juts
 * out at 335 m. In front of it the Vessel: 46 m of copper-coloured stairs, ten landings to a ring, 15 m wide at the foot and 46 m above.
 */
import type { Kit, Model } from "./kit/model";
import { area, type Outline, type P2, rect, type Shape, type V3 } from "./kit/shape";

const AT: V3 = [-2590, 4, -2668];
const local = (o: Outline): P2[] => o.map(([x, z]) => [x - AT[0], z - AT[2]]);

/** The corner of the floor plate drawn in towards the middle, the more the higher. */
const lean = ([x, z]: P2, y: number): V3 => {
  const k = 1 - 0.13 * (y / 395);
  return [-5 + (x + 5) * k, y, z * k];
};

/** Walls between the floor plate at `from` and at the heights `top` gives its corners, and the lid. */
function prism(shape: Shape, plate: Outline, from: number, top: (p: P2) => number): void {
  const ring = area(plate) > 0 ? plate : plate.toReversed();
  let along = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const out: V3 = [b[1] - a[1], 0, a[0] - b[0]];
    const [a0, b0] = [lean(a, from), lean(b, from)];
    const [a1, b1] = [lean(a, top(a)), lean(b, top(b))];
    const uv = (p: V3, u: number): P2 => [(along + u) / 12, -p[1] / 16.4];
    for (const [points, us] of [
      [
        [b0, a0, a1],
        [long, 0, 0],
      ],
      [
        [b0, a1, b1],
        [long, 0, long],
      ],
    ] as const) {
      const n = (points[1][0] - points[0][0]) * out[2] - (points[1][2] - points[0][2]) * out[0];
      if (!Number.isFinite(n)) continue;
      shape.face(
        points,
        points.map((p, k) => uv(p, us[k]!)),
      );
    }
    along += long;
  });
}

const PLATE = local([
  [-2638, -2658],
  [-2638, -2673],
  [-2615, -2709],
  [-2557, -2677],
  [-2556, -2668],
  [-2579.6, -2625.6],
]);
/** The part that goes on to the top, and the shoulder in front of it. */
const [WEST, NORTH, EAST, G, H] = local([
  [-2638, -2673],
  [-2615, -2709],
  [-2557, -2677],
  [-2582, -2656],
  [-2604, -2655],
]) as [P2, P2, P2, P2, P2];
const crown = ([, z]: P2): number => 395 - (z - NORTH[1]) * 0.72;

/** What stands beside the tower, by the map: outline and height. */
const PODIUM: readonly (readonly [number, Outline])[] = [
  [
    10,
    [
      [-2540.9, -2668.8],
      [-2540, -2670.1],
      [-2516.8, -2657],
      [-2517.5, -2648.8],
      [-2526.6, -2646],
      [-2527.6, -2644.1],
      [-2540.4, -2651.1],
      [-2540.6, -2652.1],
      [-2521.3, -2657.9],
    ],
  ],
  [
    130,
    [
      [-2539.5, -2650.8],
      [-2559.5, -2614.6],
      [-2579.6, -2625.6],
      [-2562.9, -2654.9],
      [-2553.6, -2649.8],
      [-2540.4, -2651.1],
    ],
  ],
  [
    130,
    [
      [-2559.5, -2614.6],
      [-2539.5, -2650.8],
      [-2526, -2643.3],
      [-2537.9, -2621.6],
      [-2542.4, -2624.3],
      [-2550.8, -2609.9],
    ],
  ],
  [
    133,
    [
      [-2562.9, -2654.9],
      [-2559.6, -2660.6],
      [-2555, -2658.1],
      [-2547.1, -2672.3],
      [-2521.3, -2657.9],
      [-2554.4, -2648],
    ],
  ],
  [
    140,
    [
      [-2559.6, -2660.6],
      [-2555.4, -2668.1],
      [-2561.5, -2671.6],
      [-2558.3, -2677.6],
      [-2547.6, -2671.5],
      [-2555, -2658.1],
    ],
  ],
];
const DECK = local([
  [-2582.3, -2678.5],
  [-2581.1, -2637.4],
  [-2630.8, -2664.9],
]) as [P2, P2, P2];

const up = (p: P2, y: number): V3 => [p[0], y, p[1]];

function deck(kit: Kit): void {
  const [a, tip, c] = DECK;
  kit.both("steelPale").walls(DECK, { from: 333.6, to: 335, top: false });
  kit.both("roofPale").flat(DECK, 335);
  // Its belly slopes back into the tower.
  for (const [points, out] of [
    [
      [up(a, 323), up(tip, 333.6), up(c, 323)],
      [0, -1, 0.3],
    ],
    [
      [up(a, 323), up(a, 333.6), up(tip, 333.6)],
      [1, 0, 0],
    ],
    [
      [up(c, 323), up(tip, 333.6), up(c, 333.6)],
      [-1, 0, 1],
    ],
  ] as const)
    kit.both("steelPale").facing(points, out);
  // Glass leaning out round it, a bright rail and its light.
  for (const [p, q] of [
    [a, tip],
    [tip, c],
  ] as const) {
    kit.both("chrome").bar(up(p, 337.8), up(q, 337.8), 0.6, 0.4, true);
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let s = 0; s <= long; s += 3) {
      const [x, z] = [p[0] + ((q[0] - p[0]) * s) / long, p[1] + ((q[1] - p[1]) * s) / long];
      kit.near("lineGrey").line(
        [
          [x, 335, z],
          [x, 337.8, z],
        ],
        0.09,
      );
    }
    for (let i = 0; i <= 8; i++) {
      const [x, z] = [p[0] + ((q[0] - p[0]) * i) / 8, p[1] + ((q[1] - p[1]) * i) / 8];
      kit.both("lineLamp").lamp([x, 334.2, z + 0.4], 0.3);
    }
  }
}

function tower(kit: Kit): void {
  const glass = kit.both("curtainBlue");
  prism(glass, PLATE, -5, () => 300);
  prism(glass, [WEST, NORTH, EAST, G, H], 300, crown);
  const top = [WEST, NORTH, EAST, G, H];
  kit.both("curtainBlue").face(top.toReversed().map((p) => lean(p, crown(p))));
  top.forEach((p, i) => {
    const q = top[(i + 1) % top.length]!;
    kit.both("chrome").bar(lean(p, crown(p) + 0.3), lean(q, crown(q) + 0.3), 0.9, 1.2, true);
    kit.both("chrome").bar(lean(p, 300), lean(p, crown(p)), 0.6);
    for (const s of [0, 0.33, 0.67]) {
      const at: P2 = [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s];
      kit.both("lineLamp").lamp(lean(at, crown(at) + 1.4), 0.3);
    }
  });
  PLATE.forEach((p) => kit.both("chrome").bar(lean(p, -5), lean(p, 300), 0.6));
  // The shoulder south of the shaft, sloping down.
  const shoulder = [H, G, PLATE[4]!, PLATE[5]!, PLATE[0]!];
  const slope = ([, z]: P2): number => 301 + Math.max(0, (PLATE[5]![1] - z) * 0.45);
  prism(glass, shoulder, 300, slope);
  glass.face((area(shoulder) > 0 ? shoulder.toReversed() : shoulder).map((p) => lean(p, slope(p))));
  kit.both("roof").flat(
    PLATE.map((p): P2 => {
      const [x, , z] = lean(p, 299.8);
      return [x, z];
    }),
    299.8,
  );
  // The belts of the lower floors.
  for (const y of [45, 130, 230]) {
    PLATE.forEach((p, i) => {
      const q = PLATE[(i + 1) % PLATE.length]!;
      kit.near("steelPale").bar(lean(p, y), lean(q, y), 0.5, 2.4);
    });
  }
}

export const hudsonYardsEdge: Model = {
  id: "hudson-yards-edge",
  marks: [26],
  at: AT,
  far: 2400,
  build(kit) {
    tower(kit);
    deck(kit);
    for (const [high, outline] of PODIUM) {
      const plate = local(outline);
      kit.both("curtain").walls(plate, { from: -5, to: high, top: false });
      kit.both("roof").flat(plate, high);
      plate.forEach((a, i) => {
        const b = plate[(i + 1) % plate.length]!;
        kit.near("steelPale").bar([a[0], high, a[1]], [b[0], high, b[1]], 0.6, 1);
      });
    }
    kit.near("glass").walls(rect(-5, 0, 30, 20), { from: -4, to: 9 });
  },
};

/** Landings to a ring, rings above the ground, and how high each is. */
const N = 10;
const LEVELS = 8;
const RISE = 5.6;
const radius = (level: number): number => 7.5 + 15.7 * (level / LEVELS) ** 0.9;
/** Half a landing, radians. */
const HALF = 0.085;
const WIDE = 2.7;

/** A stretch of the walk from (angle, radius, height) to the next, with its copper sides and belly. */
function walk(kit: Kit, from: V3, to: V3, steps: number): void {
  const at = (s: number, dr: number, dy: number): V3 => {
    const [a, b] = [from, to].map(([angle, r, y]): V3 => [
      Math.cos(angle) * (r - dr),
      y + dy,
      Math.sin(angle) * (r - dr),
    ]) as [V3, V3];
    return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
  };
  const mid = (from[0] + to[0]) / 2;
  const out: V3 = [Math.cos(mid), 0, Math.sin(mid)];
  const side = (copper: Shape, dr: number, facing: V3): void =>
    copper.facing([at(0, dr, -0.7), at(1, dr, -0.7), at(1, dr, 1.15), at(0, dr, 1.15)], facing);
  const inwards: V3 = [-out[0], 0, -out[2]];
  side(kit.both("bronze"), 0, out);
  kit
    .both("bronze")
    .facing([at(0, 0, -0.7), at(1, 0, -0.7), at(1, WIDE, -0.7), at(0, WIDE, -0.7)], [0, -1, 0]);
  // The inner side and the insides of the parapets.
  side(kit.near("bronze"), WIDE, inwards);
  side(kit.near("bronze"), 0.25, inwards);
  side(kit.near("bronze"), WIDE - 0.25, out);
  const stone = kit.near("steelDark");
  const lift = (to[2] - from[2]) / steps;
  const [first, last] = [at(0, 0, 0), at(1, 0, 0)];
  const down: V3 = [first[0] - last[0], 0, first[2] - last[2]];
  for (let i = 0; i < steps; i++) {
    const [s, t] = [i / steps, (i + 1) / steps];
    stone.facing(
      [at(s, 0.25, lift), at(t, 0.25, 0), at(t, WIDE - 0.25, 0), at(s, WIDE - 0.25, lift)],
      [0, 1, 0],
    );
    if (lift)
      stone.facing(
        [at(s, 0.25, 0), at(s, WIDE - 0.25, 0), at(s, WIDE - 0.25, lift), at(s, 0.25, lift)],
        down,
      );
  }
  kit.near("chrome").bar(at(0, 0.12, 1.2), at(1, 0.12, 1.2), 0.3, 0.12);
  kit.near("chrome").bar(at(0, WIDE - 0.12, 1.2), at(1, WIDE - 0.12, 1.2), 0.3, 0.12);
}

export const vessel: Model = {
  id: "vessel",
  marks: [27],
  at: [-2712.9, 4, -2643.7],
  far: 1100,
  build(kit) {
    const step = (Math.PI * 2) / N;
    for (let level = 0; level <= LEVELS; level++) {
      const y = 0.9 + level * RISE;
      const r = radius(level);
      for (let i = 0; i < N; i++) {
        const angle = (i + (level % 2) / 2) * step;
        walk(kit, [angle - HALF, r, y], [angle + HALF, r, y], 1);
        kit
          .both("lineLampWarm")
          .lamp([Math.cos(angle) * (r - 1.3), y - 1, Math.sin(angle) * (r - 1.3)], 0.18);
        if (level === LEVELS) continue;
        for (const way of [-1, 1])
          walk(
            kit,
            [angle + way * HALF, r, y],
            [angle + way * (step / 2 - HALF), radius(level + 1), y + RISE],
            14,
          );
      }
    }
    kit.both("graniteGrey").lathe(
      [0, 0, 0],
      [
        [-4, 9],
        [0.15, 9],
        [0.15, 0],
      ],
      20,
    );
  },
};
