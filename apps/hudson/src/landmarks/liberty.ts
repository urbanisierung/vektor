/**
 * Statue of Liberty, 1886. The eleven points of Fort Wood, a stepped foundation, Hunt's granite pedestal of 27 m and the figure of copper: 93 m from the
 * ground to the tip of the flame. Outlines of the fort and the steps as the map has them.
 */
import { add, cross, scale } from "@vektor/shell";
import type { Kit, Model } from "./kit/model";
import { circle, cut, type Outline, type P2, rect, Shape, type V3 } from "./kit/shape";
import { figure } from "./liberty-figure";

const FORT: readonly P2[] = [
  [35.2, 18.7],
  [35, 35.2],
  [18.4, 34.2],
  [12.6, 47.5],
  [1.4, 38.6],
  [-9.3, 48.1],
  [-16.1, 34.8],
  [-32.9, 34.4],
  [-32.5, 18.2],
  [-45.2, 12.6],
  [-34.6, 1],
  [-46.6, -9.8],
  [-33, -17.1],
  [-33.3, -36.8],
  [-17.5, -33.5],
  [0.5, -52.1],
  [19.1, -33.2],
  [35.5, -36.3],
  [35.4, -16.9],
  [49.1, -10.3],
  [37.7, 0.6],
  [49.1, 12.7],
];
const TERRACE = 9.2;
/** Top of the granite. */
const PLINTH = 46.9;

const side = ([x, z]: P2, [u, w]: P2): P2 => {
  const l = Math.hypot(u - x, w - z);
  return [(z - w) / l, (u - x) / l];
};
/** The outline moved inwards by `d`; clockwise seen from above. */
const inset = (o: Outline, d: number): P2[] =>
  o.map((p, i) => {
    const [a, b] = [o[(i + o.length - 1) % o.length]!, o[(i + 1) % o.length]!];
    const [m, n] = [side(a, p), side(p, b)];
    const k = d / (1 + m[0] * n[0] + m[1] * n[1]);
    return [p[0] + (m[0] + n[0]) * k, p[1] + (m[1] + n[1]) * k];
  });
/** A wall all round, open in the middle. */
function ring(
  s: Shape,
  outer: Outline,
  inner: Outline,
  from: number,
  to: number,
  foot = from,
): void {
  s.walls(outer, { from, to, top: false, bottom: false });
  s.flat(outer, to, true, [inner]);
  inner.forEach(([x, z], i) => {
    const [u, w] = inner[(i + 1) % inner.length]!;
    s.facing(
      [
        [x, foot, z],
        [u, foot, w],
        [u, to, w],
        [x, to, z],
      ],
      cross([u - x, 0, w - z], [0, -1, 0]),
    );
  });
}
/** A square course, its half widths below and above. */
const course = (s: Shape, from: number, to: number, a: number, b = a, bottom = false): void => {
  s.walls(rect(0, 0, a * 2, a * 2), { from, to, into: rect(0, 0, b * 2, b * 2), bottom });
};

export const liberty: Model = {
  id: "statue-of-liberty",
  marks: [20],
  at: [-6287.35, 4.8, 4525],
  bearing: 147,
  build(kit) {
    fort(kit);
    foundation(kit);
    pedestal(kit);
    figure(kit, PLINTH);
    // Body, sleeve, arm, torch, head and the arm with the tablet.
    kit.solid([0, PLINTH, 0], [0, PLINTH + 18, 0], 9.6, 9);
    kit.solid([0, PLINTH + 18, 0], [0, PLINTH + 27, 0], 8.4, 7);
    kit.solid([0, PLINTH + 27, 0], [0, PLINTH + 33.6, 0], 3.8, 4.4);
    kit.solid([4.1, PLINTH + 24, 0], [5.3, PLINTH + 32.5, -0.5], 3.2);
    kit.solid([5.3, PLINTH + 32, -0.5], [6.1, PLINTH + 41, -1], 2.2);
    kit.solid([6.1, PLINTH + 41, -1], [6.1, PLINTH + 45.6, -1], 3);
    kit.solid([-4.7, PLINTH + 8, -1], [-4.7, PLINTH + 26, -1], 3, 6);
  },
};

function fort(kit: Kit): void {
  const [s, stone] = [kit.both("granite"), kit.both("limestone")];
  s.walls(inset(FORT, -0.5), { from: -3, to: 1, into: inset(FORT, -0.35) });
  s.walls(inset(FORT, -0.2), { from: 1, to: 9.2, into: inset(FORT, 0.25), top: false });
  ring(kit.both("graniteGrey"), inset(FORT, -0.1), inset(FORT, 1.5), 9.2, 10, TERRACE);
  kit.both("graniteGrey").flat(inset(FORT, -0.1), 9.2, false, [inset(FORT, 0.5)]);
  stone.flat(inset(FORT, 1.4), TERRACE);
  // Lawns in the points, walks all round and to the stairs.
  const grass = inset(FORT, 4.2);
  const walk = cut(0, 0, 54, 57, 9);
  const lawn = kit.both("lawn");
  lawn.flat(grass, TERRACE + 0.12, true, [walk]);
  lawn.walls(grass, { from: TERRACE, to: TERRACE + 0.12, top: false });
  for (const z of [-32, 32.5]) stone.walls(rect(0, z, 5, 9), { from: TERRACE, to: TERRACE + 0.18 });
  FORT.forEach(([x, z], i) => {
    if (Math.hypot(x, z) < 44) return;
    const p: V3 = [x * 0.86, TERRACE + 0.7, z * 0.86];
    kit.near("granite").box(p, [1.6, 1, 1]);
    kit.both("lineLampWarm").lamp([p[0], p[1] + 0.8, p[2]], 0.3, i % 2 ? 0 : 20);
  });
  // The flagpole, and low houses by the walls.
  kit.near("lineWhite").line(
    [
      [0, TERRACE, 34.5],
      [0, TERRACE + 17, 34.5],
    ],
    0.09,
  );
  kit.near("floodGold").box([0, TERRACE + 17.1, 34.5], [0.3, 0.3, 0.3]);
  const houses: readonly (readonly [Outline, number])[] = [
    [
      [
        [68.6, 7.6],
        [62.8, -5.4],
        [65.8, -6.7],
        [71.7, 6.3],
      ],
      3.5,
    ],
    [
      [
        [39.3, 30.6],
        [39.3, 21.6],
        [45.6, 21.8],
        [45.6, 30.7],
      ],
      3.6,
    ],
    [
      [
        [-41.1, 51.7],
        [-62.5, 30.4],
        [-51.4, 19.4],
        [-30.1, 40.8],
      ],
      5,
    ],
  ];
  for (const [o, high] of houses) {
    stone.walls(o, { from: -3, to: high - 0.5, top: false });
    stone.walls(inset(o, -0.4), { from: high - 0.5, to: high, bottom: true });
  }
}

/** Two tiers of battered granite; stairs climb both ends from the sides to the middle. */
function foundation(kit: Kit): void {
  const s = kit.both("granite");
  for (const [half, from, to] of [
    [20, TERRACE, 14],
    [12.7, 14, 18],
  ] as const) {
    course(s, from, to - 0.6, half, half - 0.35);
    course(s, to - 0.6, to, half + 0.05, half + 0.05, true);
    const wide = half > 15 ? [27, 9] : [18, 6];
    for (const end of [-1, 1])
      for (const [shape, steps] of [
        [kit.near("granite"), 14],
        [kit.far("granite"), 4],
      ] as const)
        for (let i = 0; i < steps; i++) {
          const t = i / (steps - 1);
          const w = wide[0]! + (wide[1]! - wide[0]!) * t;
          const y0 = from + ((to - 0.02 - from) * i) / steps;
          shape.walls(rect(0, end * (half + 1.05), w, 2), {
            from: i ? y0 : from,
            to: from + ((to - 0.02 - from) * (i + 1)) / steps,
          });
        }
  }
}

/** Half the shaft's width by height, and the outline of the balcony. */
const half = (y: number): number => 8.35 - ((y - 29.4) / 11.2) * 0.65;
const edge = (h: number): P2[] => cut(0, 0, h * 2, h * 2, 0.6);
/** A corner pier `more` thicker than the shaft. */
const pier = (sx: number, sz: number, y: number, more: number): P2[] => {
  const [a, b] = [4.6, half(y) + more];
  const [m, w] = [(a + b) / 2, b - a];
  return rect(sx * m, sz * m, w, w);
};

function pedestal(kit: Kit): void {
  const [both, near, far] = [new Shape(), new Shape(), new Shape()];
  // Plinth, courses with open joints, the band of shields.
  course(both, 18, 19.4, 9.7, 9.6);
  course(both, 19.4, 19.9, 9.4, 9.2);
  for (let i = 0; i < 6; i++) {
    const y = 19.9 + i * 0.85;
    course(near, y, y + 0.75, 9 - i * 0.03, 8.98 - i * 0.03, i > 0);
  }
  course(kit.near("limestone"), 19.9, 25.1, 8.8, 8.7);
  course(far, 19.9, 25.1, 9, 8.85);
  course(both, 25, 25.4, 9.15, 9.15, true);
  course(both, 25.4, 27.1, 8.7);
  course(both, 27.1, 27.7, 9.05, 9.25, true);
  // The shaft: corner piers, a deep loggia on every side.
  course(both, 27.7, 29.4, 8.5, 8.4);
  course(kit.near("limestone"), 29.4, 39, 5.7);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const [y, to] = [29.4 + i * 1.2, 30.5 + i * 1.2];
        near.walls(pier(sx, sz, y, 0.08), {
          from: y,
          to,
          into: pier(sx, sz, to, 0.08),
          bottom: i > 0,
        });
      }
      kit
        .near("limestone")
        .walls(pier(sx, sz, 29.4, -0.08), { from: 29.4, to: 39, into: pier(sx, sz, 39, -0.08) });
    }
  course(far, 29.4, 39, 8.35, 7.8);
  for (let k = 0; k < 4; k++) {
    for (const s of [near, far, kit.near("glass"), kit.far("glass"), kit.near("lineLampWarm")])
      s.place([0, 0, 0], (k * Math.PI) / 2);
    // A door under a gable.
    kit.near("glass").box([0, 21.4, -9], [1.9, 3.2, 0.3]);
    for (const x of [-1.35, 1.35]) near.box([x, 21.5, -9.15], [0.7, 3.4, 0.7]);
    near.plate(
      [
        [-2.1, 23.2],
        [2.1, 23.2],
        [2.1, 23.6],
        [0, 24.6],
        [-2.1, 23.6],
      ],
      [],
      [0, 0, -9.2],
      [1, 0, 0],
      [0, 1, 0],
      0.9,
    );
    // Ten shields.
    for (let i = 0; i < 10; i++)
      near.plate(
        circle((i - 4.5) * 1.66, 26.25, 0.6, 12),
        [],
        [0, 0, -8.75],
        [1, 0, 0],
        [0, 1, 0],
        0.34,
      );
    // Columns with their capitals, posts of the balustrade between them.
    for (const x of [-4.1, -1.4, 1.4, 4.1]) {
      near.lathe(
        [x, 0, -7.35],
        [
          [29.8, 0.56],
          [37.9, 0.46],
          [38.2, 0.66],
        ],
        14,
      );
      near.box([x, 29.6, -7.35], [1.4, 0.4, 1.3]);
      near.box([x, 38.4, -7.35], [1.4, 0.4, 1.3]);
    }
    for (const x of [-2.75, 0, 2.75]) {
      near.box([x, 30.5, -7.5], [1.5, 0.22, 0.4]);
      kit.near("glass").box([x, 32.6, -5.72], [1.3, 5, 0.2]);
      kit.near("lineLampWarm").lamp([x, 37.4, -6.4], 0.14, 2.7);
    }
    for (const x of [-2.7, 0, 2.7])
      kit.far("glass").face([
        [x + 0.75, 30.5, -8.4],
        [x - 0.75, 30.5, -8.4],
        [x - 0.75, 38, -8],
        [x + 0.75, 38, -8],
      ]);
    // Blocks under the cornice and the balcony.
    for (let i = 0; i < 13; i++) near.box([(i - 6) * 1.18, 41.2, -7.8], [0.5, 0.8, 0.4]);
    for (let i = 0; i < 9; i++) near.box([(i - 4) * 1.85, 43.3, -8.05], [0.6, 0.85, 1.1]);
  }
  for (const s of [near, far, kit.near("glass"), kit.far("glass"), kit.near("lineLampWarm")])
    s.place();
  // Lintel, frieze, cornice, the attic, the balcony with its parapet, and what she stands on.
  course(both, 38.95, 40.4, 7.85, 7.8, true);
  course(both, 40.4, 40.75, 8.05, 8.05, true);
  course(both, 40.75, 41.65, 7.75);
  course(both, 41.65, 42.1, 8.15, 8.3, true);
  course(both, 42.1, 43.7, 7.6);
  both.walls(edge(8.6), { from: 43.7, to: 44.15, bottom: true });
  ring(both, edge(8.45), edge(8.05), 44.15, 45.25);
  both.walls(cut(0, 0, 13.6, 13.6, 1.6), { from: 44.15, to: 46.3, into: cut(0, 0, 13, 13, 1.6) });
  both.walls(cut(0, 0, 12.6, 12.6, 1.9), { from: 46.3, to: PLINTH });
  // The front and the back get more of the floodlight than the sides.
  for (const [shape, mine] of [
    [near, [kit.near]],
    [far, [kit.far]],
    [both, [kit.near, kit.far]],
  ] as const) {
    const made = shape.build();
    for (const at of mine) {
      at("floodStoneMid").part(made, (n) => Math.abs(n[2]) > 0.5);
      at("floodStoneDim").part(made, (n) => Math.abs(n[2]) <= 0.5);
    }
  }
  for (const s of [kit.near("floodCopperMid"), kit.far("floodCopperMid")])
    s.walls(cut(0, 0.1, 12, 12, 2.6), {
      from: PLINTH,
      to: PLINTH + 0.55,
      into: cut(0, 0.1, 11.6, 11.6, 2.6),
    });
  for (const [x, z] of circle(0, 0, 9.8, 8, Math.PI / 8))
    kit.near("lineLampWarm").lamp(add(scale([x, 0, z], 1.2), [0, 18.2, 0]), 0.2, 8);
}
